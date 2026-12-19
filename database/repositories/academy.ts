import type { SQLiteDatabase } from 'expo-sqlite';
import type { ContentBlock, KeyConcept } from '@/content/types';
import type { AchievementRow } from './achievements';
import { evaluateAchievements } from './achievements';
import { addXp, touchDailyActivity } from './profile';
import { nowIso, randomId } from '@/utils/id';

export interface SubjectRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  area: string;
  icon: string;
  color: string;
  order_index: number;
}

export interface SubjectSummary extends SubjectRow {
  lesson_count: number;
  completed_count: number;
  progress_percent: number;
}

export interface LessonRow {
  id: string;
  subject_id: string;
  slug: string;
  title: string;
  intro: string;
  objectives: string;
  content: string;
  key_concepts: string;
  example: string;
  estimated_minutes: number;
  order_index: number;
  reviewed_at: string | null;
}

export interface QuestionRow {
  id: string;
  subject_id: string;
  lesson_id: string | null;
  topic_id: string | null;
  prompt: string;
  type: 'mcq' | 'true_false';
  options: string[];
  correct_index: number;
  explanation: string;
  difficulty: number;
}

type QuestionDbRow = Omit<QuestionRow, 'options'> & { options: string };

export interface QuizRow {
  id: string;
  subject_id: string;
  lesson_id: string | null;
  title: string;
  description: string;
  question_count: number;
  pass_score: number;
}

export interface StudyProgressRow {
  profile_id: string;
  lesson_id: string;
  status: 'not_started' | 'in_progress' | 'completed';
  progress: number;
  last_block: number;
  updated_at: string;
  completed_at: string | null;
}

export interface QuizAttemptRow {
  id: string;
  profile_id: string;
  quiz_id: string;
  started_at: string;
  finished_at: string | null;
  score: number | null;
  total: number;
  correct: number;
  answers: string;
  weak_topics: string;
  duration_sec: number | null;
}

export interface FlashcardRow {
  id: string;
  subject_id: string;
  lesson_id: string | null;
  front: string;
  back: string;
  hint: string | null;
  order_index: number;
}

export interface FlashcardWithProgress extends FlashcardRow {
  ease: number | null;
  interval_days: number | null;
  due_at: string | null;
  reviews: number;
  last_grade: number | null;
}

export function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function parseLessonContent(lesson: LessonRow): ContentBlock[] {
  return parseJson<ContentBlock[]>(lesson.content, []);
}
export function parseObjectives(lesson: LessonRow): string[] {
  return parseJson<string[]>(lesson.objectives, []);
}
export function parseKeyConcepts(lesson: LessonRow): KeyConcept[] {
  return parseJson<KeyConcept[]>(lesson.key_concepts, []);
}

export async function listSubjects(db: SQLiteDatabase, profileId: string): Promise<SubjectSummary[]> {
  const rows = await db.getAllAsync<Omit<SubjectSummary, 'progress_percent'> & { lesson_count: number; completed_count: number }>(
    `SELECT s.*,
       (SELECT COUNT(*) FROM lessons l WHERE l.subject_id = s.id) AS lesson_count,
       (SELECT COUNT(*) FROM lessons l JOIN study_progress sp ON sp.lesson_id = l.id AND sp.profile_id = ? AND sp.status = 'completed' WHERE l.subject_id = s.id) AS completed_count
     FROM subjects s ORDER BY s.order_index ASC, s.title ASC`,
    [profileId],
  );
  return rows.map((row) => ({
    ...row,
    progress_percent: row.lesson_count > 0 ? Math.round((row.completed_count / row.lesson_count) * 100) : 0,
  }));
}

export async function getSubjectBySlug(db: SQLiteDatabase, slug: string): Promise<SubjectRow | null> {
  return db.getFirstAsync<SubjectRow>('SELECT * FROM subjects WHERE slug = ?', [slug]);
}

export async function listLessonsForSubject(db: SQLiteDatabase, subjectId: string): Promise<LessonRow[]> {
  return db.getAllAsync<LessonRow>('SELECT * FROM lessons WHERE subject_id = ? ORDER BY order_index ASC', [subjectId]);
}

