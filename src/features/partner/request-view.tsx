import { useQuery } from '@tanstack/react-query';
import { Clock, Loader2 } from 'lucide-react';
import { useState } from 'react';

import {
  ActionSheet,
  BottomBar,
  ChoiceList,
  Eyebrow,
  InitialsAvatar,
  KeyValue,
  Level2Page,
  PageBar,
  SheetSuccess,
  useGoBack,
} from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { clock, earning, longDuration, shortDay, timeLeft, timeRange } from '@/features/partner/format';
import { useNow } from '@/features/partner/home-tab';
import { DEFAULT_GOTRA } from '@/features/puja/booking-options';
import { DECLINE_REASONS } from '@/features/puja/decline-reasons';
import { usePartnerBookingAction } from '@/features/puja/hooks';
import { pujaQueries } from '@/features/puja/queries';
import type { Booking } from '@/features/puja/schemas';
import { toDateKey } from '@/lib/format';
import { cn } from '@/lib/utils';

type SheetName = 'none' | 'accept' | 'accepted' | 'reject' | 'suggest';
type DeclineReason = (typeof DECLINE_REASONS)[number];

/**
 * Partner Level 2 · a booking request (PENDING), or one waiting for the user to pick a suggested time.
 * Accept, reject and suggest are sheets on this page. After accepting, the parent keeps this view up
 * (`accepted`) until the pandit taps "Open chat", which swaps the same URL to the chat.
 */
