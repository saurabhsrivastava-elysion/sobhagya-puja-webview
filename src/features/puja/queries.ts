import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query';

import * as api from '@/features/puja/api';
import type { BookingTab, PujaSort } from '@/features/puja/schemas';

type Role = 'user' | 'astrologer';

export const pujaKeys = {
  all: ['puja'] as const,
  me: () => [...pujaKeys.all, 'me'] as const,
  categories: () => [...pujaKeys.all, 'categories'] as const,
  pujas: () => [...pujaKeys.all, 'pujas'] as const,
  pujaList: (categoryId: string, search: string, sort: PujaSort) =>
    [...pujaKeys.pujas(), 'list', categoryId, search, sort] as const,
  puja: (id: string) => [...pujaKeys.pujas(), 'detail', id] as const,
  pujaReviews: (id: string) => [...pujaKeys.pujas(), 'reviews', id] as const,
  quote: (id: string) => [...pujaKeys.all, 'quote', id] as const,
  astrologerReviews: (astrologerId: string, pujaId: string) =>
    [...pujaKeys.all, 'astrologer-reviews', astrologerId, pujaId] as const,
  astrologers: (pujaId: string) => [...pujaKeys.all, 'astrologers', pujaId] as const,
  startTimes: (astrologerId: string, pujaId: string) =>
    [...pujaKeys.all, 'start-times', astrologerId, pujaId] as const,
  bookings: () => [...pujaKeys.all, 'bookings'] as const,
  bookingList: (role: Role, tab: BookingTab) => [...pujaKeys.bookings(), 'list', role, tab] as const,
  /** One day of the partner week strip. */
  bookingRange: (from: string, to: string) => [...pujaKeys.bookings(), 'range', from, to] as const,
  booking: (id: string) => [...pujaKeys.bookings(), 'detail', id] as const,
  /** Summaries and the week strip change with every booking, so they live under bookings(). */
  userSummary: () => [...pujaKeys.bookings(), 'summary', 'user'] as const,
  partnerSummary: () => [...pujaKeys.bookings(), 'summary', 'partner'] as const,
  partnerCalendar: (from: string, to: string) => [...pujaKeys.bookings(), 'calendar', from, to] as const,
  alternatives: (id: string) => [...pujaKeys.bookings(), 'alternatives', id] as const,
  suggestable: (id: string) => [...pujaKeys.bookings(), 'suggestable', id] as const,
  catalogue: () => [...pujaKeys.all, 'catalogue'] as const,
  threads: () => [...pujaKeys.all, 'threads'] as const,
  thread: (id: string) => [...pujaKeys.all, 'thread', id] as const,
  messages: (id: string) => [...pujaKeys.all, 'messages', id] as const,
  callTime: (bookingId: string) => [...pujaKeys.all, 'call-time', bookingId] as const,
};

const PAGE_SIZE = 20;

