import type { BadgeProps } from '@/features/partner/types';
import type { Booking } from '@/features/puja/schemas';
import { TIME_ZONE } from '@/lib/constants';
import { formatRupees, shiftDateKey, toDate, todayKey } from '@/lib/format';

/** "4:00 PM" in IST (the design writes AM/PM in capitals). */
export function clock(value: unknown): string {
  const date = toDate(value);
  if (!date) return '—';
  return date
    .toLocaleTimeString('en-IN', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toUpperCase()}`);
}

/** "4:00 – 5:30 PM", or "11:00 AM – 1:30 PM" across noon. */
export function timeRange(start: unknown, end: unknown): string {
  const a = clock(start);
  const b = clock(end);
  if (a === '—') return '—';
  if (b === '—') return a;
  const [aTime, aPeriod] = a.split(' ');
  const [, bPeriod] = b.split(' ');
  return aPeriod === bPeriod ? `${aTime} – ${b}` : `${a} – ${b}`;
}

/** "Sun 29 Nov" in IST. */
export function shortDay(value: unknown): string {
  const date = toDate(value);
  if (!date) return '—';
  const wd = date.toLocaleDateString('en-IN', { timeZone: TIME_ZONE, weekday: 'short' });
  const dm = date.toLocaleDateString('en-IN', { timeZone: TIME_ZONE, day: 'numeric', month: 'short' });
  return `${wd} ${dm}`;
}

/** "22 Nov" in IST. */
export function dayMonth(value: unknown): string {
  const date = toDate(value);
  if (!date) return '—';
  return date.toLocaleDateString('en-IN', { timeZone: TIME_ZONE, day: 'numeric', month: 'short' });
}

/** 90 → "1h 30m"; 120 → "2h". */
export function shortDuration(minutes: unknown): string {
  const n = Number(minutes);
  if (!Number.isFinite(n) || n <= 0) return '';
  const h = Math.floor(n / 60);
  const m = n % 60;
  return [h ? `${h}h` : '', m ? `${m}m` : ''].filter(Boolean).join(' ');
}

/** 120 → "2 hours"; 90 → "1 hour 30 min". */
export function longDuration(minutes: unknown): string {
  const n = Number(minutes);
  if (!Number.isFinite(n) || n <= 0) return '';
  const h = Math.floor(n / 60);
  const m = n % 60;
  return [h ? `${h} hour${h === 1 ? '' : 's'}` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}

/** Time left until a deadline: "3h 12m", "45m"; null once it has passed. */
export function timeLeft(deadline: unknown, now = Date.now(), long = false): string | null {
  const date = toDate(deadline);
  if (!date) return null;
  const ms = date.getTime() - now;
  if (ms <= 0) return null;
  const totalMin = Math.max(1, Math.floor(ms / 60_000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (long) {
    if (d) return `${d} day${d === 1 ? '' : 's'} ${h} hour${h === 1 ? '' : 's'}`;
    return [h ? `${h} hour${h === 1 ? '' : 's'}` : '', `${m} min`].filter(Boolean).join(' ');
  }
  if (d) return `${d}d ${h}h`;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** What the pandit earns from a booking (falls back to the price if the backend sent no earning). */
export function earning(b: Booking): string {
  return formatRupees(b.astrologerEarning ?? b.amount);
}

/* ---- The week strip: IST days as YYYY-MM-DD keys ---- */

export interface StripDay {
  key: string;
  /** "Fri" */
  weekday: string;
  /** 4 */
  num: number;
  /** "Friday 4 December" */
  full: string;
  /** Start of the IST day, as an ISO instant. */
  from: string;
  /** Start of the next IST day. */
  to: string;
}

/** The IST midnight starting `key`, as an ISO instant. */
export function istDayStart(key: string): string {
  return new Date(`${key}T00:00:00+05:30`).toISOString();
}

/** Today and the six days after it, in IST. */
/** Seven days from `start` (today by default), for the My bookings strip. */
export function weekStrip(start: string = todayKey()): StripDay[] {
  return Array.from({ length: 7 }, (_, i) => {
    const key = shiftDateKey(start, i);
    const noon = new Date(`${key}T12:00:00+05:30`);
    const opts = { timeZone: TIME_ZONE } as const;
    return {
      key,
      weekday: noon.toLocaleDateString('en-IN', { ...opts, weekday: 'short' }),
      num: Number(key.slice(8)),
      full: `${noon.toLocaleDateString('en-IN', { ...opts, weekday: 'long' })} ${Number(key.slice(8))} ${noon.toLocaleDateString('en-IN', { ...opts, month: 'long' })}`,
      from: istDayStart(key),
      to: istDayStart(shiftDateKey(key, 1)),
    };
  });
}

/* ---- How a booking's state reads to the pandit ---- */

export function partnerStatus(b: Pick<Booking, 'status' | 'outcome'>): { label: string; tone: BadgeProps } {
  switch (b.status) {
    case 'PENDING':
      return { label: 'Needs answer', tone: 'waiting' };
    case 'TIME_SUGGESTED':
      return { label: 'Times sent', tone: 'waiting' };
    case 'CONFIRMED':
      return { label: 'Confirmed', tone: 'confirmed' };
    case 'LIVE':
      return { label: 'Live', tone: 'live' };
    case 'MARKED_DONE':
      return { label: 'Marked done', tone: 'waiting' };
    case 'DISPUTED':
      return { label: 'Checking', tone: 'danger' };
    case 'COMPLETED':
      return { label: 'Done', tone: 'neutral' };
    case 'REFUNDED':
      return { label: cancelledLabel(b.outcome), tone: 'neutral' };
    default:
      return { label: b.status, tone: 'neutral' };
  }
}

/** Why a refunded booking ended, from the pandit's side. */
export function cancelledLabel(outcome: string | null | undefined): string {
  switch (outcome) {
    case 'USER_CANCELLED':
      return 'User cancelled';
    case 'ASTROLOGER_CANCELLED':
      return 'You cancelled';
    case 'REJECTED':
      return 'You said no';
    case 'EXPIRED':
      return 'No reply in time';
    case 'NO_SHOW':
      return 'Missed';
    case 'ADMIN_CANCELLED':
      return 'Cancelled by Sobhagya';
    case 'DISPUTE_REFUNDED':
      return 'Refunded after review';
    default:
      return 'Cancelled';
  }
}
