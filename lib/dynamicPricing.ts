export type DynamicPricingRules = {
  surgeEnabled: boolean;
  surgeMultiplier: number;
  surgeHoursDays: number[];
  surgeStartHour: number;
  surgeEndHour: number;
  expressEnabled: boolean;
  expressMultiplier: number;
  demandEnabled: boolean;
  demandSurgeThreshold: number;
  demandSurgeMultiplier: number;
  offPeakEnabled: boolean;
  offPeakDiscount: number;
  offPeakDays: number[];
  offPeakEndHour: number;
};

/** Firestore `pricing/dynamicRules` defaults match product spec. */
export const DEFAULT_DYNAMIC_PRICING_RULES: DynamicPricingRules = {
  surgeEnabled: true,
  surgeMultiplier: 1.2,
  surgeHoursDays: [4, 5],
  surgeStartHour: 18,
  surgeEndHour: 22,
  expressEnabled: true,
  expressMultiplier: 1.35,
  demandEnabled: true,
  demandSurgeThreshold: 15,
  demandSurgeMultiplier: 1.15,
  offPeakEnabled: true,
  offPeakDiscount: 0.9,
  offPeakDays: [6, 0, 1],
  offPeakEndHour: 14,
};

export type PricingModifierChip = {
  id: string;
  label: string;
  tone: 'amber' | 'green' | 'purple' | 'rose';
};

export type DynamicPricingComputation = {
  /** Multiplier applied to pre-VAT subparts (item subtotal + delivery), before promo. */
  lineMultiplier: number;
  chips: PricingModifierChip[];
};

function inHourRange(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end;
}

/** `now` ms in local zone for customer — pass `new Date()` after setting correct interpretation. */
export function computeDynamicPricing(
  rules: DynamicPricingRules,
  opts: {
    now: Date;
    pendingOrdersCount: number;
    expressPickup: boolean;
  },
): DynamicPricingComputation {
  const chips: PricingModifierChip[] = [];
  let m = 1;

  const dow = opts.now.getDay();
  const hour = opts.now.getHours();

  if (rules.offPeakEnabled && rules.offPeakDays.includes(dow) && hour < rules.offPeakEndHour) {
    m *= rules.offPeakDiscount;
    chips.push({
      id: 'offpeak',
      label: `Off-peak ${Math.round((1 - rules.offPeakDiscount) * 100)}% off`,
      tone: 'green',
    });
  }

  if (
    rules.surgeEnabled &&
    rules.surgeHoursDays.includes(dow) &&
    inHourRange(hour, rules.surgeStartHour, rules.surgeEndHour)
  ) {
    m *= rules.surgeMultiplier;
    chips.push({
      id: 'surge',
      label: `Peak hours +${Math.round((rules.surgeMultiplier - 1) * 100)}%`,
      tone: 'amber',
    });
  }

  if (rules.demandEnabled && opts.pendingOrdersCount > rules.demandSurgeThreshold) {
    m *= rules.demandSurgeMultiplier;
    chips.push({
      id: 'demand',
      label: `High demand +${Math.round((rules.demandSurgeMultiplier - 1) * 100)}%`,
      tone: 'rose',
    });
  }

  if (rules.expressEnabled && opts.expressPickup) {
    m *= rules.expressMultiplier;
    chips.push({
      id: 'express',
      label: `Express +${Math.round((rules.expressMultiplier - 1) * 100)}%`,
      tone: 'purple',
    });
  }

  return {
    lineMultiplier: Math.round(m * 1000) / 1000,
    chips,
  };
}

/** VAT-inclusive display: SAR prices include 15% VAT — expose extracted VAT from VAT-inclusive parts. */
export function vatFromInclusive(amountInclVat: number): number {
  return Math.round((amountInclVat - amountInclVat / 1.15) * 100) / 100;
}

export function coerceDynamicRules(raw: Record<string, unknown> | undefined | null): DynamicPricingRules {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DYNAMIC_PRICING_RULES };
  const r = raw as Record<string, unknown>;
  const days = Array.isArray(r.surgeHoursDays)
    ? (r.surgeHoursDays.filter((x) => typeof x === 'number') as number[])
    : DEFAULT_DYNAMIC_PRICING_RULES.surgeHoursDays;
  const offDays = Array.isArray(r.offPeakDays)
    ? (r.offPeakDays.filter((x) => typeof x === 'number') as number[])
    : DEFAULT_DYNAMIC_PRICING_RULES.offPeakDays;
  const num = (v: unknown, d: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };
  return {
    surgeEnabled: Boolean(r.surgeEnabled ?? DEFAULT_DYNAMIC_PRICING_RULES.surgeEnabled),
    surgeMultiplier: num(r.surgeMultiplier, DEFAULT_DYNAMIC_PRICING_RULES.surgeMultiplier),
    surgeHoursDays: days.length ? days : DEFAULT_DYNAMIC_PRICING_RULES.surgeHoursDays,
    surgeStartHour: num(r.surgeStartHour, DEFAULT_DYNAMIC_PRICING_RULES.surgeStartHour),
    surgeEndHour: num(r.surgeEndHour, DEFAULT_DYNAMIC_PRICING_RULES.surgeEndHour),
    expressEnabled: Boolean(r.expressEnabled ?? DEFAULT_DYNAMIC_PRICING_RULES.expressEnabled),
    expressMultiplier: num(r.expressMultiplier, DEFAULT_DYNAMIC_PRICING_RULES.expressMultiplier),
    demandEnabled: Boolean(r.demandEnabled ?? DEFAULT_DYNAMIC_PRICING_RULES.demandEnabled),
    demandSurgeThreshold: num(r.demandSurgeThreshold, DEFAULT_DYNAMIC_PRICING_RULES.demandSurgeThreshold),
    demandSurgeMultiplier: num(r.demandSurgeMultiplier, DEFAULT_DYNAMIC_PRICING_RULES.demandSurgeMultiplier),
    offPeakEnabled: Boolean(r.offPeakEnabled ?? DEFAULT_DYNAMIC_PRICING_RULES.offPeakEnabled),
    offPeakDiscount: num(r.offPeakDiscount, DEFAULT_DYNAMIC_PRICING_RULES.offPeakDiscount),
    offPeakDays: offDays.length ? offDays : DEFAULT_DYNAMIC_PRICING_RULES.offPeakDays,
    offPeakEndHour: num(r.offPeakEndHour, DEFAULT_DYNAMIC_PRICING_RULES.offPeakEndHour),
  };
}
