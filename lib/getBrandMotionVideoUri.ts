import Constants from 'expo-constants';

function normalizeUri(raw: unknown): string | undefined {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return undefined;
  if (/^https?:\/\//i.test(s) || s.startsWith('file:')) return s;
  return undefined;
}

/**
 * Reads optional looping hero video from env (`EXPO_PUBLIC_BRAND_MOTION_VIDEO_URI` → `app.config.js` extra).
 * Works across Expo Go, dev client, and production; handles legacy `manifest` shapes and `process.env` fallback.
 */
export function getBrandMotionVideoUri(): string | undefined {
  const c = Constants as {
    expoConfig?: { extra?: Record<string, unknown> };
    manifest?: { extra?: Record<string, unknown> };
    manifest2?: { extra?: Record<string, unknown> };
  };
  const extra = c.expoConfig?.extra ?? c.manifest2?.extra ?? c.manifest?.extra;
  const fromExtra = normalizeUri(extra?.brandMotionVideoUri);
  const fromEnv =
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_BRAND_MOTION_VIDEO_URI
      ? normalizeUri(process.env.EXPO_PUBLIC_BRAND_MOTION_VIDEO_URI)
      : undefined;
  return fromExtra ?? fromEnv;
}
