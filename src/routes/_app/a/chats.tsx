import { createFileRoute, redirect } from '@tanstack/react-router';

/** Chats is a tab of the Level 1 page now. */
export const Route = createFileRoute('/_app/a/chats')({
  beforeLoad: () => {
    throw redirect({ to: '/a', search: { tab: 'chats' }, replace: true });
  },
});
