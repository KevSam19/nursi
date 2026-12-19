import type { SQLiteDatabase } from 'expo-sqlite';
import { parseJson } from './academy';
import type { AchievementRow } from './achievements';
import { evaluateAchievements } from './achievements';
import { nowIso, randomId } from '@/utils/id';

export interface ReferenceRow {
  id: string;
  citation: string;
  source: string;
  year: number | null;
  url: string | null;
  kind: string;
}

export interface MedicationSummary {
  id: string;
  slug: string;
  generic_name: string;
  pharmacological_group: string;
  presentations: string[];
  routes: string[];
}

export interface ContraindicationRow {
  id: string;
  medication_id: string;
  type: 'absolute' | 'relative' | 'precaution';
  description: string;
  reference_id: string | null;
}

export interface MedicationDetail {
  id: string;
  slug: string;
  generic_name: string;
  brand_names: string[];
  presentations: string[];
  pharmacological_group: string;
  indications: string;
  mechanism: string;
  adverse_reactions: string;
  precautions: string;
  interactions: string;
  nursing_care: string;
  routes: string[];
  adult_dose: string | null;
  reference_ids: string[];
  reviewed_at: string | null;
  contraindications: ContraindicationRow[];
  references: ReferenceRow[];
}

export interface DiseaseSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
}

export interface DiseaseDetail {
  id: string;
  slug: string;
  name: string;
  category: string;
  definition: string;
  causes: string;
  risk_factors: string[];
  signs_symptoms: string[];
  nursing_assessment: string;
  nursing_care: string;
  prevention: string;
  complications: string;
  when_to_refer: string;
  reference_ids: string[];
  reviewed_at: string | null;
  references: ReferenceRow[];
}

export interface ProcedureSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
}

export interface ProcedureDetail {
  id: string;
  slug: string;
  name: string;
  category: string;
  objective: string;
  indications: string[];
  contraindications: string[];
  material: string[];
  preparation: string[];
  steps: string[];
  precautions: string[];
  aftercare: string[];
  reference_ids: string[];
  reviewed_at: string | null;
  references: ReferenceRow[];
}

export interface ScaleSummary {
  id: string;
  slug: string;
  name: string;
  full_name: string;
  purpose: string;
}

export interface ScaleItem {
  key: string;
  label: string;
  options: Array<{ label: string; points: number }>;
}

export interface ScaleBand {
  min: number;
  max: number;
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  recommendation: string;
}

export interface ScaleDetail {
  id: string;
  slug: string;
  name: string;
  full_name: string;
  purpose: string;
  description: string;
  items: ScaleItem[];
  bands: ScaleBand[];
  scoring_note: string;
  calculator_slug: string | null;
  reference_ids: string[];
  reviewed_at: string | null;
  references: ReferenceRow[];
}

export async function getReferencesByIds(db: SQLiteDatabase, ids: string[]): Promise<ReferenceRow[]> {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(', ');
  const rows = await db.getAllAsync<ReferenceRow>(`SELECT * FROM "references" WHERE id IN (${placeholders})`, ids);
  const order = new Map(ids.map((id, index) => [id, index]));
  return rows.sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
}

// ------------------------------ Medicamentos ------------------------------

export async function listMedications(db: SQLiteDatabase): Promise<MedicationSummary[]> {
  const rows = await db.getAllAsync<Omit<MedicationSummary, 'presentations' | 'routes'> & { presentations: string; routes: string }>(
    'SELECT id, slug, generic_name, pharmacological_group, presentations, routes FROM medications ORDER BY generic_name ASC',
  );
  return rows.map((r) => ({ ...r, presentations: parseJson<string[]>(r.presentations, []), routes: parseJson<string[]>(r.routes, []) }));
}

export async function getMedicationDetail(db: SQLiteDatabase, slug: string): Promise<MedicationDetail | null> {
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM medications WHERE slug = ?', [slug]);
  if (!row) return null;
  const refIds = parseJson<string[]>(String(row.reference_ids ?? '[]'), []);
  const medId = String(row.id);
  const contras = await db.getAllAsync<ContraindicationRow>('SELECT * FROM contraindications WHERE medication_id = ? ORDER BY CASE type WHEN \'absolute\' THEN 0 WHEN \'relative\' THEN 1 ELSE 2 END, id', [medId]);
  return {
    id: medId,
    slug: String(row.slug),
    generic_name: String(row.generic_name),
    brand_names: parseJson<string[]>(String(row.brand_names ?? '[]'), []),
    presentations: parseJson<string[]>(String(row.presentations ?? '[]'), []),
    pharmacological_group: String(row.pharmacological_group),
    indications: String(row.indications),
    mechanism: String(row.mechanism),
    adverse_reactions: String(row.adverse_reactions),
    precautions: String(row.precautions),
    interactions: String(row.interactions),
    nursing_care: String(row.nursing_care),
    routes: parseJson<string[]>(String(row.routes ?? '[]'), []),
    adult_dose: row.adult_dose ? String(row.adult_dose) : null,
    reference_ids: refIds,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    contraindications: contras,
    references: await getReferencesByIds(db, refIds),
  };
}

