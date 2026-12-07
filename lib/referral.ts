import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';

const STORAGE_KEY = 'loomis.referralCode.v1';

function sanitizeCode(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const s = decodeURIComponent(raw).trim().toUpperCase();
  if (!/^[A-Z0-9]{4,24}$/.test(s)) return null;
  return s;
}

export async function persistReferralCode(code: string): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, code.trim().toUpperCase().slice(0, 24));
}

export async function getStoredReferralCode(): Promise<string | null> {
  try {
    const v = await AsyncStorage.getItem(STORAGE_KEY);
    return v ? v.trim().toUpperCase().slice(0, 24) : null;
  } catch {
    return null;
  }
}

/** Parse expo / universal links (?ref=) */
export function extractReferralFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = Linking.parse(url);
    const q = parsed.queryParams?.ref ?? parsed.queryParams?.invite;
    const flat = typeof q === 'string' ? q : Array.isArray(q) ? q[0] : null;
    return sanitizeCode(flat ?? null);
  } catch {
    return null;
  }
}