export const pujaQueries = {
  me: () => queryOptions({ queryKey: pujaKeys.me(), queryFn: api.getMe, staleTime: 5 * 60_000 }),

  categories: () =>
    queryOptions({ queryKey: pujaKeys.categories(), queryFn: api.listCategories, staleTime: 5 * 60_000 }),

  pujaList: (categoryId: string, search: string, sort: PujaSort = 'default') =>
    infiniteQueryOptions({
      queryKey: pujaKeys.pujaList(categoryId, search, sort),
      queryFn: ({ pageParam }) =>
        api.listPujas({
          categoryId: categoryId || undefined,
          search: search || undefined,
          sort,
          page: pageParam,
          limit: PAGE_SIZE,
        }),
      initialPageParam: 1,
      getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
      placeholderData: keepPreviousData,
    }),

  puja: (id: string) => queryOptions({ queryKey: pujaKeys.puja(id), queryFn: () => api.getPuja(id) }),

  pujaReviews: (id: string) =>
    queryOptions({
      queryKey: pujaKeys.pujaReviews(id),
      queryFn: () => api.listPujaReviews(id),
      staleTime: 5 * 60_000,
    }),

  /** One pandit's reviews for this pooja, on the booking step. */
  astrologerReviews: (astrologerId: string, pujaId: string) =>
    queryOptions({
      queryKey: pujaKeys.astrologerReviews(astrologerId, pujaId),
      queryFn: () => api.listAstrologerReviews(astrologerId, pujaId, 3),
      staleTime: 5 * 60_000,
    }),

  // The wallet changes outside this app (recharge in the app): always re-read before paying.
  quote: (id: string) =>
    queryOptions({
      queryKey: pujaKeys.quote(id),
      queryFn: () => api.getQuote(id),
      staleTime: 0,
      refetchOnWindowFocus: 'always',
    }),

  astrologers: (pujaId: string) =>
    infiniteQueryOptions({
      queryKey: pujaKeys.astrologers(pujaId),
      queryFn: ({ pageParam }) => api.listPujaAstrologers(pujaId, pageParam, PAGE_SIZE),
      initialPageParam: 1,
      getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    }),

  startTimes: (astrologerId: string, pujaId: string) =>
    queryOptions({
      queryKey: pujaKeys.startTimes(astrologerId, pujaId),
      queryFn: () => api.listStartTimes(astrologerId, pujaId),
      // Times are taken by other users; keep the list fresh.
      staleTime: 0,
    }),

  bookingList: (role: Role, tab: BookingTab) =>
    infiniteQueryOptions({
      queryKey: pujaKeys.bookingList(role, tab),
      queryFn: ({ pageParam }) => api.listBookings(role, tab, pageParam, PAGE_SIZE),
      initialPageParam: 1,
      getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    }),

  booking: (role: Role, id: string) =>
    queryOptions({
      queryKey: pujaKeys.booking(id),
      queryFn: () => api.getBooking(role, id),
      staleTime: 5_000,
    }),

  /** Bookings starting in [from, to): one day of the partner week strip. */
  bookingRange: (from: string, to: string) =>
    queryOptions({
      queryKey: pujaKeys.bookingRange(from, to),
      queryFn: () => api.listBookings('astrologer', undefined, 1, 50, { from, to }),
      placeholderData: keepPreviousData,
    }),

  userSummary: () => queryOptions({ queryKey: pujaKeys.userSummary(), queryFn: api.getUserSummary }),

  partnerSummary: () => queryOptions({ queryKey: pujaKeys.partnerSummary(), queryFn: api.getPartnerSummary }),

  partnerCalendar: (from: string, to: string) =>
    queryOptions({
      queryKey: pujaKeys.partnerCalendar(from, to),
      queryFn: () => api.getPartnerCalendar(from, to),
    }),

  alternatives: (bookingId: string) =>
    queryOptions({
      queryKey: pujaKeys.alternatives(bookingId),
      queryFn: () => api.listAlternatives(bookingId),
      staleTime: 0,
    }),

  suggestable: (bookingId: string) =>
    queryOptions({
      queryKey: pujaKeys.suggestable(bookingId),
      queryFn: () => api.listSuggestableTimes(bookingId),
      staleTime: 0,
    }),

  catalogue: () => queryOptions({ queryKey: pujaKeys.catalogue(), queryFn: api.listCatalogue }),

  thread: (id: string) =>
    queryOptions({ queryKey: pujaKeys.thread(id), queryFn: () => api.getThread(id), staleTime: 5_000 }),

  // Changes after every voice call, which happens in the app: refetch whenever the page is shown again.
  callTime: (bookingId: string) =>
    queryOptions({
      queryKey: pujaKeys.callTime(bookingId),
      queryFn: () => api.getPujaCallTime(bookingId),
      staleTime: 0,
      refetchOnWindowFocus: 'always',
      // A WebView does not always get a focus event when the app's call screen closes.
      refetchInterval: 60_000,
    }),
};
