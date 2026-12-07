import type { CartLine, LaundryOrder } from '@/context/ShoppingContext';
import { getFirebaseAuth, hasFirebaseConfig } from '@/services/firebase';
import { backendUrl } from '@/services/paymentsConfig';

export type CreateCardOrderResult =
  | { ok: false; error: string }
  | {
      ok: true;
      orderId: string;
      paymentIntentClientSecret: string;
      customerId: string;
      customerEphemeralKeySecret: string;
      amountSar: number;
    };

export async function createCardOrderOnServer(params: {
  lines: CartLine[];
  deliveryLocation: { latitude: number; longitude: number; label?: string | null };
  customerPhone: string;
  customerInstructions?: string;
  pickupWindow?: string;
  promoCode?: string | null;
  driverTip: number;
  scheduleType?: 'asap' | 'scheduled';
  scheduledSlot?: { date: string; startTime: string; endTime: string };
  tipAmount?: number;
}): Promise<CreateCardOrderResult> {
  const base = backendUrl();
  if (!base) return { ok: false, error: 'Payments server not configured.' };
  if (!hasFirebaseConfig()) return { ok: false, error: 'Firebase not configured.' };
  const user = getFirebaseAuth().currentUser;
  if (!user) return { ok: false, error: 'Sign in required.' };
  const token = await user.getIdToken();
  const resp = await fetch(`${base}/checkout/create-card-order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      lines: params.lines.map((l) => ({
        id: l.id,
        serviceId: l.serviceId,
        garmentKey: l.garmentKey,
        titleKey: l.titleKey,
        titleText: l.titleText,
        subtitleKey: l.subtitleKey,
        subtitleText: l.subtitleText,
        quantity: l.quantity,
      })),
      deliveryLocation: {
        latitude: params.deliveryLocation.latitude,
        longitude: params.deliveryLocation.longitude,
        label: params.deliveryLocation.label ?? undefined,
      },
      customerPhone: params.customerPhone,
      customerInstructions: params.customerInstructions,
      pickupWindow: params.pickupWindow,
      promoCode: params.promoCode,
      driverTip: params.driverTip,
      tipAmount: params.tipAmount ?? params.driverTip,
      scheduleType: params.scheduleType,
      scheduledSlot: params.scheduledSlot,
    }),
  });
  const json = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    return { ok: false, error: typeof json.error === 'string' ? json.error : `Server error (${resp.status})` };
  }
  const orderId = String(json.orderId ?? '');
  const paymentIntentClientSecret = String(json.paymentIntentClientSecret ?? '');
  const customerId = String(json.customerId ?? '');
  const customerEphemeralKeySecret = String(json.customerEphemeralKeySecret ?? '');
  const amountSar = Number(json.amountSar);
  if (!orderId || !paymentIntentClientSecret || !customerId || !customerEphemeralKeySecret) {
    return { ok: false, error: 'Invalid response from checkout server.' };
  }
  return {
    ok: true,
    orderId,
    paymentIntentClientSecret,
    customerId,
    customerEphemeralKeySecret,
    amountSar: Number.isFinite(amountSar) ? amountSar : 0,
  };
}

export type ConfirmPaymentResult =
  | { ok: false; error: string; paymentStatus?: string }
  | { ok: true; order: LaundryOrder };

export async function confirmCardOrderOnServer(orderId: string): Promise<ConfirmPaymentResult> {
  const base = backendUrl();
  if (!base) return { ok: false, error: 'Payments server not configured.' };
  if (!hasFirebaseConfig()) return { ok: false, error: 'Firebase not configured.' };
  const user = getFirebaseAuth().currentUser;
  if (!user) return { ok: false, error: 'Sign in required.' };
  const token = await user.getIdToken();
  const resp = await fetch(`${base}/checkout/confirm-payment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ orderId }),
  });
  const json = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    return { ok: false, error: typeof json.error === 'string' ? json.error : `Server error (${resp.status})` };
  }
  if (json.ok !== true || !json.order || typeof json.order !== 'object') {
    const ps = typeof json.paymentStatus === 'string' ? json.paymentStatus : undefined;
    return { ok: false, error: 'Payment not completed yet.', paymentStatus: ps };
  }
  return { ok: true, order: json.order as LaundryOrder };
}
