import type { SQLiteDatabase } from 'expo-sqlite';
import type { AchievementRow } from './achievements';
import { evaluateAchievements } from './achievements';
import { parseJson } from './academy';
import { addXp, touchDailyActivity } from './profile';
import { nowIso, randomId, todayKey } from '@/utils/id';

// ------------------------------- Apuntes -------------------------------

export interface NoteRow {
  id: string;
  profile_id: string;
  title: string;
  body: string;
  subject_id: string | null;
  lesson_id: string | null;
  tags: string[];
  pinned: boolean;
  created_at: string;
  updated_at: string;
  subject_title?: string | null;
  lesson_title?: string | null;
}

type RawNote = Omit<NoteRow, 'tags' | 'pinned'> & { tags: string | number; pinned: number };

function mapNote(row: RawNote): NoteRow {
  return {
    ...row,
    tags: parseJson<string[]>(typeof row.tags === 'string' ? row.tags : '[]', []),
    pinned: row.pinned === 1,
  };
}

export async function listNotes(
  db: SQLiteDatabase,
  profileId: string,
  filter: { query?: string; subjectId?: string } = {},
): Promise<NoteRow[]> {
  const where = ['n.profile_id = ?'];
  const params: string[] = [profileId];
  if (filter.subjectId) {
    where.push('n.subject_id = ?');
    params.push(filter.subjectId);
  }
  if (filter.query?.trim()) {
    const like = `%${filter.query.trim().replace(/[%_]/g, '')}%`;
    where.push('(n.title LIKE ? OR n.body LIKE ? OR n.tags LIKE ?)');
    params.push(like, like, like);
  }
  const rows = await db.getAllAsync<RawNote>(
    `SELECT n.*, s.title AS subject_title, l.title AS lesson_title
     FROM notes n LEFT JOIN subjects s ON s.id = n.subject_id LEFT JOIN lessons l ON l.id = n.lesson_id
     WHERE ${where.join(' AND ')} ORDER BY n.pinned DESC, n.updated_at DESC`,
    params,
  );
  return rows.map(mapNote);
}

export async function getNote(db: SQLiteDatabase, profileId: string, id: string): Promise<NoteRow | null> {
  const row = await db.getFirstAsync<RawNote>(
    `SELECT n.*, s.title AS subject_title, l.title AS lesson_title
     FROM notes n LEFT JOIN subjects s ON s.id = n.subject_id LEFT JOIN lessons l ON l.id = n.lesson_id
     WHERE n.id = ? AND n.profile_id = ?`,
    [id, profileId],
  );
  return row ? mapNote(row) : null;
}

export async function createNote(
  db: SQLiteDatabase,
  profileId: string,
  input: { title: string; body?: string; subjectId?: string | null; lessonId?: string | null; tags?: string[]; pinned?: boolean },
): Promise<{ note: NoteRow; newlyEarned: AchievementRow[] }> {
  const title = input.title.trim().slice(0, 120);
  if (!title) throw new Error('El apunte necesita un título.');
  const now = nowIso();
  const note: NoteRow = {
    id: randomId('note'),
    profile_id: profileId,
    title,
    body: (input.body ?? '').slice(0, 20_000),
    subject_id: input.subjectId ?? null,
    lesson_id: input.lessonId ?? null,
    tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean).slice(0, 8),
    pinned: input.pinned === true,
    created_at: now,
    updated_at: now,
  };
  await db.runAsync(
    'INSERT INTO notes (id, profile_id, title, body, subject_id, lesson_id, tags, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [note.id, profileId, note.title, note.body, note.subject_id, note.lesson_id, JSON.stringify(note.tags), note.pinned ? 1 : 0, now, now],
  );
  await addXp(db, profileId, 5);
  await touchDailyActivity(db, profileId);
  const { newlyEarned } = await evaluateAchievements(db, profileId);
  return { note, newlyEarned };
}

