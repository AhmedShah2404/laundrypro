import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  limit,
  type Unsubscribe,
} from 'firebase/firestore';

import { getFirebaseAuth, getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';
import type { LaundryOrder, OrderChatMessage, OrderStatus } from '@/context/ShoppingContext';
import type { GarmentLineProgress } from '@/lib/orderGarmentStages';
import { logEvent } from '@/lib/logger';
import { isPermissionDenied } from '@/lib/firestoreErrors';

export type DbOrder = Omit<LaundryOrder, 'chat'> & {
  customerUid: string;
  driverUid?: string | null;
  chat?: OrderChatMessage[];
  /** Server/client timestamp for list sorting and admin dashboards (new UI). */
  updatedAt?: number;
};

export async function createOrder(params: {
  order: LaundryOrder;
  customerUid: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const ref = doc(db, 'orders', params.order.id);
  const { queuedLocal: _ql, ...orderFields } = params.order;
  void _ql;
  const payload: DbOrder = {
    ...(orderFields as LaundryOrder),
    customerUid: params.customerUid,
    driverUid: null,
    chat: params.order.chat ?? [],
    updatedAt: Date.now(),
  };
  await setDoc(ref, payload, { merge: false });
}

export function subscribeOrders(params: {
  uid: string;
  mode: 'customer' | 'driver';
  onChange: (orders: LaundryOrder[]) => void;
  /** @deprecated prefer onSyncError */
  onError?: () => void;
  onSyncError?: (message: string) => void;
}): Unsubscribe {
  const db = getFirebaseDb();
  const q =
    params.mode === 'driver'
      ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50))
      : query(collection(db, 'orders'), where('customerUid', '==', params.uid), orderBy('createdAt', 'desc'));

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data() as DbOrder;
        const order: LaundryOrder = {
          id: data.id,
          createdAt: data.createdAt,
          lines: data.lines ?? [],
          subtotal: data.subtotal,
          deliveryFee: data.deliveryFee,
          total: data.total,
          status: data.status,
          deliveryLocation: (data as DbOrder & { deliveryLocation?: LaundryOrder['deliveryLocation'] }).deliveryLocation ?? null,
          customerPhone: (data as DbOrder & { customerPhone?: string | null }).customerPhone ?? null,
          customerInstructions: (data as DbOrder & { customerInstructions?: string | null }).customerInstructions ?? null,
          pickupWindow: (data as DbOrder & { pickupWindow?: string | null }).pickupWindow ?? null,
          scheduleType: (data as { scheduleType?: 'asap' | 'scheduled' | null }).scheduleType ?? null,
          scheduledSlot: (data as { scheduledSlot?: LaundryOrder['scheduledSlot'] }).scheduledSlot ?? null,
          ratingSubmittedAt: (data as { ratingSubmittedAt?: number | null }).ratingSubmittedAt ?? null,
          promoCode: (data as DbOrder & { promoCode?: string | null }).promoCode ?? null,
          driverTip: (data as DbOrder & { driverTip?: number | null }).driverTip ?? null,
          tipAmount: (data as DbOrder & { tipAmount?: number | null }).tipAmount ?? null,
          paymentMethod: (data as DbOrder & { paymentMethod?: string | null }).paymentMethod ?? null,
          driverLocation: data.driverLocation ?? null,
          driverUid: data.driverUid ?? null,
          etaMinutes: data.etaMinutes ?? null,
          chat: data.chat ?? [],
          garmentProgress: (data as { garmentProgress?: GarmentLineProgress[] | null }).garmentProgress ?? null,
          corporateBilling: (data as { corporateBilling?: boolean | null }).corporateBilling ?? null,
          stripePaymentIntentId: (data as { stripePaymentIntentId?: string | null }).stripePaymentIntentId ?? null,
          paidAt: (data as { paidAt?: number | null }).paidAt ?? null,
        };
        return { order, driverUid: data.driverUid ?? null };
      });
      const filtered =
        params.mode === 'driver'
          ? rows.filter((r) => !r.driverUid || r.driverUid === params.uid).map((r) => r.order)
          : rows.map((r) => r.order);
      params.onChange(filtered);
    },
    (err) => {
      logEvent('warn', 'subscribeOrders', { message: String((err as { code?: string }).code ?? err) });
      if (isPermissionDenied(err)) {
        params.onSyncError?.('Orders unavailable. Please sign in again.');
        params.onError?.();
        params.onChange([]);
        return;
      }
      params.onSyncError?.('Could not refresh orders. Check your connection.');
      params.onError?.();
    },
  );
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, 'orders', orderId), {
    status,
    updatedAt: Date.now(),
  });
}

export async function updateOrderDriverMeta(
  orderId: string,
  payload: { latitude: number; longitude: number; etaMinutes?: number | null; driverUid?: string },
): Promise<void> {
  const db = getFirebaseDb();
  const patch: Record<string, unknown> = {
    driverLocation: { latitude: payload.latitude, longitude: payload.longitude },
    etaMinutes: payload.etaMinutes ?? null,
    updatedAt: Date.now(),
  };
  if (payload.driverUid != null && payload.driverUid !== '') {
    patch.driverUid = payload.driverUid;
  }
  await updateDoc(doc(db, 'orders', orderId), patch as Record<string, unknown>);
}

export async function addOrderMessage(
  orderId: string,
  msg: Omit<OrderChatMessage, 'id' | 'createdAt'> & { id?: string; createdAt?: number },
): Promise<void> {
  const db = getFirebaseDb();
  const m: OrderChatMessage = {
    id: msg.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sender: msg.sender,
    text: msg.text,
    createdAt: msg.createdAt ?? Date.now(),
  };
  await updateDoc(doc(db, 'orders', orderId), {
    chat: arrayUnion(m),
    updatedAt: Date.now(),
  });
}

export async function detectUserMode(uid: string): Promise<'customer' | 'driver'> {
  const db = getFirebaseDb();
  try {
    const snap = await getDoc(doc(db, 'drivers', uid));
    if (snap.exists()) return 'driver';
  } catch {
    // ignore
  }
  return 'customer';
}

export type CustomerOrderRatingDoc = {
  orderId: string;
  overall: number;
  driverRating: number;
  washRating: number;
  punctuality: number;
  careItems: number;
  communication: number;
  tags: string[];
  note: string;
  createdAt: number;
};

export async function saveCustomerOrderRating(params: {
  uid: string;
  orderId: string;
  payload: Omit<CustomerOrderRatingDoc, 'createdAt'>;
}): Promise<void> {
  const db = getFirebaseDb();
  await setDoc(
    doc(db, 'users', params.uid, 'ratings', params.orderId),
    {
      ...params.payload,
      orderId: params.orderId,
      createdAt: Date.now(),
    },
    { merge: true },
  );
}
