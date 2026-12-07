import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LaundryOrder } from '@/context/ShoppingContext';

const STORAGE_KEY = 'loomis.orderOutbox.v1';

export type OutboxPayload = {
  /** Stable idempotent key for retries */
  id: string;
  order: LaundryOrder;
  customerUid: string;
  enqueuedAt: number;
};

export async function loadOutbox(): Promise<OutboxPayload[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as unknown;
    return Array.isArray(p) ? (p as OutboxPayload[]) : [];
  } catch {
    return [];
  }
}

export async function enqueueOrderOutbox(payload: OutboxPayload): Promise<void> {
  const cur = await loadOutbox();
  cur.unshift(payload);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cur.slice(0, 12)));
}

export async function removeOutboxId(id: string): Promise<void> {
  const cur = await loadOutbox();
  const next = cur.filter((x) => x.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export async function outboxLength(): Promise<number> {
  return (await loadOutbox()).length;
}
