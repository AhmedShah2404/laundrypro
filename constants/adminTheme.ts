/** Staff console — dark theme, separate from shopper UI */
export const ADM = {
  bg: '#0f172a',
  card: '#1e293b',
  text: '#f8fafc',
  muted: '#94a3b8',
  border: '#334155',
  accent: '#a78bfa',
  danger: '#f87171',
} as const;

export type AdminTheme = typeof ADM;