export async function getSubjectDetail(
  db: SQLiteDatabase,
  slug: string,
  profileId: string,
): Promise<{ subject: SubjectRow; lessons: Array<LessonRow & { status: string; progress: number; quiz_id: string | null; question_count: number }>; quiz: QuizRow | null } | null> {
  const subject = await getSubjectBySlug(db, slug);
  if (!subject) return null;
  const lessons = await db.getAllAsync<LessonRow & { status: string | null; progress: number | null; quiz_id: string | null; question_count: number }>(
    `SELECT l.*, sp.status AS status, sp.progress AS progress,
       (SELECT q.id FROM quizzes q WHERE q.lesson_id = l.id LIMIT 1) AS quiz_id,
       (SELECT COUNT(*) FROM questions qq WHERE qq.lesson_id = l.id) AS question_count
     FROM lessons l
     LEFT JOIN study_progress sp ON sp.lesson_id = l.id AND sp.profile_id = ?
     WHERE l.subject_id = ? ORDER BY l.order_index ASC`,
    [profileId, subject.id],
  );
  const quizRow = await db.getFirstAsync<QuizRow>('SELECT * FROM quizzes WHERE subject_id = ? AND lesson_id IS NULL LIMIT 1', [subject.id]);
  let quiz: QuizRow | null = quizRow;
  if (quizRow) {
    const questionCount = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM questions WHERE subject_id = ?', [subject.id]);
    quiz = { ...quizRow, question_count: questionCount?.n ?? quizRow.question_count };
  }
  return {
    subject,
    lessons: lessons.map((l) => ({ ...l, status: l.status ?? 'not_started', progress: l.progress ?? 0 })),
    quiz,
  };
}

export async function getLessonDetail(
  db: SQLiteDatabase,
  lessonId: string,
  profileId: string,
): Promise<{
  lesson: LessonRow;
  subject: SubjectRow;
  progress: StudyProgressRow | null;
  quiz: QuizRow | null;
  cards: FlashcardWithProgress[];
  attempts: number;
  bestScore: number | null;
} | null> {
  const lesson = await db.getFirstAsync<LessonRow>('SELECT * FROM lessons WHERE id = ?', [lessonId]);
  if (!lesson) return null;
  const subject = await db.getFirstAsync<SubjectRow>('SELECT * FROM subjects WHERE id = ?', [lesson.subject_id]);
  if (!subject) return null;
  const progress = await db.getFirstAsync<StudyProgressRow>('SELECT * FROM study_progress WHERE profile_id = ? AND lesson_id = ?', [profileId, lessonId]);
  const quiz = await db.getFirstAsync<QuizRow>('SELECT * FROM quizzes WHERE lesson_id = ? LIMIT 1', [lessonId]);
  const cards = await listFlashcards(db, profileId, { lessonId });
  const attemptsRow = quiz
    ? await db.getFirstAsync<{ n: number; best: number | null }>(
        'SELECT COUNT(*) AS n, MAX(score) AS best FROM quiz_attempts WHERE profile_id = ? AND quiz_id = ? AND finished_at IS NOT NULL',
        [profileId, quiz.id],
      )
    : null;
  return { lesson, subject, progress, quiz, cards, attempts: attemptsRow?.n ?? 0, bestScore: attemptsRow?.best ?? null };
}

/**
 * Guarda el avance de una lección. Al llegar a 100 por primera vez otorga XP
 * y registra la actividad diaria (racha). Devuelve el XP otorgado.
 */
