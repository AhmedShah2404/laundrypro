import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CartLine } from '@/context/ShoppingContext';

export type SavedBundleLine = Omit<CartLine, 'id'> & { id: string };

export type SavedBundle = {
  id: string;
  name: string;
  createdAt: number;
  lines: SavedBundleLine[];
};

const STORAGE_KEY = 'loomis.savedBundles.v1';

export async function loadSavedBundles(): Promise<SavedBundle[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as SavedBundle[];
  } catch {
    return [];
  }
}

export async function persistBundles(list: SavedBundle[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 24)));
}

export async function upsertSavedBundle(bundle: SavedBundle): Promise<SavedBundle[]> {
  const cur = await loadSavedBundles();
  const next = cur.filter((b) => b.id !== bundle.id);
  next.unshift(bundle);
  await persistBundles(next);
  return next;
}

export async function renameSavedBundle(id: string, name: string): Promise<SavedBundle[]> {
  const cur = await loadSavedBundles();
  const trimmed = name.trim().slice(0, 48) || 'Bundle';
  const next = cur.map((b) => (b.id === id ? { ...b, name: trimmed } : b));
  await persistBundles(next);
  return next;
}

export async function removeSavedBundle(id: string): Promise<SavedBundle[]> {
  const cur = await loadSavedBundles();
  const next = cur.filter((b) => b.id !== id);
  await persistBundles(next);
  return next;
}
