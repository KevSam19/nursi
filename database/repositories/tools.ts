import type { SQLiteDatabase } from 'expo-sqlite';
import type { AchievementRow } from './achievements';
import { evaluateAchievements } from './achievements';
import { parseJson } from './academy';
import { addXp, touchDailyActivity } from './profile';
import { nowIso, randomId } from '@/utils/id';

export interface HistoryRow {
  id: string;
  profile_id: string;
  calculator_slug: string;
  inputs: Record<string, string>;
  result: Record<string, unknown>;
  created_at: string;
}

export interface SavedCalculationRow {
  id: string;
  profile_id: string;
  calculator_slug: string;
  label: string;
  inputs: Record<string, string>;
  result: Record<string, unknown>;
  note: string | null;
  created_at: string;
}

type RawHistory = Omit<HistoryRow, 'inputs' | 'result'> & { inputs: string; result: string };
type RawSaved = Omit<SavedCalculationRow, 'inputs' | 'result'> & { inputs: string; result: string };

export const HISTORY_LIMIT = 40;

function mapHistory(row: RawHistory): HistoryRow {
  return { ...row, inputs: parseJson<Record<string, string>>(row.inputs, {}), result: parseJson<Record<string, unknown>>(row.result, {}) };
}
function mapSaved(row: RawSaved): SavedCalculationRow {
  return { ...row, inputs: parseJson<Record<string, string>>(row.inputs, {}), result: parseJson<Record<string, unknown>>(row.result, {}) };
}

/** Guarda una ejecución de calculadora en el historial local (sin datos de pacientes). */
export async function recordCalculation(
  db: SQLiteDatabase,
  profileId: string,
  calculatorSlug: string,
  inputs: Record<string, string>,
  result: Record<string, unknown>,
): Promise<HistoryRow> {
  const row: HistoryRow = {
    id: randomId('calc'),
    profile_id: profileId,
    calculator_slug: calculatorSlug,
    inputs,
    result,
    created_at: nowIso(),
  };
  await db.runAsync('INSERT INTO calculator_history (id, profile_id, calculator_slug, inputs, result, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    row.id,
    profileId,
    calculatorSlug,
    JSON.stringify(inputs),
    JSON.stringify(result),
    row.created_at,
  ]);
  await db.runAsync(
    `DELETE FROM calculator_history WHERE profile_id = ? AND id NOT IN (
       SELECT id FROM calculator_history WHERE profile_id = ? ORDER BY created_at DESC LIMIT ?
     )`,
    [profileId, profileId, HISTORY_LIMIT],
  );
  return row;
}

export async function listHistory(db: SQLiteDatabase, profileId: string, limit = 20): Promise<HistoryRow[]> {
  const rows = await db.getAllAsync<RawHistory>('SELECT * FROM calculator_history WHERE profile_id = ? ORDER BY created_at DESC LIMIT ?', [profileId, limit]);
  return rows.map(mapHistory);
}

export async function clearHistory(db: SQLiteDatabase, profileId: string): Promise<void> {
  await db.runAsync('DELETE FROM calculator_history WHERE profile_id = ?', [profileId]);
}

export async function listSavedCalculations(db: SQLiteDatabase, profileId: string): Promise<SavedCalculationRow[]> {
  const rows = await db.getAllAsync<RawSaved>('SELECT * FROM saved_calculations WHERE profile_id = ? ORDER BY created_at DESC', [profileId]);
  return rows.map(mapSaved);
}

export async function saveCalculation(
  db: SQLiteDatabase,
  profileId: string,
  input: { calculatorSlug: string; label: string; inputs: Record<string, string>; result: Record<string, unknown>; note?: string | null },
): Promise<{ saved: SavedCalculationRow; newlyEarned: AchievementRow[] }> {
  const label = input.label.trim().slice(0, 80);
  if (!label) throw new Error('Escribe una etiqueta para identificar el cálculo.');
  const row: SavedCalculationRow = {
    id: randomId('saved'),
    profile_id: profileId,
    calculator_slug: input.calculatorSlug,
    label,
    inputs: input.inputs,
    result: input.result,
    note: input.note?.trim().slice(0, 300) || null,
    created_at: nowIso(),
  };
  await db.runAsync(
    'INSERT INTO saved_calculations (id, profile_id, calculator_slug, label, inputs, result, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [row.id, profileId, row.calculator_slug, row.label, JSON.stringify(row.inputs), JSON.stringify(row.result), row.note, row.created_at],
  );
  await addXp(db, profileId, 5);
  await touchDailyActivity(db, profileId);
  const { newlyEarned } = await evaluateAchievements(db, profileId);
  return { saved: row, newlyEarned };
}

export async function deleteSavedCalculation(db: SQLiteDatabase, profileId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM saved_calculations WHERE id = ? AND profile_id = ?', [id, profileId]);
}
