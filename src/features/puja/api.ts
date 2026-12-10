import { z } from 'zod';

import { http } from '@/lib/api/http';
import { apiAck, apiEnvelope } from '@/lib/api/schemas';
import {
  alternativesSchema,
  applicationSchema,
  bookableAstrologerSchema,
  bookingSchema,
  callStartSchema,
  callTimeSchema,
  catalogueItemSchema,
  categorySchema,
  emptyPage,
  meSchema,
  messageSchema,
  pageResponse,
  partnerCalendarSchema,
  partnerSummarySchema,
  pujaReviewsSchema,
  pujaSchema,
  quoteSchema,
  reviewSchema,
  startTimesSchema,
  threadSchema,
  uploadTicketSchema,
  userSummarySchema,
  type BookingTab,
  type PujaSort,
} from '@/features/puja/schemas';
import type { DisputeReasonCode } from '@/features/puja/booking-options';

/** `data` of an envelope, or a clear error when the service sent none. */
function required<T>(data: T | null | undefined, what: string): T {
  if (data === null || data === undefined) throw new Error(`The server sent no ${what}.`);
  return data;
}

/* ---- Session ---- */

export async function getMe() {
  const res = await http('/api/me', { schema: apiEnvelope(meSchema) });
  return required(res.data, 'profile');
}

/* ---- User: browse ---- */

export async function listCategories() {
  const res = await http('/api/puja-categories', { schema: apiEnvelope(z.array(categorySchema)) });
  return res.data ?? [];
}

export async function listPujas(params: {
  categoryId?: string;
  search?: string;
  sort?: PujaSort;
  page: number;
  limit: number;
}) {
  const res = await http('/api/pujas', { schema: pageResponse(pujaSchema), searchParams: params });
  return res.data ?? emptyPage(params.limit);
}

export async function getPuja(pujaId: string) {
  const res = await http(`/api/pujas/${pujaId}`, { schema: apiEnvelope(pujaSchema) });
  return required(res.data, 'puja');
}

/** "What people say": newest first, with the pooja's overall rating. */
export async function listPujaReviews(pujaId: string, limit = 10) {
  const res = await http(`/api/pujas/${pujaId}/reviews`, {
    schema: apiEnvelope(pujaReviewsSchema),
    searchParams: { page: 1, limit },
  });
  return res.data ?? { rating: null, reviewCount: 0, items: [], hasMore: false };
}

/** One pandit's reviews for a pooja. */
export async function listAstrologerReviews(astrologerId: string, pujaId: string, limit = 10) {
  const res = await http(`/api/astrologers/${astrologerId}/reviews`, {
    schema: pageResponse(reviewSchema),
    searchParams: { pujaId, page: 1, limit },
  });
  return res.data ?? emptyPage(limit);
}

/** The price against the wallet before paying. */
export async function getQuote(pujaId: string) {
  const res = await http(`/api/pujas/${pujaId}/quote`, { schema: apiEnvelope(quoteSchema) });
  return required(res.data, 'price');
}

export async function listPujaAstrologers(pujaId: string, page: number, limit = 20) {
  const res = await http(`/api/pujas/${pujaId}/astrologers`, {
    schema: pageResponse(bookableAstrologerSchema),
    searchParams: { page, limit },
  });
  return res.data ?? emptyPage(limit);
}

/** Far enough for any booking window; puja-service cuts it to how far ahead a pooja can be booked. */
const START_TIMES_AHEAD_MS = 120 * 24 * 60 * 60 * 1000;

/** Free start times for the whole booking window (the calendar needs every month, not the default 2 weeks). */
export async function listStartTimes(astrologerId: string, pujaId: string) {
  const res = await http(`/api/astrologers/${astrologerId}/availability`, {
    schema: apiEnvelope(startTimesSchema),
    searchParams: { pujaId, to: new Date(Date.now() + START_TIMES_AHEAD_MS).toISOString() },
  });
  return required(res.data, 'availability');
}

/* ---- User: bookings ---- */