export async function updateNote(
  db: SQLiteDatabase,
  profileId: string,
  id: string,
  patch: { title?: string; body?: string; subjectId?: string | null; lessonId?: string | null; tags?: string[]; pinned?: boolean },
): Promise<void> {
  const current = await getNote(db, profileId, id);
  if (!current) throw new Error('Apunte no encontrado.');
  const title = patch.title !== undefined ? patch.title.trim().slice(0, 120) : current.title;
  if (!title) throw new Error('El apunte necesita un título.');
  const body = patch.body !== undefined ? patch.body.slice(0, 20_000) : current.body;
  const subjectId = patch.subjectId !== undefined ? patch.subjectId : current.subject_id;
  const lessonId = patch.lessonId !== undefined ? patch.lessonId : current.lesson_id;
  const tags = patch.tags !== undefined ? patch.tags.map((t) => t.trim()).filter(Boolean).slice(0, 8) : current.tags;
  const pinned = patch.pinned !== undefined ? patch.pinned : current.pinned;
  await db.runAsync(
    'UPDATE notes SET title = ?, body = ?, subject_id = ?, lesson_id = ?, tags = ?, pinned = ?, updated_at = ? WHERE id = ? AND profile_id = ?',
    [title, body, subjectId, lessonId, JSON.stringify(tags), pinned ? 1 : 0, nowIso(), id, profileId],
  );
}

export async function deleteNote(db: SQLiteDatabase, profileId: string, id: string): Promise<void> {
  await db.runAsync("DELETE FROM favorites WHERE profile_id = ? AND entity_type = 'note' AND entity_id = ?", [profileId, id]);
  await db.runAsync('DELETE FROM notes WHERE id = ? AND profile_id = ?', [id, profileId]);
}

// --------------------------- Prácticas / procedimientos ---------------------------

export interface PracticeLogRow {
  id: string;
  profile_id: string;
  title: string;
  kind: 'practice' | 'procedure';
  procedure_id: string | null;
  subject_id: string | null;
  performed_at: string;
  hours: number;
  setting: string;
  reflection: string;
  created_at: string;
  procedure_name?: string | null;
  subject_title?: string | null;
}

export async function listPracticeLogs(db: SQLiteDatabase, profileId: string): Promise<PracticeLogRow[]> {
  return db.getAllAsync<PracticeLogRow>(
    `SELECT p.*, pr.name AS procedure_name, s.title AS subject_title
     FROM practice_logs p LEFT JOIN procedures pr ON pr.id = p.procedure_id LEFT JOIN subjects s ON s.id = p.subject_id
     WHERE p.profile_id = ? ORDER BY p.performed_at DESC, p.created_at DESC`,
    [profileId],
  );
}

export async function createPracticeLog(
  db: SQLiteDatabase,
  profileId: string,
  input: { title: string; kind: 'practice' | 'procedure'; procedureId?: string | null; subjectId?: string | null; performedAt: string; hours: number; setting?: string; reflection?: string },
): Promise<{ log: PracticeLogRow; newlyEarned: AchievementRow[] }> {
  const title = input.title.trim().slice(0, 120);
  if (!title) throw new Error('Escribe un título para el registro.');
  if (!Number.isFinite(input.hours) || input.hours <= 0 || input.hours > 24) throw new Error('Las horas deben ser mayores a 0 y hasta 24.');
  const row: PracticeLogRow = {
    id: randomId('prac'),
    profile_id: profileId,
    title,
    kind: input.kind,
    procedure_id: input.kind === 'procedure' ? input.procedureId ?? null : null,
    subject_id: input.subjectId ?? null,
    performed_at: input.performedAt,
    hours: Math.round(input.hours * 100) / 100,
    setting: (input.setting ?? '').trim().slice(0, 120),
    reflection: (input.reflection ?? '').trim().slice(0, 2000),
    created_at: nowIso(),
  };
  await db.runAsync(
    'INSERT INTO practice_logs (id, profile_id, title, kind, procedure_id, subject_id, performed_at, hours, setting, reflection, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [row.id, profileId, row.title, row.kind, row.procedure_id, row.subject_id, row.performed_at, row.hours, row.setting, row.reflection, row.created_at],
  );
  await addXp(db, profileId, 20);
  await touchDailyActivity(db, profileId);
  const { newlyEarned } = await evaluateAchievements(db, profileId);
  return { log: row, newlyEarned };
}

export async function deletePracticeLog(db: SQLiteDatabase, profileId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM practice_logs WHERE id = ? AND profile_id = ?', [id, profileId]);
}

