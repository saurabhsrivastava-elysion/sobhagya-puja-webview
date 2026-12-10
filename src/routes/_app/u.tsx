import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router';

import { useMe } from '@/features/puja/hooks';

/** The user side: browse and book poojas, follow bookings. No tab bar: the host app owns the chrome. */
export const Route = createFileRoute('/_app/u')({
  component: UserLayout,
});

function UserLayout() {
  const me = useMe().data;
  if (me?.role !== 'user') return <Navigate to="/" replace />;
  return <Outlet />;
}
