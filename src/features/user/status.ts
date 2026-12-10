import { disputeReasonText } from '@/features/puja/booking-options';
import type { Booking } from '@/features/puja/schemas';
import { formatDay, formatMinutes, formatRupees, formatTime, toDate } from '@/lib/format';

/** Badge variants of the design (src/components/ui/badge.tsx). */
export type Tone = 'live' | 'confirmed' | 'waiting' | 'neutral' | 'danger';

export interface UserStatus {
  /** Big title on the booking page. */
  headline: string;
  /** Short badge text. */
  badge: string;
  tone: Tone;
  /** How far along Booked → Accepted → Pooja → Done (0-3); -1 when it ended before the pooja. */
  step: number;
  /** One line under the title. */
  sub: string;
}

/** Statuses that wait on the user: shown first, with a saffron border and a "Reply" line. */
export const NEEDS_USER = ['TIME_SUGGESTED', 'NEEDS_NEW_PANDIT', 'MARKED_DONE'] as const;

export function needsUser(status: string): boolean {
  return (NEEDS_USER as readonly string[]).includes(status);
}

/** The prompt on a booking card when it waits on the user. */
export function userPrompt(status: string): string | null {
  switch (status) {
    case 'MARKED_DONE':
      return 'Pandit says it is done. Was it?';
    case 'TIME_SUGGESTED':
      return 'Pandit suggested other times';
    case 'NEEDS_NEW_PANDIT':
      return 'Choose another pandit';
    default:
      return null;
  }
}

/** "Fri 4 Dec, 11:00 am": the booked time in IST. */
export function slotText(value: unknown): string {
  return toDate(value) ? `${formatDay(value)}, ${formatTime(value)}` : '—';
}

export function panditName(b: Booking): string {
  return b.astrologer.name || 'Your pandit';
}

export function userStatus(b: Booking): UserStatus {
  const amount = formatRupees(b.amount);
  const pandit = panditName(b);
  switch (b.status) {
    case 'PAYMENT_PENDING':
      return {
        headline: 'Confirming payment',
        badge: 'Confirming',
        tone: 'waiting',
        step: 0,
        sub: 'We are confirming your payment. This takes a minute.',
      };
    case 'PAYMENT_FAILED':
      return {
        headline: 'Payment did not go through',
        badge: 'Not paid',
        tone: 'danger',
        step: -1,
        sub: 'No money was taken from your wallet.',
      };
    case 'PENDING':
      return {
        headline: 'Waiting for pandit',
        badge: 'Waiting',
        tone: 'waiting',
        step: 0,
        sub: `${pandit} will reply by ${slotText(b.acceptDeadline)}. If the pandit says no or does not reply, your full ${amount} comes back.`,
      };
    case 'TIME_SUGGESTED':
      return {
        headline: 'Pick a new time',
        badge: 'Please reply',
        tone: 'waiting',
        step: 0,
        sub: `${pandit} cannot come at your time and suggested other times.`,
      };
    case 'NEEDS_NEW_PANDIT':
      return {
        headline: 'Choose another pandit',
        badge: 'Please reply',
        tone: 'waiting',
        step: 0,
        sub: `${pandit} cannot take this pooja. Your money is safe.`,
      };
    case 'CONFIRMED':
      return {
        headline: 'Pooja confirmed',
        badge: 'Confirmed',
        tone: 'confirmed',
        step: 1,
        sub: 'You can chat with your pandit below. We will remind you 1 day and 30 min before.',
      };
    case 'LIVE':
      return {
        headline: 'Pooja is going on',
        badge: 'Live now',
        tone: 'live',
        step: 2,
        sub: 'Your pandit will send photos and video in this chat.',
      };
    case 'MARKED_DONE':
      return {
        headline: 'Pandit says it is done',
        badge: 'Please reply',
        tone: 'waiting',
        step: 2,
        sub: 'Tell us if your pooja was done.',
      };
    case 'DISPUTED':
      return {
        headline: 'We are checking',
        badge: 'Checking',
        tone: 'waiting',
        step: 2,
        sub: disputeReasonText(b)
          ? `You told us: “${disputeReasonText(b)}”. Our team is checking and will tell you soon. Your money is safe.`
          : 'Our team is looking at your problem. We will tell you soon. Your money is safe.',
      };
    case 'COMPLETED':
      return {
        headline: 'Pooja done',
        badge: 'Done',
        tone: 'neutral',
        step: 3,
        sub: 'Thank you. May your family be blessed.',
      };
    case 'REFUNDED':
      return {
        headline: 'Booking ended',
        badge: b.refund?.amount ? 'Money returned' : 'Cancelled',
        tone: 'neutral',
        step: -1,
        sub: b.endReason || 'This booking was cancelled.',
      };
    default:
      return { headline: 'Booking', badge: b.status, tone: 'neutral', step: 0, sub: '' };
  }
}

/** The badge on a list card, e.g. "Live now · 2 new messages". */
export function listBadge(b: Booking): { text: string; tone: Tone } {
  const unread = b.chat?.unreadForUser ?? 0;
  const withUnread = (text: string) =>
    unread > 0 ? `${text} · ${unread} new message${unread === 1 ? '' : 's'}` : text;
  switch (b.status) {
    case 'PENDING':
    case 'PAYMENT_PENDING':
      return { text: 'Waiting for pandit', tone: 'waiting' };
    case 'LIVE':
      return { text: withUnread('Live now'), tone: 'live' };
    case 'CONFIRMED':
      return { text: withUnread('Confirmed'), tone: 'confirmed' };
    case 'COMPLETED':
      return { text: 'Done', tone: 'neutral' };
    case 'REFUNDED':
      return { text: b.refund?.amount ? 'Money returned' : 'Cancelled', tone: 'neutral' };
    case 'PAYMENT_FAILED':
      return { text: 'Not paid', tone: 'danger' };
    default: {
      const s = userStatus(b);
      return { text: s.badge, tone: s.tone };
    }
  }
}

/** The second line of a list card. */
export function listMeta(b: Booking): string {
  const pandit = panditName(b);
  if (b.status === 'COMPLETED')
    return b.review
      ? `Done on ${formatDay(b.completedAt ?? b.slotStart)}`
      : `Done on ${formatDay(b.completedAt ?? b.slotStart)} · Rate your pooja`;
  if (b.status === 'REFUNDED' || b.status === 'PAYMENT_FAILED') return b.moneyLine?.text || pandit;
  return `${pandit} · ${slotText(b.slotStart)}`;
}

/** "Fri 4 Dec, 11:00 am · 2 hr · ₹7,500". */
export function bookingFacts(b: Booking): string {
  return [slotText(b.slotStart), formatMinutes(b.puja?.durationMinutes), formatRupees(b.amount)]
    .filter((x) => x && x !== '—')
    .join(' · ');
}

/** DD/MM/YYYY that is a real date from 1900 to today (puja-service checks the same). */
export function isValidDob(value: string): boolean {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!m) return false;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const real =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real && year >= 1900 && date.getTime() <= Date.now();
}
