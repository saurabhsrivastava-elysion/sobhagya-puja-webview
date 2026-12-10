import { z } from 'zod';

import { apiEnvelope, isoDate, numberish } from '@/lib/api/schemas';

/*
 * Shapes follow puja-service: serializePuja, listActiveCategories, listBookableAstrologers,
 * listStartTimes, listCalendar, serializeApplication, serializeBooking, serializeThread and
 * serializeMessage. Objects are loose so a new backend field never breaks a screen.
 */

const str = z
  .string()
  .nullish()
  .transform((v) => v ?? '');
const strList = z
  .array(z.string())
  .nullish()
  .transform((v) => v ?? []);

export const pageResponse = <T extends z.ZodType>(item: T) =>
  apiEnvelope(
    z.looseObject({
      items: z.array(item),
      page: z.number(),
      limit: z.number(),
      total: z.number(),
      totalPages: z.number(),
      hasMore: z
        .boolean()
        .nullish()
        .transform((v) => v ?? false),
    }),
  );

export type Page<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
};

export const emptyPage = <T>(limit = 20): Page<T> => ({
  items: [],
  page: 1,
  limit,
  total: 0,
  totalPages: 1,
  hasMore: false,
});

/* ---- Who is signed in ---- */

export const meSchema = z.looseObject({
  userId: z.string(),
  role: z.enum(['user', 'astrologer']),
  name: str,
  avatar: str,
  numericId: numberish,
  /** The user's own birth date (DD/MM/YYYY) from their saved birth profile; null for astrologers. */
  dateOfBirth: z.string().nullish(),
});
export type Me = z.infer<typeof meSchema>;

/* ---- Catalogue ---- */

export const categorySchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  description: str,
  image: str,
  sortOrder: numberish,
  pujaCount: numberish,
});
export type Category = z.infer<typeof categorySchema>;

export const pujaSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  description: str,
  categoryIds: strList,
  categories: z
    .array(z.looseObject({ id: z.string(), name: z.string(), image: str }))
    .nullish()
    .transform((v) => v ?? []),
  images: strList,
  languages: strList,
  durationMinutes: numberish,
  price: numberish,
  callAllowed: z
    .boolean()
    .nullish()
    .transform((v) => v ?? true),
  isActive: z.boolean().nullish(),
  tagline: str,
  /** "Online" etc.; shown as a fact on the pooja page. */
  mode: str,
  /** What the user gets, e.g. "Photos", "Video". */
  deliverables: strList,
  rating: numberish,
  reviewCount: numberish,
  bookedCount: numberish,
  isMostBooked: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
});
export type Puja = z.infer<typeof pujaSchema>;

export const PUJA_SORTS = ['default', 'popular', 'price_asc'] as const;
export type PujaSort = (typeof PUJA_SORTS)[number];

/** `GET /pujas/:id/quote`: the price against the wallet. Balance fields are null when it could not be read. */
export const quoteSchema = z.looseObject({
  pujaId: z.string(),
  price: numberish,
  balance: numberish,
  canPay: z.boolean().nullish(),
  leftAfter: numberish,
  shortfall: numberish,
});
export type Quote = z.infer<typeof quoteSchema>;

export const reviewSchema = z.looseObject({
  rating: numberish,
  text: str,
  createdAt: isoDate,
  userName: str,
  pujaName: str,
  astrologerName: str,
});
export type Review = z.infer<typeof reviewSchema>;

/** `GET /pujas/:id/reviews`: a page plus the pooja's overall rating. */
export const pujaReviewsSchema = z.looseObject({
  rating: numberish,
  reviewCount: numberish,
  items: z.array(reviewSchema),
  hasMore: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
});

export const bookableAstrologerSchema = z.looseObject({
  astrologerId: z.string(),
  name: str,
  avatar: str,
  about: str,
  languages: strList,
  yearsOfExperience: z.union([z.string(), z.number()]).nullish(),
  rating: numberish,
  ratingCount: numberish,
  pujaExperience: str,
  pujaLanguages: strList,
  templeOrCity: str,
  pujaAbout: str,
  pujasCompleted: numberish,
  pujaRating: numberish,
  pujaRatingCount: numberish,
  yearsOfExperienceNumber: numberish,
  isTopRated: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
  nextAvailableAt: isoDate,
});
export type BookableAstrologer = z.infer<typeof bookableAstrologerSchema>;

