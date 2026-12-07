/**
 * Server-side pricing — must match app defaults in context/ConfigContext.tsx
 * Optional: set PRICING_FIRESTORE_PATH=runtime/pricing to load { prices, washIronMultiplier, dryCleanMultiplier, delivery }
 */

const GARMENT_KEYS = new Set([
  'tshirt',
  'polo',
  'trousers',
  'kids',
  'underwear',
  'shorts',
  'dress',
  'jacket',
  'sports',
  'thobe',
  'abaya',
  'duvet',
  'beddingSet',
  'curtains',
]);

const DEFAULTS = {
  prices: {
    tshirt: 3,
    polo: 3,
    trousers: 4,
    kids: 2,
    underwear: 2,
    shorts: 3,
    dress: 5,
    jacket: 6,
    sports: 4,
    thobe: 6,
    abaya: 8,
    duvet: 20,
    beddingSet: 15,
    curtains: 25,
  },
  washIronMultiplier: 1.35,
  dryCleanMultiplier: 1.5,
  delivery: {
    freeDeliveryThreshold: 50,
    deliveryFee: 12,
  },
};

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function parseServiceId(serviceId) {
  const s = String(serviceId ?? '').trim();
  const i = s.indexOf(':');
  if (i <= 0) return null;
  const kind = s.slice(0, i);
  const garmentKey = s.slice(i + 1);
  if (!['wf', 'wi', 'dc'].includes(kind)) return null;
  if (!GARMENT_KEYS.has(garmentKey)) return null;
  return { kind, garmentKey };
}

export function unitPriceForLine(pricing, garmentKey, kind) {
  const base = pricing.prices[garmentKey];
  if (base == null) throw new Error(`unknown_garment:${garmentKey}`);
  if (kind === 'wi') return round2(base * pricing.washIronMultiplier);
  if (kind === 'dc') return round2(base * pricing.dryCleanMultiplier);
  return round2(base);
}

const PROMOS = {
  LOOMI10: { off: 0.1, min: 0 },
  CLEAN20: { off: 0.2, min: 30 },
  WELCOME: { fixed: 15, min: 0 },
};

export function promoDiscountSar(subtotal, promoCode) {
  const code = String(promoCode ?? '').trim().toUpperCase();
  if (!code) return 0;
  const p = PROMOS[code];
  if (!p) return 0;
  if (subtotal < (p.min ?? 0)) return 0;
  if (p.fixed != null) return Math.min(p.fixed, subtotal);
  return round2(subtotal * (p.off ?? 0));
}

export async function loadPricing(db) {
  const path = (process.env.PRICING_FIRESTORE_PATH || '').trim();
  if (!db || !path) return { ...DEFAULTS, prices: { ...DEFAULTS.prices } };
  try {
    const snap = await db.doc(path).get();
    if (!snap.exists) return { ...DEFAULTS, prices: { ...DEFAULTS.prices } };
    const d = snap.data() || {};
    return {
      prices: { ...DEFAULTS.prices, ...(d.prices || {}) },
      washIronMultiplier: Number(d.washIronMultiplier) || DEFAULTS.washIronMultiplier,
      dryCleanMultiplier: Number(d.dryCleanMultiplier) || DEFAULTS.dryCleanMultiplier,
      delivery: {
        freeDeliveryThreshold:
          Number(d.delivery?.freeDeliveryThreshold) || DEFAULTS.delivery.freeDeliveryThreshold,
        deliveryFee: Number(d.delivery?.deliveryFee) || DEFAULTS.delivery.deliveryFee,
      },
    };
  } catch {
    return { ...DEFAULTS, prices: { ...DEFAULTS.prices } };
  }
}

export function computeServerTotals(lines, pricing, promoCode, driverTip) {
  let subtotal = 0;
  const normalized = [];
  for (const raw of lines) {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(raw.quantity) || 1)));
    const parsed = parseServiceId(raw.serviceId);
    if (!parsed) throw new Error('invalid_line');
    const unit = unitPriceForLine(pricing, parsed.garmentKey, parsed.kind);
    const lineTotal = round2(unit * qty);
    subtotal = round2(subtotal + lineTotal);
    normalized.push({
      id: raw.id && String(raw.id).length < 80 ? String(raw.id) : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      serviceId: raw.serviceId,
      garmentKey: parsed.garmentKey,
      titleKey: raw.titleKey,
      titleText: raw.titleText ? String(raw.titleText).slice(0, 120) : undefined,
      subtitleKey: raw.subtitleKey,
      subtitleText: raw.subtitleText ? String(raw.subtitleText).slice(0, 160) : undefined,
      unitPrice: unit,
      quantity: qty,
    });
  }

  const qualifiesFree = subtotal >= pricing.delivery.freeDeliveryThreshold;
  const deliveryFee = qualifiesFree ? 0 : pricing.delivery.deliveryFee;
  const promo = promoDiscountSar(subtotal, promoCode);
  const tip = round2(Math.max(0, Math.min(500, Number(driverTip) || 0)));
  const total = round2(Math.max(0, subtotal + deliveryFee + tip - promo));

  return { normalizedLines: normalized, subtotal, deliveryFee, promoDiscount: promo, driverTip: tip, total };
}
