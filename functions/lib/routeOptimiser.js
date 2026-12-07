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
exports.optimiseDriverRoute = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions"));
function haversineKm(a, b) {
    const R = 6371;
    const dLat = ((b.lat - a.lat) * Math.PI) / 180;
    const dLon = ((b.lng - a.lng) * Math.PI) / 180;
    const lat1 = (a.lat * Math.PI) / 180;
    const lat2 = (b.lat * Math.PI) / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
async function drivingDistancesKm(origin, dests) {
    const key = process.env.GOOGLE_DISTANCE_MATRIX_API_KEY?.trim();
    if (!key || dests.length === 0)
        return null;
    /** Distance Matrix accepts up to 25 destinations — batch by 10. */
    const out = [];
    const chunkSize = 10;
    try {
        for (let i = 0; i < dests.length; i += chunkSize) {
            const chunk = dests.slice(i, i + chunkSize);
            const destParam = chunk.map((d) => `${d.lat},${d.lng}`).join('|');
            const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origin.lat},${origin.lng}` +
                `&destinations=${encodeURIComponent(destParam)}&mode=driving&key=${encodeURIComponent(key)}`;
            const resp = await fetch(url);
            const js = (await resp.json());
            if (js.status !== 'OK' || !js.rows?.[0]?.elements) {
                return null;
            }
            for (const el of js.rows[0].elements) {
                if (el.status === 'OK' && el.distance?.value != null) {
                    out.push(el.distance.value / 1000);
                }
                else {
                    return null;
                }
            }
        }
        return out;
    }
    catch {
        return null;
    }
}
exports.optimiseDriverRoute = functions.https.onCall(async (data, context) => {
    if (!context.auth?.uid) {
        throw new functions.https.HttpsError('unauthenticated', 'Sign-in required.');
    }
    const uid = context.auth.uid;
    const db = admin.firestore();
    let origin = null;
    const latIn = Number(data?.latitude);
    const lngIn = Number(data?.longitude);
    if (Number.isFinite(latIn) && Number.isFinite(lngIn)) {
        origin = { lat: latIn, lng: lngIn };
    }
    else {
        const ddoc = await db.doc(`drivers/${uid}`).get();
        const loc = ddoc.data()?.lastLocation;
        const lat = Number(loc?.latitude);
        const lng = Number(loc?.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
            origin = { lat, lng };
        }
    }
    if (!origin) {
        throw new functions.https.HttpsError('failed-precondition', 'Driver location unavailable.');
    }
    const statuses = ['processing', 'ready'];
    const ordersSnap = await db
        .collection('orders')
        .where('driverUid', '==', uid)
        .where('status', 'in', statuses)
        .limit(20)
        .get();
    const rows = [];
    for (const doc of ordersSnap.docs) {
        const o = doc.data();
        const lat = Number(o?.deliveryLocation?.latitude);
        const lng = Number(o?.deliveryLocation?.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng))
            continue;
        const label = typeof o?.deliveryLocation?.label === 'string' ? o.deliveryLocation.label : '';
        rows.push({
            orderId: doc.id,
            coords: { lat, lng },
            customerName: typeof o.customerName === 'string' ? o.customerName : 'Customer',
            addressLabel: label.slice(0, 200),
        });
    }
    if (rows.length === 0) {
        await db.doc(`drivers/${uid}`).set({
            routePlan: { stops: [], calculatedAt: Date.now(), source: 'empty' },
        }, { merge: true });
        return { stops: [], calculatedAt: Date.now() };
    }
    let remaining = [...rows];
    const ordered = [];
    let cursor = origin;
    while (remaining.length) {
        let distsKm = await drivingDistancesKm(cursor, remaining.map((r) => r.coords));
        if (!distsKm || distsKm.length !== remaining.length) {
            distsKm = remaining.map((r) => haversineKm(cursor, r.coords));
        }
        let bestI = 0;
        let bestD = Number.POSITIVE_INFINITY;
        distsKm.forEach((d, i) => {
            if (d < bestD) {
                bestD = d;
                bestI = i;
            }
        });
        const next = remaining.splice(bestI, 1)[0];
        ordered.push(next);
        cursor = next.coords;
    }
    const stops = ordered.map((r, idx) => {
        const prev = idx === 0 ? origin : ordered[idx - 1].coords;
        const km = haversineKm(prev, r.coords);
        const etaMinutes = Math.max(5, Math.ceil((km / 22) * 60));
        return {
            orderId: r.orderId,
            sequence: idx + 1,
            etaMinutes,
            lat: r.coords.lat,
            lng: r.coords.lng,
            customerName: r.customerName,
            addressLabel: r.addressLabel,
        };
    });
    const payload = {
        stops,
        calculatedAt: Date.now(),
        source: 'nearest_neighbour',
    };
    await db.doc(`drivers/${uid}`).set({ routePlan: payload }, { merge: true });
    return payload;
});
//# sourceMappingURL=routeOptimiser.js.map