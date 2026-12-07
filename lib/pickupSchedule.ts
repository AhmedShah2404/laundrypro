import type { CheckoutTimeSlot, StorePickupHours } from '@/types/appConfig';

export function hhmmToMinutes(t: string): number {
  const [h, m] = t.split(':').map((x) => Number(x));
  const hh = Number.isFinite(h) ? Math.max(0, Math.min(23, Math.floor(h!))) : 0;
  const mm = Number.isFinite(m) ? Math.max(0, Math.min(59, Math.floor(m!))) : 0;
  return hh * 60 + mm;
}

/** Next `today + n` midnight in local TZ. */
export function addDaysMidnight(now: Date, days: number): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function ymdLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Label like "Thu, Jun 12" — uses Intl with optional locale tag. */
export function formatDateChip(date: Date, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag.includes('ar') ? 'ar-SA' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatSlotRangeLabel(startHHmm: string, endHHmm: string, localeTag: string): string {
  const ar = localeTag.startsWith('ar');
  const s = parseToDate(startHHmm);
  const e = parseToDate(endHHmm);
  const opts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: true };
  return `${new Intl.DateTimeFormat(ar ? 'ar-SA' : 'en-US', opts).format(s)}–${new Intl.DateTimeFormat(ar ? 'ar-SA' : 'en-US', opts).format(e)}`;
}

function parseToDate(hhmm: string): Date {
  const d = new Date();
  const mins = hhmmToMinutes(hhmm);
  d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return d;
}

export function appliesToDay(slot: CheckoutTimeSlot, dow: number): boolean {
  if (slot.enabled === false) return false;
  const d = slot.daysOfWeek;
  if (!d?.length) return true;
  return d.includes(dow);
}

/** Next storefront pickup estimation: first 2h window from now inside open hours (30m steps). */
export function computeAsapPickupWindow(
  now: Date,
  hours: StorePickupHours,
  localeTag: string,
): { summary: string; startTime: string; endTime: string; date: string } {
  const openM = hhmmToMinutes(hours.open);
  let closeM = hhmmToMinutes(hours.close);
  if (closeM <= openM) closeM = openM + 12 * 60;

  const hhmm = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

  for (let offset = 0; offset <= 3; offset++) {
    const base = addDaysMidnight(now, offset);
    const ymd = ymdLocal(base);
    const isToday = offset === 0;
    for (let startM = openM; startM + 120 <= closeM; startM += 30) {
      const startDate = new Date(base);
      startDate.setHours(Math.floor(startM / 60), startM % 60, 0, 0);
      if (isToday && startDate.getTime() <= now.getTime() + 15 * 60 * 1000) continue;
      const sm = hhmm(startM);
      const em = hhmm(startM + 120);
      const dayLbl =
        offset === 0
          ? localeTag.startsWith('ar')
            ? 'اليوم'
            : 'Today'
          : formatDateChip(base, localeTag);
      const range = formatSlotRangeLabel(sm, em, localeTag);
      return { summary: `${dayLbl}, ${range}`, startTime: sm, endTime: em, date: ymd };
    }
  }

  const fb = `${hours.open.slice(0, 5)}–${hours.close.slice(0, 5)}`;
  return {
    summary: localeTag.startsWith('ar') ? `قريباً · ${fb}` : `Soon · ${fb}`,
    startTime: hours.open,
    endTime: hours.close,
    date: ymdLocal(now),
  };
}

export function isSlotSelectableForDay(
  slot: CheckoutTimeSlot,
  day: Date,
  now: Date,
): boolean {
  if (!appliesToDay(slot, day.getDay())) return false;
  const ymd = ymdLocal(day);
  const today = ymdLocal(now);
  const startM = hhmmToMinutes(slot.startTime);
  if (ymd === today) {
    const cur = now.getHours() * 60 + now.getMinutes();
    /** End must be strictly after current time (+15m buffer). */
    if (startM <= cur + 15) return false;
  }
  return true;
}
