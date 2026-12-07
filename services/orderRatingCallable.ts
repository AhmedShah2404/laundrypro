import { httpsCallable } from 'firebase/functions';

import { getFirebaseFunctions, hasFirebaseConfig } from '@/services/firebase';

export async function submitCustomerOrderRatingCall(params: {
  orderId: string;
  stars: number;
  tags: string[];
  comment: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!hasFirebaseConfig()) return { ok: false, error: 'Firebase not configured.' };
  try {
    const fn = httpsCallable<
      { orderId: string; stars: number; tags: string[]; comment: string },
      { ok: boolean }
    >(getFirebaseFunctions(), 'submitCustomerOrderRating');
    const res = await fn({
      orderId: params.orderId.trim(),
      stars: Math.min(5, Math.max(1, Math.floor(Number(params.stars)))),
      tags: params.tags.slice(0, 12),
      comment: params.comment.slice(0, 1200),
    });
    return { ok: Boolean(res.data?.ok) };
  } catch (e: unknown) {
    const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
    return { ok: false, error: msg || 'Request failed.' };
  }
}
