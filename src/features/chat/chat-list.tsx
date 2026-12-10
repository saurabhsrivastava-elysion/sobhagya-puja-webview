import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { EmptyBox, InitialsAvatar, SectionTitle } from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { clock, shortDay } from '@/features/partner/format';
import { useNow } from '@/features/partner/home-tab';
import * as api from '@/features/puja/api';
import { pujaKeys } from '@/features/puja/queries';
import type { Thread } from '@/features/puja/schemas';
import { toDate, toDateKey } from '@/lib/format';
import { cn } from '@/lib/utils';

const PAGE = 20;
/** Unread for longer than this: the row asks the pandit to reply. */
const REPLY_NOW_AFTER_MS = 30 * 60_000;

/** The pandit's pooja chats (Chats tab of the partner Level 1 page): active ones, then closed. */
export function ChatList() {
  const threads = useInfiniteQuery({
    queryKey: pujaKeys.threads(),
    queryFn: ({ pageParam }) => api.listThreads(pageParam, PAGE),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.length < PAGE ? undefined : (last[last.length - 1]?.updatedAt ?? undefined),
  });
  const items = threads.data?.pages.flat() ?? [];
  const active = items.filter((t) => t.writable);
  const closed = items.filter((t) => !t.writable);

  if (threads.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    );
  }
  if (threads.isError) return <QueryError error={threads.error} onRetry={() => void threads.refetch()} />;
  if (items.length === 0) {
    return <EmptyBox title="No chats yet">A chat opens here once you accept a pooja booking.</EmptyBox>;
  }

  return (
    <>
      {active.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionTitle>Active chats</SectionTitle>
          <ChatGroup threads={active} />
        </section>
      )}
      {closed.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionTitle>Closed</SectionTitle>
          <ChatGroup threads={closed} />
        </section>
      )}
      {threads.hasNextPage && (
        <Button
          variant="outline"
          disabled={threads.isFetchingNextPage}
          onClick={() => void threads.fetchNextPage()}
        >
          Show older chats
        </Button>
      )}
    </>
  );
}

function ChatGroup({ threads }: { threads: Thread[] }) {
  const now = useNow();
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      {threads.map((t, i) => (
        <ChatRow key={t.threadId} thread={t} last={i === threads.length - 1} now={now} />
      ))}
    </div>
  );
}

function ChatRow({ thread: t, last, now }: { thread: Thread; last: boolean; now: number }) {
  const unread = Number(t.providerUnreadCount) || 0;
  const updated = toDate(t.updatedAt);
  const replyNow =
    t.writable && unread > 0 && updated !== null && now - updated.getTime() > REPLY_NOW_AFTER_MS;
  const live = t.bookingStatus === 'LIVE';
  const closedWhy =
    t.bookingStatus === 'COMPLETED' ? 'Done' : t.bookingStatus === 'REFUNDED' ? 'Cancelled' : 'Closed';

  return (
    <Link
      to="/a/bookings/$id"
      params={{ id: t.bookingId }}
      className={cn('flex items-center gap-3 px-4 py-3.5 text-ink', !last && 'border-b border-hairline')}
    >
      <InitialsAvatar name={t.userName} src={t.userAvatar} size={44} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className={cn('truncate text-[15px]', t.writable ? 'font-bold' : 'font-semibold')}>
            {t.userName || 'User'}
          </span>
          {t.writable &&
            (replyNow ? (
              <Badge variant="danger" className="py-0.5">
                Reply now
              </Badge>
            ) : (
              <span className="shrink-0 text-xs text-muted-foreground">{lastActivity(updated)}</span>
            ))}
        </div>
        {t.writable ? (
          <span
            className={cn(
              'truncate text-xs',
              live ? 'font-semibold text-live-text' : 'text-muted-foreground',
            )}
          >
            {t.pujaName || 'Pooja'} · {live ? 'Live now' : `${shortDay(t.slotStart)} ${clock(t.slotStart)}`}
          </span>
        ) : (
          <span className="truncate text-[13px] text-muted-foreground">
            {t.pujaName || 'Pooja'} · {closedWhy} · chat closed
          </span>
        )}
        {t.writable && (
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'truncate text-sm',
                unread > 0 ? 'font-semibold text-ink' : 'text-muted-foreground',
              )}
            >
              {t.lastMessage || 'No messages yet'}
            </span>
            {unread > 0 && <Badge variant="count">{unread > 99 ? '99+' : unread}</Badge>}
          </div>
        )}
      </div>
    </Link>
  );
}

/** Today: "4:14 PM"; earlier: "Sun 29 Nov". */
function lastActivity(date: Date | null): string {
  if (!date) return '';
  return toDateKey(date) === toDateKey(new Date()) ? clock(date) : shortDay(date);
}
