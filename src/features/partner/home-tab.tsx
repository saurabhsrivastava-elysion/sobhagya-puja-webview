import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { EmptyBox, SectionTitle } from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  cancelledLabel,
  dayMonth,
  earning,
  partnerStatus,
  shortDay,
  clock,
  timeLeft,
  istDayStart,
  timeRange,
  weekStrip,
} from '@/features/partner/format';
import {
  CalendarButton,
  CalendarSheet,
  dayLabel,
  stripStartFor,
} from '@/features/puja/components/date-picker';
import { pujaQueries } from '@/features/puja/queries';
import type { Booking } from '@/features/puja/schemas';
import { formatRupees, shiftDateKey, todayKey } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Re-renders every minute, for "Reply in …" countdowns. */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** Partner Level 1 · Home: new requests, the week's bookings, past poojas. */
export function HomeTab({
  date,
  onDate,
}: {
  date: string | undefined;
  onDate: (date: string | undefined) => void;
}) {
  return (
    <>
      <NewRequests />
      <MyBookings date={date} onDate={onDate} />
      <PastPoojas />
    </>
  );
}

function NewRequests() {
  const requests = useInfiniteQuery(pujaQueries.bookingList('astrologer', 'pending_acceptance'));
  const now = useNow();
  const items = requests.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>New requests</SectionTitle>
      {requests.isPending ? (
        <Skeleton className="h-32 rounded-2xl" />
      ) : requests.isError ? (
        <QueryError error={requests.error} onRetry={() => void requests.refetch()} />
      ) : items.length === 0 ? (
        <EmptyBox title="No new requests">New pooja requests will show here.</EmptyBox>
      ) : (
        <>
          {items.map((b, i) => (
            <RequestCard key={b.id} booking={b} urgent={i === 0 && b.status === 'PENDING'} now={now} />
          ))}
          {requests.hasNextPage && (
            <Button
              variant="outline"
              disabled={requests.isFetchingNextPage}
              onClick={() => void requests.fetchNextPage()}
            >
              Show more requests
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function RequestCard({ booking: b, urgent, now }: { booking: Booking; urgent: boolean; now: number }) {
  const waitingForUser = b.status === 'TIME_SUGGESTED';
  const left = timeLeft(waitingForUser ? b.suggestion?.expiresAt : b.acceptDeadline, now);
  return (
    <Link
      to="/a/bookings/$id"
      params={{ id: b.id }}
      className={cn(
        'flex flex-col gap-2.5 rounded-2xl bg-card p-4 text-ink',
        urgent ? 'border-2 border-saffron' : 'border border-border',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-base font-bold">{b.puja?.name || 'Pooja'}</span>
        {waitingForUser ? (
          <Badge variant="neutral">Waiting for user</Badge>
        ) : (
          left && <Badge variant={urgent ? 'waiting' : 'neutral'}>Reply in {left}</Badge>
        )}
      </div>
      <span className="text-sm text-muted-foreground">
        {b.user.name || 'User'} · {shortDay(b.slotStart)}, {clock(b.slotStart)}
      </span>
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          {waitingForUser ? (
            'Waiting for user to pick a time'
          ) : (
            <>
              You earn <b className="text-ink">{earning(b)}</b>
            </>
          )}
        </span>
        <span className="text-sm font-bold text-saffron-text">See request →</span>
      </div>
    </Link>
  );
}

/** How far ahead the calendar goes: bookings can be made up to 60 days ahead (puja-service). */
const CALENDAR_DAYS = 60;

function MyBookings({
  date,
  onDate,
}: {
  date: string | undefined;
  onDate: (date: string | undefined) => void;
}) {
  const today = todayKey();
  const lastKey = shiftDateKey(today, CALENDAR_DAYS);
  // A date from an old link, before today or past the window, falls back to today.
  const selectedKey = date && date >= today && date <= lastKey ? date : today;
  const [stripStart, setStripStart] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const start = stripStart || stripStartFor(selectedKey, lastKey, 7);
  // Recomputed per render: the strip moves on at IST midnight.
  const days = weekStrip(start);
  const selected = weekStrip(selectedKey)[0]!;

  // One request for the strip dots and the calendar: bookings per day from today to the window's end.
  const calendar = useQuery(
    pujaQueries.partnerCalendar(istDayStart(today), istDayStart(shiftDateKey(lastKey, 1))),
  );
  const counts = new Map((calendar.data?.days ?? []).map((d) => [d.date, Number(d.count) || 0]));
  const list = useQuery(pujaQueries.bookingRange(selected.from, selected.to));
  const items = (list.data?.items ?? []).filter((b) => b.status !== 'REFUNDED');
  const pick = (key: string) => onDate(key === today ? undefined : key);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <SectionTitle>My bookings</SectionTitle>
        <CalendarButton onClick={() => setCalendarOpen(true)} />
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const on = d.key === selectedKey;
          const count = counts.get(d.key) ?? 0;
          return (
            <Button
              key={d.key}
              variant={on ? 'ink' : 'outline'}
              aria-pressed={on}
              aria-label={`${d.full}, ${count ? `${count} bookings` : 'no bookings'}`}
              onClick={() => pick(d.key)}
              className="h-16 flex-col gap-0.5 rounded-[14px] px-0"
            >
              <span className="text-[11px] font-semibold">{d.weekday}</span>
              <span className="text-[17px] leading-none font-bold">{d.num}</span>
              <span className={cn('size-1.5 rounded-full', count ? 'bg-saffron' : 'bg-transparent')} />
            </Button>
          );
        })}
      </div>
      <span className="text-[15px] font-bold">
        {selectedKey === today ? 'Today · ' : ''}
        {selected.full}
      </span>
      <CalendarSheet
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        selected={selectedKey}
        lastKey={lastKey}
        selectable={() => true}
        marked={(key) => (counts.get(key) ?? 0) > 0}
        markLabel="Has bookings"
        confirmLabel={(key) => `See bookings for ${dayLabel(key)}`}
        onConfirm={(key) => {
          setStripStart(stripStartFor(key, lastKey, 7));
          pick(key);
          setCalendarOpen(false);
        }}
      />
      {list.isPending ? (
        <Skeleton className="h-20 rounded-[14px]" />
      ) : list.isError ? (
        <QueryError error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyBox title="No bookings on this day">New requests will come at the top.</EmptyBox>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((b) => (
            <DayBooking key={b.id} booking={b} />
          ))}
        </div>
      )}
    </section>
  );
}

function DayBooking({ booking: b }: { booking: Booking }) {
  const live = b.status === 'LIVE';
  const status = partnerStatus(b);
  return (
    <Link
      to="/a/bookings/$id"
      params={{ id: b.id }}
      className={cn(
        'flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3.5 text-ink',
        live ? 'border-saffron bg-saffron-soft' : 'border-border bg-card',
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[15px] font-bold">{b.puja?.name || 'Pooja'}</span>
        <span className="truncate text-[13px] text-ink-soft">
          {timeRange(b.slotStart, b.slotEnd)} · {b.user.name || 'User'}
        </span>
        <span className="text-[13px] text-muted-foreground">
          You earn <b className="text-ink">{earning(b)}</b>
        </span>
      </div>
      <Badge variant={status.tone}>{status.label}</Badge>
    </Link>
  );
}

function PastPoojas() {
  const past = useInfiniteQuery(pujaQueries.bookingList('astrologer', 'past'));
  const items = (past.data?.pages.flatMap((p) => p.items) ?? []).slice(0, 5);
  if (past.isPending || past.isError || items.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Past poojas</SectionTitle>
      <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
        {items.map((b, i) => {
          const done = b.status === 'COMPLETED';
          const rating = Number(b.review?.rating) || 0;
          const line = done
            ? `Completed · ${dayMonth(b.completedAt ?? b.slotStart)}${rating ? ` · ${rating}★` : ''}`
            : `${cancelledLabel(b.outcome)} · ${dayMonth(b.endedAt ?? b.slotStart)}`;
          return (
            <Link
              key={b.id}
              to="/a/bookings/$id"
              params={{ id: b.id }}
              className={cn(
                'flex items-center justify-between gap-3 px-4 py-3.5 text-ink',
                i < items.length - 1 && 'border-b border-hairline',
              )}
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[15px] font-bold">
                  {b.puja?.name || 'Pooja'} · {b.user.name || 'User'}
                </span>
                <span className="text-[13px] text-muted-foreground">{line}</span>
              </div>
              <span className={cn('text-[15px] font-bold', !done && 'text-muted-foreground line-through')}>
                {formatRupees(b.astrologerEarning ?? b.amount)}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
