import { createFileRoute, redirect } from '@tanstack/react-router';

/** Pandits no longer set their own timings (puja-service answers 410), so this page is gone. */
export const Route = createFileRoute('/_app/a/availability')({
  beforeLoad: () => {
    throw redirect({ to: '/a', replace: true });
  },
});
