import type { SQLiteDatabase } from 'expo-sqlite';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './schema';
import { sha256Hex } from '@/backup/crypto';
import { nowIso } from '@/utils/id';

export { LATEST_SCHEMA_VERSION };

export async function getAppliedVersions(db: SQLiteDatabase): Promise<number[]> {
  const table = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_versions'",
  );
  if (!table) return [];
  const rows = await db.getAllAsync<{ version: number }>('SELECT version FROM schema_versions ORDER BY version ASC');
  return rows.map((r) => r.version);
}

export async function getSchemaVersion(db: SQLiteDatabase): Promise<number> {
  const versions = await getAppliedVersions(db);
  return versions[versions.length - 1] ?? 0;
}

export type MigrationOptions = {
  /** Se ejecuta una sola vez antes de aplicar migraciones pendientes sobre una base con datos (respaldo previo). */
  beforePending?: () => Promise<void>;
};

/**
 * Aplica las migraciones pendientes, cada una en su propia transacción.
 * Si una migración falla, SQLite revierte esa transacción y la versión no se
 * registra: la base queda en el último estado consistente.
 */
export async function applyMigrations(db: SQLiteDatabase, options: MigrationOptions = {}): Promise<number[]> {
  const applied = await getAppliedVersions(db);
  const appliedSet = new Set(applied);
  const pending = MIGRATIONS.filter((m) => !appliedSet.has(m.version)).sort((a, b) => a.version - b.version);
  if (pending.length === 0) return [];
  if (applied.length > 0 && options.beforePending) {
    await options.beforePending();
  }
  const newlyApplied: number[] = [];
  for (const migration of pending) {
    const checksum = sha256Hex(`${migration.version}:${migration.name}:${migration.statements.join('\n')}`);
    await db.withTransactionAsync(async () => {
      for (const statement of migration.statements) {
        await db.execAsync(statement);
      }
      await db.runAsync(
        'INSERT INTO schema_versions (version, name, applied_at, checksum) VALUES (?, ?, ?, ?)',
        [migration.version, migration.name, nowIso(), checksum],
      );
    });
    newlyApplied.push(migration.version);
  }
  return newlyApplied;
}

export function migrationsSummary(): Array<{ version: number; name: string; statements: number }> {
  return MIGRATIONS.map((m) => ({ version: m.version, name: m.name, statements: m.statements.length }));
}