export interface CreateBookingInput {
  pujaId: string;
  astrologerId: string;
  startTime: string;
  userDetails: {
    name: string;
    gotra?: string;
    /** "I don't know the gotra": the pandit uses the customary default. */
    gotraUnknown?: boolean;
    /** DD/MM/YYYY. */
    dateOfBirth?: string;
    sankalp?: string;
    wishes?: string[];
    bookingFor?: 'self' | 'family';
    relation?: string;
  };
}

export async function createBooking(input: CreateBookingInput) {
  const res = await http('/api/bookings', {
    method: 'POST',
    body: input,
    schema: apiEnvelope(bookingSchema),
  });
  return { message: res.message, booking: required(res.data, 'booking') };
}

const bookingAction = (path: string, body?: unknown) =>
  http(path, { method: 'POST', body: body ?? {}, schema: apiEnvelope(bookingSchema) });

export const userBookingActions = {
  cancel: (id: string, reason: string) => bookingAction(`/api/bookings/${id}/cancel`, { reason }),
  confirm: (id: string) => bookingAction(`/api/bookings/${id}/confirm`),
  dispute: (id: string, reasonCode: DisputeReasonCode, details: string) =>
    bookingAction(`/api/bookings/${id}/dispute`, { reasonCode, ...(details.trim() ? { details } : {}) }),
  review: (id: string, rating: number, text: string) =>
    bookingAction(`/api/bookings/${id}/review`, { rating, text }),
  acceptSuggestion: (id: string, time: string) =>
    bookingAction(`/api/bookings/${id}/suggestion/accept`, { time }),
  declineSuggestion: (id: string) => bookingAction(`/api/bookings/${id}/suggestion/decline`),
  switchPandit: (id: string, astrologerId: string, startTime: string) =>
    bookingAction(`/api/bookings/${id}/switch`, { astrologerId, startTime }),
};

/** Badge counts and the "Live now" banner. */
export async function getUserSummary() {
  const res = await http('/api/bookings/summary', { schema: apiEnvelope(userSummarySchema) });
  return required(res.data, 'summary');
}

/** Other pandits for a booking whose pandit dropped out (NEEDS_NEW_PANDIT). */
export async function listAlternatives(bookingId: string) {
  const res = await http(`/api/bookings/${bookingId}/alternatives`, {
    schema: apiEnvelope(alternativesSchema),
  });
  return required(res.data, 'pandits');
}

/* ---- Both sides: bookings (paths differ by role) ---- */

const bookingsBase = (role: 'user' | 'astrologer') =>
  role === 'astrologer' ? '/api/partner/bookings' : '/api/bookings';

export async function listBookings(
  role: 'user' | 'astrologer',
  tab: BookingTab | undefined,
  page: number,
  limit = 20,
  range?: { from: string; to: string },
) {
  const res = await http(bookingsBase(role), {
    schema: pageResponse(bookingSchema),
    searchParams: { tab, page, limit, ...range },
  });
  return res.data ?? emptyPage(limit);
}

export async function getBooking(role: 'user' | 'astrologer', id: string) {
  const res = await http(`${bookingsBase(role)}/${id}`, { schema: apiEnvelope(bookingSchema) });
  return required(res.data, 'booking');
}

/* ---- Astrologer ---- */

export const partnerBookingActions = {
  accept: (id: string) => bookingAction(`/api/partner/bookings/${id}/accept`),
  reject: (id: string, reason: string) => bookingAction(`/api/partner/bookings/${id}/reject`, { reason }),
  cancel: (id: string, reason: string) => bookingAction(`/api/partner/bookings/${id}/cancel`, { reason }),
  markDone: (id: string, note: string) => bookingAction(`/api/partner/bookings/${id}/mark-done`, { note }),
  suggest: (id: string, times: string[]) => bookingAction(`/api/partner/bookings/${id}/suggest`, { times }),
};

/** Badge counts: new requests, unread chats, live poojas. */
export async function getPartnerSummary() {
  const res = await http('/api/partner/summary', { schema: apiEnvelope(partnerSummarySchema) });
  return required(res.data, 'summary');
}