export async function getPracticeSummary(db: SQLiteDatabase, profileId: string): Promise<{ totalHours: number; totalLogs: number; procedures: number; last30Hours: number }> {
  const totals = await db.getFirstAsync<{ total_hours: number; total_logs: number; procedures: number }>(
    `SELECT COALESCE(SUM(hours), 0) AS total_hours, COUNT(*) AS total_logs, COALESCE(SUM(CASE WHEN kind = 'procedure' THEN 1 ELSE 0 END), 0) AS procedures
     FROM practice_logs WHERE profile_id = ?`,
    [profileId],
  );
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const recent = await db.getFirstAsync<{ hours: number }>('SELECT COALESCE(SUM(hours), 0) AS hours FROM practice_logs WHERE profile_id = ? AND performed_at >= ?', [profileId, since]);
  return { totalHours: totals?.total_hours ?? 0, totalLogs: totals?.total_logs ?? 0, procedures: totals?.procedures ?? 0, last30Hours: recent?.hours ?? 0 };
}

// ------------------------------- Tareas -------------------------------

export type TaskStatus = 'pending' | 'in_progress' | 'done';

export interface TaskRow {
  id: string;
  profile_id: string;
  title: string;
  description: string;
  due_at: string | null;
  subject_id: string | null;
  priority: number;
  status: TaskStatus;
  xp_reward: number;
  completed_at: string | null;
  created_at: string;
  subject_title?: string | null;
}

export async function listTasks(db: SQLiteDatabase, profileId: string): Promise<TaskRow[]> {
  return db.getAllAsync<TaskRow>(
    `SELECT t.*, s.title AS subject_title FROM tasks t LEFT JOIN subjects s ON s.id = t.subject_id
     WHERE t.profile_id = ? ORDER BY CASE t.status WHEN 'in_progress' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, t.priority DESC, COALESCE(t.due_at, '9999') ASC, t.created_at DESC`,
    [profileId],
  );
}

export async function createTask(
  db: SQLiteDatabase,
  profileId: string,
  input: { title: string; description?: string; dueAt?: string | null; subjectId?: string | null; priority?: number },
): Promise<TaskRow> {
  const title = input.title.trim().slice(0, 120);
  if (!title) throw new Error('La tarea necesita un título.');
  const row: TaskRow = {
    id: randomId('task'),
    profile_id: profileId,
    title,
    description: (input.description ?? '').trim().slice(0, 1000),
    due_at: input.dueAt ?? null,
    subject_id: input.subjectId ?? null,
    priority: Math.min(3, Math.max(1, Math.round(input.priority ?? 2))),
    status: 'pending',
    xp_reward: 10,
    completed_at: null,
    created_at: nowIso(),
  };
  await db.runAsync(
    'INSERT INTO tasks (id, profile_id, title, description, due_at, subject_id, priority, status, xp_reward, completed_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [row.id, profileId, row.title, row.description, row.due_at, row.subject_id, row.priority, row.status, row.xp_reward, row.completed_at, row.created_at],
  );
  return row;
}

/** Cambia el estado. Al pasar a "done" por primera vez otorga el XP de la tarea. */
export async function updateTaskStatus(
  db: SQLiteDatabase,
  profileId: string,
  id: string,
  status: TaskStatus,
): Promise<{ xpAwarded: number }> {
  const current = await db.getFirstAsync<TaskRow>('SELECT * FROM tasks WHERE id = ? AND profile_id = ?', [id, profileId]);
  if (!current) throw new Error('Tarea no encontrada.');
  if (current.status === status) return { xpAwarded: 0 };
  const now = nowIso();
  let xpAwarded = 0;
  if (status === 'done') {
    // completed_at guarda la primera vez que se completó: reabrir y volver a
    // cerrar no vuelve a otorgar XP (evita farmear recompensas).
    if (current.completed_at === null) {
      xpAwarded = current.xp_reward;
      await addXp(db, profileId, xpAwarded);
    }
    await db.runAsync('UPDATE tasks SET status = ?, completed_at = COALESCE(completed_at, ?) WHERE id = ? AND profile_id = ?', [status, now, id, profileId]);
    if (xpAwarded > 0) await touchDailyActivity(db, profileId);
  } else {
    await db.runAsync('UPDATE tasks SET status = ? WHERE id = ? AND profile_id = ?', [status, id, profileId]);
  }
  return { xpAwarded };
}

