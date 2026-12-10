import { createFileRoute, redirect } from '@tanstack/react-router';

/** Booking is a step of the pooja page now; old links open it with the pandit chosen. */
export const Route = createFileRoute('/_app/u/book/$pujaId/$astrologerId')({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: '/u/pujas/$pujaId',
      params: { pujaId: params.pujaId },
      search: { step: 'book', pandit: params.astrologerId },
      replace: true,
    });
  },
});
