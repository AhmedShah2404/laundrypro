import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';

import { sendExpoPush } from './expoPush';
import { PUSH_CHANNEL } from './pushChannelIds';

const DAY_MS = 24 * 60 * 60 * 1000;

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const a = [...nums].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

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
  if (v && typeof v === 'object' && 'seconds' in v) {
    const s = Number((v as { seconds?: unknown }).seconds);
    if (Number.isFinite(s)) return s * 1000;
  }
  return null;
}

export const reorderPredictionDaily = functions
  .runWith({ timeoutSeconds: 540, memory: '512MB' })
  .pubsub.schedule('0 9 * * *')
  .timeZone('Asia/Riyadh')
  .onRun(async () => {
    const db = admin.firestore();
    let lastDoc: admin.firestore.QueryDocumentSnapshot | null = null;
    let scanned = 0;

    while (scanned < 900) {
      let q: admin.firestore.Query = db.collection('users').orderBy(admin.firestore.FieldPath.documentId()).limit(90);
      if (lastDoc) q = q.startAfter(lastDoc);
      const snap = await q.get();
      if (snap.empty) break;

      for (const doc of snap.docs) {
        lastDoc = doc;
        scanned += 1;
        const uid = doc.id;
        const expoPushToken = (doc.data() as { expoPushToken?: string } | undefined)?.expoPushToken;
        if (!expoPushToken) continue;

        const ordersSnap = await db
          .collection('orders')
          .where('customerUid', '==', uid)
          .orderBy('createdAt', 'desc')
          .limit(10)
          .get();

        if (ordersSnap.size < 2) continue;

        const times = ordersSnap.docs
          .map((d) => toMillis((d.data() as { createdAt?: unknown }).createdAt))
          .filter((x): x is number => typeof x === 'number' && x > 0)
          .sort((a, b) => b - a);

        if (times.length < 2) continue;

        const gaps: number[] = [];
        for (let i = 0; i < times.length - 1; i++) {
          gaps.push(times[i] - times[i + 1]);
        }

        const medGap = median(gaps);
        const avgIntervalDays = Math.round((medGap / DAY_MS) * 10) / 10;
        const lastOrderAt = times[0];
        const nextExpectedDate = lastOrderAt + medGap;

        await doc.ref.update({
          'reorderPrediction.nextExpectedDate': nextExpectedDate,
          'reorderPrediction.avgIntervalDays': avgIntervalDays,
          'reorderPrediction.lastCalculated': Date.now(),
          'reorderPrediction.lastOrderAt': lastOrderAt,
        });

        const now = Date.now();
        const inWindow = Math.abs(nextExpectedDate - now) <= 2 * DAY_MS;
        if (!inWindow) continue;

        const pred = doc.data()?.reorderPrediction as
          | { lastNotifiedAt?: number; lastOrderFingerprint?: string }
          | undefined;

        if (pred?.lastNotifiedAt && now - pred.lastNotifiedAt < 5 * DAY_MS) continue;

        const fp = `${Math.floor(lastOrderAt / DAY_MS)}_${Math.round(avgIntervalDays * 10)}`;
        if (
          pred?.lastOrderFingerprint === fp &&
          pred?.lastNotifiedAt &&
          now - pred.lastNotifiedAt < 7 * DAY_MS
        ) {
          continue;
        }

        const daysSince = Math.max(0, Math.round((now - lastOrderAt) / DAY_MS));
        const lastOrderId = ordersSnap.docs[0]?.id ?? '';

        await sendExpoPush([
          {
            to: expoPushToken,
            sound: 'default',
            title: 'Time to refresh your wardrobe? 👔',
            body: `Your last order was ${daysSince} days ago. Tap to reorder in seconds.`,
            channelId: PUSH_CHANNEL.PROMO,
            categoryId: PUSH_CHANNEL.PROMO,
            data: {
              screen: 'reorder',
              lastOrderId,
              kind: 'reorder_nudge',
            },
          },
        ]);

        await doc.ref.update({
          'reorderPrediction.lastNotifiedAt': now,
          'reorderPrediction.lastOrderFingerprint': fp,
        });
      }
    }

    return null;
  });
