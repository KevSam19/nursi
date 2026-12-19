import type { SQLiteDatabase } from 'expo-sqlite';
import { APP_VERSION, LATEST_SCHEMA_VERSION } from '@/database/schema';
import { CONTENT_VERSION } from '@/database/seed';
import { nowIso } from '@/utils/id';

/**
 * Tablas personales que viajan en el respaldo exportable cifrado.
 * El contenido educativo NO se incluye: es reproducible desde el paquete de
 * la app y así una restauración nunca degrada el contenido actualizado.
 */
export const PERSONAL_TABLES = [
  'local_profile',
  'preferences',
  'app_settings',
  'quiz_attempts',
  'study_progress',
  'flashcard_progress',
  'calculator_history',
  'saved_calculations',
  'clinical_records',
  'practice_logs',
  'notes',
  'favorites',
  'earned_achievements',
  'tasks',
] as const;

export type PersonalTable = (typeof PERSONAL_TABLES)[number];

/** Orden de borrado seguro (hijas antes que madres) para la restauración. */
export const PERSONAL_DELETE_ORDER: PersonalTable[] = [
  'earned_achievements',
  'favorites',
  'notes',
  'practice_logs',
  'tasks',
  'clinical_records',
  'saved_calculations',
  'calculator_history',
  'flashcard_progress',
  'study_progress',
  'quiz_attempts',
  'preferences',
  'app_settings',
  'local_profile',
];

export type SnapshotRow = Record<string, string | number | null>;

export type PersonalSnapshot = {
  format: 'nursi-personal-snapshot';
  snapshotVersion: 1;
  exportedAt: string;
  appVersion: string;
  schemaVersion: number;
  contentVersion: number;
  tables: Partial<Record<PersonalTable, SnapshotRow[]>>;
};

export async function collectPersonalSnapshot(db: SQLiteDatabase): Promise<PersonalSnapshot> {
  const tables: Partial<Record<PersonalTable, SnapshotRow[]>> = {};
  for (const table of PERSONAL_TABLES) {
    const rows = await db.getAllAsync<SnapshotRow>(`SELECT * FROM ${table}`);
    tables[table] = rows;
  }
  return {
    format: 'nursi-personal-snapshot',
    snapshotVersion: 1,
    exportedAt: nowIso(),
    appVersion: APP_VERSION,
    schemaVersion: LATEST_SCHEMA_VERSION,
    contentVersion: CONTENT_VERSION,
    tables,
  };
}

export class SnapshotValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotValidationError';
  }
}

export function validateSnapshot(value: unknown): PersonalSnapshot {
  if (!value || typeof value !== 'object') throw new SnapshotValidationError('El respaldo no contiene datos legibles.');
  const candidate = value as Partial<PersonalSnapshot>;
  if (candidate.format !== 'nursi-personal-snapshot') throw new SnapshotValidationError('El archivo no corresponde a un respaldo de datos NURSI.');
  if (candidate.snapshotVersion !== 1) throw new SnapshotValidationError('Versión de respaldo no soportada por esta app.');
  if (!candidate.tables || typeof candidate.tables !== 'object') throw new SnapshotValidationError('El respaldo está incompleto (sin tablas).');
  const profileRows = candidate.tables.local_profile;
  if (!Array.isArray(profileRows) || profileRows.length === 0) throw new SnapshotValidationError('El respaldo no contiene un perfil válido.');
  for (const table of PERSONAL_TABLES) {
    const rows = candidate.tables[table];
    if (rows !== undefined && !Array.isArray(rows)) throw new SnapshotValidationError(`La tabla ${table} del respaldo está dañada.`);
  }
  return candidate as PersonalSnapshot;
}
