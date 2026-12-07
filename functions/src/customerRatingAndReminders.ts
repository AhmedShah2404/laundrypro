import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';

import { sendExpoPush } from './expoPush';
import { PUSH_CHANNEL } from './pushChannelIds';

function assertAppCheck(context: functions.https.CallableContext) {
  try {
    const v =
      (((functions.config() as { security?: { enforce_appcheck?: string } }).security ?? {}).enforce_appcheck ?? '') ??
      '';
    if (String(v).toLowerCase() === 'true') {
      if (!(context as { app?: unknown }).app) {
        throw new functions.https.HttpsError('failed-precondition', 'App Check required.');
      }
    }
  } catch {
    /* ignore malformed config */
  }
}

/** When an order transitions to delivered, queue a delayed “rate delivery” Expo push (~15 minutes). */
export const enqueueDeliveredRatingPrompt = functions.firestore
  .document('orders/{orderId}')
  .onUpdate(async (change, context) => {
    if (!change.after.exists || !change.before.exists) return;
    const before = change.before.data() as { status?: string; ratingReminderQueued?: boolean } | undefined;
    const after = change.after.data() as
      | { status?: string; customerUid?: string; id?: string; ratingReminderQueued?: boolean }
      | undefined;
    if (after?.status !== 'delivered' || before?.status === 'delivered') return;
    if (after?.ratingReminderQueued) return;
    const uid = String(after?.customerUid ?? '');
    if (!uid) return;

    const orderId = String(context.params.orderId);
    const db = admin.firestore();
    const sendAtMs = Date.now() + 15 * 60 * 1000;

    await change.after.ref.set(
      { ratingReminderQueued: true, ratingReminderEnqueueAt: admin.firestore.FieldValue.serverTimestamp() },
      { merge: true },
    );

    await db.collection('ratingReminderJobs').doc(orderId).set(
      {
        orderId,
        customerUid: uid,
        sendAtMs,
        processed: false,
        createdAt: Date.now(),
      },
      { merge: true },
    );
  });

export const flushRatingReminderJobs = functions.pubsub.schedule('every 5 minutes').onRun(async () => {
  const db = admin.firestore();
  const now = Date.now();
  const q = db
    .collection('ratingReminderJobs')
    .where('processed', '==', false)
    .where('sendAtMs', '<=', now)
    .limit(40);
  const snap = await q.get();
  if (snap.empty) return null;

  for (const doc of snap.docs) {
    const row = doc.data() as {
      customerUid?: string;
      orderId?: string;
    };
    const customerUid = String(row.customerUid ?? '');
    const orderId = String(row.orderId ?? doc.id ?? '');
    if (!customerUid || !orderId) {
      await doc.ref.set({ processed: true, skipReason: 'bad_row', processedAt: Date.now() }, { merge: true });
      continue;
    }

    try {
      const userSnap = await db.doc(`users/${customerUid}`).get();
      const token = (userSnap.data() as { expoPushToken?: string } | undefined)?.expoPushToken;
      if (!token) {
        await doc.ref.set({ processed: true, processedAt: Date.now(), skipReason: 'no_token' }, { merge: true });
        continue;
      }

      await sendExpoPush([
        {
          to: token,
          sound: 'default',
          title: 'How was your delivery?',
          body: 'Rate in 10 seconds — quick stars & tags.',
          channelId: PUSH_CHANNEL.ORDERS,
          categoryId: PUSH_CHANNEL.ORDERS,
          data: {
            screen: 'rate_order',
            orderId,
          },
        },
      ]);

      await doc.ref.set({ processed: true, processedAt: Date.now() }, { merge: true });
    } catch (e) {
      await doc.ref.set(
        {
          processed: true,
          processedAt: Date.now(),
          error: e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200),
        },
        { merge: true },
      );
    }
  }
  return null;
});

/** Customer rating: validates ownership + delivered, writes nested rating doc, updates driver stats. */
export const submitCustomerOrderRating = functions.https.onCall(
  async (
    data: { orderId?: string; stars?: number; tags?: string[]; comment?: string },
    context,
  ) => {
    if (!context.auth?.uid) {
      throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    assertAppCheck(context);
    const orderId = String(data?.orderId ?? '').trim();
    const stars = Math.min(5, Math.max(1, Math.floor(Number(data?.stars) || 0)));
    const tags = Array.isArray(data?.tags)
      ? data!.tags!.filter((t): t is string => typeof t === 'string').map((t) => t.trim().slice(0, 64)).slice(0, 12)
      : [];
    const comment = String(data?.comment ?? '').trim().slice(0, 1200);
    if (!orderId) throw new functions.https.HttpsError('invalid-argument', 'orderId required.');
    if (stars < 1) throw new functions.https.HttpsError('invalid-argument', 'stars required.');

    const db = admin.firestore();
    const orderRef = db.doc(`orders/${orderId}`);
    const ratingRef = orderRef.collection('rating').doc('customer');
    let driverUidOut: string | null = null;

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) throw new functions.https.HttpsError('not-found', 'Order not found.');
      const o = snap.data() as {
        customerUid?: string;
        status?: string;
        driverUid?: string | null;
        ratingSubmittedAt?: number;
      };
      if (o.customerUid !== context.auth!.uid) {
        throw new functions.https.HttpsError('permission-denied', 'Not your order.');
      }
      if (o.status !== 'delivered') {
        throw new functions.https.HttpsError('failed-precondition', 'Order not delivered.');
      }
      if (typeof o.ratingSubmittedAt === 'number' && o.ratingSubmittedAt > 0) {
        throw new functions.https.HttpsError('already-exists', 'Already rated.');
      }

      const driverUid = o.driverUid ?? null;
      driverUidOut = driverUid ?? null;

      tx.set(orderRef, { ratingSubmittedAt: Date.now() }, { merge: true });
      tx.set(ratingRef, {
        stars,
        tags,
        comment,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    const driverUid = driverUidOut ?? undefined;
    if (driverUid) {
      const statsRef = db.doc(`drivers/${driverUid}/stats/summary`);
      await db.runTransaction(async (tx) => {
        const s = await tx.get(statsRef);
        const cur = (s.data() as { avgRating?: number; totalRatings?: number }) ?? {};
        const prevTotal = Number(cur.totalRatings ?? 0);
        const prevAvg = Number(cur.avgRating ?? NaN);
        const n = prevTotal + 1;
        const baseAvg = Number.isFinite(prevAvg) ? prevAvg : stars;
        const newAvg =
          prevTotal <= 0 ? stars : Math.round(((baseAvg * prevTotal + stars) / n) * 100) / 100;
        tx.set(
          statsRef,
          {
            avgRating: newAvg,
            totalRatings: n,
            lastRatedAt: Date.now(),
          },
          { merge: true },
        );
      });
    }

    return { ok: true };
  },
);
