import type { SQLiteDatabase } from 'expo-sqlite';
import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import { DB_NAME } from '@/database/constants';
import { APP_VERSION, LATEST_SCHEMA_VERSION } from '@/database/schema';
import { CONTENT_VERSION } from '@/database/seed';
import { getDatabaseKey } from '@/security/keys';
import { nowIso, randomId } from '@/utils/id';
import {
  BackupCryptoError,
  base64ToBytes,
  bytesToBase64,
  decryptContainer,
  encryptContainer,
  sha256Hex,
  utf8Encode,
  utf8Decode,
} from './crypto';
import {
  PERSONAL_DELETE_ORDER,
  PERSONAL_TABLES,
  SnapshotValidationError,
  collectPersonalSnapshot,
  validateSnapshot,
  type PersonalTable,
} from './snapshot';

/**
 * NURSI BACKUP ENGINE
 * -------------------
 * 1. Respaldos locales automáticos (cifrados con SQLCipher y la clave del dispositivo):
 *    - Se hace checkpoint del WAL y se copia la base activa.
 *    - La copia se verifica abriéndola con la clave y ejecutando PRAGMA integrity_check.
 *    - Solo si es válida se mueve al directorio de respaldos y se registra.
 *    - Rotación: se conservan los 2 respaldos locales más recientes (reciente + anterior);
 *      la base activa es siempre la tercera copia viva.
 *    - Un respaldo nuevo nunca sustituye al anterior: si falla la verificación se descarta.
 * 2. Exportación manual portátil (.nursibak): datos personales en JSON cifrado con
 *    XChaCha20-Poly1305 y clave derivada de la contraseña del usuario (PBKDF2-SHA256).
 *    Se puede restaurar en el mismo o en otro dispositivo.
 * 3. Restauración: verifica, descifra, valida, crea un respaldo previo y sustituye
 *    únicamente datos personales dentro de una transacción.
 *
 * Límite importante: un respaldo guardado en el mismo teléfono NO protege contra
 * la pérdida, robo o daño físico del dispositivo. Para eso, exporta el archivo
 * .nursibak y guárdalo fuera del teléfono.
 */

export const LOCAL_BACKUP_KEEP = 2;

export type BackupKind = 'auto' | 'pre_migration' | 'export' | 'restore' | 'restore_pre';

export type LocalBackupResult = {
  ok: boolean;
  kind: BackupKind;
  fileLabel: string;
  path?: string;
  sizeBytes?: number;
  checksum?: string;
  message: string;
};

export type BackupHistoryRow = {
  id: string;
  profile_id: string | null;
  kind: BackupKind;
  status: 'ok' | 'failed';
  file_label: string | null;
  size_bytes: number | null;
  checksum: string | null;
  schema_version: number | null;
  app_version: string;
  message: string | null;
  created_at: string;
};

export type ExportResult = {
  fileLabel: string;
  path: string;
  sizeBytes: number;
  checksum: string;
  createdAt: string;
  iterations: number;
};

export type RestoreResult = {
  restoredTables: number;
  restoredRows: number;
  preBackupLabel: string;
  snapshotExportedAt: string;
};

function backupDir(): string {
  return `${SQLite.defaultDatabaseDirectory}backups/`;
}

async function ensureBackupDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(backupDir());
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(backupDir(), { intermediates: true });
  }
}

async function recordHistory(
  db: SQLiteDatabase,
  entry: { kind: BackupKind; status: 'ok' | 'failed'; fileLabel?: string; sizeBytes?: number; checksum?: string; message: string },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO backup_history (id, profile_id, kind, status, file_label, size_bytes, checksum, schema_version, app_version, message, created_at)
     VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      randomId('bk'),
      entry.kind,
      entry.status,
      entry.fileLabel ?? null,
      entry.sizeBytes ?? null,
      entry.checksum ?? null,
      LATEST_SCHEMA_VERSION,
      APP_VERSION,
      entry.message,
      nowIso(),
    ],
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function listLocalBackupFiles(): Promise<string[]> {
  await ensureBackupDir();
  const entries = await FileSystem.readDirectoryAsync(backupDir());
  return entries
    .filter((name) => /^backup_.+_\d+\.db$/.test(name))
    .sort()
    .reverse();
}

async function rotateLocalBackups(): Promise<void> {
  const files = await listLocalBackupFiles();
  const obsolete = files.slice(LOCAL_BACKUP_KEEP);
  for (const file of obsolete) {
    await FileSystem.deleteAsync(`${backupDir()}${file}`, { idempotent: true }).catch(() => undefined);
  }
}

/**
 * Crea un respaldo local verificable de la base activa.
 * Lanza BackupEngineError si la operación no puede completarse (para que una
 * migración pendiente se aborte si el respaldo previo falla).
 */
