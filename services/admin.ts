import { httpsCallable } from 'firebase/functions';

import { getFirebaseFunctions, hasFirebaseConfig } from '@/services/firebase';

export async function adminApproveDriver(driverUid: string): Promise<boolean> {
  if (!hasFirebaseConfig()) return false;
  const fn = httpsCallable<{ driverUid: string }, { ok: boolean }>(getFirebaseFunctions(), 'adminApproveDriver');
  const res = await fn({ driverUid });
  return Boolean(res.data?.ok);
}

export async function adminRejectDriver(driverUid: string): Promise<boolean> {
  if (!hasFirebaseConfig()) return false;
  const fn = httpsCallable<{ driverUid: string }, { ok: boolean }>(getFirebaseFunctions(), 'adminRejectDriver');
  const res = await fn({ driverUid });
  return Boolean(res.data?.ok);
}

export async function adminSendPromoBroadcast(params: {
  title: string;
  body: string;
  audience: 'customers' | 'drivers';
}): Promise<{ ok: boolean; count?: number; error?: string }> {
  if (!hasFirebaseConfig()) return { ok: false, error: 'Firebase not configured.' };
  try {
    const fn = httpsCallable<typeof params, { ok: boolean; count: number }>(
      getFirebaseFunctions(),
      'adminSendPromoBroadcast',
    );
    const res = await fn(params);
    return { ok: Boolean(res.data?.ok), count: res.data?.count };
  } catch (e) {
    const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : 'Request failed.';
    return { ok: false, error: msg };
  }
}

export async function adminSendSegmentPromo(params: {
  segment: string;
  title: string;
  body: string;
  discountCode?: string;
}): Promise<{ ok: boolean; count?: number; error?: string }> {
  if (!hasFirebaseConfig()) return { ok: false, error: 'Firebase not configured.' };
  try {
    const fn = httpsCallable<
      { segment?: string; title?: string; body?: string; discountCode?: string },
      { ok: boolean; count: number }
    >(getFirebaseFunctions(), 'adminSendSegmentPromo');
    const res = await fn(params);
    return { ok: Boolean(res.data?.ok), count: res.data?.count };
  } catch (e) {
    const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : 'Request failed.';
    return { ok: false, error: msg };
  }
}

