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
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminSendSegmentPromo = exports.computeUserSegmentsWeekly = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions"));
const expoPush_1 = require("./expoPush");
const pushChannelIds_1 = require("./pushChannelIds");
const DAY_MS = 24 * 60 * 60 * 1000;
function toMillis(v) {
    if (typeof v === 'number' && Number.isFinite(v))
        return v;
    if (v &&
        typeof v === 'object' &&
        'toMillis' in v &&
        typeof v.toMillis === 'function') {
        return v.toMillis();
    }
    return null;
}
function classifySegment(params) {
    const now = Date.now();
    const { orderCount, totalSpend, lastOrderAt, accountCreatedAt } = params;
    const ageDays = accountCreatedAt ? (now - accountCreatedAt) / DAY_MS : 9999;
    const idleDays = lastOrderAt ? (now - lastOrderAt) / DAY_MS : 9999;
    if (orderCount >= 8 || totalSpend > 500)
        return 'vip';
    if (idleDays >= 45)
        return 'dormant';
    if (orderCount <= 1 && ageDays < 14)
        return 'new_user';
    if (orderCount >= 2 && orderCount <= 7 && idleDays >= 14)
        return 'at_risk';
    return 'occasional';
}
exports.computeUserSegmentsWeekly = functions
    .runWith({ timeoutSeconds: 540, memory: '512MB' })
    .pubsub.schedule('0 2 * * 0')
    .timeZone('Asia/Riyadh')
    .onRun(async () => {
    const db = admin.firestore();
    let lastDoc = null;
    let scanned = 0;
    while (scanned < 2500) {
        let q = db.collection('users').orderBy(admin.firestore.FieldPath.documentId()).limit(120);
        if (lastDoc)
            q = q.startAfter(lastDoc);
        const snap = await q.get();
        if (snap.empty)
            break;
        for (const doc of snap.docs) {
            lastDoc = doc;
            scanned += 1;
            const uid = doc.id;
            const ordersSnap = await db.collection('orders').where('customerUid', '==', uid).limit(80).get();
            let totalSpend = 0;
            let lastOrderAt = null;
            for (const o of ordersSnap.docs) {
                const d = o.data();
                totalSpend += Number(d.total ?? 0) || 0;
                const t = toMillis(d.createdAt);
                if (t != null && (!lastOrderAt || t > lastOrderAt))
                    lastOrderAt = t;
            }
            const udata = doc.data();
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
exports.adminSendSegmentPromo = functions
    .runWith({ timeoutSeconds: 240, memory: '256MB' })
    .https.onCall(async (data, context) => {
    if (!context.auth?.uid) {
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    const db = admin.firestore();
    const adminSnap = await db.doc(`users/${context.auth.uid}`).get();
    if (adminSnap.data()?.role !== 'admin') {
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
    const messages = [];
    const updates = [];
    for (const doc of snap.docs) {
        const u = doc.data();
        const token = u.expoPushToken;
        if (!token)
            continue;
        if (u.segmentPromoAt && now - u.segmentPromoAt < WEEK_MS)
            continue;
        const firstPick = typeof u.firstName === 'string' && u.firstName.trim()
            ? u.firstName.trim().split(/\s+/)[0]
            : (u.displayName ?? 'Friend').trim().split(/\s+/)[0];
        const lo = u.reorderPrediction?.lastOrderAt;
        const lastOrderDaysAgo = typeof lo === 'number' ? String(Math.max(0, Math.round((now - lo) / DAY_MS))) : '';
        let personalized = body
            .replace(/\{firstName\}/gi, firstPick)
            .replace(/\{lastOrderDaysAgo\}/gi, lastOrderDaysAgo || '—');
        const code = String(data?.discountCode ?? '').trim();
        if (code) {
            personalized = `${personalized} · ${code}`.slice(0, 260);
        }
        messages.push({
            to: token,
            sound: 'default',
            title,
            body: personalized,
            channelId: pushChannelIds_1.PUSH_CHANNEL.PROMO,
            categoryId: pushChannelIds_1.PUSH_CHANNEL.PROMO,
            data: { kind: 'segment_promo', segment },
        });
        updates.push(doc.ref.update({ segmentPromoAt: now }));
    }
    await (0, expoPush_1.sendExpoPushBatched)(messages);
    await Promise.all(updates);
    return { ok: true, count: messages.length };
});
//# sourceMappingURL=segmentation.js.map