export async function runBackup(db: SQLiteDatabase, kind: Extract<BackupKind, 'auto' | 'pre_migration' | 'restore_pre'>): Promise<LocalBackupResult> {
  const ts = Date.now();
  const fileLabel = `backup_${kind}_${ts}.db`;
  const verifyName = `nursi-verify-${ts}.db`;
  const verifyPath = `${SQLite.defaultDatabaseDirectory}${verifyName}`;
  const sourcePath = `${SQLite.defaultDatabaseDirectory}${DB_NAME}`;

  try {
    await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
    await FileSystem.copyAsync({ from: sourcePath, to: verifyPath });

    const key = await getDatabaseKey();
    let integrity = '';
    let hasSchema = false;
    const check = await SQLite.openDatabaseAsync(verifyName, { key });
    try {
      const row = await check.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check');
      integrity = row?.integrity_check ?? '';
      const schemaRow = await check.getFirstAsync<{ v: number | null }>('SELECT MAX(version) AS v FROM schema_versions');
      hasSchema = schemaRow?.v != null;
    } finally {
      await check.closeAsync();
    }

    if (integrity !== 'ok' || !hasSchema) {
      await FileSystem.deleteAsync(verifyPath, { idempotent: true }).catch(() => undefined);
      const message = `Respaldo descartado: integrity_check devolvió "${integrity || 'sin resultado'}".`;
      await recordHistory(db, { kind, status: 'failed', fileLabel, message });
      throw new BackupEngineError(message);
    }

    const base64 = await FileSystem.readAsStringAsync(verifyPath, { encoding: FileSystem.EncodingType.Base64 });
    const checksum = sha256Hex(base64);
    await ensureBackupDir();
    const destPath = `${backupDir()}${fileLabel}`;
    await FileSystem.moveAsync({ from: verifyPath, to: destPath });
    const info = await FileSystem.getInfoAsync(destPath, { size: true });
    const sizeBytes = info.exists && !info.isDirectory ? info.size ?? 0 : 0;

    await recordHistory(db, { kind, status: 'ok', fileLabel, sizeBytes, checksum, message: 'Respaldo verificado con integrity_check = ok.' });
    await rotateLocalBackups();
    return { ok: true, kind, fileLabel, path: destPath, sizeBytes, checksum, message: 'Respaldo verificado correctamente.' };
  } catch (error) {
    await FileSystem.deleteAsync(verifyPath, { idempotent: true }).catch(() => undefined);
    const message = errorMessage(error);
    await recordHistory(db, { kind, status: 'failed', fileLabel, message }).catch(() => undefined);
    throw error instanceof BackupEngineError ? error : new BackupEngineError(message);
  }
}

export class BackupEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupEngineError';
  }
}

/** Respaldo automático silencioso: nunca lanza; devuelve el resultado. */
export async function autoBackup(db: SQLiteDatabase): Promise<LocalBackupResult> {
  try {
    return await runBackup(db, 'auto');
  } catch (error) {
    return { ok: false, kind: 'auto', fileLabel: '', message: errorMessage(error) };
  }
}

export type BackupVerification = { fileLabel: string; ok: boolean; detail: string };

/** Verifica todos los respaldos locales existentes abriéndolos con la clave del dispositivo. */
export async function verifyLocalBackups(): Promise<BackupVerification[]> {
  const files = await listLocalBackupFiles();
  const key = await getDatabaseKey();
  const results: BackupVerification[] = [];
  for (const [index, file] of files.entries()) {
    const tempName = `nursi-verify-list-${Date.now()}-${index}.db`;
    const tempPath = `${SQLite.defaultDatabaseDirectory}${tempName}`;
    try {
      await FileSystem.copyAsync({ from: `${backupDir()}${file}`, to: tempPath });
      const check = await SQLite.openDatabaseAsync(tempName, { key });
      try {
        const row = await check.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check');
        const detail = row?.integrity_check ?? 'sin resultado';
        results.push({ fileLabel: file, ok: detail === 'ok', detail });
      } finally {
        await check.closeAsync();
      }
    } catch (error) {
      results.push({ fileLabel: file, ok: false, detail: errorMessage(error) });
    } finally {
      await FileSystem.deleteAsync(tempPath, { idempotent: true }).catch(() => undefined);
    }
  }
  return results;
}

export async function listBackupHistory(db: SQLiteDatabase, limit = 30): Promise<BackupHistoryRow[]> {
  return db.getAllAsync<BackupHistoryRow>(
    'SELECT * FROM backup_history ORDER BY created_at DESC, id DESC LIMIT ?',
    [limit],
  );
}

function dateStamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

/**
 * Exporta los datos personales a un contenedor .nursibak cifrado con contraseña.
 * El archivo se guarda en cacheDirectory para compartirse fuera del teléfono.
 */
