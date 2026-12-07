import { Platform } from 'react-native';

import { colors as brandColors } from '@/constants/Theme';

/** 4px grid */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
  /** Screen horizontal inset (design system) */
  screen: 20,
  /** Section vertical rhythm */
  sectionGap: 24,
  /** Standard card inner padding */
  cardPadding: 20,
} as const;

/** Shape tokens — LaundryPro / Loomi */
export const radius = {
  chip: 14,
  inputField: 16,
  squircleCard: 28,
  sheetTop: 28,
  pill: 999,
  /** Legacy aliases */
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 28,
  full: 999,
} as const;

export const radii = {
  squircleCard: 28,
  pill: 999,
  chip: 14,
  inputField: 16,
  sheetTop: 28,
} as const;

const SF = Platform.select({ ios: 'SF Pro Display', default: undefined });
const SFText = Platform.select({ ios: 'SF Pro Text', default: undefined });

/** Design-system roles + legacy keys used across the app */
export const typography = {
  display: { fontFamily: SF, fontSize: 34, fontWeight: '700' as const, letterSpacing: -0.5, lineHeight: 40 },
  title: { fontFamily: SF, fontSize: 22, fontWeight: '600' as const, letterSpacing: -0.3, lineHeight: 28 },
  body: { fontFamily: SFText ?? SF, fontSize: 16, fontWeight: '400' as const, letterSpacing: 0, lineHeight: 22 },
  caption: { fontFamily: SFText ?? SF, fontSize: 13, fontWeight: '400' as const, letterSpacing: 0.1, lineHeight: 18 },
  label: { fontFamily: SFText ?? SF, fontSize: 11, fontWeight: '500' as const, letterSpacing: 0.4, lineHeight: 14 },

  // Legacy aliases (map to new scale)
  largeTitle: { fontFamily: SF, fontSize: 34, fontWeight: '700' as const, letterSpacing: -0.5, lineHeight: 40 },
  title1: { fontFamily: SF, fontSize: 28, fontWeight: '600' as const, letterSpacing: -0.3, lineHeight: 34 },
  title2: { fontFamily: SF, fontSize: 22, fontWeight: '600' as const, letterSpacing: -0.3, lineHeight: 28 },
  title3: { fontFamily: SF, fontSize: 20, fontWeight: '600' as const, letterSpacing: -0.28, lineHeight: 26 },
  headline: { fontFamily: SFText ?? SF, fontSize: 16, fontWeight: '600' as const, letterSpacing: 0, lineHeight: 22 },
  callout: { fontFamily: SFText ?? SF, fontSize: 16, fontWeight: '400' as const, letterSpacing: 0, lineHeight: 22 },
  subhead: { fontFamily: SFText ?? SF, fontSize: 15, fontWeight: '400' as const, letterSpacing: 0.05, lineHeight: 20 },
  footnote: { fontFamily: SFText ?? SF, fontSize: 13, fontWeight: '400' as const, letterSpacing: 0.1, lineHeight: 18 },
  caption1: { fontFamily: SFText ?? SF, fontSize: 13, fontWeight: '400' as const, letterSpacing: 0.1, lineHeight: 17 },
  caption2: { fontFamily: SFText ?? SF, fontSize: 11, fontWeight: '500' as const, letterSpacing: 0.35, lineHeight: 13 },
} as const;

/** Card elevation from spec */
export const shadows = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 4,
  },
  sm: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  md: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 8,
  },
  glow: {
    shadowColor: '#240454',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },
} as const;

export const LightTheme = {
  mode: 'light' as const,
  spacing,
  radius,
  radii,
  typography,
  shadows,
  colors: {
    ...brandColors,

    primary: '#240454',
    primaryLight: '#3D0A8A',
    primaryDark: '#18033D',
    primaryGhost: 'rgba(36, 4, 84, 0.08)',
    accent: '#C084FC',
    accentMuted: 'rgba(192, 132, 252, 0.18)',

    gradientFrom: '#3D0A8A',
    gradientTo: '#240454',

    surface: '#FAFAFA',
    card: 'rgba(255, 255, 255, 0.72)',

    canvas: '#FAFAFA',
    background: '#FAFAFA',
    backgroundSecondary: '#F3F3F5',
    backgroundTertiary: '#EBEBEE',

    /** Glass */
    glassHeaderBg: 'rgba(250, 250, 250, 0.8)',
    glassNavBg: 'rgba(255, 255, 255, 0.85)',
    glassBorderOnGlass: 'rgba(255, 255, 255, 0.6)',
    glassStroke: 'rgba(255, 255, 255, 0.6)',
    glassBg: 'rgba(255, 255, 255, 0.72)',
    glassShadow: 'rgba(36, 4, 84, 0.06)',

    textPrimary: '#0D0D0D',
    textSecondary: '#6B6B6B',
    textTertiary: '#8A8A8A',

    success: '#34C759',
    warning: '#FF9500',
    error: '#FF3B30',
    destructive: '#FF3B30',
    info: '#007AFF',

    lavender50: 'rgba(192, 132, 252, 0.10)',
    lavender100: 'rgba(192, 132, 252, 0.16)',
    lavender200: 'rgba(36, 4, 84, 0.06)',

    border: 'rgba(13, 13, 13, 0.06)',
    borderLight: 'rgba(13, 13, 13, 0.04)',
    /** Inverse text / icons on saturated primary fills */
    onPrimary: '#FFFFFF',
    authGradientDeep: '#0D0221',

    authInputBorderFocus: 'rgba(192,132,252,0.5)',
    authInputBorderIdle: 'rgba(255,255,255,0.55)',
  },
} as const;

export type AppTheme = typeof LightTheme;

export function resolveTheme(): typeof LightTheme {
  return LightTheme;
}
