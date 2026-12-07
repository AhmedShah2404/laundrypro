import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Stripe from 'stripe';
import admin from 'firebase-admin';
import { computeServerTotals, loadPricing } from './pricing.js';

const PORT = process.env.PORT ? Number(process.env.PORT) : 4242;
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
const CORS_ORIGINS = (process.env.CORS_ORIGINS || '').trim();

if (!STRIPE_SECRET_KEY) {
  // eslint-disable-next-line no-console
  console.error('Missing STRIPE_SECRET_KEY. Create server/.env with STRIPE_SECRET_KEY=sk_...');
}

try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const cred = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    admin.initializeApp({ credential: admin.credential.cert(cred) });
  } else {
    admin.initializeApp();
  }
} catch (e) {
  // eslint-disable-next-line no-console
  console.warn('Firebase Admin init failed — checkout endpoints need FIREBASE_SERVICE_ACCOUNT_JSON:', e.message);
}

const stripe = STRIPE_SECRET_KEY ? new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' }) : null;

const app = express();
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (!CORS_ORIGINS) return cb(null, true);
      const allowed = CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
      if (allowed.includes(origin)) return cb(null, true);
      return cb(new Error('CORS blocked'), false);
    },
  }),
);

app.get('/health', (_req, res) => {
  res.json({ ok: true, firebase: admin.apps.length > 0 });
});

/** Stripe webhook needs raw body */
app.post('/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe || !STRIPE_WEBHOOK_SECRET) {
    return res.status(500).send('Webhook not configured');
  }
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('Webhook signature failed', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object;
    const orderId = pi.metadata?.orderId;
    const piId = pi.id;
    if (orderId && piId) {
      try {
        await finalizePaidOrder(String(orderId), String(piId));
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('finalizePaidOrder', e);
      }
    }
  }

  res.json({ received: true });
});

app.use(express.json({ limit: '512kb' }));

