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
exports.reorderPredictionDaily = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions"));
const expoPush_1 = require("./expoPush");
const pushChannelIds_1 = require("./pushChannelIds");
const DAY_MS = 24 * 60 * 60 * 1000;
function median(nums) {
    if (nums.length === 0)
        return 0;
    const a = [...nums].sort((x, y) => x - y);
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
function toMillis(v) {
    if (typeof v === 'number' && Number.isFinite(v))
        return v;
    if (v &&
        typeof v === 'object' &&
        'toMillis' in v &&
        typeof v.toMillis === 'function') {
        return v.toMillis();
    }
    if (v && typeof v === 'object' && 'seconds' in v) {
        const s = Number(v.seconds);
        if (Number.isFinite(s))
            return s * 1000;
    }
    return null;
}
exports.reorderPredictionDaily = functions
    .runWith({ timeoutSeconds: 540, memory: '512MB' })
    .pubsub.schedule('0 9 * * *')
    .timeZone('Asia/Riyadh')
    .onRun(async () => {
    const db = admin.firestore();
    let lastDoc = null;
    let scanned = 0;
    while (scanned < 900) {
        let q = db.collection('users').orderBy(admin.firestore.FieldPath.documentId()).limit(90);
        if (lastDoc)
            q = q.startAfter(lastDoc);
        const snap = await q.get();
        if (snap.empty)
            break;
        for (const doc of snap.docs) {
            lastDoc = doc;
            scanned += 1;
            const uid = doc.id;
            const expoPushToken = doc.data()?.expoPushToken;
            if (!expoPushToken)
                continue;
            const ordersSnap = await db
                .collection('orders')
                .where('customerUid', '==', uid)
                .orderBy('createdAt', 'desc')
                .limit(10)
                .get();
            if (ordersSnap.size < 2)
                continue;
            const times = ordersSnap.docs
                .map((d) => toMillis(d.data().createdAt))
                .filter((x) => typeof x === 'number' && x > 0)
                .sort((a, b) => b - a);
            if (times.length < 2)
                continue;
            const gaps = [];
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
            if (!inWindow)
                continue;
            const pred = doc.data()?.reorderPrediction;
            if (pred?.lastNotifiedAt && now - pred.lastNotifiedAt < 5 * DAY_MS)
                continue;
            const fp = `${Math.floor(lastOrderAt / DAY_MS)}_${Math.round(avgIntervalDays * 10)}`;
            if (pred?.lastOrderFingerprint === fp &&
                pred?.lastNotifiedAt &&
                now - pred.lastNotifiedAt < 7 * DAY_MS) {
                continue;
            }
            const daysSince = Math.max(0, Math.round((now - lastOrderAt) / DAY_MS));
            const lastOrderId = ordersSnap.docs[0]?.id ?? '';
            await (0, expoPush_1.sendExpoPush)([
                {
                    to: expoPushToken,
                    sound: 'default',
                    title: 'Time to refresh your wardrobe? 👔',
                    body: `Your last order was ${daysSince} days ago. Tap to reorder in seconds.`,
                    channelId: pushChannelIds_1.PUSH_CHANNEL.PROMO,
                    categoryId: pushChannelIds_1.PUSH_CHANNEL.PROMO,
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
//# sourceMappingURL=reorderPredictor.js.map