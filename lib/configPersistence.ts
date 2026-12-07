import AsyncStorage from '@react-native-async-storage/async-storage';

import { CONFIG_STORAGE_KEY } from '@/constants/configDefaults';

export async function loadPersistedConfig(): Promise<Record<string, unknown> | null> {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function persistConfig(config: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    /* ignore */
  }
}

export async function clearPersistedConfig(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CONFIG_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
