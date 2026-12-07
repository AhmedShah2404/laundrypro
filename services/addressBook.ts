import AsyncStorage from '@react-native-async-storage/async-storage';

export type SavedAddressKind = 'home' | 'work' | 'other';

export type SavedAddress = {
  id: string;
  kind: SavedAddressKind;
  label: string;
  latitude: number;
  longitude: number;
  notes?: string;
  createdAt: number;
};

const KEY = 'laundrypro.addresses.v1';

export async function listSavedAddresses(): Promise<SavedAddress[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedAddress[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a) => a && typeof a.id === 'string' && typeof a.label === 'string')
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  } catch {
    return [];
  }
}

export async function upsertSavedAddress(addr: SavedAddress): Promise<void> {
  const prev = await listSavedAddresses();
  const next = [addr, ...prev.filter((a) => a.id !== addr.id)].slice(0, 20);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
}

export async function deleteSavedAddress(id: string): Promise<void> {
  const prev = await listSavedAddresses();
  const next = prev.filter((a) => a.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
}

