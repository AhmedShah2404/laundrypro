/**
 * Client-side checks before Firebase `signInWithCredential`.
 * Firebase still validates tokens server-side; this blocks obvious garbage and aligns `aud` with your OAuth clients.
 */

import Constants from 'expo-constants';

type GoogleExtra = {
  googleWebClientId?: string;
  googleIosClientId?: string;
  googleAndroidClientId?: string;
};

function googleAudiences(): string[] {
  const e = (Constants.expoConfig?.extra as GoogleExtra | undefined) ?? {};
  const ids = [e.googleWebClientId, e.googleIosClientId, e.googleAndroidClientId]
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean);
  return [...new Set(ids)];
}

function parseJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4;
    if (pad) b64 += '='.repeat(4 - pad);
    const json = atob(b64);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function verifyGoogleIdToken(idToken: string): Promise<boolean> {
  if (!idToken) return false;
  if (__DEV__ && idToken === 'dev') return true;

  try {
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!r.ok) return false;
    const data = (await r.json()) as { aud?: string; error?: string };
    if (data.error) return false;
    const allowed = googleAudiences();
    if (allowed.length > 0 && data.aud && !allowed.includes(data.aud)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function verifyAppleIdentityToken(identityToken: string): Promise<boolean> {
  if (!identityToken) return false;
  if (__DEV__ && identityToken === 'dev') return true;

  const payload = parseJwtPayload(identityToken);
  if (!payload) return false;
  if (payload.iss !== 'https://appleid.apple.com') return false;
  const exp = payload.exp;
  if (typeof exp === 'number' && exp * 1000 < Date.now() - 60_000) {
    return false;
  }
  return true;
}