export async function exportPersonalBackup(db: SQLiteDatabase, password: string): Promise<ExportResult> {
  if (password.length < 8) {
    throw new BackupCryptoError('La contraseña debe tener al menos 8 caracteres.');
  }
  const snapshot = await collectPersonalSnapshot(db);
  const salt = await Crypto.getRandomBytesAsync(16);
  const nonce = await Crypto.getRandomBytesAsync(24);
  const createdAt = nowIso();
  const container = encryptContainer(
    utf8Encode(JSON.stringify(snapshot)),
    password,
    {
      createdAt,
      appVersion: APP_VERSION,
      schemaVersion: LATEST_SCHEMA_VERSION,
      contentVersion: String(CONTENT_VERSION),
      kind: 'export',
    },
    { salt, nonce },
  );
  const fileLabel = `nursi-respaldo-${dateStamp()}.nursibak`;
  const path = `${FileSystem.cacheDirectory}${fileLabel}`;
  const base64 = bytesToBase64(container);
  await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
  const checksum = sha256Hex(base64);
  const info = await FileSystem.getInfoAsync(path, { size: true });
  const sizeBytes = info.exists && !info.isDirectory ? info.size ?? container.length : container.length;
  await recordHistory(db, {
    kind: 'export',
    status: 'ok',
    fileLabel,
    sizeBytes,
    checksum,
    message: 'Respaldo portátil cifrado con contraseña (XChaCha20-Poly1305 + PBKDF2-SHA256).',
  });
  return { fileLabel, path, sizeBytes, checksum, createdAt, iterations: 210_000 };
}

async function tableColumns(db: SQLiteDatabase, table: PersonalTable): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(rows.map((r) => r.name));
}

/**
 * Restaura un respaldo exportado (.nursibak) a partir de su contenido base64.
 * - Verifica firma, descifra (o falla sin tocar datos) y valida el contenido.
 * - Crea un respaldo local previo; si falla, no restaura.
 * - Sustituye solo las tablas personales en una transacción.
 */
export async function restorePersonalBackup(db: SQLiteDatabase, password: string, fileBase64: string): Promise<RestoreResult> {
  try {
    let snapshot;
    try {
      const { payload, meta } = decryptContainer(base64ToBytes(fileBase64), password);
      if (meta.kind !== 'export') throw new SnapshotValidationError('El archivo no es un respaldo exportable de NURSI.');
      snapshot = validateSnapshot(JSON.parse(utf8Decode(payload)) as unknown);
      if (snapshot.schemaVersion > LATEST_SCHEMA_VERSION) {
        throw new SnapshotValidationError('El respaldo proviene de una versión más reciente de NURSI. Actualiza la app antes de restaurar.');
      }
    } catch (error) {
      if (error instanceof BackupCryptoError || error instanceof SnapshotValidationError) throw error;
      throw new SnapshotValidationError('El respaldo está dañado o no se pudo interpretar.');
    }

    const pre = await runBackup(db, 'restore_pre');
    if (!pre.ok) throw new BackupEngineError('No se pudo crear el respaldo previo; restauración cancelada.');

    let restoredRows = 0;
    let restoredTables = 0;

    await db.withTransactionAsync(async () => {
      await db.execAsync('PRAGMA defer_foreign_keys = ON;');
      for (const table of PERSONAL_DELETE_ORDER) {
        await db.runAsync(`DELETE FROM ${table}`);
      }
      for (const table of PERSONAL_TABLES) {
        const rows = snapshot.tables[table];
        if (!rows || rows.length === 0) continue;
        const validColumns = await tableColumns(db, table);
        let insertedInTable = 0;
        for (const row of rows) {
          const columns = Object.keys(row).filter((column) => validColumns.has(column));
          if (columns.length === 0) continue;
          const placeholders = columns.map(() => '?').join(', ');
          const values = columns.map((column) => {
            const raw = row[column];
            if (raw === undefined) return null;
            if (typeof raw === 'number' || typeof raw === 'string' || raw === null) return raw;
            return JSON.stringify(raw);
          });
          await db.runAsync(
            `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`,
            values,
          );
          insertedInTable += 1;
        }
        if (insertedInTable > 0) restoredTables += 1;
        restoredRows += insertedInTable;
      }
    });

    await recordHistory(db, {
      kind: 'restore',
      status: 'ok',
      fileLabel: pre.fileLabel,
      sizeBytes: pre.sizeBytes,
      checksum: pre.checksum,
      message: `Restauración correcta: ${restoredRows} filas en ${restoredTables} tablas. Respaldo previo: ${pre.fileLabel}.`,
    });

    return { restoredTables, restoredRows, preBackupLabel: pre.fileLabel, snapshotExportedAt: snapshot.exportedAt };
  } catch (error) {
    const message = errorMessage(error);
    await recordHistory(db, { kind: 'restore', status: 'failed', message }).catch(() => undefined);
    throw error;
  }
}

export { SnapshotValidationError };
