import * as SQLite from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getDatabaseKey } from '@/security/keys';
import { applyMigrations } from './migrations';
import { seedContent } from './seed';
import { runBackup } from '@/backup/engine';

export { DB_NAME } from './constants';
import { DB_NAME } from './constants';
export const PRE_MIGRATION_BACKUP_TAG = 'pre_migration';

let dbPromise: Promise<SQLiteDatabase> | null = null;

/**
 * Abre la base cifrada con SQLCipher y aplica migraciones y contenido.
 *
 * - La clave se obtiene de SecureStore (32 bytes aleatorios en hex).
 * - Antes de migrar una base con datos se crea un respaldo local; si el
 *   respaldo falla, la migración NO se ejecuta (se prefiere no tocar los datos).
 * - SQLCipher requiere un development build (expo-build-properties useSQLCipher).
 */
export function getDb(): Promise<SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = boot().catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

const BOOT_TIMEOUT_MS = 8000;

/** Falla con error claro si la promesa nativa no resuelve, en vez de colgar el arranque. */
function withBootTimeout<T>(promise: Promise<T>, what: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error(`Tiempo de espera agotado al ${what}. Cierra y vuelve a abrir NURSI.`)),
        BOOT_TIMEOUT_MS,
      );
    }),
  ]);
}

async function boot(): Promise<SQLiteDatabase> {
  const key = await withBootTimeout(getDatabaseKey(), 'obtener la clave de la base local');
  const db = await withBootTimeout(
    SQLite.openDatabaseAsync(DB_NAME, { key }),
    'abrir la base de datos local',
  );
  try {
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await db.execAsync('PRAGMA synchronous = NORMAL;');
    await db.execAsync('PRAGMA busy_timeout = 5000;');
    await applyMigrations(db, {
      beforePending: async () => {
        const backup = await runBackup(db, 'pre_migration');
        if (!backup.ok) throw new Error('Respaldo previo a la migración falló; no se migraron los datos.');
      },
    });
    await seedContent(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => undefined);
    throw error;
  }
}

export async function runInTransaction<T>(work: () => Promise<T>): Promise<T> {
  const db = await getDb();
  let result: T | undefined;
  await db.withTransactionAsync(async () => {
    result = await work();
  });
  return result as T;
}

export async function checkpoint(): Promise<void> {
  const db = await getDb();
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
}

export async function closeDatabase(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise;
  await db.closeAsync();
  dbPromise = null;
}
