import { createFileRoute, redirect } from '@tanstack/react-router';

/** My Poojas is a tab of the Level 1 page now. */
export const Route = createFileRoute('/_app/a/pujas')({
  beforeLoad: () => {
    throw redirect({ to: '/a', search: { tab: 'poojas' }, replace: true });
  },
});
