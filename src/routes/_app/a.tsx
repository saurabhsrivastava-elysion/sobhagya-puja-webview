import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router';

import { useMe } from '@/features/puja/hooks';

/** The astrologer side: requests and bookings, chats, pooja applications. Same theme as the user side. */
export const Route = createFileRoute('/_app/a')({
  component: AstrologerLayout,
});

function AstrologerLayout() {
  const me = useMe().data;
  if (me?.role !== 'astrologer') return <Navigate to="/" replace />;
  return <Outlet />;
}
