import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';
import Stripe from 'stripe';

import { sendExpoPush, sendExpoPushBatched } from './expoPush';
import { PUSH_CHANNEL } from './pushChannelIds';
import {
  geminiGenerate,
  geminiGenerateAssistantJson,
  geminiRecommendationsJson,
  geminiStainIdentifyJson,
  readGeminiApiKey,
  stainFallbackTip,
  stainStructuredFallback,
} from './mlGemini';
import { assistantRulesFallback, heuristicRecommendations, type RecLine } from './assistantFallback';
import { ASSISTANT_FEW_SHOT } from './assistantFewShot';

admin.initializeApp();

function stripeSecretKey(): string | undefined {
  const fromEnv = process.env.STRIPE_SECRET_KEY?.trim();
  if (fromEnv) return fromEnv;
  try {
    const cfg = functions.config() as { stripe?: { secret_key?: string } };
    const k = cfg.stripe?.secret_key?.trim();
    return k || undefined;
  } catch {
    return undefined;
  }
}

const stripeSecret = stripeSecretKey();
const stripe = stripeSecret
  ? new Stripe(stripeSecret, { apiVersion: '2023-10-16' })
  : null;

function isAppCheckRequired(): boolean {
  try {
    const v = (functions.config()?.security?.enforce_appcheck as string | undefined) ?? '';
    return String(v).toLowerCase() === 'true';
  } catch {
    return false;
  }
}

function assertAppCheck(context: functions.https.CallableContext) {
  if (!isAppCheckRequired()) return;
  // When App Check is enforced + present, this will be populated.
  // If missing, reject.
  if (!(context as any).app) {
    throw new functions.https.HttpsError('failed-precondition', 'App Check required.');
  }
}

async function assertAdmin(uid: string) {
  const snap = await admin.firestore().doc(`users/${uid}`).get();
  const role = (snap.data() as { role?: string } | undefined)?.role;
  if (role !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Admin required.');
  }
}

