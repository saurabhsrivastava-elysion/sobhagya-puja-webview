import { createFileRoute, redirect } from '@tanstack/react-router';

/** My bookings is a tab of the Level 1 page now. */
export const Route = createFileRoute('/_app/u/bookings/')({
  beforeLoad: () => {
    throw redirect({ to: '/u', search: { tab: 'bookings' }, replace: true });
  },
});
