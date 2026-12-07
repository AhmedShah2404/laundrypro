"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitCustomerOrderRating = exports.flushRatingReminderJobs = exports.enqueueDeliveredRatingPrompt = exports.adminSendSegmentPromo = exports.computeUserSegmentsWeekly = exports.optimiseDriverRoute = exports.reorderPredictionDaily = exports.stainAnalyze = exports.recommendNextItems = exports.assistantSuggest = exports.adminSendPromoBroadcast = exports.notifyCustomerOrderStatus = exports.notifyDriversNewOrder = exports.adminSetUserRole = exports.adminRejectDriver = exports.adminApproveDriver = exports.createPaymentIntent = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions"));
const stripe_1 = __importDefault(require("stripe"));
const expoPush_1 = require("./expoPush");
const pushChannelIds_1 = require("./pushChannelIds");
const mlGemini_1 = require("./mlGemini");
const assistantFallback_1 = require("./assistantFallback");
const assistantFewShot_1 = require("./assistantFewShot");
admin.initializeApp();
function stripeSecretKey() {
    const fromEnv = process.env.STRIPE_SECRET_KEY?.trim();
    if (fromEnv)
        return fromEnv;
    try {
        const cfg = functions.config();
        const k = cfg.stripe?.secret_key?.trim();
        return k || undefined;
    }
    catch {
        return undefined;
    }
}
const stripeSecret = stripeSecretKey();
const stripe = stripeSecret
    ? new stripe_1.default(stripeSecret, { apiVersion: '2023-10-16' })
    : null;
