export type ThemeMode = 'light' | 'dark' | 'system';

export type Palette = {
  bg: string;
  bgDeep: string;
  surface: string;
  surfaceAlt: string;
  surfaceSunken: string;
  text: string;
  textMuted: string;
  textInverse: string;
  border: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  success: string;
  successSoft: string;
  gold: string;
  tabInactive: string;
  overlay: string;
  shadow: string;
};

export const brand = {
  turquoise: '#2EC4B6',
  teal: '#0E8C86',
  petroleum: '#0B3B4A',
  deep: '#072A36',
  mint: '#D9F5F1',
  ice: '#EAF7FA',
  blue: '#1C6E8C',
  gold: '#F4B740',
} as const;

export const lightPalette: Palette = {
  bg: '#F1F8F9',
  bgDeep: '#E3F1F3',
  surface: '#FFFFFF',
  surfaceAlt: '#EAF5F6',
  surfaceSunken: '#F7FBFC',
  text: '#0B2B35',
  textMuted: '#567280',
  textInverse: '#FFFFFF',
  border: '#D8E8EC',
  primary: '#0E8C86',
  primaryPressed: '#0B736E',
  primarySoft: '#DDF3F0',
  onPrimary: '#FFFFFF',
  accent: '#2EC4B6',
  accentSoft: '#D6F4F0',
  danger: '#C23B2C',
  dangerSoft: '#FBE6E2',
  warning: '#9A6A12',
  warningSoft: '#FDF1D8',
  success: '#17795E',
  successSoft: '#DCF3E9',
  gold: '#C98A12',
  tabInactive: '#7E9AA4',
  overlay: 'rgba(7, 42, 54, 0.45)',
  shadow: '#0B3B4A',
};

export const darkPalette: Palette = {
  bg: '#061B23',
  bgDeep: '#04151B',
  surface: '#0D2A34',
  surfaceAlt: '#123743',
  surfaceSunken: '#0A222B',
  text: '#EAF7F9',
  textMuted: '#9DB7C0',
  textInverse: '#04202A',
  border: '#1C4552',
  primary: '#43D9CA',
  primaryPressed: '#33BFAF',
  primarySoft: '#103E47',
  onPrimary: '#04202A',
  accent: '#5EE3D6',
  accentSoft: '#0F3A43',
  danger: '#FF8577',
  dangerSoft: '#3A1E1B',
  warning: '#F0C46D',
  warningSoft: '#3A2E15',
  success: '#5ED6AC',
  successSoft: '#0F3A30',
  gold: '#F4C45E',
  tabInactive: '#6E8D97',
  overlay: 'rgba(2, 12, 16, 0.65)',
  shadow: '#000000',
};

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  huge: 44,
} as const;

export const font = {
  regular: 'Jakarta_400Regular',
  medium: 'Jakarta_500Medium',
  semibold: 'Jakarta_600SemiBold',
  bold: 'Jakarta_700Bold',
  extrabold: 'Jakarta_800ExtraBold',
} as const;

export const typeScale = {
  display: 34,
  title: 26,
  heading: 21,
  subheading: 17,
  body: 15,
  small: 13,
  caption: 11,
} as const;
