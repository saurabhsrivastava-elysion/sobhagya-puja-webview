import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';

import { Level2Page, PageBar } from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { BookingChat } from '@/features/partner/booking-chat';
import { RequestView } from '@/features/partner/request-view';
import { pujaQueries } from '@/features/puja/queries';

/**
 * Partner Level 2 · one booking. A request (waiting on the pandit, or on the user to pick a
 * suggested time) shows the request page; once accepted the same URL is the chat, so "Open chat"
 * replaces the request without adding history.
 */
export const Route = createFileRoute('/_app/a/bookings/$id')({
  component: PartnerBooking,
});

function PartnerBooking() {
  const { id } = Route.useParams();
  const booking = useQuery(pujaQueries.booking('astrologer', id));
  // Keeps the request page (and its "Booking accepted" sheet) up until the pandit opens the chat.
  const [justAccepted, setJustAccepted] = useState(false);

  if (booking.isPending) {
    return (
      <Level2Page>
        <PageBar fallback="/a" title="Booking" />
        <div className="flex flex-col gap-3.5 p-5" aria-busy="true" aria-label="Loading">
          <Skeleton className="h-16 rounded-[14px]" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </Level2Page>
    );
  }
  if (booking.isError) {
    return (
      <Level2Page>
        <PageBar fallback="/a" title="Booking" />
        <div className="p-5">
          <QueryError error={booking.error} onRetry={() => void booking.refetch()} />
        </div>
      </Level2Page>
    );
  }

  const b = booking.data;
  if (b.status === 'PENDING' || b.status === 'TIME_SUGGESTED' || justAccepted) {
    return (
      <RequestView
        booking={b}
        accepted={justAccepted}
        onAccepted={() => setJustAccepted(true)}
        onOpenChat={() => setJustAccepted(false)}
      />
    );
  }
  return <BookingChat booking={b} />;
}