/** Bookings per IST day for the week strip. */
export async function getPartnerCalendar(from: string, to: string) {
  const res = await http('/api/partner/bookings/calendar', {
    schema: apiEnvelope(partnerCalendarSchema),
    searchParams: { from, to },
  });
  return res.data ?? { days: [] };
}

/** Times the pandit could suggest instead of the booked one (only while a request waits on them). */
export async function listSuggestableTimes(bookingId: string) {
  const res = await http(`/api/partner/bookings/${bookingId}/suggestable-times`, {
    schema: apiEnvelope(startTimesSchema),
  });
  return required(res.data, 'times');
}

export async function listCatalogue() {
  const res = await http('/api/partner/pujas', { schema: apiEnvelope(z.array(catalogueItemSchema)) });
  return res.data ?? [];
}

export interface ApplicationInput {
  pujaExperience?: string;
  languages?: string[];
  templeOrCity?: string;
  about?: string;
}

export function applyToPuja(pujaId: string, body: ApplicationInput) {
  return http(`/api/partner/pujas/${pujaId}/apply`, {
    method: 'POST',
    body,
    schema: apiEnvelope(applicationSchema),
  });
}

export function updateApplication(pujaId: string, body: ApplicationInput) {
  return http(`/api/partner/pujas/${pujaId}/application`, {
    method: 'PATCH',
    body,
    schema: apiEnvelope(applicationSchema),
  });
}

/* ---- Chat ---- */

/** The signed-in user's pooja chats, newest message first; pass the last one's `updatedAt` for the next page. */
export async function listThreads(lastTimeStamp?: string, limit = 20) {
  const res = await http('/api/chat/threads', {
    schema: apiEnvelope(z.array(threadSchema)),
    searchParams: { lastTimeStamp, limit },
  });
  return res.data ?? [];
}

export async function getThread(threadId: string) {
  const res = await http(`/api/chat/thread/${threadId}`, { schema: apiEnvelope(threadSchema) });
  return required(res.data, 'chat');
}

/** Newest first; pass the oldest loaded message's `createdAt` for the page before it. */
export async function listMessages(threadId: string, lastTimeStamp?: string, limit = 30) {
  const res = await http(`/api/chat/thread/messages/${threadId}`, {
    schema: apiEnvelope(z.array(messageSchema)),
    searchParams: { lastTimeStamp, limit },
  });
  return res.data ?? [];
}

export async function sendMessage(
  threadId: string,
  body: {
    message?: string;
    messageType: 'text' | 'image' | 'video';
    fileLink?: string;
    clientMessageId: string;
  },
) {
  const res = await http(`/api/chat/thread/${threadId}/messages`, {
    method: 'POST',
    body,
    schema: apiEnvelope(messageSchema),
  });
  return required(res.data, 'message');
}

export async function requestUpload(threadId: string, contentType: string, sizeBytes: number) {
  const res = await http('/api/chat/upload-file', {
    method: 'POST',
    body: { threadId, contentType, sizeBytes },
    schema: apiEnvelope(uploadTicketSchema),
  });
  return required(res.data, 'upload link');
}

export function markThreadRead(threadId: string) {
  return http(`/api/chat/thread/${threadId}/status`, {
    method: 'POST',
    body: { status: 'read' },
    schema: apiAck,
  });
}

/* ---- Calls (calling-service) ---- */

export async function startPujaCall(bookingId: string, channel: string, callType: 'call' | 'video') {
  const res = await http('/api/call/initialize/puja', {
    service: 'calling',
    method: 'POST',
    searchParams: { channel },
    body: { bookingId, callType, appVersion: 'puja-webview' },
    schema: apiEnvelope(callStartSchema),
  });
  return required(res.data, 'call details');
}

/** Voice-call talk time left for a booking (video calls are not limited by it). */
export async function getPujaCallTime(bookingId: string) {
  const res = await http(`/api/call/puja/${encodeURIComponent(bookingId)}/call-time`, {
    service: 'calling',
    schema: apiEnvelope(callTimeSchema),
  });
  return required(res.data, 'call time');
}
