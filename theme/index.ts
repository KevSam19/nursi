import { useColorScheme } from 'react-native';
import { useMemo } from 'react';
import { darkPalette, lightPalette, radius, space, font, typeScale, type Palette, type ThemeMode } from './tokens';
import { useSettingsStore } from '@/stores/useSettings';

export type Theme = {
  mode: 'light' | 'dark';
  colors: Palette;
  radius: typeof radius;
  space: typeof space;
  font: typeof font;
  size: typeof typeScale;
  textScale: number;
  reduceMotion: boolean;
  shadow: {
    card: { shadowColor: string; shadowOpacity: number; shadowRadius: number; shadowOffset: { width: number; height: number }; elevation: number };
    floating: { shadowColor: string; shadowOpacity: number; shadowRadius: number; shadowOffset: { width: number; height: number }; elevation: number };
  };
};

export function buildTheme(mode: 'light' | 'dark', textScale = 1, reduceMotion = false): Theme {
  const colors = mode === 'dark' ? darkPalette : lightPalette;
  return {
    mode,
    colors,
    radius,
    space,
    font,
    size: typeScale,
    textScale,
    reduceMotion,
    shadow: {
      card: {
        shadowColor: colors.shadow,
        shadowOpacity: mode === 'dark' ? 0.4 : 0.08,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
      },
      floating: {
        shadowColor: colors.shadow,
        shadowOpacity: mode === 'dark' ? 0.5 : 0.14,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 10 },
        elevation: 8,
      },
    },
  };
}

export function resolveMode(mode: ThemeMode, system: 'light' | 'dark' | null | undefined): 'light' | 'dark' {
  if (mode === 'system') return system === 'dark' ? 'dark' : 'light';
  return mode;
}

export function useTheme(): Theme {
  const system = useColorScheme();
  const mode = useSettingsStore((s) => s.themeMode);
  const textScale = useSettingsStore((s) => s.textScale);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  return useMemo(
    () => buildTheme(resolveMode(mode, system), textScale, reduceMotion),
    [mode, system, textScale, reduceMotion],
  );
}
