import type { SQLiteDatabase } from 'expo-sqlite';
import type { AchievementCriterion } from '@/content/achievements';
import { addXp } from './profile';
import { nowIso } from '@/utils/id';

export interface AchievementRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  xp_reward: number;
  criteria: string;
  secret: number;
}

export interface EarnedAchievement extends AchievementRow {
  earned_at: string | null;
  earned: boolean;
}

export type AchievementStats = {
  lessonsCompleted: number;
  quizzesPassed: number;
  notesCreated: number;
  practiceHours: number;
  practiceCount: number;
  savedCalculations: number;
  streakDays: number;
  favoriteTypes: number;
  cardsReviewed: number;
};

export async function getAchievementStats(db: SQLiteDatabase, profileId: string): Promise<AchievementStats> {
  const one = async (sql: string): Promise<number> => {
    const row = await db.getFirstAsync<{ v: number | null }>(sql, [profileId]);
    return Number(row?.v ?? 0);
  };
  return {
    lessonsCompleted: await one("SELECT COUNT(*) AS v FROM study_progress WHERE profile_id = ? AND status = 'completed'"),
    quizzesPassed: await one('SELECT COUNT(*) AS v FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE a.profile_id = ? AND a.score >= q.pass_score'),
    notesCreated: await one('SELECT COUNT(*) AS v FROM notes WHERE profile_id = ?'),
    practiceHours: await one('SELECT COALESCE(SUM(hours), 0) AS v FROM practice_logs WHERE profile_id = ?'),
    practiceCount: await one('SELECT COUNT(*) AS v FROM practice_logs WHERE profile_id = ?'),
    savedCalculations: await one('SELECT COUNT(*) AS v FROM saved_calculations WHERE profile_id = ?'),
    streakDays: await one('SELECT streak_days AS v FROM local_profile WHERE id = ?'),
    favoriteTypes: await one('SELECT COUNT(DISTINCT entity_type) AS v FROM favorites WHERE profile_id = ?'),
    cardsReviewed: await one('SELECT COALESCE(SUM(reviews), 0) AS v FROM flashcard_progress WHERE profile_id = ?'),
  };
}

function criterionProgress(criterion: AchievementCriterion, stats: AchievementStats): { value: number; target: number } {
  switch (criterion.type) {
    case 'lessons_completed':
      return { value: stats.lessonsCompleted, target: criterion.count };
    case 'quizzes_passed':
      return { value: stats.quizzesPassed, target: criterion.count };
    case 'notes_created':
      return { value: stats.notesCreated, target: criterion.count };
    case 'practice_hours':
      return { value: stats.practiceHours, target: criterion.hours };
    case 'practice_count':
      return { value: stats.practiceCount, target: criterion.count };
    case 'saved_calculations':
      return { value: stats.savedCalculations, target: criterion.count };
    case 'streak_days':
      return { value: stats.streakDays, target: criterion.days };
    case 'favorites_distinct_types':
      return { value: stats.favoriteTypes, target: criterion.count };
    case 'cards_reviewed':
      return { value: stats.cardsReviewed, target: criterion.count };
    default:
      return { value: 0, target: 1 };
  }
}

export async function listAchievements(db: SQLiteDatabase, profileId: string): Promise<EarnedAchievement[]> {
  const rows = await db.getAllAsync<AchievementRow & { earned_at: string | null }>(
    `SELECT a.*, e.earned_at FROM achievements a
     LEFT JOIN earned_achievements e ON e.achievement_id = a.id AND e.profile_id = ?
     ORDER BY a.xp_reward ASC, a.title ASC`,
    [profileId],
  );
  return rows.map((row) => ({ ...row, earned: row.earned_at !== null }));
}

export function achievementProgress(achievement: AchievementRow, stats: AchievementStats): { value: number; target: number; ratio: number } {
  let criterion: AchievementCriterion;
  try {
    criterion = JSON.parse(achievement.criteria) as AchievementCriterion;
  } catch {
    return { value: 0, target: 1, ratio: 0 };
  }
  const { value, target } = criterionProgress(criterion, stats);
  return { value: Math.min(value, target), target, ratio: target > 0 ? Math.min(1, value / target) : 0 };
}

/**
 * Revisa los logros con base en las estadísticas reales del perfil y otorga
 * los que se hayan cumplido. Devuelve los logros nuevos (para celebrar con PULSI).
 */
export async function evaluateAchievements(db: SQLiteDatabase, profileId: string): Promise<{ newlyEarned: AchievementRow[]; xpAwarded: number }> {
  const stats = await getAchievementStats(db, profileId);
  const achievements = await db.getAllAsync<AchievementRow>('SELECT * FROM achievements ORDER BY xp_reward ASC');
  const earned = await db.getAllAsync<{ achievement_id: string }>('SELECT achievement_id FROM earned_achievements WHERE profile_id = ?', [profileId]);
  const earnedSet = new Set(earned.map((e) => e.achievement_id));
  const newlyEarned: AchievementRow[] = [];
  let xpAwarded = 0;
  for (const achievement of achievements) {
    if (earnedSet.has(achievement.id)) continue;
    const progress = achievementProgress(achievement, stats);
    if (progress.ratio < 1) continue;
    await db.runAsync('INSERT OR IGNORE INTO earned_achievements (profile_id, achievement_id, earned_at) VALUES (?, ?, ?)', [
      profileId,
      achievement.id,
      nowIso(),
    ]);
    newlyEarned.push(achievement);
    xpAwarded += achievement.xp_reward;
  }
  if (xpAwarded > 0) await addXp(db, profileId, xpAwarded);
  return { newlyEarned, xpAwarded };
}