/** `GET /bookings/:id/alternatives`: other pandits for a booking whose pandit dropped out. */
export const alternativesSchema = z.looseObject({
  originalTime: isoDate,
  deadline: isoDate,
  switchesLeft: numberish,
  items: z.array(
    bookableAstrologerSchema.extend({
      availableAtYourTime: z
        .boolean()
        .nullish()
        .transform((v) => v ?? false),
    }),
  ),
});
export type Alternatives = z.infer<typeof alternativesSchema>;

export const startTimesSchema = z.looseObject({
  durationMinutes: numberish,
  gapMinutes: numberish,
  stepMinutes: numberish,
  /** Suggestable times only: how many the pandit may offer. */
  maxTimes: numberish,
  from: isoDate,
  to: isoDate,
  days: z.array(z.looseObject({ date: z.string(), startTimes: z.array(z.string()) })),
});
export type StartTimes = z.infer<typeof startTimesSchema>;

/* ---- Bookings ---- */

export const BOOKING_STATUSES = [
  'PAYMENT_PENDING',
  'PAYMENT_FAILED',
  'PENDING',
  'TIME_SUGGESTED',
  'NEEDS_NEW_PANDIT',
  'CONFIRMED',
  'LIVE',
  'MARKED_DONE',
  'DISPUTED',
  'COMPLETED',
  'REFUNDED',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** The chat can be read in these; written to (and a call started) only while CONFIRMED, LIVE or MARKED_DONE. */
export const CHAT_VISIBLE: readonly string[] = [
  'CONFIRMED',
  'LIVE',
  'MARKED_DONE',
  'DISPUTED',
  'COMPLETED',
  'REFUNDED',
];
export const CHAT_WRITABLE: readonly string[] = ['CONFIRMED', 'LIVE', 'MARKED_DONE'];

const party = z
  .looseObject({ name: str, avatar: str, numericId: numberish })
  .nullish()
  .transform((v) => v ?? { name: '', avatar: '', numericId: null });

export const bookingSchema = z.looseObject({
  id: z.string(),
  status: z.string(),
  outcome: z.string().nullish(),
  endReason: z.string().nullish(),
  pujaId: z.string(),
  puja: z
    .looseObject({ name: str, durationMinutes: numberish, callAllowed: z.boolean().nullish(), image: str })
    .nullish(),
  userId: z.string(),
  user: party,
  astrologerId: z.string(),
  astrologer: party,
  slotStart: isoDate,
  slotEnd: isoDate,
  userDetails: z
    .looseObject({
      name: str,
      gotra: str,
      gotraUnknown: z.boolean().nullish(),
      dateOfBirth: str,
      sankalp: str,
      wishes: strList,
      bookingFor: z.string().nullish(),
      relation: str,
    })
    .nullish(),
  amount: numberish,
  /** Where the money stands, in the backend's words ("₹7,500 held safely until the pooja is done"). */
  moneyLine: z.looseObject({ kind: str, text: str }).nullish(),
  /** Astrologer only: what they get after Sobhagya's commission (absent for the user). */
  astrologerEarning: numberish.optional(),
  acceptDeadline: isoDate,
  acceptedAt: isoDate,
  /** TIME_SUGGESTED: the pandit's other times, until `expiresAt`. */
  suggestion: z
    .looseObject({ times: z.array(z.string()), suggestedAt: isoDate, expiresAt: isoDate })
    .nullish(),
  /** NEEDS_NEW_PANDIT: until when the user can choose another pandit, and how many switches are left. */
  choice: z.looseObject({ deadline: isoDate, switchesLeft: numberish }).nullish(),
  switchCount: numberish,
  /** Photos and videos shared in the chat (the pandit needs one before marking a live pooja done). */
  mediaCount: numberish,
  liveAt: isoDate,
  markedDoneAt: isoDate,
  markedDoneNote: z.string().nullish(),
  autoCompleteAt: isoDate,
  disputedAt: isoDate,
  disputeReason: z.string().nullish(),
  disputeReasonCode: z.string().nullish(),
  completedAt: isoDate,
  endedAt: isoDate,
  refund: z.looseObject({ amount: numberish, status: z.string().nullish() }).nullish(),
  review: z.looseObject({ rating: numberish, text: str, createdAt: isoDate }).nullish(),
  chat: z
    .looseObject({
      lastMessageAt: isoDate,
      lastMessagePreview: z.string().nullish(),
      unreadForUser: numberish,
      unreadForAstrologer: numberish,
    })
    .nullish(),
  viewerRole: z.enum(['user', 'astrologer']).nullish(),
  createdAt: isoDate,
  updatedAt: isoDate,
});
export type Booking = z.infer<typeof bookingSchema>;

/**
 * puja-service list tabs. `open` is everything not yet ended (the user's "Active", what waits on the
 * user first); `pending_acceptance` is the pandit's requests.
 */
export type BookingTab = 'upcoming' | 'active' | 'open' | 'past' | 'pending_acceptance';

/** `GET /bookings/summary`: the user's badge counts and the "Live now" banner. */
export const userSummarySchema = z.looseObject({
  needsReply: numberish,
  open: numberish,
  liveBooking: bookingSchema.nullish(),
});
export type UserSummary = z.infer<typeof userSummarySchema>;

/** `GET /partner/summary`: the pandit's badge counts. */
export const partnerSummarySchema = z.looseObject({
  newRequests: numberish,
  waitingForUser: numberish,
  unreadChats: numberish,
  live: numberish,
});
export type PartnerSummary = z.infer<typeof partnerSummarySchema>;

/** `GET /partner/bookings/calendar`: bookings per IST day (YYYY-MM-DD) for the week strip. */
export const partnerCalendarSchema = z.looseObject({
  days: z.array(z.looseObject({ date: z.string(), count: numberish })),
});

/* ---- Astrologer: applications and availability ---- */

export const APPLICATION_STATUSES = ['APPLIED', 'APPROVED', 'PAUSED', 'REJECTED', 'REMOVED'] as const;

export const applicationSchema = z.looseObject({
  id: z.string(),
  pujaId: z.string(),
  status: z.string(),
  pujaExperience: str,
  languages: strList,
  templeOrCity: str,
  about: str,
  adminNote: str,
  stats: z.looseObject({ completed: numberish, ratingSum: numberish, ratingCount: numberish }).nullish(),
  createdAt: isoDate,
});
export type Application = z.infer<typeof applicationSchema>;

export const catalogueItemSchema = pujaSchema.extend({ application: applicationSchema.nullish() });
export type CatalogueItem = z.infer<typeof catalogueItemSchema>;

/* ---- Chat ---- */

export const threadSchema = z.looseObject({
  threadId: z.string(),
  bookingId: z.string(),
  userId: z.string(),
  providerId: z.string(),
  userName: str,
  providerName: str,
  userAvatar: str,
  providerAvatar: str,
  lastMessage: z.string().nullish(),
  userUnreadCount: numberish,
  providerUnreadCount: numberish,
  writable: z.boolean(),
  role: z.enum(['user', 'astrologer']),
  bookingStatus: z.string(),
  pujaName: str,
  slotStart: isoDate,
  slotEnd: isoDate,
  updatedAt: isoDate,
});
export type Thread = z.infer<typeof threadSchema>;

export const messageSchema = z.looseObject({
  _id: z.string(),
  threadId: z.string(),
  sentBy: z.string().nullish(),
  senderRole: z.enum(['user', 'astrologer', 'system']).catch('system'),
  message: str,
  messageType: z.string(),
  fileLink: str,
  mimeType: str,
  durationSeconds: numberish,
  clientMessageId: z.string().nullish(),
  status: z.string().nullish(),
  createdAt: z.string(),
});
export type Message = z.infer<typeof messageSchema>;

export const uploadTicketSchema = z.looseObject({
  uploadUrl: z.string(),
  fileUrl: z.string(),
  mediaId: z.string(),
  contentType: z.string(),
  maxSizeBytes: numberish,
});

/* ---- Calls (calling-service) ---- */

export const callStartSchema = z.looseObject({
  token: z.string(),
  channel: z.string(),
  livekitSocketURL: z.string(),
  receiverName: str,
  receiverAvatar: str,
  callType: z.string(),
  callExpiresAt: isoDate,
});
export type CallStart = z.infer<typeof callStartSchema>;

/** calling-service `GET /call/puja/:bookingId/call-time`: voice-call talk time of a booking. */
export const callTimeSchema = z.looseObject({
  limitSeconds: numberish,
  usedSeconds: numberish,
  remainingSeconds: numberish,
});
export type CallTime = z.infer<typeof callTimeSchema>;

export const envelope = apiEnvelope;
