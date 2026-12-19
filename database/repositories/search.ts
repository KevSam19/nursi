import type { SQLiteDatabase } from 'expo-sqlite';
import { calculators } from '@/modules/calculators';

export type SearchKind = 'subject' | 'lesson' | 'medication' | 'disease' | 'procedure' | 'scale' | 'note' | 'calculator';

export interface SearchResult {
  kind: SearchKind;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  icon: string;
}

const KIND_ORDER: SearchKind[] = ['subject', 'lesson', 'calculator', 'medication', 'disease', 'procedure', 'scale', 'note'];

/** Normaliza para búsquedas sin distinguir mayúsculas ni acentos. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matches(query: string, ...fields: Array<string | null | undefined>): boolean {
  return fields.some((field) => field && normalizeSearchText(field).includes(query));
}

/**
 * Búsqueda global 100 % local (sin servidor): materias, lecciones, calculadoras,
 * biblioteca clínica y apuntes del perfil. Sin distinguir acentos ni mayúsculas.
 */
export async function globalSearch(db: SQLiteDatabase, profileId: string, rawQuery: string, perKind = 5): Promise<SearchResult[]> {
  const q = normalizeSearchText(rawQuery);
  if (q.length < 2) return [];
  const results: SearchResult[] = [];

  const subjects = await db.getAllAsync<{ id: string; slug: string; title: string; area: string; description: string }>(
    'SELECT id, slug, title, area, description FROM subjects ORDER BY order_index ASC',
  );
  let count = 0;
  for (const s of subjects) {
    if (!matches(q, s.title, s.area, s.description)) continue;
    results.push({ kind: 'subject', id: s.id, title: s.title, subtitle: `Materia · ${s.area}`, href: `/materia/${s.slug}`, icon: 'school-outline' });
    if (++count >= perKind) break;
  }

  const lessons = await db.getAllAsync<{ id: string; slug: string; title: string; intro: string; subject_id: string; subject_title: string }>(
    `SELECT l.id, l.slug, l.title, l.intro, l.subject_id, s.title AS subject_title
     FROM lessons l JOIN subjects s ON s.id = l.subject_id ORDER BY s.order_index ASC, l.order_index ASC`,
  );
  count = 0;
  for (const l of lessons) {
    if (!matches(q, l.title, l.intro, l.subject_title)) continue;
    results.push({ kind: 'lesson', id: l.id, title: l.title, subtitle: `Lección · ${l.subject_title}`, href: `/leccion/${l.id}`, icon: 'document-text-outline' });
    if (++count >= perKind) break;
  }

  count = 0;
  for (const calc of calculators) {
    if (!matches(q, calc.name, calc.short, calc.formula, calc.category)) continue;
    results.push({ kind: 'calculator', id: calc.slug, title: calc.name, subtitle: `Calculadora · ${calc.short}`, href: `/calculadora/${calc.slug}`, icon: 'calculator-outline' });
    if (++count >= perKind) break;
  }

  const meds = await db.getAllAsync<{ id: string; slug: string; generic_name: string; pharmacological_group: string; brand_names: string; indications: string }>(
    'SELECT id, slug, generic_name, pharmacological_group, brand_names, indications FROM medications ORDER BY generic_name ASC',
  );
  count = 0;
  for (const m of meds) {
    if (!matches(q, m.generic_name, m.pharmacological_group, m.brand_names, m.indications)) continue;
    results.push({ kind: 'medication', id: m.id, title: m.generic_name, subtitle: `Medicamento · ${m.pharmacological_group}`, href: `/biblioteca/medicamento/${m.slug}`, icon: 'medkit-outline' });
    if (++count >= perKind) break;
  }

  const diseases = await db.getAllAsync<{ id: string; slug: string; name: string; category: string; definition: string }>(
    'SELECT id, slug, name, category, definition FROM diseases ORDER BY name ASC',
  );
  count = 0;
  for (const d of diseases) {
    if (!matches(q, d.name, d.category, d.definition)) continue;
    results.push({ kind: 'disease', id: d.id, title: d.name, subtitle: `Enfermedad · ${d.category}`, href: `/biblioteca/enfermedad/${d.slug}`, icon: 'pulse-outline' });
    if (++count >= perKind) break;
  }

  const procedures = await db.getAllAsync<{ id: string; slug: string; name: string; category: string; objective: string }>(
    'SELECT id, slug, name, category, objective FROM procedures ORDER BY name ASC',
  );
  count = 0;
  for (const p of procedures) {
    if (!matches(q, p.name, p.category, p.objective)) continue;
    results.push({ kind: 'procedure', id: p.id, title: p.name, subtitle: `Procedimiento · ${p.category}`, href: `/biblioteca/procedimiento/${p.slug}`, icon: 'hand-left-outline' });
    if (++count >= perKind) break;
  }

  const scales = await db.getAllAsync<{ id: string; slug: string; name: string; full_name: string; purpose: string }>(
    'SELECT id, slug, name, full_name, purpose FROM clinical_scales ORDER BY name ASC',
  );
  count = 0;
  for (const sc of scales) {
    if (!matches(q, sc.name, sc.full_name, sc.purpose)) continue;
    results.push({ kind: 'scale', id: sc.id, title: sc.full_name, subtitle: 'Escala clínica', href: `/biblioteca/escala/${sc.slug}`, icon: 'stats-chart-outline' });
    if (++count >= perKind) break;
  }

  const notes = await db.getAllAsync<{ id: string; title: string; body: string; tags: string }>(
    'SELECT id, title, body, tags FROM notes WHERE profile_id = ? ORDER BY updated_at DESC',
    [profileId],
  );
  count = 0;
  for (const n of notes) {
    if (!matches(q, n.title, n.body, n.tags)) continue;
    results.push({ kind: 'note', id: n.id, title: n.title, subtitle: 'Apunte propio', href: `/apuntes?noteId=${n.id}`, icon: 'create-outline' });
    if (++count >= perKind) break;
  }

  return results.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

export const SEARCH_HINTS: Array<{ label: string; query: string }> = [
  { label: 'Goteo', query: 'goteo' },
  { label: 'Glasgow', query: 'glasgow' },
  { label: 'Insulina', query: 'insulina' },
  { label: 'Paro cardíaco', query: 'paro cardiaco' },
  { label: 'Venopunción', query: 'venopuncion' },
];