export async function updateTask(
  db: SQLiteDatabase,
  profileId: string,
  id: string,
  patch: { title?: string; description?: string; dueAt?: string | null; subjectId?: string | null; priority?: number },
): Promise<void> {
  const current = await db.getFirstAsync<TaskRow>('SELECT * FROM tasks WHERE id = ? AND profile_id = ?', [id, profileId]);
  if (!current) throw new Error('Tarea no encontrada.');
  const title = patch.title !== undefined ? patch.title.trim().slice(0, 120) : current.title;
  if (!title) throw new Error('La tarea necesita un título.');
  const description = patch.description !== undefined ? patch.description.trim().slice(0, 1000) : current.description;
  const dueAt = patch.dueAt !== undefined ? patch.dueAt : current.due_at;
  const subjectId = patch.subjectId !== undefined ? patch.subjectId : current.subject_id;
  const priority = patch.priority !== undefined ? Math.min(3, Math.max(1, Math.round(patch.priority))) : current.priority;
  await db.runAsync('UPDATE tasks SET title = ?, description = ?, due_at = ?, subject_id = ?, priority = ? WHERE id = ? AND profile_id = ?', [title, description, dueAt, subjectId, priority, id, profileId]);
}

export async function deleteTask(db: SQLiteDatabase, profileId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM tasks WHERE id = ? AND profile_id = ?', [id, profileId]);
}

// ---------------------------- Actividad semanal ----------------------------

export interface DayActivity {
  day: string;
  label: string;
  lessons: number;
  cards: number;
  practiceHours: number;
  attempts: number;
  active: boolean;
}

/** Últimos 7 días (incluye hoy) con la actividad registrada en el dispositivo. */
export async function getWeeklyActivity(db: SQLiteDatabase, profileId: string): Promise<DayActivity[]> {
  const labels = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  const days: DayActivity[] = [];
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const startIso = start.toISOString();
  const progress = await db.getAllAsync<{ completed_at: string }>("SELECT completed_at FROM study_progress WHERE profile_id = ? AND status = 'completed' AND completed_at IS NOT NULL AND completed_at >= ?", [profileId, startIso]);
  const cards = await db.getAllAsync<{ last_reviewed_at: string }>('SELECT last_reviewed_at FROM flashcard_progress WHERE profile_id = ? AND last_reviewed_at IS NOT NULL AND last_reviewed_at >= ?', [profileId, startIso]);
  const practice = await db.getAllAsync<{ performed_at: string; hours: number }>('SELECT performed_at, hours FROM practice_logs WHERE profile_id = ? AND performed_at >= ?', [profileId, startIso]);
  const attempts = await db.getAllAsync<{ finished_at: string }>('SELECT finished_at FROM quiz_attempts WHERE profile_id = ? AND finished_at IS NOT NULL AND finished_at >= ?', [profileId, startIso]);
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
    const key = todayKey(date);
    days.push({
      day: key,
      label: labels[date.getDay()] ?? '',
      lessons: progress.filter((p) => todayKey(new Date(p.completed_at)) === key).length,
      cards: cards.filter((c) => todayKey(new Date(c.last_reviewed_at)) === key).length,
      practiceHours: practice.filter((p) => todayKey(new Date(p.performed_at)) === key).reduce((sum, p) => sum + p.hours, 0),
      attempts: attempts.filter((a) => todayKey(new Date(a.finished_at)) === key).length,
      active: false,
    });
  }
  for (const day of days) day.active = day.lessons + day.cards + day.attempts > 0 || day.practiceHours > 0;
  return days;
}

export type SpaceOverview = {
  notes: number;
  favorites: number;
  tasksPending: number;
  practiceHours: number;
  practiceLogs: number;
  achievementsEarned: number;
  achievementsTotal: number;
};

/** Resumen para "Mi espacio". */
export async function getSpaceOverview(db: SQLiteDatabase, profileId: string): Promise<SpaceOverview> {
  const notes = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM notes WHERE profile_id = ?', [profileId]);
  const favorites = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM favorites WHERE profile_id = ?', [profileId]);
  const tasks = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM tasks WHERE profile_id = ? AND status != 'done'", [profileId]);
  const practice = await getPracticeSummary(db, profileId);
  const ach = await db.getFirstAsync<{ earned: number; total: number }>(
    'SELECT (SELECT COUNT(*) FROM earned_achievements WHERE profile_id = ?) AS earned, (SELECT COUNT(*) FROM achievements) AS total',
    [profileId],
  );
  return {
    notes: notes?.n ?? 0,
    favorites: favorites?.n ?? 0,
    tasksPending: tasks?.n ?? 0,
    practiceHours: practice.totalHours,
    practiceLogs: practice.totalLogs,
    achievementsEarned: ach?.earned ?? 0,
    achievementsTotal: ach?.total ?? 0,
  };
}
