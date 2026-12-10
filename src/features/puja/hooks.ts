import { useMutation, useQuery } from '@tanstack/react-query';

import * as api from '@/features/puja/api';
import type { DisputeReasonCode } from '@/features/puja/booking-options';
import { pujaKeys, pujaQueries } from '@/features/puja/queries';

/** Bookings and anything derived from them (summaries, week strip, chat headers, wallet). */
const BOOKING_KEYS = [
  pujaKeys.bookings(),
  [...pujaKeys.all, 'thread'],
  [...pujaKeys.all, 'threads'],
  [...pujaKeys.all, 'quote'],
] as const;

export function useMe() {
  return useQuery(pujaQueries.me());
}

export function useCreateBooking() {
  return useMutation({
    mutationFn: api.createBooking,
    meta: {
      successMessage: false,
      invalidates: [pujaKeys.bookings(), [...pujaKeys.all, 'start-times'], [...pujaKeys.all, 'quote']],
    },
  });
}

export function useUserBookingAction() {
  return useMutation({
    mutationFn: (
      action:
        | { type: 'cancel'; id: string; reason: string }
        | { type: 'confirm'; id: string }
        | { type: 'dispute'; id: string; reasonCode: DisputeReasonCode; details: string }
        | { type: 'review'; id: string; rating: number; text: string }
        | { type: 'acceptSuggestion'; id: string; time: string }
        | { type: 'declineSuggestion'; id: string }
        | { type: 'switchPandit'; id: string; astrologerId: string; startTime: string },
    ) => {
      switch (action.type) {
        case 'cancel':
          return api.userBookingActions.cancel(action.id, action.reason);
        case 'confirm':
          return api.userBookingActions.confirm(action.id);
        case 'dispute':
          return api.userBookingActions.dispute(action.id, action.reasonCode, action.details);
        case 'review':
          return api.userBookingActions.review(action.id, action.rating, action.text);
        case 'acceptSuggestion':
          return api.userBookingActions.acceptSuggestion(action.id, action.time);
        case 'declineSuggestion':
          return api.userBookingActions.declineSuggestion(action.id);
        case 'switchPandit':
          return api.userBookingActions.switchPandit(action.id, action.astrologerId, action.startTime);
      }
    },
    meta: { invalidates: BOOKING_KEYS },
  });
}

export function usePartnerBookingAction() {
  return useMutation({
    mutationFn: (
      action:
        | { type: 'accept'; id: string }
        | { type: 'reject'; id: string; reason: string }
        | { type: 'cancel'; id: string; reason: string }
        | { type: 'markDone'; id: string; note: string }
        | { type: 'suggest'; id: string; times: string[] },
    ) => {
      switch (action.type) {
        case 'accept':
          return api.partnerBookingActions.accept(action.id);
        case 'reject':
          return api.partnerBookingActions.reject(action.id, action.reason);
        case 'cancel':
          return api.partnerBookingActions.cancel(action.id, action.reason);
        case 'markDone':
          return api.partnerBookingActions.markDone(action.id, action.note);
        case 'suggest':
          return api.partnerBookingActions.suggest(action.id, action.times);
      }
    },
    meta: { invalidates: BOOKING_KEYS },
  });
}

export function useSaveApplication() {
  return useMutation({
    mutationFn: ({
      pujaId,
      isUpdate,
      body,
    }: {
      pujaId: string;
      isUpdate: boolean;
      body: api.ApplicationInput;
    }) => (isUpdate ? api.updateApplication(pujaId, body) : api.applyToPuja(pujaId, body)),
    meta: { invalidates: [pujaKeys.catalogue()] },
  });
}
