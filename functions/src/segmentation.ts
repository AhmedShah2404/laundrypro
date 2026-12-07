import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';

import { sendExpoPushBatched } from './expoPush';
import { PUSH_CHANNEL } from './pushChannelIds';

const DAY_MS = 24 * 60 * 60 * 1000;

function toMillis(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (
    v &&
    typeof v === 'object' &&
    'toMillis' in v &&
    typeof (v as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (v as { toMillis: () => number }).toMillis();
  }
  return null;
}

type SegmentLabel = 'new_user' | 'at_risk' | 'vip' | 'occasional' | 'dormant';

function classifySegment(params: {
  orderCount: number;
  totalSpend: number;
  lastOrderAt: number | null;
  accountCreatedAt: number | null;
}): SegmentLabel {
  const now = Date.now();
  const { orderCount, totalSpend, lastOrderAt, accountCreatedAt } = params;
  const ageDays = accountCreatedAt ? (now - accountCreatedAt) / DAY_MS : 9999;
  const idleDays = lastOrderAt ? (now - lastOrderAt) / DAY_MS : 9999;

  if (orderCount >= 8 || totalSpend > 500) return 'vip';
  if (idleDays >= 45) return 'dormant';
  if (orderCount <= 1 && ageDays < 14) return 'new_user';
  if (orderCount >= 2 && orderCount <= 7 && idleDays >= 14) return 'at_risk';
  return 'occasional';
}

export const computeUserSegmentsWeekly = functions
  .runWith({ timeoutSeconds: 540, memory: '512MB' })
  .pubsub.schedule('0 2 * * 0')
  .timeZone('Asia/Riyadh')
  .onRun(async () => {
    const db = admin.firestore();
    let lastDoc: admin.firestore.QueryDocumentSnapshot | null = null;
    let scanned = 0;

    while (scanned < 2500) {
      let q: admin.firestore.Query = db.collection('users').orderBy(admin.firestore.FieldPath.documentId()).limit(120);
      if (lastDoc) q = q.startAfter(lastDoc);
      const snap = await q.get();
      if (snap.empty) break;

      for (const doc of snap.docs) {
        lastDoc = doc;
        scanned += 1;
        const uid = doc.id;

        const ordersSnap = await db.collection('orders').where('customerUid', '==', uid).limit(80).get();
        let totalSpend = 0;
        let lastOrderAt: number | null = null;

        for (const o of ordersSnap.docs) {
          const d = o.data() as { total?: unknown; createdAt?: unknown };
          totalSpend += Number(d.total ?? 0) || 0;
          const t = toMillis(d.createdAt);
          if (t != null && (!lastOrderAt || t > lastOrderAt)) lastOrderAt = t;
        }

        const udata = doc.data() as { createdAt?: unknown } | undefined;
        const label = classifySegment({
          orderCount: ordersSnap.size,
          totalSpend,
          lastOrderAt,
          accountCreatedAt: toMillis(udata?.createdAt ?? null),
        });

        await doc.ref.update({
          'segment.label': label,
          'segment.calculatedAt': Date.now(),
          'segment.orderCount': ordersSnap.size,
          'segment.totalSpend': Math.round(totalSpend * 100) / 100,
        });
      }
    }

    return null;
  });

export const adminSendSegmentPromo = functions
  .runWith({ timeoutSeconds: 240, memory: '256MB' })
  .https.onCall(
    async (
      data: { segment?: string; title?: string; body?: string; discountCode?: string },
      context,
    ) => {
      if (!context.auth?.uid) {
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
      }
      const db = admin.firestore();
      const adminSnap = await db.doc(`users/${context.auth.uid}`).get();
      if ((adminSnap.data() as { role?: string } | undefined)?.role !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Admin required.');
      }

      const segment = String(data?.segment ?? '').trim();
      const title = String(data?.title ?? '').trim().slice(0, 80);
      let body = String(data?.body ?? '').trim().slice(0, 260);
      if (!segment || !title || !body) {
        throw new functions.https.HttpsError('invalid-argument', 'segment, title, body required.');
      }

      const snap = await db.collection('users').where('segment.label', '==', segment).limit(200).get();
      const now = Date.now();
      const WEEK_MS = 7 * DAY_MS;
      const messages: Array<Parameters<typeof sendExpoPushBatched>[0][number]> = [];
      const updates: Promise<unknown>[] = [];

      for (const doc of snap.docs) {
        const u = doc.data() as {
          expoPushToken?: string;
          firstName?: string;
          displayName?: string;
          segmentPromoAt?: number;
          reorderPrediction?: { lastOrderAt?: number };
        };
        const token = u.expoPushToken;
        if (!token) continue;
        if (u.segmentPromoAt && now - u.segmentPromoAt < WEEK_MS) continue;

        const firstPick =
          typeof u.firstName === 'string' && u.firstName.trim()
            ? u.firstName.trim().split(/\s+/)[0]!
            : (u.displayName ?? 'Friend').trim().split(/\s+/)[0]!;

        const lo = u.reorderPrediction?.lastOrderAt;
        const lastOrderDaysAgo =
          typeof lo === 'number' ? String(Math.max(0, Math.round((now - lo) / DAY_MS))) : '';

        let personalized = body
          .replace(/\{firstName\}/gi, firstPick)
          .replace(/\{lastOrderDaysAgo\}/gi, lastOrderDaysAgo || '—');

        const code = String(data?.discountCode ?? '').trim();
        if (code) {
          personalized = `${personalized} · ${code}`.slice(0, 260);
        }

        messages.push({
          to: token,
          sound: 'default' as const,
          title,
          body: personalized,
          channelId: PUSH_CHANNEL.PROMO,
          categoryId: PUSH_CHANNEL.PROMO,
          data: { kind: 'segment_promo', segment },
        });

        updates.push(doc.ref.update({ segmentPromoAt: now }));
      }

      await sendExpoPushBatched(messages);
      await Promise.all(updates);
      return { ok: true, count: messages.length };
    },
  );
