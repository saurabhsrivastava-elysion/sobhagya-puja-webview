import { createFileRoute } from '@tanstack/react-router';

import { MyBooking } from '@/features/user/my-booking';

/** Level 2: one booking for every status, with its chat. */
export const Route = createFileRoute('/_app/u/bookings/$id')({
  component: function UserBooking() {
    const { id } = Route.useParams();
    return <MyBooking id={id} />;
  },
});