async function audit(params: { actorUid: string; action: string; target?: string; meta?: Record<string, unknown> }) {
  await admin.firestore().collection('auditLogs').add({
    actorUid: params.actorUid,
    action: params.action,
    target: params.target ?? null,
    meta: params.meta ?? {},
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
}

async function rateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<void> {
  const db = admin.firestore();
  const ref = db.doc(`rateLimits/${params.key}`);
  await db.runTransaction(async (tx) => {
    const now = Date.now();
    const snap = await tx.get(ref);
    const data = snap.exists ? (snap.data() as { count?: number; resetAt?: number }) : {};
    const resetAt = typeof data.resetAt === 'number' ? data.resetAt : 0;
    const isExpired = resetAt <= now;
    const nextResetAt = isExpired ? now + params.windowMs : resetAt;
    const nextCount = isExpired ? 1 : (Number(data.count ?? 0) + 1);
    if (nextCount > params.limit) {
      throw new functions.https.HttpsError('resource-exhausted', 'Too many requests. Try again shortly.');
    }
    tx.set(ref, { count: nextCount, resetAt: nextResetAt }, { merge: true });
  });
}

type CreatePaymentIntentInput = {
  amountSar: number;
  orderId?: string;
  /** Optional SAR tip mirrored on Stripe metadata for bookkeeping. */
  tipAmountSar?: number;
};

export const createPaymentIntent = functions.https.onCall(async (data: CreatePaymentIntentInput, context) => {
  if (!context.auth?.uid) {
    throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
  }
  assertAppCheck(context);
  await rateLimit({ key: `pi:${context.auth.uid}`, limit: 6, windowMs: 60_000 });
  if (!stripe) {
    throw new functions.https.HttpsError('failed-precondition', 'Stripe is not configured.');
  }
  const amountSar = Number(data?.amountSar);
  if (!Number.isFinite(amountSar) || amountSar <= 0) {
    throw new functions.https.HttpsError('invalid-argument', 'amountSar must be > 0.');
  }

  // If an orderId is provided, validate it server-side (ownership + amount).
  if (data?.orderId) {
    const orderSnap = await admin.firestore().doc(`orders/${data.orderId}`).get();
    if (!orderSnap.exists) {
      throw new functions.https.HttpsError('not-found', 'Order not found.');
    }
    const order = orderSnap.data() as { customerUid?: string; total?: number; status?: string } | undefined;
    if (order?.customerUid !== context.auth.uid) {
      throw new functions.https.HttpsError('permission-denied', 'Not your order.');
    }
    const expected = Math.round(Number(order?.total ?? 0) * 100) / 100;
    const provided = Math.round(amountSar * 100) / 100;
    if (!Number.isFinite(expected) || expected <= 0 || provided !== expected) {
      throw new functions.https.HttpsError('invalid-argument', 'Amount mismatch.');
    }
    if (order?.status === 'delivered') {
      throw new functions.https.HttpsError('failed-precondition', 'Order already delivered.');
    }
  }

  // Stripe expects the smallest unit. SAR is 2 decimals.
  const amount = Math.round(amountSar * 100);

  const tipMeta =
    data?.tipAmountSar != null && Number.isFinite(Number(data.tipAmountSar))
      ? String(Math.round(Number(data.tipAmountSar) * 100) / 100)
      : '';

  const intent = await stripe.paymentIntents.create(
    {
      amount,
      currency: 'sar',
      automatic_payment_methods: { enabled: true },
      metadata: {
        uid: context.auth.uid,
        orderId: data?.orderId ?? '',
        tipSar: tipMeta,
      },
    },
    { idempotencyKey: data?.orderId ? `order:${data.orderId}` : undefined },
  );

  return {
    clientSecret: intent.client_secret,
  };
});

export const adminApproveDriver = functions.https.onCall(async (data: { driverUid: string }, context) => {
  if (!context.auth?.uid) throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
  assertAppCheck(context);
  await assertAdmin(context.auth.uid);
  const driverUid = String(data?.driverUid ?? '').trim();
  if (!driverUid) throw new functions.https.HttpsError('invalid-argument', 'driverUid required.');
  await admin.firestore().doc(`drivers/${driverUid}`).set({ approved: true, updatedAt: Date.now() }, { merge: true });
  await audit({ actorUid: context.auth.uid, action: 'driver.approve', target: driverUid });
  return { ok: true };
});

export const adminRejectDriver = functions.https.onCall(async (data: { driverUid: string }, context) => {
  if (!context.auth?.uid) throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
  assertAppCheck(context);
  await assertAdmin(context.auth.uid);
  const driverUid = String(data?.driverUid ?? '').trim();
  if (!driverUid) throw new functions.https.HttpsError('invalid-argument', 'driverUid required.');
  await admin.firestore().doc(`drivers/${driverUid}`).delete();
  await audit({ actorUid: context.auth.uid, action: 'driver.reject', target: driverUid });
  return { ok: true };
});

export const adminSetUserRole = functions.https.onCall(async (data: { uid: string; role: 'admin' | 'customer' | 'driver' }, context) => {
  if (!context.auth?.uid) throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
  assertAppCheck(context);
  await assertAdmin(context.auth.uid);
  const uid = String(data?.uid ?? '').trim();
  const role = String(data?.role ?? '').trim();
  if (!uid) throw new functions.https.HttpsError('invalid-argument', 'uid required.');
  if (!['admin', 'customer', 'driver'].includes(role)) throw new functions.https.HttpsError('invalid-argument', 'invalid role.');
  await admin.firestore().doc(`users/${uid}`).set({ role, updatedAt: Date.now() }, { merge: true });
  await audit({ actorUid: context.auth.uid, action: 'user.role.set', target: uid, meta: { role } });
  return { ok: true };
});

/** Notify when an order becomes payable / visible to drivers (received), not on awaiting_payment draft. onWrite covers create + update. */
export const notifyDriversNewOrder = functions.firestore
  .document('orders/{orderId}')
  .onWrite(async (change, context) => {
    if (!change.after.exists) return;
    const before = change.before.exists ? (change.before.data() as { status?: string } | undefined) : undefined;
    const after = change.after.data() as { id?: string; total?: number; customerUid?: string; status?: string } | undefined;
    if (after?.status !== 'received') return;
    if (before?.status === 'received') return;

    const order = after;
    const db = admin.firestore();

    // Idempotency guard: if this function replays, don't spam drivers.
    const notifyRef = db.doc(`orders/${context.params.orderId}/_meta/notifications`);
    const already = await notifyRef.get();
    if (already.exists) return;

    const driversSnap = await db
      .collection('drivers')
      .where('approved', '==', true)
      .limit(25)
      .get();

    const messages = driversSnap.docs
      .map((d) => d.data() as { expoPushToken?: string })
      .map((d) => d.expoPushToken)
      .filter(Boolean)
      .map((token) => ({
        to: token as string,
        sound: 'default',
        title: 'New LaundryPro order',
        body: `Order ${order?.id ?? ''} • ${Number(order?.total ?? 0).toFixed(2)} SAR`,
        channelId: PUSH_CHANNEL.DRIVER,
        categoryId: PUSH_CHANNEL.DRIVER,
        data: { orderId: order?.id ?? context.params.orderId },
      }));

    if (messages.length === 0) return;

    await sendExpoPush(messages);

    await notifyRef.set({ sentAt: admin.firestore.FieldValue.serverTimestamp(), count: messages.length }, { merge: true });
  });

const CUSTOMER_NOTIFY_STATUSES = new Set(['received', 'processing', 'ready', 'delivered', 'cancelled']);

function customerCopyForOrderStatus(status: string, orderId: string): { title: string; body: string } | null {
  const id = orderId || 'order';
  switch (status) {
    case 'received':
      return { title: 'Order received', body: `We're on it — ${id} is confirmed.` };
    case 'processing':
      return { title: 'Cleaning in progress', body: `Your laundry for ${id} is being processed.` };
    case 'ready':
      return { title: 'Out for delivery', body: `${id} is on the way to you.` };
    case 'delivered':
      return { title: 'Delivered', body: `${id} has been delivered. Thank you!` };
    case 'cancelled':
      return { title: 'Order cancelled', body: `${id} was cancelled.` };
    default:
      return null;
  }
}

/** Notify the customer when order status advances (same channel/category as in-app `orders`). Uses onWrite so creates with `received` also notify. */
export const notifyCustomerOrderStatus = functions.firestore
  .document('orders/{orderId}')
  .onWrite(async (change, context) => {
    if (!change.after.exists) return;
    const beforeStatus = change.before.exists
      ? (change.before.data() as { status?: string } | undefined)?.status
      : undefined;
    const after = change.after.data() as
      | { status?: string; customerUid?: string; id?: string }
      | undefined;
    const afterStatus = after?.status;
    if (!afterStatus || beforeStatus === afterStatus) return;
    if (!CUSTOMER_NOTIFY_STATUSES.has(afterStatus)) return;

    const customerUid = after?.customerUid;
    if (!customerUid) return;

    const orderId = context.params.orderId;
    const db = admin.firestore();
    const idemRef = db.doc(`orders/${orderId}/_meta/customerStatusPush/${afterStatus}`);
    const idem = await idemRef.get();
    if (idem.exists) return;

    const copy = customerCopyForOrderStatus(afterStatus, after?.id ?? orderId);
    if (!copy) return;

    const userSnap = await db.doc(`users/${customerUid}`).get();
    const token = (userSnap.data() as { expoPushToken?: string } | undefined)?.expoPushToken;
    if (!token) return;

    await sendExpoPush([
      {
        to: token,
        sound: 'default',
        title: copy.title,
        body: copy.body,
        channelId: PUSH_CHANNEL.ORDERS,
        categoryId: PUSH_CHANNEL.ORDERS,
        data: { orderId: after?.id ?? orderId },
      },
    ]);

    await idemRef.set({ sentAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  });

/**
 * Admin-only marketing push. Sends to up to the first 250 user or driver docs (with tokens) — suitable for
 * early-stage lists; scale-out later with batched workers / topics.
 */
export const adminSendPromoBroadcast = functions
  .runWith({ timeoutSeconds: 120, memory: '256MB' })
  .https.onCall(async (data: { title?: string; body?: string; audience?: string }, context) => {
    if (!context.auth?.uid) {
      throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    assertAppCheck(context);
    await assertAdmin(context.auth.uid);
    await rateLimit({ key: `promo:${context.auth.uid}`, limit: 5, windowMs: 3_600_000 });

    const title = String(data?.title ?? '').trim().slice(0, 80);
    const body = String(data?.body ?? '').trim().slice(0, 240);
    if (!title || !body) {
      throw new functions.https.HttpsError('invalid-argument', 'title and body required.');
    }
    const audience = String(data?.audience ?? 'customers').trim();
    if (audience !== 'customers' && audience !== 'drivers') {
      throw new functions.https.HttpsError('invalid-argument', 'audience must be customers or drivers.');
    }

    const col = audience === 'drivers' ? 'drivers' : 'users';
    let q: admin.firestore.Query = admin.firestore().collection(col).select('expoPushToken');
    if (audience === 'drivers') {
      q = q.where('approved', '==', true);
    }
    const snap = await q.limit(250).get();

    const messages = snap.docs
      .map((d) => (d.data() as { expoPushToken?: string }).expoPushToken)
      .filter((t): t is string => Boolean(t && typeof t === 'string'))
      .map((to) => ({
        to,
        sound: 'default' as const,
        title,
        body,
        channelId: PUSH_CHANNEL.PROMO,
        categoryId: PUSH_CHANNEL.PROMO,
        data: { kind: 'promo' },
      }));

    await sendExpoPushBatched(messages);
    await audit({
      actorUid: context.auth.uid,
      action: 'push.promo_broadcast',
      meta: { audience, count: messages.length },
    });
    return { ok: true, count: messages.length };
  });

function clipText(s: string | undefined, max: number): string {
  if (!s) return '';
  const t = s.trim();
  return t.length <= max ? t : `${t.slice(0, max)}…`;
}

type AssistantContextPayload = {
  userName?: string;
  activeOrdersJSON?: string;
  recentOrdersJSON?: string;
  storeStatus?: string;
  catalogSummaryJSON?: string;
};

const ASSISTANT_SYSTEM = [
  `You are LoomiLaundry's concise in-app assistant for a laundry pickup service in Saudi Arabia (SAR).
Stay practical: services, pickup/delivery timing, pricing context from the catalog snapshot when provided, order tracking, and support via WhatsApp on Home when relevant.
Keep answers under ~140 words unless the user asks for more detail. Never invent regulatory claims.`,
  `Locales: if the user writes in Arabic, answer in clear Modern Standard Arabic unless they mix languages.`,
  `Safety: keep stain and care advice conservative — prefer blotting, cool water tests, and sending items to the facility over aggressive home chemistry.`,
].join('\n');

function buildAssistantPrompt(ctx?: AssistantContextPayload): string {
  const userName = clipText(ctx?.userName, 160) || 'Guest';
  const activeOrdersJSON = clipText(ctx?.activeOrdersJSON, 3500) || '[]';
  const recentOrdersJSON = clipText(ctx?.recentOrdersJSON, 3500) || '[]';
  const storeStatus = clipText(ctx?.storeStatus, 500) || 'unknown';
  const catalogSummaryJSON = clipText(ctx?.catalogSummaryJSON, 4500) || '[]';

  const LOOMI_BLOCK = [
    `You are Loomi, the friendly AI assistant for Loomi Laundry.`,
    `You help customers track orders, answer laundry care questions, and make reordering easy.`,
    `Current user: ${userName}`,
    `Active orders: ${activeOrdersJSON}`,
    `Recent orders: ${recentOrdersJSON}`,
    `Store status: ${storeStatus}`,
    `Catalog: ${catalogSummaryJSON}`,
    `Always respond in the same language the user writes in (Arabic or English).`,
    `Keep responses short and friendly. Use bullet points for lists.`,
    `If the user clearly wants to reorder a specific order from the context, set assistantAction to "reorder" and assistantOrderId to that id.`,
    `If they want tracking for a specific order, set assistantAction to "track" and assistantOrderId.`,
  ].join('\n');

  return `${ASSISTANT_SYSTEM}

${LOOMI_BLOCK}

${ASSISTANT_FEW_SHOT}`;
}

export const assistantSuggest = functions.https.onCall(
  async (
    data: { message?: string; context?: AssistantContextPayload },
    context,
  ) => {
    if (!context.auth?.uid) {
      throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    assertAppCheck(context);
    await rateLimit({ key: `assist:${context.auth.uid}`, limit: 30, windowMs: 60_000 });

    const message = String(data?.message ?? '').trim();
    if (!message) {
      throw new functions.https.HttpsError('invalid-argument', 'message required.');
    }
    if (message.length > 4000) {
      throw new functions.https.HttpsError('invalid-argument', 'message too long.');
    }

    const prompt = buildAssistantPrompt(data?.context);

    if (!readGeminiApiKey()) {
      const fb = assistantRulesFallback(message);
      return {
        reply: fb.reply,
        intents: fb.intents,
        source: 'rules' as const,
        assistantAction: null as string | null,
        assistantOrderId: null as string | null,
      };
    }

    try {
      const structured = await geminiGenerateAssistantJson(prompt, message);
      return {
        reply: structured.reply,
        intents: structured.intents.length ? structured.intents : ['general'],
        source: 'gemini_structured' as const,
        assistantAction: structured.assistantAction ?? null,
        assistantOrderId: structured.assistantOrderId ?? null,
      };
    } catch {
      const reply = await geminiGenerate({
        systemPrompt: prompt,
        userText: message,
        maxOutputTokens: 400,
      });
      return {
        reply,
        intents: ['unstructured_fallback'],
        source: 'gemini' as const,
        assistantAction: null,
        assistantOrderId: null,
      };
    }
  },
);

const RECO_SYSTEM = `You personalize laundry marketplace recommendations.
Inputs are inferred purchase titles with counts. Output up to 4 succinct SKU-style labels (≤70 chars) Saudi context, SAR prices unknown — never invent numbers.
Rationale: single sentence about cadence, garment care, or pickup bundling. If history empty, diversify wash-fold, specialty garments, bedding, shoes.`;

export const recommendNextItems = functions.https.onCall(async (data: { lines?: RecLine[] }, context) => {
  if (!context.auth?.uid) {
    throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
  }
  assertAppCheck(context);
  await rateLimit({ key: `reco:${context.auth.uid}`, limit: 24, windowMs: 60_000 });

  const raw = Array.isArray(data?.lines) ? data.lines : [];
  const lines: RecLine[] = [];
  const seen = new Set<string>();
  for (const row of raw) {
    const title = String((row as { title?: unknown })?.title ?? '')
      .trim()
      .slice(0, 120);
    const count = Number((row as { count?: unknown })?.count ?? 0);
    if (!title || !Number.isFinite(count) || count < 1) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push({ title, count: Math.min(Math.floor(count), 999) });
    if (lines.length >= 25) break;
  }

  if (!readGeminiApiKey()) {
    return { items: heuristicRecommendations(lines), source: 'heuristic' as const };
  }

  const summary =
    lines.length === 0
      ? '(No structured history provided — diversify SKUs)'
      : `Purchase frequency snapshot:\n${lines.map((l) => `- ${l.title}: ${l.count}x`).join('\n')}`;
  try {
    const gem = await geminiRecommendationsJson(summary, RECO_SYSTEM);
    if (gem.length === 0) {
      return { items: heuristicRecommendations(lines), source: 'heuristic' as const };
    }
    return { items: gem, source: 'gemini_structured' as const };
  } catch {
    return { items: heuristicRecommendations(lines), source: 'heuristic' as const };
  }
});

type StainAnalyzeInput = {
  stainType?: string;
  stainLabel?: string;
  fabricHint?: string;
  imageBase64?: string;
  imageMime?: string;
};

export const stainAnalyze = functions.https.onCall(async (data: StainAnalyzeInput, context) => {
  if (!context.auth?.uid) {
    throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
  }
  assertAppCheck(context);
  await rateLimit({ key: `stain:${context.auth.uid}`, limit: 20, windowMs: 60_000 });

  const stainType = String(data?.stainType ?? '').trim().toLowerCase();
  if (!stainType || stainType.length > 64) {
    throw new functions.https.HttpsError('invalid-argument', 'stainType required.');
  }

  const stainLabel = String(data?.stainLabel ?? '').trim().slice(0, 120);
  const fabricHint = String(data?.fabricHint ?? '').trim().slice(0, 200);
  let imageBase64 = String(data?.imageBase64 ?? '').trim().replace(/\s/g, '');
  const imageMimeRaw = String(data?.imageMime ?? 'image/jpeg').trim().toLowerCase();
  let imageMime: string = 'image/jpeg';
  if (imageMimeRaw === 'image/png' || imageMimeRaw === 'image/webp') {
    imageMime = imageMimeRaw;
  } else if (imageMimeRaw === 'image/jpeg' || imageMimeRaw === 'image/jpg') {
    imageMime = 'image/jpeg';
  }
  if (imageBase64.length > 1_700_000) {
    imageBase64 = imageBase64.slice(0, 1_700_000);
  }

  if (imageBase64) {
    if (readGeminiApiKey()) {
      try {
        const v = await geminiStainIdentifyJson({ mimeType: imageMime, base64: imageBase64 });
        const suggestion = [
          `• ${v.stainType}`,
          `• Recommended service: ${v.recommendedService}`,
          `• Confidence: ~${Math.round(v.confidence * 100)}%`,
          `• Driver tip: ${v.driverTip}`,
        ].join('\n');
        return {
          suggestion,
          source: 'gemini' as const,
          stainType: v.stainType,
          confidence: v.confidence,
          recommendedService: v.recommendedService,
          driverTip: v.driverTip,
        };
      } catch {
        const fb = stainStructuredFallback(stainType, stainLabel);
        const suggestion = stainFallbackTip(stainType);
        return {
          suggestion,
          source: 'rules' as const,
          stainType: fb.stainType,
          confidence: fb.confidence,
          recommendedService: fb.recommendedService,
          driverTip: fb.driverTip,
        };
      }
    }
    const fb = stainStructuredFallback(stainType, stainLabel);
    return {
      suggestion: stainFallbackTip(stainType),
      source: 'rules' as const,
      stainType: fb.stainType,
      confidence: fb.confidence,
      recommendedService: fb.recommendedService,
      driverTip: fb.driverTip,
    };
  }

  const userText = [
    `Stain category id: ${stainType}.`,
    stainLabel ? `User label: ${stainLabel}.` : '',
    fabricHint ? `Fabric / care note: ${fabricHint}.` : '',
    'No photo. Give best-practice care steps for this stain type.',
    'Format: 3–6 short bullet lines. No medical claims. Remind that shop staff confirm before processing.',
  ]
    .filter(Boolean)
    .join('\n');

  const fb = stainStructuredFallback(stainType, stainLabel);

  if (!readGeminiApiKey()) {
    return {
      suggestion: stainFallbackTip(stainType),
      source: 'rules' as const,
      stainType: fb.stainType,
      confidence: fb.confidence,
      recommendedService: fb.recommendedService,
      driverTip: fb.driverTip,
    };
  }

  const suggestion = await geminiGenerate({
    systemPrompt:
      'You are a professional laundry spot-treatment guide. Be conservative; prefer blotting and cool water; match chemistry to stain class; avoid heat-setting until the mark lifts.',
    userText,
    maxOutputTokens: 400,
  });
  return {
    suggestion,
    source: 'gemini' as const,
    stainType: fb.stainType,
    confidence: Math.max(fb.confidence, 0.45),
    recommendedService: fb.recommendedService,
    driverTip: fb.driverTip,
  };
});

export { reorderPredictionDaily } from './reorderPredictor';
export { optimiseDriverRoute } from './routeOptimiser';
export { computeUserSegmentsWeekly, adminSendSegmentPromo } from './segmentation';
export {
  enqueueDeliveredRatingPrompt,
  flushRatingReminderJobs,
  submitCustomerOrderRating,
} from './customerRatingAndReminders';