function isAppCheckRequired() {
    try {
        const v = functions.config()?.security?.enforce_appcheck ?? '';
        return String(v).toLowerCase() === 'true';
    }
    catch {
        return false;
    }
}
function assertAppCheck(context) {
    if (!isAppCheckRequired())
        return;
    // When App Check is enforced + present, this will be populated.
    // If missing, reject.
    if (!context.app) {
        throw new functions.https.HttpsError('failed-precondition', 'App Check required.');
    }
}
async function assertAdmin(uid) {
    const snap = await admin.firestore().doc(`users/${uid}`).get();
    const role = snap.data()?.role;
    if (role !== 'admin') {
        throw new functions.https.HttpsError('permission-denied', 'Admin required.');
    }
}
async function audit(params) {
    await admin.firestore().collection('auditLogs').add({
        actorUid: params.actorUid,
        action: params.action,
        target: params.target ?? null,
        meta: params.meta ?? {},
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
}
async function rateLimit(params) {
    const db = admin.firestore();
    const ref = db.doc(`rateLimits/${params.key}`);
    await db.runTransaction(async (tx) => {
        const now = Date.now();
        const snap = await tx.get(ref);
        const data = snap.exists ? snap.data() : {};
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
exports.createPaymentIntent = functions.https.onCall(async (data, context) => {
    if (!context.auth?.uid) {
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    assertAppCheck(context);
    await rateLimit({ key: `pi:${context.auth.uid}`, limit: 6, windowMs: 60000 });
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
        const order = orderSnap.data();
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
    const tipMeta = data?.tipAmountSar != null && Number.isFinite(Number(data.tipAmountSar))
        ? String(Math.round(Number(data.tipAmountSar) * 100) / 100)
        : '';
    const intent = await stripe.paymentIntents.create({
        amount,
        currency: 'sar',
        automatic_payment_methods: { enabled: true },
        metadata: {
            uid: context.auth.uid,
            orderId: data?.orderId ?? '',
            tipSar: tipMeta,
        },
    }, { idempotencyKey: data?.orderId ? `order:${data.orderId}` : undefined });
    return {
        clientSecret: intent.client_secret,
    };
});
exports.adminApproveDriver = functions.https.onCall(async (data, context) => {
    if (!context.auth?.uid)
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    assertAppCheck(context);
    await assertAdmin(context.auth.uid);
    const driverUid = String(data?.driverUid ?? '').trim();
    if (!driverUid)
        throw new functions.https.HttpsError('invalid-argument', 'driverUid required.');
    await admin.firestore().doc(`drivers/${driverUid}`).set({ approved: true, updatedAt: Date.now() }, { merge: true });
    await audit({ actorUid: context.auth.uid, action: 'driver.approve', target: driverUid });
    return { ok: true };
});
exports.adminRejectDriver = functions.https.onCall(async (data, context) => {
    if (!context.auth?.uid)
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    assertAppCheck(context);
    await assertAdmin(context.auth.uid);
    const driverUid = String(data?.driverUid ?? '').trim();
    if (!driverUid)
        throw new functions.https.HttpsError('invalid-argument', 'driverUid required.');
    await admin.firestore().doc(`drivers/${driverUid}`).delete();
    await audit({ actorUid: context.auth.uid, action: 'driver.reject', target: driverUid });
    return { ok: true };
});
exports.adminSetUserRole = functions.https.onCall(async (data, context) => {
    if (!context.auth?.uid)
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    assertAppCheck(context);
    await assertAdmin(context.auth.uid);
    const uid = String(data?.uid ?? '').trim();
    const role = String(data?.role ?? '').trim();
    if (!uid)
        throw new functions.https.HttpsError('invalid-argument', 'uid required.');
    if (!['admin', 'customer', 'driver'].includes(role))
        throw new functions.https.HttpsError('invalid-argument', 'invalid role.');
    await admin.firestore().doc(`users/${uid}`).set({ role, updatedAt: Date.now() }, { merge: true });
    await audit({ actorUid: context.auth.uid, action: 'user.role.set', target: uid, meta: { role } });
    return { ok: true };
});
/** Notify when an order becomes payable / visible to drivers (received), not on awaiting_payment draft. onWrite covers create + update. */
exports.notifyDriversNewOrder = functions.firestore
    .document('orders/{orderId}')
    .onWrite(async (change, context) => {
    if (!change.after.exists)
        return;
    const before = change.before.exists ? change.before.data() : undefined;
    const after = change.after.data();
    if (after?.status !== 'received')
        return;
    if (before?.status === 'received')
        return;
    const order = after;
    const db = admin.firestore();
    // Idempotency guard: if this function replays, don't spam drivers.
    const notifyRef = db.doc(`orders/${context.params.orderId}/_meta/notifications`);
    const already = await notifyRef.get();
    if (already.exists)
        return;
    const driversSnap = await db
        .collection('drivers')
        .where('approved', '==', true)
        .limit(25)
        .get();
    const messages = driversSnap.docs
        .map((d) => d.data())
        .map((d) => d.expoPushToken)
        .filter(Boolean)
        .map((token) => ({
        to: token,
        sound: 'default',
        title: 'New LaundryPro order',
        body: `Order ${order?.id ?? ''} • ${Number(order?.total ?? 0).toFixed(2)} SAR`,
        channelId: pushChannelIds_1.PUSH_CHANNEL.DRIVER,
        categoryId: pushChannelIds_1.PUSH_CHANNEL.DRIVER,
        data: { orderId: order?.id ?? context.params.orderId },
    }));
    if (messages.length === 0)
        return;
    await (0, expoPush_1.sendExpoPush)(messages);
    await notifyRef.set({ sentAt: admin.firestore.FieldValue.serverTimestamp(), count: messages.length }, { merge: true });
});
const CUSTOMER_NOTIFY_STATUSES = new Set(['received', 'processing', 'ready', 'delivered', 'cancelled']);
function customerCopyForOrderStatus(status, orderId) {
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
exports.notifyCustomerOrderStatus = functions.firestore
    .document('orders/{orderId}')
    .onWrite(async (change, context) => {
    if (!change.after.exists)
        return;
    const beforeStatus = change.before.exists
        ? change.before.data()?.status
        : undefined;
    const after = change.after.data();
    const afterStatus = after?.status;
    if (!afterStatus || beforeStatus === afterStatus)
        return;
    if (!CUSTOMER_NOTIFY_STATUSES.has(afterStatus))
        return;
    const customerUid = after?.customerUid;
    if (!customerUid)
        return;
    const orderId = context.params.orderId;
    const db = admin.firestore();
    const idemRef = db.doc(`orders/${orderId}/_meta/customerStatusPush/${afterStatus}`);
    const idem = await idemRef.get();
    if (idem.exists)
        return;
    const copy = customerCopyForOrderStatus(afterStatus, after?.id ?? orderId);
    if (!copy)
        return;
    const userSnap = await db.doc(`users/${customerUid}`).get();
    const token = userSnap.data()?.expoPushToken;
    if (!token)
        return;
    await (0, expoPush_1.sendExpoPush)([
        {
            to: token,
            sound: 'default',
            title: copy.title,
            body: copy.body,
            channelId: pushChannelIds_1.PUSH_CHANNEL.ORDERS,
            categoryId: pushChannelIds_1.PUSH_CHANNEL.ORDERS,
            data: { orderId: after?.id ?? orderId },
        },
    ]);
    await idemRef.set({ sentAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
});
/**
 * Admin-only marketing push. Sends to up to the first 250 user or driver docs (with tokens) — suitable for
 * early-stage lists; scale-out later with batched workers / topics.
 */
exports.adminSendPromoBroadcast = functions
    .runWith({ timeoutSeconds: 120, memory: '256MB' })
    .https.onCall(async (data, context) => {
    if (!context.auth?.uid) {
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    assertAppCheck(context);
    await assertAdmin(context.auth.uid);
    await rateLimit({ key: `promo:${context.auth.uid}`, limit: 5, windowMs: 3600000 });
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
    let q = admin.firestore().collection(col).select('expoPushToken');
    if (audience === 'drivers') {
        q = q.where('approved', '==', true);
    }
    const snap = await q.limit(250).get();
    const messages = snap.docs
        .map((d) => d.data().expoPushToken)
        .filter((t) => Boolean(t && typeof t === 'string'))
        .map((to) => ({
        to,
        sound: 'default',
        title,
        body,
        channelId: pushChannelIds_1.PUSH_CHANNEL.PROMO,
        categoryId: pushChannelIds_1.PUSH_CHANNEL.PROMO,
        data: { kind: 'promo' },
    }));
    await (0, expoPush_1.sendExpoPushBatched)(messages);
    await audit({
        actorUid: context.auth.uid,
        action: 'push.promo_broadcast',
        meta: { audience, count: messages.length },
    });
    return { ok: true, count: messages.length };
});
function clipText(s, max) {
    if (!s)
        return '';
    const t = s.trim();
    return t.length <= max ? t : `${t.slice(0, max)}…`;
}
const ASSISTANT_SYSTEM = [
    `You are LoomiLaundry's concise in-app assistant for a laundry pickup service in Saudi Arabia (SAR).
Stay practical: services, pickup/delivery timing, pricing context from the catalog snapshot when provided, order tracking, and support via WhatsApp on Home when relevant.
Keep answers under ~140 words unless the user asks for more detail. Never invent regulatory claims.`,
    `Locales: if the user writes in Arabic, answer in clear Modern Standard Arabic unless they mix languages.`,
    `Safety: keep stain and care advice conservative — prefer blotting, cool water tests, and sending items to the facility over aggressive home chemistry.`,
].join('\n');
function buildAssistantPrompt(ctx) {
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

${assistantFewShot_1.ASSISTANT_FEW_SHOT}`;
}
exports.assistantSuggest = functions.https.onCall(async (data, context) => {
    if (!context.auth?.uid) {
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    assertAppCheck(context);
    await rateLimit({ key: `assist:${context.auth.uid}`, limit: 30, windowMs: 60000 });
    const message = String(data?.message ?? '').trim();
    if (!message) {
        throw new functions.https.HttpsError('invalid-argument', 'message required.');
    }
    if (message.length > 4000) {
        throw new functions.https.HttpsError('invalid-argument', 'message too long.');
    }
    const prompt = buildAssistantPrompt(data?.context);
    if (!(0, mlGemini_1.readGeminiApiKey)()) {
        const fb = (0, assistantFallback_1.assistantRulesFallback)(message);
        return {
            reply: fb.reply,
            intents: fb.intents,
            source: 'rules',
            assistantAction: null,
            assistantOrderId: null,
        };
    }
    try {
        const structured = await (0, mlGemini_1.geminiGenerateAssistantJson)(prompt, message);
        return {
            reply: structured.reply,
            intents: structured.intents.length ? structured.intents : ['general'],
            source: 'gemini_structured',
            assistantAction: structured.assistantAction ?? null,
            assistantOrderId: structured.assistantOrderId ?? null,
        };
    }
    catch {
        const reply = await (0, mlGemini_1.geminiGenerate)({
            systemPrompt: prompt,
            userText: message,
            maxOutputTokens: 400,
        });
        return {
            reply,
            intents: ['unstructured_fallback'],
            source: 'gemini',
            assistantAction: null,
            assistantOrderId: null,
        };
    }
});
const RECO_SYSTEM = `You personalize laundry marketplace recommendations.
Inputs are inferred purchase titles with counts. Output up to 4 succinct SKU-style labels (≤70 chars) Saudi context, SAR prices unknown — never invent numbers.
Rationale: single sentence about cadence, garment care, or pickup bundling. If history empty, diversify wash-fold, specialty garments, bedding, shoes.`;
exports.recommendNextItems = functions.https.onCall(async (data, context) => {
    if (!context.auth?.uid) {
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    assertAppCheck(context);
    await rateLimit({ key: `reco:${context.auth.uid}`, limit: 24, windowMs: 60000 });
    const raw = Array.isArray(data?.lines) ? data.lines : [];
    const lines = [];
    const seen = new Set();
    for (const row of raw) {
        const title = String(row?.title ?? '')
            .trim()
            .slice(0, 120);
        const count = Number(row?.count ?? 0);
        if (!title || !Number.isFinite(count) || count < 1)
            continue;
        const key = title.toLowerCase();
        if (seen.has(key))
            continue;
        seen.add(key);
        lines.push({ title, count: Math.min(Math.floor(count), 999) });
        if (lines.length >= 25)
            break;
    }
    if (!(0, mlGemini_1.readGeminiApiKey)()) {
        return { items: (0, assistantFallback_1.heuristicRecommendations)(lines), source: 'heuristic' };
    }
    const summary = lines.length === 0
        ? '(No structured history provided — diversify SKUs)'
        : `Purchase frequency snapshot:\n${lines.map((l) => `- ${l.title}: ${l.count}x`).join('\n')}`;
    try {
        const gem = await (0, mlGemini_1.geminiRecommendationsJson)(summary, RECO_SYSTEM);
        if (gem.length === 0) {
            return { items: (0, assistantFallback_1.heuristicRecommendations)(lines), source: 'heuristic' };
        }
        return { items: gem, source: 'gemini_structured' };
    }
    catch {
        return { items: (0, assistantFallback_1.heuristicRecommendations)(lines), source: 'heuristic' };
    }
});
exports.stainAnalyze = functions.https.onCall(async (data, context) => {
    if (!context.auth?.uid) {
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    assertAppCheck(context);
    await rateLimit({ key: `stain:${context.auth.uid}`, limit: 20, windowMs: 60000 });
    const stainType = String(data?.stainType ?? '').trim().toLowerCase();
    if (!stainType || stainType.length > 64) {
        throw new functions.https.HttpsError('invalid-argument', 'stainType required.');
    }
    const stainLabel = String(data?.stainLabel ?? '').trim().slice(0, 120);
    const fabricHint = String(data?.fabricHint ?? '').trim().slice(0, 200);
    let imageBase64 = String(data?.imageBase64 ?? '').trim().replace(/\s/g, '');
    const imageMimeRaw = String(data?.imageMime ?? 'image/jpeg').trim().toLowerCase();
    let imageMime = 'image/jpeg';
    if (imageMimeRaw === 'image/png' || imageMimeRaw === 'image/webp') {
        imageMime = imageMimeRaw;
    }
    else if (imageMimeRaw === 'image/jpeg' || imageMimeRaw === 'image/jpg') {
        imageMime = 'image/jpeg';
    }
    if (imageBase64.length > 1700000) {
        imageBase64 = imageBase64.slice(0, 1700000);
    }
    if (imageBase64) {
        if ((0, mlGemini_1.readGeminiApiKey)()) {
            try {
                const v = await (0, mlGemini_1.geminiStainIdentifyJson)({ mimeType: imageMime, base64: imageBase64 });
                const suggestion = [
                    `• ${v.stainType}`,
                    `• Recommended service: ${v.recommendedService}`,
                    `• Confidence: ~${Math.round(v.confidence * 100)}%`,
                    `• Driver tip: ${v.driverTip}`,
                ].join('\n');
                return {
                    suggestion,
                    source: 'gemini',
                    stainType: v.stainType,
                    confidence: v.confidence,
                    recommendedService: v.recommendedService,
                    driverTip: v.driverTip,
                };
            }
            catch {
                const fb = (0, mlGemini_1.stainStructuredFallback)(stainType, stainLabel);
                const suggestion = (0, mlGemini_1.stainFallbackTip)(stainType);
                return {
                    suggestion,
                    source: 'rules',
                    stainType: fb.stainType,
                    confidence: fb.confidence,
                    recommendedService: fb.recommendedService,
                    driverTip: fb.driverTip,
                };
            }
        }
        const fb = (0, mlGemini_1.stainStructuredFallback)(stainType, stainLabel);
        return {
            suggestion: (0, mlGemini_1.stainFallbackTip)(stainType),
            source: 'rules',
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
    const fb = (0, mlGemini_1.stainStructuredFallback)(stainType, stainLabel);
    if (!(0, mlGemini_1.readGeminiApiKey)()) {
        return {
            suggestion: (0, mlGemini_1.stainFallbackTip)(stainType),
            source: 'rules',
            stainType: fb.stainType,
            confidence: fb.confidence,
            recommendedService: fb.recommendedService,
            driverTip: fb.driverTip,
        };
    }
    const suggestion = await (0, mlGemini_1.geminiGenerate)({
        systemPrompt: 'You are a professional laundry spot-treatment guide. Be conservative; prefer blotting and cool water; match chemistry to stain class; avoid heat-setting until the mark lifts.',
        userText,
        maxOutputTokens: 400,
    });
    return {
        suggestion,
        source: 'gemini',
        stainType: fb.stainType,
        confidence: Math.max(fb.confidence, 0.45),
        recommendedService: fb.recommendedService,
        driverTip: fb.driverTip,
    };
});
var reorderPredictor_1 = require("./reorderPredictor");
Object.defineProperty(exports, "reorderPredictionDaily", { enumerable: true, get: function () { return reorderPredictor_1.reorderPredictionDaily; } });
var routeOptimiser_1 = require("./routeOptimiser");
Object.defineProperty(exports, "optimiseDriverRoute", { enumerable: true, get: function () { return routeOptimiser_1.optimiseDriverRoute; } });
var segmentation_1 = require("./segmentation");
Object.defineProperty(exports, "computeUserSegmentsWeekly", { enumerable: true, get: function () { return segmentation_1.computeUserSegmentsWeekly; } });
Object.defineProperty(exports, "adminSendSegmentPromo", { enumerable: true, get: function () { return segmentation_1.adminSendSegmentPromo; } });
var customerRatingAndReminders_1 = require("./customerRatingAndReminders");
Object.defineProperty(exports, "enqueueDeliveredRatingPrompt", { enumerable: true, get: function () { return customerRatingAndReminders_1.enqueueDeliveredRatingPrompt; } });
Object.defineProperty(exports, "flushRatingReminderJobs", { enumerable: true, get: function () { return customerRatingAndReminders_1.flushRatingReminderJobs; } });
Object.defineProperty(exports, "submitCustomerOrderRating", { enumerable: true, get: function () { return customerRatingAndReminders_1.submitCustomerOrderRating; } });
//# sourceMappingURL=index.js.map