// ------------------------------ Enfermedades ------------------------------

export async function listDiseases(db: SQLiteDatabase): Promise<DiseaseSummary[]> {
  return db.getAllAsync<DiseaseSummary>('SELECT id, slug, name, category FROM diseases ORDER BY name ASC');
}

export async function getDiseaseDetail(db: SQLiteDatabase, slug: string): Promise<DiseaseDetail | null> {
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM diseases WHERE slug = ?', [slug]);
  if (!row) return null;
  const refIds = parseJson<string[]>(String(row.reference_ids ?? '[]'), []);
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category),
    definition: String(row.definition),
    causes: String(row.causes),
    risk_factors: parseJson<string[]>(String(row.risk_factors ?? '[]'), []),
    signs_symptoms: parseJson<string[]>(String(row.signs_symptoms ?? '[]'), []),
    nursing_assessment: String(row.nursing_assessment),
    nursing_care: String(row.nursing_care),
    prevention: String(row.prevention),
    complications: String(row.complications),
    when_to_refer: String(row.when_to_refer),
    reference_ids: refIds,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    references: await getReferencesByIds(db, refIds),
  };
}

// ------------------------------ Procedimientos ------------------------------

export async function listProcedures(db: SQLiteDatabase): Promise<ProcedureSummary[]> {
  return db.getAllAsync<ProcedureSummary>('SELECT id, slug, name, category FROM procedures ORDER BY name ASC');
}

export async function getProcedureDetail(db: SQLiteDatabase, slug: string): Promise<ProcedureDetail | null> {
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM procedures WHERE slug = ?', [slug]);
  if (!row) return null;
  const refIds = parseJson<string[]>(String(row.reference_ids ?? '[]'), []);
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category),
    objective: String(row.objective),
    indications: parseJson<string[]>(String(row.indications ?? '[]'), []),
    contraindications: parseJson<string[]>(String(row.contraindications ?? '[]'), []),
    material: parseJson<string[]>(String(row.material ?? '[]'), []),
    preparation: parseJson<string[]>(String(row.preparation ?? '[]'), []),
    steps: parseJson<string[]>(String(row.steps ?? '[]'), []),
    precautions: parseJson<string[]>(String(row.precautions ?? '[]'), []),
    aftercare: parseJson<string[]>(String(row.aftercare ?? '[]'), []),
    reference_ids: refIds,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    references: await getReferencesByIds(db, refIds),
  };
}

// ------------------------------ Escalas ------------------------------

export async function listScales(db: SQLiteDatabase): Promise<ScaleSummary[]> {
  return db.getAllAsync<ScaleSummary>('SELECT id, slug, name, full_name, purpose FROM clinical_scales ORDER BY name ASC');
}

export async function getScaleDetail(db: SQLiteDatabase, slug: string): Promise<ScaleDetail | null> {
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM clinical_scales WHERE slug = ?', [slug]);
  if (!row) return null;
  const refIds = parseJson<string[]>(String(row.reference_ids ?? '[]'), []);
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    full_name: String(row.full_name),
    purpose: String(row.purpose),
    description: String(row.description),
    items: parseJson<ScaleItem[]>(String(row.items ?? '[]'), []),
    bands: parseJson<ScaleBand[]>(String(row.bands ?? '[]'), []),
    scoring_note: String(row.scoring_note),
    calculator_slug: row.calculator_slug ? String(row.calculator_slug) : null,
    reference_ids: refIds,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    references: await getReferencesByIds(db, refIds),
  };
}

// ------------------------------ Favoritos ------------------------------

export type FavoriteEntityType = 'medication' | 'disease' | 'procedure' | 'scale' | 'lesson' | 'subject' | 'note';

export interface FavoriteItem {
  id: string;
  entity_type: FavoriteEntityType;
  entity_id: string;
  title: string;
  subtitle: string;
  created_at: string;
  href: string | null;
}