async function verifyAuth(req, res, next) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  if (!admin.apps.length) return res.status(500).json({ error: 'Server auth not configured' });
  try {
    const decoded = await admin.auth().verifyIdToken(m[1]);
    req.firebaseUid = decoded.uid;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

const checkoutRate = new Map();
function rateCheckout(uid) {
  const now = Date.now();
  const win = 60_000;
  const limit = 8;
  const row = checkoutRate.get(uid) || { count: 0, resetAt: 0 };
  if (now > row.resetAt) {
    row.count = 0;
    row.resetAt = now + win;
  }
  row.count += 1;
  checkoutRate.set(uid, row);
  if (row.count > limit) throw new Error('rate_limited');
}

function genOrderId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function clampStr(s, max) {
  return String(s ?? '').replace(/\u0000/g, '').trim().slice(0, max);
}

function serializeOrder(snap) {
  const d = snap.data();
  return {
    id: d.id,
    createdAt: d.createdAt,
    lines: d.lines ?? [],
    subtotal: d.subtotal,
    deliveryFee: d.deliveryFee,
    total: d.total,
    status: d.status,
    deliveryLocation: d.deliveryLocation ?? null,
    customerPhone: d.customerPhone ?? null,
    customerInstructions: d.customerInstructions ?? null,
    pickupWindow: d.pickupWindow ?? null,
    scheduleType: d.scheduleType ?? null,
    scheduledSlot: d.scheduledSlot ?? null,
    promoCode: d.promoCode ?? null,
    driverTip: d.driverTip ?? null,
    tipAmount: d.tipAmount ?? d.driverTip ?? null,
    paymentMethod: d.paymentMethod ?? null,
    driverLocation: d.driverLocation ?? null,
    driverUid: d.driverUid ?? null,
    etaMinutes: d.etaMinutes ?? null,
    chat: d.chat ?? [],
  };
}

async function finalizePaidOrder(orderId, paymentIntentId) {
  const db = admin.firestore();
  const ref = db.doc(`orders/${orderId}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const d = snap.data();
    if (d.status !== 'awaiting_payment') return;
    if (d.stripePaymentIntentId && d.stripePaymentIntentId !== paymentIntentId) return;
    tx.update(ref, {
      status: 'received',
      paidAt: Date.now(),
      updatedAt: Date.now(),
    });
  });
}

/**
 * Card checkout: validates cart + pricing server-side, writes Firestore order (awaiting_payment),
 * creates Stripe PaymentIntent linked to orderId. Client presents Payment Sheet, then calls confirm-payment.
 */
app.post('/checkout/create-card-order', verifyAuth, async (req, res) => {
  try {
    if (!stripe) return res.status(500).json({ error: 'Stripe not configured' });
    const uid = req.firebaseUid;
    rateCheckout(uid);

    const body = req.body ?? {};
    const lines = Array.isArray(body.lines) ? body.lines : [];
    if (lines.length === 0 || lines.length > 80) {
      return res.status(400).json({ error: 'Invalid cart' });
    }

    const deliveryLocation = body.deliveryLocation;
    if (
      !deliveryLocation ||
      typeof deliveryLocation.latitude !== 'number' ||
      typeof deliveryLocation.longitude !== 'number'
    ) {
      return res.status(400).json({ error: 'deliveryLocation required' });
    }
    if (
      Math.abs(deliveryLocation.latitude) > 90 ||
      Math.abs(deliveryLocation.longitude) > 180
    ) {
      return res.status(400).json({ error: 'Invalid coordinates' });
    }

    const pricing = await loadPricing(admin.apps.length ? admin.firestore() : null);
    let totals;
    try {
      totals = computeServerTotals(lines, pricing, body.promoCode, body.driverTip);
    } catch (e) {
      return res.status(400).json({ error: e.message === 'invalid_line' ? 'Invalid cart line' : 'Pricing error' });
    }

    if (totals.total <= 0) {
      return res.status(400).json({ error: 'Invalid total' });
    }

    const orderId = genOrderId();
    const customerPhone = clampStr(body.customerPhone, 24) || null;
    const customerInstructions = clampStr(body.customerInstructions, 500) || null;
    const pickupWindow = clampStr(body.pickupWindow, 120) || null;
    const promoCode = body.promoCode ? clampStr(body.promoCode, 32).toUpperCase() : null;
    const scheduleType =
      typeof body.scheduleType === 'string' && body.scheduleType.trim() === 'scheduled' ? 'scheduled' : 'asap';

    let scheduledSlot = null;
    if (body.scheduledSlot && typeof body.scheduledSlot === 'object') {
      const sd = body.scheduledSlot;
      scheduledSlot = {
        date: clampStr(sd.date, 12),
        startTime: clampStr(sd.startTime, 8),
        endTime: clampStr(sd.endTime, 8),
      };
      if (!scheduledSlot.date || !scheduledSlot.startTime || !scheduledSlot.endTime) {
        scheduledSlot = null;
      }
    }

    const orderPayload = {
      id: orderId,
      createdAt: Date.now(),
      lines: totals.normalizedLines,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      total: totals.total,
      status: 'awaiting_payment',
      deliveryLocation: {
        latitude: deliveryLocation.latitude,
        longitude: deliveryLocation.longitude,
        label: deliveryLocation.label ? clampStr(deliveryLocation.label, 200) : undefined,
      },
      customerUid: uid,
      customerPhone,
      customerInstructions,
      pickupWindow,
      scheduleType,
      scheduledSlot,
      promoCode,
      driverTip: totals.driverTip > 0 ? totals.driverTip : null,
      tipAmount: totals.driverTip > 0 ? totals.driverTip : null,
      paymentMethod: 'card',
      driverUid: null,
      driverLocation: null,
      etaMinutes: null,
      chat: [],
      updatedAt: Date.now(),
    };

    const stripeCustomer = await stripe.customers.create({
      metadata: { orderId, customerUid: uid },
    });
    const ephemeralKey = await stripe.ephemeralKeys.create(
      { customer: stripeCustomer.id },
      { apiVersion: '2024-06-20' },
    );

    const amountHalalas = Math.round(totals.total * 100);
    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount: amountHalalas,
        currency: 'sar',
        customer: stripeCustomer.id,
        automatic_payment_methods: { enabled: true },
        metadata: { orderId, customerUid: uid, tipSar: String(totals.driverTip ?? 0) },
      },
      { idempotencyKey: `order_pi_${orderId}` },
    );

    orderPayload.stripePaymentIntentId = paymentIntent.id;

    await admin.firestore().doc(`orders/${orderId}`).set(orderPayload);

    return res.json({
      orderId,
      paymentIntentClientSecret: paymentIntent.client_secret,
      customerId: stripeCustomer.id,
      customerEphemeralKeySecret: ephemeralKey.secret,
      amountSar: totals.total,
    });
  } catch (e) {
    if (e.message === 'rate_limited') {
      return res.status(429).json({ error: 'Too many checkout attempts' });
    }
    // eslint-disable-next-line no-console
    console.error(e);
    return res.status(500).json({ error: 'Checkout failed' });
  }
});

app.post('/checkout/confirm-payment', verifyAuth, async (req, res) => {
  try {
    if (!stripe) return res.status(500).json({ error: 'Stripe not configured' });
    const uid = req.firebaseUid;
    const orderId = String(req.body?.orderId ?? '').trim();
    if (!orderId) return res.status(400).json({ error: 'orderId required' });

    const ref = admin.firestore().doc(`orders/${orderId}`);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Order not found' });
    const order = snap.data();
    if (order.customerUid !== uid) return res.status(403).json({ error: 'Forbidden' });

    if (order.status === 'received') {
      return res.json({ ok: true, order: serializeOrder(snap) });
    }
    if (order.status !== 'awaiting_payment') {
      return res.status(400).json({ ok: false, error: 'invalid_status', status: order.status });
    }

    const piId = order.stripePaymentIntentId;
    if (!piId) return res.status(500).json({ error: 'No payment intent' });

    const pi = await stripe.paymentIntents.retrieve(piId);
    if (pi.status !== 'succeeded') {
      return res.json({ ok: false, paymentStatus: pi.status });
    }

    await finalizePaidOrder(orderId, piId);
    const after = await ref.get();
    return res.json({ ok: true, order: serializeOrder(after) });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    return res.status(500).json({ error: 'Confirm failed' });
  }
});

/** Legacy: unsecured — prefer /checkout/create-card-order */
app.post('/payments/create-payment-intent', async (req, res) => {
  try {
    if (!STRIPE_SECRET_KEY) {
      return res.status(500).json({ error: 'Stripe not configured' });
    }
    const { amountSar, orderId } = req.body ?? {};
    const amount = Math.round(Number(amountSar || 0) * 100);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Invalid amountSar' });
    }

    const customer = await stripe.customers.create({
      metadata: orderId ? { orderId: String(orderId) } : undefined,
    });
    const ephemeralKey = await stripe.ephemeralKeys.create(
      { customer: customer.id },
      { apiVersion: '2024-06-20' },
    );

    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount,
        currency: 'sar',
        customer: customer.id,
        automatic_payment_methods: { enabled: true },
        metadata: orderId ? { orderId: String(orderId) } : undefined,
      },
      orderId ? { idempotencyKey: `order_${String(orderId)}` } : undefined,
    );

    return res.json({
      paymentIntentClientSecret: paymentIntent.client_secret,
      customerId: customer.id,
      customerEphemeralKeySecret: ephemeralKey.secret,
    });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Payments server running on http://localhost:${PORT}`);
});
