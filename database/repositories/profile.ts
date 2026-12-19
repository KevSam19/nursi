import type { SQLiteDatabase } from 'expo-sqlite';
import { daysBetween, localProfileId, nowIso, todayKey } from '@/utils/id';
import { levelForXp } from '@/utils/level';

export type Role = 'student' | 'professional' | 'teacher';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface ProfileRow {
  id: string;
  display_name: string;
  role: Role;
  xp: number;
  streak_days: number;
  last_active_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface PreferencesRow {
  profile_id: string;
  theme_mode: ThemeMode;
  text_scale: number;
  reduce_motion: number;
  haptics: number;
  updated_at: string;
}

export const ROLE_LABELS: Record<Role, string> = {
  student: 'Estudiante',
  professional: 'Profesional',
  teacher: 'Docente',
};

export async function getProfile(db: SQLiteDatabase): Promise<ProfileRow | null> {
  return db.getFirstAsync<ProfileRow>('SELECT * FROM local_profile ORDER BY created_at ASC LIMIT 1');
}

export async function getPreferences(db: SQLiteDatabase, profileId: string): Promise<PreferencesRow | null> {
  return db.getFirstAsync<PreferencesRow>('SELECT * FROM preferences WHERE profile_id = ?', [profileId]);
}

export async function createLocalProfile(
  db: SQLiteDatabase,
  input: { role: Role; displayName: string; themeMode: ThemeMode },
): Promise<{ profile: ProfileRow; preferences: PreferencesRow }> {
  const id = localProfileId();
  const ts = nowIso();
  const name = input.displayName.trim().slice(0, 40);
  const profile: ProfileRow = {
    id,
    display_name: name,
    role: input.role,
    xp: 0,
    streak_days: 0,
    last_active_date: null,
    created_at: ts,
    updated_at: ts,
  };
  const preferences: PreferencesRow = {
    profile_id: id,
    theme_mode: input.themeMode,
    text_scale: 1.0,
    reduce_motion: 0,
    haptics: 1,
    updated_at: ts,
  };
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO local_profile (id, display_name, role, xp, streak_days, last_active_date, created_at, updated_at)
       VALUES (?, ?, ?, 0, 0, NULL, ?, ?)`,
      [id, name, input.role, ts, ts],
    );
    await db.runAsync(
      `INSERT INTO preferences (profile_id, theme_mode, text_scale, reduce_motion, haptics, updated_at) VALUES (?, ?, 1.0, 0, 1, ?)`,
      [id, input.themeMode, ts],
    );
    await db.runAsync(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ('profile.initialized', '1', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [ts],
    );
  });
  return { profile, preferences };
}

export async function updateProfile(
  db: SQLiteDatabase,
  profileId: string,
  patch: { displayName?: string; role?: Role },
): Promise<void> {
  const current = await db.getFirstAsync<ProfileRow>('SELECT * FROM local_profile WHERE id = ?', [profileId]);
  if (!current) throw new Error('Perfil local no encontrado.');
  const displayName = patch.displayName !== undefined ? patch.displayName.trim().slice(0, 40) : current.display_name;
  const role = patch.role ?? current.role;
  await db.runAsync('UPDATE local_profile SET display_name = ?, role = ?, updated_at = ? WHERE id = ?', [displayName, role, nowIso(), profileId]);
}

export async function updatePreferences(
  db: SQLiteDatabase,
  profileId: string,
  patch: Partial<{ themeMode: ThemeMode; textScale: number; reduceMotion: boolean; haptics: boolean }>,
): Promise<void> {
  const current = await getPreferences(db, profileId);
  if (!current) throw new Error('Preferencias no encontradas.');
  const themeMode = patch.themeMode ?? current.theme_mode;
  const textScale = Math.min(1.5, Math.max(0.85, patch.textScale ?? current.text_scale));
  const reduceMotion = patch.reduceMotion ?? current.reduce_motion === 1;
  const haptics = patch.haptics ?? current.haptics === 1;
  await db.runAsync(
    'UPDATE preferences SET theme_mode = ?, text_scale = ?, reduce_motion = ?, haptics = ?, updated_at = ? WHERE profile_id = ?',
    [themeMode, textScale, reduceMotion ? 1 : 0, haptics ? 1 : 0, nowIso(), profileId],
  );
}

/** Suma XP y devuelve si se subió de nivel. */
export async function addXp(db: SQLiteDatabase, profileId: string, amount: number): Promise<{ xp: number; level: number; leveledUp: boolean; previousLevel: number }> {
  const current = await db.getFirstAsync<ProfileRow>('SELECT * FROM local_profile WHERE id = ?', [profileId]);
  if (!current) throw new Error('Perfil local no encontrado.');
  const safeAmount = Math.max(0, Math.round(amount));
  const xp = current.xp + safeAmount;
  const previousLevel = levelForXp(current.xp);
  const level = levelForXp(xp);
  await db.runAsync('UPDATE local_profile SET xp = ?, updated_at = ? WHERE id = ?', [xp, nowIso(), profileId]);
  return { xp, level, previousLevel, leveledUp: level > previousLevel };
}

/**
 * Registra actividad del día: actualiza la racha y otorga 10 XP una sola vez al día.
 * Racha: si la última actividad fue ayer suma 1; si fue hoy no cambia; si fue antes, reinicia en 1.
 */
export async function touchDailyActivity(db: SQLiteDatabase, profileId: string): Promise<{ streak: number; xpAwarded: number; isNewDay: boolean }> {
  const current = await db.getFirstAsync<ProfileRow>('SELECT * FROM local_profile WHERE id = ?', [profileId]);
  if (!current) throw new Error('Perfil local no encontrado.');
  const today = todayKey();
  if (current.last_active_date === today) {
    return { streak: current.streak_days, xpAwarded: 0, isNewDay: false };
  }
  let streak = 1;
  if (current.last_active_date) {
    const diff = daysBetween(current.last_active_date, today);
    if (diff === 1) streak = current.streak_days + 1;
    else if (diff <= 0) streak = Math.max(1, current.streak_days);
  }
  const xpAwarded = 10;
  await db.runAsync('UPDATE local_profile SET streak_days = ?, last_active_date = ?, xp = xp + ?, updated_at = ? WHERE id = ?', [
    streak,
    today,
    xpAwarded,
    nowIso(),
    profileId,
  ]);
  return { streak, xpAwarded, isNewDay: true };
}
