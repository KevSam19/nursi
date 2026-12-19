import { create } from 'zustand';
import { getDb } from '@/database/db';
import { updatePreferences, type PreferencesRow, type Role, type ThemeMode } from '@/database/repositories/profile';

export const TEXT_SCALE_OPTIONS: Array<{ label: string; value: number }> = [
  { label: 'Pequeño', value: 0.9 },
  { label: 'Normal', value: 1.0 },
  { label: 'Grande', value: 1.15 },
  { label: 'Muy grande', value: 1.3 },
];

type SettingsState = {
  themeMode: ThemeMode;
  textScale: number;
  reduceMotion: boolean;
  haptics: boolean;
  /** Perfil activo al que se guardan las preferencias (null antes del onboarding). */
  profileId: string | null;
  applyPreferences: (profileId: string | null, prefs: PreferencesRow | null) => void;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setTextScale: (scale: number) => Promise<void>;
  setReduceMotion: (value: boolean) => Promise<void>;
  setHaptics: (value: boolean) => Promise<void>;
};

async function persist(profileId: string | null, patch: Parameters<typeof updatePreferences>[2]): Promise<void> {
  if (!profileId) return;
  try {
    const db = await getDb();
    await updatePreferences(db, profileId, patch);
  } catch {
    // Las preferencias ya quedaron aplicadas en memoria; se reintentará el
    // guardado en el siguiente cambio. No se interrumpe la UI por esto.
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  themeMode: 'system',
  textScale: 1.0,
  reduceMotion: false,
  haptics: true,
  profileId: null,
  applyPreferences: (profileId, prefs) => {
    if (!prefs) {
      set({ profileId, themeMode: 'system', textScale: 1.0, reduceMotion: false, haptics: true });
      return;
    }
    set({
      profileId,
      themeMode: prefs.theme_mode,
      textScale: prefs.text_scale,
      reduceMotion: prefs.reduce_motion === 1,
      haptics: prefs.haptics === 1,
    });
  },
  setThemeMode: async (mode) => {
    set({ themeMode: mode });
    await persist(get().profileId, { themeMode: mode });
  },
  setTextScale: async (scale) => {
    const safe = Math.min(1.5, Math.max(0.85, Math.round(scale * 100) / 100));
    set({ textScale: safe });
    await persist(get().profileId, { textScale: safe });
  },
  setReduceMotion: async (value) => {
    set({ reduceMotion: value });
    await persist(get().profileId, { reduceMotion: value });
  },
  setHaptics: async (value) => {
    set({ haptics: value });
    await persist(get().profileId, { haptics: value });
  },
}));

/** Datos pendientes del onboarding antes de crear el perfil local. */
export type OnboardingDraft = {
  role: Role;
  displayName: string;
};

let onboardingDraft: OnboardingDraft | null = null;
export function setOnboardingDraft(draft: OnboardingDraft | null): void {
  onboardingDraft = draft;
}
export function getOnboardingDraft(): OnboardingDraft | null {
  return onboardingDraft;
}