export function RequestView({
  booking: b,
  accepted,
  onAccepted,
  onOpenChat,
}: {
  booking: Booking;
  accepted: boolean;
  onAccepted: () => void;
  onOpenChat: () => void;
}) {
  const action = usePartnerBookingAction();
  const goBack = useGoBack('/a');
  const now = useNow(30_000);
  const [sheet, setSheet] = useState<SheetName>(accepted ? 'accepted' : 'none');
  const [reason, setReason] = useState<DeclineReason | ''>('');
  const userName = b.user.name || 'the user';
  const firstName = userName.split(' ')[0] ?? userName;
  const waitingForUser = b.status === 'TIME_SUGGESTED';
  const pending = b.status === 'PENDING' && !accepted;
  const left = timeLeft(b.acceptDeadline, now, true);
  const deadlineDay =
    b.acceptDeadline && toDateKey(new Date(b.acceptDeadline)) === toDateKey(new Date(now))
      ? 'today'
      : shortDay(b.acceptDeadline);
  const close = () => setSheet('none');

  const accept = () =>
    action.mutate(
      { type: 'accept', id: b.id },
      {
        onSuccess: () => {
          onAccepted();
          setSheet('accepted');
        },
      },
    );
  const reject = () =>
    reason &&
    action.mutate(
      { type: 'reject', id: b.id, reason },
      {
        onSuccess: () => {
          close();
          goBack();
        },
      },
    );

  return (
    <Level2Page>
      <PageBar fallback="/a" title={waitingForUser ? 'Times sent' : 'New booking'} />
      <div className="flex flex-1 flex-col gap-3.5 px-5 pt-4 pb-5">
        {waitingForUser ? (
          <SuggestedBanner booking={b} now={now} />
        ) : (
          pending && (
            <div className="flex items-center gap-3 rounded-[14px] bg-[#fff6dd] px-4 py-3.5 text-saffron-text">
              <Clock className="size-[22px] shrink-0" />
              {left ? (
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-bold">Reply in {left}</span>
                  <span className="text-[13px]">
                    Reply before {clock(b.acceptDeadline)} {deadlineDay}, or this request will close
                  </span>
                </div>
              ) : (
                <span className="text-[15px] font-bold">The time to reply is over</span>
              )}
            </div>
          )
        )}

        <div className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-col gap-1">
            <span className="text-xl font-bold">{b.puja?.name || 'Pooja'}</span>
            <span className="text-sm text-muted-foreground">{longDuration(b.puja?.durationMinutes)}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-0.5">
              <Eyebrow>When</Eyebrow>
              <span className="text-[15px] font-semibold">{shortDay(b.slotStart)}</span>
              <span className="text-sm">{timeRange(b.slotStart, b.slotEnd)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <Eyebrow>You earn</Eyebrow>
              <span className="text-[22px] font-bold">{earning(b)}</span>
            </div>
          </div>
        </div>

        <ForWhom booking={b} />

        {!waitingForUser && (
          <p className="text-center text-[13px] text-muted-foreground">
            You can chat with the user after you accept.
          </p>
        )}
      </div>

      {pending && (
        <BottomBar className="flex-row gap-3">
          <Button variant="outline" size="lg" className="flex-1" onClick={() => setSheet('reject')}>
            Reject
          </Button>
          <Button size="lg" className="flex-[2]" onClick={() => setSheet('accept')}>
            Accept
          </Button>
        </BottomBar>
      )}

      <ActionSheet
        open={sheet === 'accept'}
        onOpenChange={(o) => !o && close()}
        title="Accept this pooja?"
        dismissible={!action.isPending}
      >
        <span className="text-[15px]">
          {shortDay(b.slotStart)}, {clock(b.slotStart)} · {b.puja?.name}
        </span>
        <span className="text-[15px] leading-relaxed text-muted-foreground">
          You can chat with {firstName} after this. Please do not cancel later.
        </span>
        <Button size="lg" disabled={action.isPending} onClick={accept}>
          {action.isPending && <Loader2 className="animate-spin" />}
          Yes, accept
        </Button>
        <Button variant="quiet" size="md" onClick={close} disabled={action.isPending}>
          Not now
        </Button>
      </ActionSheet>

      <ActionSheet
        open={sheet === 'accepted'}
        onOpenChange={(o) => !o && onOpenChat()}
        title="Booking accepted"
        hideTitle
      >
        <SheetSuccess title="Booking accepted">You can now chat with {firstName}.</SheetSuccess>
        <Button size="lg" onClick={onOpenChat}>
          Open chat
        </Button>
        <Button variant="quiet" size="md" onClick={goBack}>
          Back to home
        </Button>
      </ActionSheet>

      <ActionSheet
        open={sheet === 'reject'}
        onOpenChange={(o) => !o && close()}
        title="Why are you saying no?"
        description={`Choose one reason. ${firstName} can then choose another pandit or take a full refund.`}
        dismissible={!action.isPending}
      >
        <ChoiceList
          label="Reject reason"
          value={reason}
          onChange={setReason}
          options={DECLINE_REASONS.map((r) => ({ value: r, label: r }))}
        />
        <span className="text-[13px] leading-relaxed text-muted-foreground">
          Saying no too often lowers your rating.
        </span>
        <Button variant="ink" size="lg" disabled={!reason || action.isPending} onClick={reject}>
          {action.isPending && <Loader2 className="animate-spin" />}
          Say no to booking
        </Button>
        {/* Allowed once per booking; puja-service refuses a second time with a clear message. */}
        <Button variant="link" size="sm" onClick={() => setSheet('suggest')} disabled={action.isPending}>
          Busy at this time? Suggest other times
        </Button>
        <Button variant="quiet" size="md" onClick={close} disabled={action.isPending}>
          Go back
        </Button>
      </ActionSheet>

      <SuggestSheet booking={b} open={sheet === 'suggest'} onClose={close} onSent={goBack} />
    </Level2Page>
  );
}

/** TIME_SUGGESTED: what the pandit offered, and until when the user can pick. */
function SuggestedBanner({ booking: b, now }: { booking: Booking; now: number }) {
  const left = timeLeft(b.suggestion?.expiresAt, now, true);
  return (
    <div className="flex flex-col gap-2.5 rounded-[14px] bg-[#fff6dd] px-4 py-3.5 text-saffron-text">
      <div className="flex items-center gap-3">
        <Clock className="size-[22px] shrink-0" />
        <div className="flex flex-col gap-0.5">
          <span className="text-[15px] font-bold">Waiting for the user to pick one of your times</span>
          {left && <span className="text-[13px]">They have {left} to choose</span>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {(b.suggestion?.times ?? []).map((t) => (
          <span
            key={t}
            className="rounded-full border border-saffron bg-card px-3 py-1.5 text-[13px] font-semibold text-ink"
          >
            {shortDay(t)}, {clock(t)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** "Pooja is for": the sankalp details the user gave. */
function ForWhom({ booking: b }: { booking: Booking }) {
  const d = b.userDetails;
  const forWhom =
    d?.bookingFor === 'family' ? d.relation || 'Family' : d?.bookingFor === 'self' ? 'Themselves' : '';
  const gotra = d?.gotraUnknown ? `${d.gotra || DEFAULT_GOTRA} (not known, ${DEFAULT_GOTRA} used)` : d?.gotra;
  const wishes = d?.wishes.join(', ');
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <Eyebrow>Pooja is for</Eyebrow>
      <div className="flex items-center gap-3">
        <InitialsAvatar name={b.user.name} src={b.user.avatar} size={44} />
        <span className="text-base font-bold">{b.user.name || 'User'}</span>
      </div>
      <div className="flex flex-col gap-2.5 border-t border-hairline pt-2.5">
        {d?.name && <KeyValue k="Name">{d.name}</KeyValue>}
        {forWhom && <KeyValue k="For whom">{forWhom}</KeyValue>}
        {gotra && <KeyValue k="Gotra">{gotra}</KeyValue>}
        {d?.dateOfBirth && <KeyValue k="Date of birth">{d.dateOfBirth}</KeyValue>}
        {wishes && <KeyValue k="Wishes">{wishes}</KeyValue>}
        {d?.sankalp && (
          <div className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Sankalp</span>
            <span className="leading-relaxed font-medium">{d.sankalp}</span>
          </div>
        )}
        {!d?.name && !gotra && !d?.sankalp && !wishes && (
          <span className="text-sm text-muted-foreground">No details given.</span>
        )}
      </div>
    </div>
  );
}

/**
 * Offer the user other times instead of the booked one (once per booking): instead of accepting a
 * request, or instead of cancelling a booking already accepted, before it starts.
 */
export function SuggestSheet({
  booking: b,
  open,
  onClose,
  onSent,
}: {
  booking: Booking;
  open: boolean;
  onClose: () => void;
  onSent: () => void;
}) {
  const times = useQuery({ ...pujaQueries.suggestable(b.id), enabled: open });
  const action = usePartnerBookingAction();
  const [picked, setPicked] = useState<string[]>([]);
  const max = Number(times.data?.maxTimes) || 3;
  const days = (times.data?.days ?? []).filter((d) => d.startTimes.length > 0);

  const send = () =>
    action.mutate(
      { type: 'suggest', id: b.id, times: picked },
      {
        onSuccess: () => {
          onClose();
          onSent();
        },
      },
    );

  return (
    <ActionSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Suggest other times"
      description={`Pick up to ${max} times you are free. ${b.user.name?.split(' ')[0] || 'The user'} chooses one, or another pandit.`}
      dismissible={!action.isPending}
    >
      <div className="flex max-h-[45svh] flex-col gap-4 overflow-y-auto">
        {times.isPending ? (
          <Skeleton className="h-32 rounded-xl" />
        ) : times.isError ? (
          <QueryError error={times.error} onRetry={() => void times.refetch()} />
        ) : days.length === 0 ? (
          <span className="text-sm text-muted-foreground">
            You have no other free times in the next days.
          </span>
        ) : (
          days.map((d) => (
            <div key={d.date} className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold text-muted-foreground">
                {shortDay(`${d.date}T12:00:00+05:30`)}
              </span>
              <ToggleGroup
                type="multiple"
                variant="chip"
                size="chip"
                spacing={2}
                className="flex-wrap"
                aria-label={`Times on ${d.date}`}
                value={picked.filter((t) => d.startTimes.includes(t))}
                onValueChange={(v) => {
                  const others = picked.filter((t) => !d.startTimes.includes(t));
                  const next = [...others, ...v];
                  if (next.length <= max) setPicked(next);
                }}
              >
                {d.startTimes.map((t) => (
                  <ToggleGroupItem
                    key={t}
                    value={t}
                    disabled={!picked.includes(t) && picked.length >= max}
                    className={cn('min-w-[88px]')}
                  >
                    {clock(t)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          ))
        )}
      </div>
      <Button size="lg" disabled={picked.length === 0 || action.isPending} onClick={send}>
        {action.isPending && <Loader2 className="animate-spin" />}
        {picked.length ? `Send ${picked.length} time${picked.length === 1 ? '' : 's'}` : 'Pick a time'}
      </Button>
      <Button variant="quiet" size="md" onClick={onClose} disabled={action.isPending}>
        Go back
      </Button>
    </ActionSheet>
  );
}