export async function saveLessonProgress(
  db: SQLiteDatabase,
  profileId: string,
  lessonId: string,
  progressPercent: number,
  lastBlock = 0,
): Promise<{ progress: StudyProgressRow; completedNow: boolean; xpAwarded: number; newlyEarned: AchievementRow[] }> {
  const progress = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const previous = await db.getFirstAsync<StudyProgressRow>('SELECT * FROM study_progress WHERE profile_id = ? AND lesson_id = ?', [profileId, lessonId]);
  const alreadyCompleted = previous?.status === 'completed';
  const completedNow = progress >= 100 && !alreadyCompleted;
  const status: StudyProgressRow['status'] = progress >= 100 || alreadyCompleted ? 'completed' : 'in_progress';
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO study_progress (profile_id, lesson_id, status, progress, last_block, updated_at, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(profile_id, lesson_id) DO UPDATE SET
       status = excluded.status,
       progress = MAX(study_progress.progress, excluded.progress),
       last_block = excluded.last_block,
       updated_at = excluded.updated_at,
       completed_at = COALESCE(study_progress.completed_at, excluded.completed_at)`,
    [profileId, lessonId, status, progress, lastBlock, now, completedNow || (progress >= 100 && !previous?.completed_at) ? now : null],
  );
  let xpAwarded = 0;
  if (completedNow || (progress >= 100 && !previous)) {
    xpAwarded += 30;
    await addXp(db, profileId, 30);
  }
  await touchDailyActivity(db, profileId);
  const { newlyEarned } = await evaluateAchievements(db, profileId);
  const updated = await db.getFirstAsync<StudyProgressRow>('SELECT * FROM study_progress WHERE profile_id = ? AND lesson_id = ?', [profileId, lessonId]);
  return {
    progress:
      updated ?? { profile_id: profileId, lesson_id: lessonId, status, progress, last_block: lastBlock, updated_at: now, completed_at: completedNow ? now : null },
    completedNow,
    xpAwarded,
    newlyEarned,
  };
}

export async function getQuiz(db: SQLiteDatabase, quizId: string): Promise<QuizRow | null> {
  return db.getFirstAsync<QuizRow>('SELECT * FROM quizzes WHERE id = ?', [quizId]);
}

export async function getQuizBundle(
  db: SQLiteDatabase,
  quizId: string,
  profileId: string,
): Promise<{ quiz: QuizRow; subject: SubjectRow | null; lesson: LessonRow | null; questions: QuestionRow[]; attempts: number; bestScore: number | null } | null> {
  const quiz = await getQuiz(db, quizId);
  if (!quiz) return null;
  const subject = await db.getFirstAsync<SubjectRow>('SELECT * FROM subjects WHERE id = ?', [quiz.subject_id]);
  const lesson = quiz.lesson_id ? await db.getFirstAsync<LessonRow>('SELECT * FROM lessons WHERE id = ?', [quiz.lesson_id]) : null;
  const rawQuestions = quiz.lesson_id
    ? await db.getAllAsync<QuestionDbRow>('SELECT * FROM questions WHERE lesson_id = ? ORDER BY id ASC', [quiz.lesson_id])
    : await db.getAllAsync<QuestionDbRow>('SELECT * FROM questions WHERE subject_id = ? ORDER BY RANDOM() LIMIT ?', [quiz.subject_id, quiz.question_count]);
  const agg = await db.getFirstAsync<{ n: number; best: number | null }>(
    'SELECT COUNT(*) AS n, MAX(score) AS best FROM quiz_attempts WHERE profile_id = ? AND quiz_id = ? AND finished_at IS NOT NULL',
    [profileId, quizId],
  );
  return {
    quiz,
    subject,
    lesson,
    questions: rawQuestions.map((q) => ({ ...q, options: parseJson<string[]>(q.options, []) })),
    attempts: agg?.n ?? 0,
    bestScore: agg?.best ?? null,
  };
}

export type QuizAnswerInput = { questionId: string; selectedIndex: number };

export type QuizQuestionResult = {
  question: QuestionRow;
  selectedIndex: number;
  correct: boolean;
};

export type QuizSubmission = {
  attemptId: string;
  score: number;
  total: number;
  correct: number;
  passed: boolean;
  passScore: number;
  results: QuizQuestionResult[];
  weakTopics: Array<{ topicId: string | null; name: string; wrong: number }>;
  xpAwarded: number;
  newlyEarned: AchievementRow[];
};

/**
 * Califica un intento de examen, guarda el resultado y los temas a reforzar,
 * y otorga XP según el desempeño. Un intento requiere al menos una respuesta.
 */
export async function submitQuizAttempt(
  db: SQLiteDatabase,
  profileId: string,
  quizId: string,
  answers: QuizAnswerInput[],
  durationSec: number,
): Promise<QuizSubmission> {
  const bundle = await getQuizBundle(db, quizId, profileId);
  if (!bundle) throw new Error('Examen no encontrado.');
  const { quiz, questions } = bundle;
  if (questions.length === 0) throw new Error('Este examen aún no tiene preguntas.');
  const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedIndex]));
  const results: QuizQuestionResult[] = questions.map((question) => {
    const selectedIndex = answerMap.get(question.id) ?? -1;
    return { question, selectedIndex, correct: selectedIndex === question.correct_index };
  });
  const correct = results.filter((r) => r.correct).length;
  const total = results.length;
  const score = total > 0 ? Math.round((correct / total) * 100) : 0;
  const passed = score >= quiz.pass_score;

  const wrongByTopic = new Map<string, number>();
  for (const result of results) {
    if (result.correct) continue;
    const key = result.question.topic_id ?? 'general';
    wrongByTopic.set(key, (wrongByTopic.get(key) ?? 0) + 1);
  }
  const weakTopics: QuizSubmission['weakTopics'] = [];
  for (const [topicKey, wrong] of wrongByTopic.entries()) {
    let name = 'Conceptos generales';
    if (topicKey !== 'general') {
      const topic = await db.getFirstAsync<{ name: string }>('SELECT name FROM topics WHERE id = ?', [topicKey]);
      name = topic?.name ?? 'Tema';
    }
    weakTopics.push({ topicId: topicKey === 'general' ? null : topicKey, name, wrong });
  }
  weakTopics.sort((a, b) => b.wrong - a.wrong);

  const attemptId = randomId('attempt');
  const now = nowIso();
  const storedAnswers = results.map((r) => ({ questionId: r.question.id, selectedIndex: r.selectedIndex, correct: r.correct }));
  await db.runAsync(
    `INSERT INTO quiz_attempts (id, profile_id, quiz_id, started_at, finished_at, score, total, correct, answers, weak_topics, duration_sec)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [attemptId, profileId, quizId, now, now, score, total, correct, JSON.stringify(storedAnswers), JSON.stringify(weakTopics), Math.max(0, Math.round(durationSec))],
  );
  const xpAwarded = 10 + correct * 5 + (passed ? 25 : 0);
  await addXp(db, profileId, xpAwarded);
  await touchDailyActivity(db, profileId);
  const { newlyEarned } = await evaluateAchievements(db, profileId);
  return { attemptId, score, total, correct, passed, passScore: quiz.pass_score, results, weakTopics, xpAwarded, newlyEarned };
}

