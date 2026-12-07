/**
 * Order-driven gamification + “impact” stats (derived from local order history).
 * Keeps logic pure for tests and reuse on Home + Profile.
 */

export type BadgeId =
  | 'first_finish'
  | 'triple_threat'
  | 'five_star_regular'
  | 'decade_club'
  | 'early_bird'
  | 'two_a_week'
  | 'dry_clean_fan'
  | 'big_spender'
  | 'planet_helper';

export type OrderLike = {
  status: string;
  createdAt: number;
  total: number;
  lines: { serviceId: string; titleText?: string; garmentKey?: string }[];
};

export type PlayerBadge = {
  id: BadgeId;
  emoji: string;
  title: string;
  subtitle: string;
};

export const BADGE_CATALOG: PlayerBadge[] = [
  {
    id: 'first_finish',
    emoji: '🎯',
    title: 'First finish',
    subtitle: 'First delivery completed',
  },
  {
    id: 'triple_threat',
    emoji: '🔥',
    title: 'Triple threat',
    subtitle: '3 completed pickups',
  },
  {
    id: 'five_star_regular',
    emoji: '⭐',
    title: 'Regular',
    subtitle: '5 completed pickups',
  },
  {
    id: 'decade_club',
    emoji: '💎',
    title: 'Decade club',
    subtitle: '10 completed pickups',
  },
  {
    id: 'early_bird',
    emoji: '🌅',
    title: 'Early bird',
    subtitle: 'Order placed before 9am',
  },
  {
    id: 'two_a_week',
    emoji: '⚡',
    title: 'Weekly spark',
    subtitle: '2+ deliveries in 7 days',
  },
  {
    id: 'dry_clean_fan',
    emoji: '👔',
    title: 'Press & polish',
    subtitle: '3+ orders with specialty care',
  },
  {
    id: 'big_spender',
    emoji: '🏆',
    title: 'VIP cart',
    subtitle: 'Lifetime spend 800+ SAR',
  },
  {
    id: 'planet_helper',
    emoji: '♻️',
    title: 'Eco ally',
    subtitle: 'Keep trips off the road',
  },
];

export type PlayerStats = {
  deliveredCount: number;
  cancelledCount: number;
  activeCount: number;
  lifetimeSpendSar: number;
  /** Punch-card fill (1..TOTAL_STAMPS) inside current cycle */
  loyaltyStampsFilled: number;
  /** Estimated water not used at home per completed pickup — illustrative only */
  waterLitersEstimate: number;
  /** Rough drive-km avoided narrative (marketing heuristic) */
  drivingKmEstimate: number;
};

const TOTAL_STAMPS = 10;

function isDelivered(o: OrderLike): boolean {
  return o.status === 'delivered';
}

function lineLooksSpecialty(line: OrderLike['lines'][0]): boolean {
  const s = `${line.serviceId} ${line.titleText ?? ''} ${line.garmentKey ?? ''}`.toLowerCase();
  return s.includes('dc') || s.includes('dry') || s.includes('clean') || s.includes('suit') || s.includes('gown');
}

export function computePlayerStats(orders: OrderLike[]): PlayerStats {
  const delivered = orders.filter(isDelivered);
  const deliveredCount = delivered.length;
  const cancelledCount = orders.filter((o) => o.status === 'cancelled').length;
  const activeCount = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length;
  const lifetimeSpendSar = delivered.reduce((s, o) => s + (Number.isFinite(o.total) ? o.total : 0), 0);

  const loyaltyStampsFilled =
    deliveredCount === 0
      ? 0
      : deliveredCount % TOTAL_STAMPS === 0
        ? TOTAL_STAMPS
        : deliveredCount % TOTAL_STAMPS;

  const waterLitersEstimate = Math.round(deliveredCount * 42);
  const drivingKmEstimate = Math.round(deliveredCount * 6.5);

  return {
    deliveredCount,
    cancelledCount,
    activeCount,
    lifetimeSpendSar,
    loyaltyStampsFilled,
    waterLitersEstimate,
    drivingKmEstimate,
  };
}

export function computeUnlockedBadges(orders: OrderLike[]): PlayerBadge[] {
  const delivered = orders.filter(isDelivered);
  const n = delivered.length;
  const spend = delivered.reduce((s, o) => s + (Number.isFinite(o.total) ? o.total : 0), 0);

  const earlyBird = delivered.some((o) => {
    const h = new Date(o.createdAt).getHours();
    return h >= 5 && h < 9;
  });

  const now = Date.now();
  const weekAgo = now - 7 * 86400000;
  const recentDeliveries = delivered.filter((o) => o.createdAt >= weekAgo);
  const twoAWeek = recentDeliveries.length >= 2;

  const specialtyOrders = delivered.filter((o) => o.lines.some(lineLooksSpecialty)).length;

  const ids = new Set<BadgeId>();
  if (n >= 1) ids.add('first_finish');
  if (n >= 3) ids.add('triple_threat');
  if (n >= 5) ids.add('five_star_regular');
  if (n >= 10) ids.add('decade_club');
  if (earlyBird) ids.add('early_bird');
  if (twoAWeek) ids.add('two_a_week');
  if (specialtyOrders >= 3) ids.add('dry_clean_fan');
  if (spend >= 800) ids.add('big_spender');
  if (n >= 7) ids.add('planet_helper');

  return BADGE_CATALOG.filter((b) => ids.has(b.id));
}
