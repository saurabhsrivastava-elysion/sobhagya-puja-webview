import { createFileRoute, Navigate } from '@tanstack/react-router';

import { useMe } from '@/features/puja/hooks';

/**
 * Old chat links (notifications, the app): the chat is part of the booking page now, on both sides.
 * Replaces, so Back still goes where it went before.
 */
export const Route = createFileRoute('/_app/chat/$bookingId')({
  component: function ChatRedirect() {
    const { bookingId } = Route.useParams();
    const me = useMe().data;
    if (!me) return null;
    return (
      <Navigate
        to={me.role === 'astrologer' ? '/a/bookings/$id' : '/u/bookings/$id'}
        params={{ id: bookingId }}
        replace
      />
    );
  },
});