export async function listQuizAttempts(db: SQLiteDatabase, profileId: string, limit = 20): Promise<Array<QuizAttemptRow & { quiz_title: string; subject_title: string }>> {
  return db.getAllAsync<QuizAttemptRow & { quiz_title: string; subject_title: string }>(
    `SELECT a.*, q.title AS quiz_title, s.title AS subject_title
     FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id JOIN subjects s ON s.id = q.subject_id
     WHERE a.profile_id = ? AND a.finished_at IS NOT NULL
     ORDER BY a.finished_at DESC LIMIT ?`,
    [profileId, limit],
  );
}

export async function getContinueLearning(
  db: SQLiteDatabase,
  profileId: string,
): Promise<{ lesson_id: string; lesson_title: string; lesson_slug: string; lesson_intro: string; progress: number; status: string; subject_slug: string; subject_title: string; subject_color: string; updated_at: string } | null> {
  return db.getFirstAsync(
    `SELECT sp.lesson_id, l.title AS lesson_title, l.slug AS lesson_slug, l.intro AS lesson_intro, sp.progress, sp.status,
            s.slug AS subject_slug, s.title AS subject_title, s.color AS subject_color, sp.updated_at
     FROM study_progress sp JOIN lessons l ON l.id = sp.lesson_id JOIN subjects s ON s.id = l.subject_id
     WHERE sp.profile_id = ? AND sp.status = 'in_progress'
     ORDER BY sp.updated_at DESC LIMIT 1`,
    [profileId],
  );
}

export async function countStudyStats(db: SQLiteDatabase, profileId: string): Promise<{ lessonsCompleted: number; lessonsTotal: number; quizzesTaken: number; bestScore: number | null }> {
  const lessons = await db.getFirstAsync<{ completed: number; total: number }>(
    `SELECT (SELECT COUNT(*) FROM study_progress WHERE profile_id = ? AND status = 'completed') AS completed,
            (SELECT COUNT(*) FROM lessons) AS total`,
    [profileId],
  );
  const attempts = await db.getFirstAsync<{ n: number; best: number | null }>(
    'SELECT COUNT(*) AS n, MAX(score) AS best FROM quiz_attempts WHERE profile_id = ? AND finished_at IS NOT NULL',
    [profileId],
  );
  return {
    lessonsCompleted: lessons?.completed ?? 0,
    lessonsTotal: lessons?.total ?? 0,
    quizzesTaken: attempts?.n ?? 0,
    bestScore: attempts?.best ?? null,
  };
}

