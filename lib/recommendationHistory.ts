import type { LaundryOrder } from '@/context/ShoppingContext';

/** Payload for Cloud Function `recommendNextItems` (title + occurrence count). */
export type RecoHistoryLine = { title: string; count: number };

/** Aggregate garment lines across non-cancelled orders for ML recommendations. */
export function buildRecoLinesFromOrders(orders: LaundryOrder[]): RecoHistoryLine[] {
  const map = new Map<string, RecoHistoryLine>();
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    for (const line of o.lines) {
      const title = (line.titleText?.trim() || line.garmentKey || 'Item').slice(0, 120);
      const key = `${line.serviceId}:${line.garmentKey}`;
      const add = Number.isFinite(line.quantity) ? Math.min(Math.max(1, Math.floor(line.quantity)), 999) : 1;
      const prev = map.get(key);
      if (prev) prev.count = Math.min(999, prev.count + add);
      else map.set(key, { title, count: add });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 25);
}
