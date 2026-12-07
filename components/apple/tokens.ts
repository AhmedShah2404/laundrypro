import { colors as brandColors, typography as baseTypography, spacing as baseSpacing, borderRadius as baseRadius } from '@/constants/Theme';

/**
 * Reference-only legacy palette (dark luxury experiment).
 *
 * Do not import `@/components/apple/*` from `app/` or from shared components outside this folder.
 * Production UI uses `useTheme()` + `lib/theme.ts` (LightTheme). Migrated patterns live in
 * `components/layout/*`, `components/ui/*`, and `components/admin/*`.
 *
 * Files here may still import each other for historical comparison only.
 */

export const apple = {
  colors: {
    ...brandColors,
    // Dark minimal luxury surfaces (Neo-brutal luxury / premium)
    // Keep brand primary (#240454) for high-contrast actions.
    surface: '#070814',
    surfaceElevated: '#0B0D1A',
    separator: 'rgba(255,255,255,0.10)',
    hairline: 'rgba(255,255,255,0.14)',
    labelPrimary: '#F6F7FF',
    labelSecondary: 'rgba(246,247,255,0.72)',
    labelTertiary: 'rgba(246,247,255,0.52)',
    fill: 'rgba(255,255,255,0.06)',
    fillStrong: 'rgba(255,255,255,0.10)',
    danger: brandColors.error,
    success: brandColors.success,
    // Gradients used for premium highlights
    gradA: '#240454',
    gradB: '#6D28D9',
    gradC: '#D946EF',
  },
  spacing: {
    ...baseSpacing,
    // Grid baseline (4pt)
    xxs: 2,
    '2xl': 40,
  },
  radius: {
    ...baseRadius,
    // Default Apple-ish card radius + requested squircles for service cards
    card: 20,
    squircle: 28,
    dock: 22,
    pill: 9999,
  },
  shadow: {
    // Soft depth for dark surfaces
    card: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.35,
      shadowRadius: 22,
      elevation: 10,
    },
    subtle: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.22,
      shadowRadius: 12,
      elevation: 6,
    },
  },
  typography: {
    ...baseTypography,
    // App Store editorial-ish headings (tight, bold)
    heroTitle: { fontSize: 28, lineHeight: 32, fontWeight: '800' as const, letterSpacing: -0.3 },
    sectionTitle: { fontSize: 20, lineHeight: 24, fontWeight: '800' as const, letterSpacing: -0.2 },
    caption: { fontSize: 12, lineHeight: 16, fontWeight: '600' as const },
  },
} as const;