// ----------------------------- Tarjetas de memoria -----------------------------

export async function listFlashcards(
  db: SQLiteDatabase,
  profileId: string,
  filter: { subjectId?: string; lessonId?: string; dueOnly?: boolean } = {},
): Promise<FlashcardWithProgress[]> {
  const conditions: string[] = [];
  const params: Array<string | number> = [profileId];
  if (filter.subjectId) {
    conditions.push('c.subject_id = ?');
    params.push(filter.subjectId);
  }
  if (filter.lessonId) {
    conditions.push('c.lesson_id = ?');
    params.push(filter.lessonId);
  }
  if (filter.dueOnly) {
    conditions.push("(fp.due_at IS NULL OR fp.due_at <= ?)");
    params.push(nowIso());
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.getAllAsync<FlashcardRow & { ease: number | null; interval_days: number | null; due_at: string | null; reviews: number | null; last_grade: number | null }>(
    `SELECT c.*, fp.ease, fp.interval_days, fp.due_at, fp.reviews, fp.last_grade
     FROM flashcards c
     LEFT JOIN flashcard_progress fp ON fp.card_id = c.id AND fp.profile_id = ?
     ${where}
     ORDER BY c.subject_id ASC, c.lesson_id ASC, c.order_index ASC`,
    params,
  );
  return rows.map((r) => ({ ...r, reviews: r.reviews ?? 0 }));
}

/**
 * Repaso tipo SM-2 simplificado.
 * grade: 0 = otra vez, 1 = difícil, 2 = bien, 3 = fácil.
 */
export async function gradeFlashcard(
  db: SQLiteDatabase,
  profileId: string,
  cardId: string,
  grade: 0 | 1 | 2 | 3,
): Promise<{ dueAt: string; intervalDays: number; ease: number; xpAwarded: number; newlyEarned: AchievementRow[] }> {
  const current = await db.getFirstAsync<{ ease: number; interval_days: number; reviews: number; lapses: number }>(
    'SELECT ease, interval_days, reviews, lapses FROM flashcard_progress WHERE profile_id = ? AND card_id = ?',
    [profileId, cardId],
  );
  const ease = current?.ease ?? 2.5;
  const interval = current?.interval_days ?? 0;
  const reviews = current?.reviews ?? 0;
  const lapses = current?.lapses ?? 0;

  let nextEase = ease;
  let nextInterval = interval;
  let nextLapses = lapses;
  let dueMs: number;
  const dayMs = 86_400_000;

  if (grade === 0) {
    nextLapses = lapses + 1;
    nextInterval = 0;
    nextEase = Math.max(1.3, ease - 0.2);
    dueMs = Date.now() + 10 * 60_000;
  } else {
    nextEase = Math.min(3.0, Math.max(1.3, ease + (grade === 3 ? 0.1 : grade === 2 ? 0 : -0.15)));
    if (reviews === 0) {
      nextInterval = grade === 1 ? 1 : grade === 2 ? 2 : 4;
    } else {
      const base = Math.max(1, interval) * nextEase * (grade === 1 ? 0.6 : 1);
      nextInterval = Math.max(1, Math.round(base));
    }
    dueMs = Date.now() + nextInterval * dayMs;
  }
  const dueAt = new Date(dueMs).toISOString();
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO flashcard_progress (profile_id, card_id, ease, interval_days, due_at, reviews, lapses, last_grade, last_reviewed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(profile_id, card_id) DO UPDATE SET
       ease = excluded.ease, interval_days = excluded.interval_days, due_at = excluded.due_at,
       reviews = excluded.reviews, lapses = excluded.lapses, last_grade = excluded.last_grade, last_reviewed_at = excluded.last_reviewed_at`,
    [profileId, cardId, nextEase, nextInterval, dueAt, reviews + 1, nextLapses, grade, now],
  );
  const xpAwarded = 2;
  await addXp(db, profileId, xpAwarded);
  await touchDailyActivity(db, profileId);
  const { newlyEarned } = await evaluateAchievements(db, profileId);
  return { dueAt, intervalDays: nextInterval, ease: nextEase, xpAwarded, newlyEarned };
}
