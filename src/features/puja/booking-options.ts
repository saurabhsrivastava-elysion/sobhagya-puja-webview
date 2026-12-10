/**
 * Fixed choices on the booking and problem screens. puja-service accepts exactly these
 * (RELATIONS, WISH_OPTIONS, DEFAULT_GOTRA and DISPUTE_REASONS in
 * src/constants/booking.constants.ts there): change both together.
 */

/** Who the pooja is for, when it is for family. */
export const RELATIONS = ['Mother', 'Father', 'Spouse', 'Son', 'Daughter', 'Other'] as const;

/** Wish chips; the user can pick several and also write their own. */
export const WISH_OPTIONS = [
  'Good health',
  'Peace at home',
  'Success at work',
  'Marriage',
  'Education',
  'Money and growth',
] as const;

/** As is the custom, the sankalp is taken with this gotra when the user does not know theirs. */
export const DEFAULT_GOTRA = 'Kashyap';

/** "What went wrong?" on the user's problem sheet: the backend takes the code. */
export const DISPUTE_REASONS = {
  NOT_DONE: 'The pooja was not done',
  NO_MEDIA: 'No photos or video were sent',
  NOT_DONE_PROPERLY: 'The pooja was not done properly',
  OTHER: 'Some other problem',
} as const;

export type DisputeReasonCode = keyof typeof DISPUTE_REASONS;
export const DISPUTE_REASON_CODES = Object.keys(DISPUTE_REASONS) as DisputeReasonCode[];

/** What the user reported, as the backend stored it: the listed reason (+ details), or older free text. */
export function disputeReasonText(b: {
  disputeReasonCode?: string | null;
  disputeReason?: string | null;
}): string | null {
  const listed =
    b.disputeReasonCode && b.disputeReasonCode in DISPUTE_REASONS
      ? DISPUTE_REASONS[b.disputeReasonCode as DisputeReasonCode]
      : null;
  const text = b.disputeReason?.trim() || null;
  if (listed && text && text !== listed) return `${listed}: ${text}`;
  return listed ?? text;
}
