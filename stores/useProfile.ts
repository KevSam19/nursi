import { create } from 'zustand';
import { getDb } from '@/database/db';
import {
  createLocalProfile,
  getPreferences,
  getProfile,
  updateProfile,
  type ProfileRow,
  type Role,
  type ThemeMode,
} from '@/database/repositories/profile';
import { evaluateAchievements } from '@/database/repositories/achievements';
import { getSpaceOverview, type SpaceOverview } from '@/database/repositories/personal';
import { touchDailyActivity } from '@/database/repositories/profile';
import { celebrateAchievements, celebrateLevelUp } from './usePulsi';
import { useSettingsStore } from './useSettings';
import { levelForXp, titleForLevel } from '@/utils/level';

type ProfileState = {
  hydrated: boolean;
  profile: ProfileRow | null;
  overview: SpaceOverview | null;
  error: string | null;
  hydrate: () => Promise<void>;
  refresh: () => Promise<void>;
  createProfile: (input: { role: Role; displayName: string; themeMode: ThemeMode }) => Promise<void>;
  updateProfileInfo: (patch: { displayName?: string; role?: Role }) => Promise<void>;
  reset: () => void;
};

async function loadOverview(profileId: string): Promise<SpaceOverview | null> {
  try {
    const db = await getDb();
    return await getSpaceOverview(db, profileId);
  } catch {
    return null;
  }
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  hydrated: false,
  profile: null,
  overview: null,
  error: null,
  hydrate: async () => {
    try {
      const db = await getDb();
      let profile = await getProfile(db);
      if (!profile) {
        useSettingsStore.getState().applyPreferences(null, null);
        set({ profile: null, overview: null, hydrated: true, error: null });
        return;
      }
      // Se aplican siempre: una restauración puede cambiar las preferencias
      // del mismo perfil y la UI debe reflejarlas de inmediato.
      const settings = useSettingsStore.getState();
      const prefs = await getPreferences(db, profile.id);
      settings.applyPreferences(profile.id, prefs);
      // Abrir la app cuenta como actividad del día (racha + 10 XP una vez al día).
      const beforeLevel = levelForXp(profile.xp);
      const activity = await touchDailyActivity(db, profile.id);
      if (activity.isNewDay) {
        const { newlyEarned } = await evaluateAchievements(db, profile.id);
        profile = await getProfile(db);
        if (profile) {
          const afterLevel = levelForXp(profile.xp);
          if (afterLevel > beforeLevel) {
            celebrateLevelUp(afterLevel, titleForLevel(afterLevel));
          }
          celebrateAchievements(newlyEarned);
        }
      }
      if (!profile) {
        set({ profile: null, overview: null, hydrated: true, error: null });
        return;
      }
      const overview = await loadOverview(profile.id);
      set({ profile, overview, hydrated: true, error: null });
    } catch (error) {
      set({ hydrated: true, error: error instanceof Error ? error.message : 'No se pudo abrir la base local.' });
    }
  },
  refresh: async () => {
    const { profile } = get();
    if (!profile) return;
    try {
      const db = await getDb();
      const fresh = await getProfile(db);
      if (!fresh) {
        set({ profile: null, overview: null });
        return;
      }
      const overview = await loadOverview(fresh.id);
      set({ profile: fresh, overview, error: null });
    } catch {
      // mantiene los datos previos si la lectura falla
    }
  },
  createProfile: async (input) => {
    const db = await getDb();
    const { profile, preferences } = await createLocalProfile(db, input);
    useSettingsStore.getState().applyPreferences(profile.id, preferences);
    set({ profile, hydrated: true, error: null });
    await get().refresh();
  },
  updateProfileInfo: async (patch) => {
    const { profile } = get();
    if (!profile) return;
    const db = await getDb();
    await updateProfile(db, profile.id, patch);
    await get().refresh();
  },
  reset: () => set({ profile: null, overview: null, hydrated: false, error: null }),
}));
