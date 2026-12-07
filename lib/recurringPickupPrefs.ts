import AsyncStorage from '@react-native-async-storage/async-storage';

export type SubscriptionPlanKind = 'weekly_shirts' | 'monthly_duvet';

export type RecurringPickupPref = {
  plan: SubscriptionPlanKind;
  weekday: number;
  preferredSlotLabel: string;
  trafficSmart: boolean;
};

const STORAGE_KEY = 'loomis.recurringPickup.v1';

export async function loadRecurringPickup(): Promise<RecurringPickupPref | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as RecurringPickupPref;
  } catch {
    return null;
  }
}

export async function saveRecurringPickup(pref: RecurringPickupPref): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pref));
}

export async function clearRecurringPickup(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