export async function isFavorite(db: SQLiteDatabase, profileId: string, entityType: FavoriteEntityType, entityId: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM favorites WHERE profile_id = ? AND entity_type = ? AND entity_id = ?',
    [profileId, entityType, entityId],
  );
  return (row?.n ?? 0) > 0;
}

export async function toggleFavorite(
  db: SQLiteDatabase,
  profileId: string,
  entityType: FavoriteEntityType,
  entityId: string,
): Promise<{ isFavorite: boolean; newlyEarned: AchievementRow[] }> {
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM favorites WHERE profile_id = ? AND entity_type = ? AND entity_id = ?',
    [profileId, entityType, entityId],
  );
  if (existing) {
    await db.runAsync('DELETE FROM favorites WHERE id = ?', [existing.id]);
    return { isFavorite: false, newlyEarned: [] };
  }
  await db.runAsync('INSERT INTO favorites (id, profile_id, entity_type, entity_id, created_at) VALUES (?, ?, ?, ?, ?)', [
    randomId('fav'),
    profileId,
    entityType,
    entityId,
    nowIso(),
  ]);
  const { newlyEarned } = await evaluateAchievements(db, profileId);
  return { isFavorite: true, newlyEarned };
}

async function resolveFavorite(db: SQLiteDatabase, entityType: FavoriteEntityType, entityId: string): Promise<{ title: string; subtitle: string; href: string | null } | null> {
  switch (entityType) {
    case 'medication': {
      const row = await db.getFirstAsync<{ slug: string; generic_name: string; pharmacological_group: string }>('SELECT slug, generic_name, pharmacological_group FROM medications WHERE id = ?', [entityId]);
      return row ? { title: row.generic_name, subtitle: row.pharmacological_group, href: `/biblioteca/medicamento/${row.slug}` } : null;
    }
    case 'disease': {
      const row = await db.getFirstAsync<{ slug: string; name: string; category: string }>('SELECT slug, name, category FROM diseases WHERE id = ?', [entityId]);
      return row ? { title: row.name, subtitle: `Enfermedad · ${row.category}`, href: `/biblioteca/enfermedad/${row.slug}` } : null;
    }
    case 'procedure': {
      const row = await db.getFirstAsync<{ slug: string; name: string; category: string }>('SELECT slug, name, category FROM procedures WHERE id = ?', [entityId]);
      return row ? { title: row.name, subtitle: `Procedimiento · ${row.category}`, href: `/biblioteca/procedimiento/${row.slug}` } : null;
    }
    case 'scale': {
      const row = await db.getFirstAsync<{ slug: string; name: string; full_name: string }>('SELECT slug, name, full_name FROM clinical_scales WHERE id = ?', [entityId]);
      return row ? { title: row.full_name, subtitle: 'Escala clínica', href: `/biblioteca/escala/${row.slug}` } : null;
    }
    case 'lesson': {
      const row = await db.getFirstAsync<{ id: string; title: string; subject_title: string }>(
        'SELECT l.id, l.title, s.title AS subject_title FROM lessons l JOIN subjects s ON s.id = l.subject_id WHERE l.id = ?',
        [entityId],
      );
      return row ? { title: row.title, subtitle: `Lección · ${row.subject_title}`, href: `/leccion/${row.id}` } : null;
    }
    case 'subject': {
      const row = await db.getFirstAsync<{ slug: string; title: string; area: string }>('SELECT slug, title, area FROM subjects WHERE id = ?', [entityId]);
      return row ? { title: row.title, subtitle: `Materia · ${row.area}`, href: `/materia/${row.slug}` } : null;
    }
    case 'note': {
      const row = await db.getFirstAsync<{ id: string; title: string }>('SELECT id, title FROM notes WHERE id = ?', [entityId]);
      return row ? { title: row.title, subtitle: 'Apunte', href: '/apuntes' } : null;
    }
    default:
      return null;
  }
}

export async function listFavorites(db: SQLiteDatabase, profileId: string): Promise<FavoriteItem[]> {
  const rows = await db.getAllAsync<{ id: string; entity_type: FavoriteEntityType; entity_id: string; created_at: string }>(
    'SELECT id, entity_type, entity_id, created_at FROM favorites WHERE profile_id = ? ORDER BY created_at DESC',
    [profileId],
  );
  const items: FavoriteItem[] = [];
  for (const row of rows) {
    const resolved = await resolveFavorite(db, row.entity_type, row.entity_id);
    if (!resolved) continue;
    items.push({ ...row, ...resolved });
  }
  return items;
}
