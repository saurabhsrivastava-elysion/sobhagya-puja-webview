import { createFileRoute, redirect } from '@tanstack/react-router';

/** Chats now live inside each booking: the old Chats tab opens My bookings. */
export const Route = createFileRoute('/_app/u/chats')({
  beforeLoad: () => {
    throw redirect({ to: '/u', search: { tab: 'bookings' }, replace: true });
  },
});
