import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'laundrypro.milestoneBadges.celebrated.v1';

export async function loadCelebratedBadgeIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((x) => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

export async function mergeCelebratedBadgeIds(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const prev = await loadCelebratedBadgeIds();
    ids.forEach((id) => prev.add(id));
    await AsyncStorage.setItem(KEY, JSON.stringify([...prev]));
  } catch {
    // ignore
  }
}
