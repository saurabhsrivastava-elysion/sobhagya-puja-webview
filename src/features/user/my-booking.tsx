import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Clock, Loader2, MoreHorizontal, Phone, Star, Video, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import {
  ActionSheet,
  BackButton,
  Card,
  ChoiceList,
  ChoiceRow,
  EmptyBox,
  Eyebrow,
  InitialsAvatar,
  KeyValue,
  Level2Page,
  PageBar,
} from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RadioGroup } from '@/components/ui/radio-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { handOffCallToApp } from '@/features/call/app-bridge';
import { formatCallTime, useVoiceCallTime } from '@/features/call/call-time';
import { ChatView, type ChatContext } from '@/features/chat/chat-view';
import {
  DEFAULT_GOTRA,
  DISPUTE_REASON_CODES,
  DISPUTE_REASONS,
  type DisputeReasonCode,
} from '@/features/puja/booking-options';
import { useCountdown } from '@/features/puja/components/countdown';
import { useUserBookingAction } from '@/features/puja/hooks';
import { pujaQueries } from '@/features/puja/queries';
import { CHAT_VISIBLE, CHAT_WRITABLE, type Booking } from '@/features/puja/schemas';
import { bookingFacts, panditName, slotText, userStatus } from '@/features/user/status';
import { formatNumber, formatRupees, toDate } from '@/lib/format';
import { cn } from '@/lib/utils';

type SheetKind = 'none' | 'cancel' | 'problem' | 'review';

/** Statuses after the pandit accepted: the page is the chat, the status card sits behind the ⋯ menu. */
const ACCEPTED = ['CONFIRMED', 'LIVE', 'MARKED_DONE', 'DISPUTED', 'COMPLETED'];
/** Of those, the ones whose status card is not shown inline (the chat says enough). */
const CARD_IN_MENU = ['CONFIRMED', 'LIVE', 'MARKED_DONE', 'COMPLETED'];
const CANCELLABLE = ['PENDING', 'TIME_SUGGESTED', 'CONFIRMED'];

/** Level 2: one booking, whatever its status, with its chat. */
export function MyBooking({ id }: { id: string }) {
  const booking = useQuery(pujaQueries.booking('user', id));
  if (booking.isPending) return <BookingSkeleton />;
  if (booking.isError) {
    return (
      <Level2Page className="gap-4 p-4">
        <BackButton fallback="/u" />
        <QueryError error={booking.error} onRetry={() => void booking.refetch()} />
      </Level2Page>
    );
  }
  return <BookingScreen booking={booking.data} />;
}

function BookingScreen({ booking: b }: { booking: Booking }) {
  const [sheet, setSheet] = useState<SheetKind>('none');
  const [menuOpen, setMenuOpen] = useState(false);

  const accepted = ACCEPTED.includes(b.status) || (b.status === 'REFUNDED' && Boolean(b.acceptedAt));
  const chatOn = CHAT_VISIBLE.includes(b.status) && accepted;
  const slotEnd = toDate(b.slotEnd);
  const canCall = CHAT_WRITABLE.includes(b.status) && slotEnd !== null && slotEnd > new Date();
  const voice = useVoiceCallTime(b.id, canCall);
  const cardInline = !CARD_IN_MENU.includes(b.status);
  const canCancel = CANCELLABLE.includes(b.status);
  const openCancel = () => {
    setMenuOpen(false);
    setSheet('cancel');
  };

  const card = <StatusCard booking={b} onCancel={canCancel ? openCancel : undefined} />;

  const header = (ctx: ChatContext) => (
    <>
      <PageBar
        fallback="/u"
        backLabel="Back to my bookings"
        leading={<InitialsAvatar name={b.astrologer.name} src={b.astrologer.avatar} size={40} />}
        title={panditName(b)}
        subtitle={
          ctx.otherTyping ? (
            <span className="font-medium text-live-text">typing…</span>
          ) : (
            b.puja?.name || 'Pooja'
          )
        }
        trailing={
          <div className="flex shrink-0 items-center gap-1.5">
            {canCall && (
              <Button
                asChild
                variant="soft"
                size="icon-lg"
                aria-label={voice.usedUp ? 'Video call pandit' : 'Call pandit'}
              >
                <Link
                  to="/call/$bookingId"
                  params={{ bookingId: b.id }}
                  search={{ type: voice.usedUp ? 'video' : 'call' }}
                  onClick={handOffCallToApp(b.id, voice.usedUp ? 'video' : 'call')}
                >
                  {voice.usedUp ? <Video /> : <Phone />}
                </Link>
              </Button>
            )}
            {accepted && !cardInline && (
              <Button
                variant="outline"
                size="icon-lg"
                aria-label={menuOpen ? 'Close booking details' : 'Booking details'}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
                className={cn(menuOpen && 'bg-sand')}
              >
                {menuOpen ? <X /> : <MoreHorizontal />}
              </Button>
            )}
          </div>
        }
      />
      {menuOpen && (
        <>
          <button
            type="button"
            aria-label="Close booking details"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 z-30 bg-ink/25"
          />
          <div className="fixed inset-x-0 top-[60px] z-40 mx-auto max-w-md px-3">{card}</div>
        </>
      )}
    </>
  );

  const top: ReactNode[] = [];
  if (cardInline) top.push(<div key="card">{card}</div>);
  if (b.status === 'PENDING' || b.status === 'PAYMENT_PENDING') {
    top.push(<SankalpCard key="sankalp" booking={b} />);
    top.push(
      <span key="hint" className="text-center text-[13px] text-muted-foreground">
        You can chat with the pandit after they accept.
      </span>,
    );
  }
  if (b.status === 'TIME_SUGGESTED') top.push(<SuggestedTimes key="suggest" booking={b} />);
  if (b.status === 'NEEDS_NEW_PANDIT') top.push(<NewPandit key="new" booking={b} onRefund={openCancel} />);
  if (b.status === 'MARKED_DONE')
    top.push(
      <DoneAsk
        key="ask"
        booking={b}
        onReview={() => setSheet('review')}
        onProblem={() => setSheet('problem')}
      />,
    );
  if (b.status === 'COMPLETED')
    top.push(<RateCard key="rate" booking={b} onRate={() => setSheet('review')} />);

  const footer =
    canCall && voice.remainingSeconds !== null ? (
      <span className="text-center text-xs text-muted-foreground">
        {voice.usedUp
          ? 'Voice call time is used up. You can still video call.'
          : `You can call ${panditName(b)} · ${formatCallTime(voice.remainingSeconds)} call time left`}
      </span>
    ) : undefined;

  return (
    <>
      <ChatView
        bookingId={b.id}
        enabled={chatOn}
        renderHeader={header}
        top={top.length ? top : undefined}
        footer={footer}
        emptyHint="Say namaste to your pandit. Photos and videos of your pooja come here."
      />
      <CancelSheet booking={b} open={sheet === 'cancel'} onClose={() => setSheet('none')} />
      <ProblemSheet booking={b} open={sheet === 'problem'} onClose={() => setSheet('none')} />
      <ReviewSheet booking={b} open={sheet === 'review'} onClose={() => setSheet('none')} />
    </>
  );
}

/* ---- Status card ---- */

const STEPS = ['Booked', 'Accepted', 'Pooja', 'Done'];

function StatusCard({ booking: b, onCancel }: { booking: Booking; onCancel?: () => void }) {
  const s = userStatus(b);
  return (
    <Card className="rounded-[20px] shadow-[0_12px_32px_rgb(31_26_23/0.12)]">
      <div className="flex items-center justify-between gap-2">
        <span className="font-serif text-xl font-bold">{s.headline}</span>
        <Badge variant={s.tone}>{s.badge}</Badge>
      </div>
      {s.step >= 0 && (
        <ol className="grid grid-cols-4" aria-label="Booking progress">
          {STEPS.map((name, i) => {
            const on = i <= s.step;
            return (
              <li key={name} className="relative flex flex-col items-center gap-1.5">
                {i > 0 && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-[13px] right-1/2 h-0.5 w-full',
                      on ? 'bg-saffron' : 'bg-border',
                    )}
                  />
                )}
                <span
                  className={cn(
                    'relative flex size-7 items-center justify-center rounded-full text-[13px] font-bold',
                    on ? 'bg-saffron text-ink' : 'border-2 border-border bg-card text-muted-foreground',
                  )}
                >
                  {on ? '✓' : i + 1}
                </span>
                <span
                  className={cn('text-xs', on ? 'font-bold text-ink' : 'font-medium text-muted-foreground')}
                >
                  {name}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {s.sub && <span className="text-sm leading-relaxed text-ink-soft">{s.sub}</span>}
      <span className="text-[13px] text-muted-foreground">{bookingFacts(b)}</span>
      {b.moneyLine?.text && (
        <span className="rounded-xl bg-canvas px-3 py-2 text-[13px] font-semibold text-ink-soft">
          {b.moneyLine.text}
        </span>
      )}
      {onCancel && (
        <Button variant="outline" className="text-danger" onClick={onCancel}>
          <X />
          Cancel booking
        </Button>
      )}
    </Card>
  );
}

function SankalpCard({ booking: b }: { booking: Booking }) {
  const d = b.userDetails;
  if (!d) return null;
  const wish = [d.wishes.join(', '), d.sankalp].filter(Boolean).join('. ');
  return (
    <Card className="gap-2.5 rounded-[20px]">
      <Eyebrow>Pooja is for</Eyebrow>
      <KeyValue k="Name">{d.name || '—'}</KeyValue>
      {d.bookingFor === 'family' && d.relation && <KeyValue k="Relation">{d.relation}</KeyValue>}
      <KeyValue k="Gotra">{d.gotraUnknown ? `${DEFAULT_GOTRA} (not known)` : d.gotra || '—'}</KeyValue>
      {d.dateOfBirth && <KeyValue k="Date of birth">{d.dateOfBirth}</KeyValue>}
      {wish && (
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Your wish</span>
          <span className="leading-relaxed font-medium">{wish}</span>
        </div>
      )}
    </Card>
  );
}

/* ---- Waiting on the user ---- */

/** The live time left to answer, in the saffron "waiting on you" style. */
function DeadlineBanner({ left, children }: { left: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[14px] bg-[#fff6dd] px-3.5 py-2.5 text-saffron-text">
      <Clock className="size-5 shrink-0" />
      <span className="text-sm">
        <b className="font-bold tabular-nums">{left}</b> left{children}
      </span>
    </div>
  );
}

function SuggestedTimes({ booking: b }: { booking: Booking }) {
  const action = useUserBookingAction();
  const times = b.suggestion?.times ?? [];
  const [time, setTime] = useState('');
  const { left, expired } = useCountdown(b.suggestion?.expiresAt, b.id);
  return (
    <Card className="gap-3.5 rounded-[20px] border-2 border-saffron">
      <div className="flex flex-col gap-1">
        <span className="text-base font-bold">{panditName(b)} suggested other times</span>
        <span className="text-sm leading-relaxed text-ink-soft">
          {expired
            ? 'The time to pick is over. Moving you to choose another pandit…'
            : `Pick one${b.suggestion?.expiresAt ? ` by ${slotText(b.suggestion.expiresAt)}` : ''}. The price stays the same.`}
        </span>
      </div>
      {left && !expired && <DeadlineBanner left={left}> to pick a time</DeadlineBanner>}
      <ChoiceList
        label="Suggested times"
        value={time}
        onChange={setTime}
        options={times.map((t) => ({ value: t, label: slotText(t) }))}
      />
      <Button
        size="lg"
        disabled={!time || expired || action.isPending}
        onClick={() => action.mutate({ type: 'acceptSuggestion', id: b.id, time })}
      >
        {action.isPending && action.variables?.type === 'acceptSuggestion' && (
          <Loader2 className="animate-spin" />
        )}
        Book this time
      </Button>
      <Button
        variant="quiet"
        disabled={expired || action.isPending}
        onClick={() => action.mutate({ type: 'declineSuggestion', id: b.id })}
      >
        None work, choose another pandit
      </Button>
    </Card>
  );
}

function NewPandit({ booking: b, onRefund }: { booking: Booking; onRefund: () => void }) {
  const alternatives = useQuery(pujaQueries.alternatives(b.id));
  const action = useUserBookingAction();
  const [picked, setPicked] = useState('');
  const data = alternatives.data;
  const items = data?.items ?? [];
  const chosen = items.find((a) => a.astrologerId === picked);
  const left = data?.switchesLeft ?? b.choice?.switchesLeft ?? 0;
  const deadline = data?.deadline ?? b.choice?.deadline;
  const countdown = useCountdown(deadline, b.id);

  const send = () => {
    if (!chosen) return;
    const startTime = chosen.availableAtYourTime ? data?.originalTime : chosen.nextAvailableAt;
    if (!startTime) return;
    action.mutate({ type: 'switchPandit', id: b.id, astrologerId: chosen.astrologerId, startTime });
  };

  return (
    <Card className="gap-3.5 rounded-[20px] border-2 border-saffron">
      <div className="flex flex-col gap-1">
        <span className="text-base font-bold">Choose another pandit</span>
        <span className="text-sm leading-relaxed text-ink-soft">
          {countdown.expired
            ? `The time to choose is over. Your full ${formatRupees(b.amount)} is being refunded…`
            : `${deadline ? `Please choose by ${slotText(deadline)}, or your full ${formatRupees(b.amount)} is refunded automatically. ` : `Or take your full ${formatRupees(b.amount)} back. `}${
                left > 0 ? `You can change the pandit ${left} more time${left === 1 ? '' : 's'}.` : ''
              }`}
        </span>
      </div>
      {countdown.left && !countdown.expired && (
        <DeadlineBanner left={countdown.left}>
          {' '}
          to choose{left > 0 ? ` · ${left} change${left === 1 ? '' : 's'} left` : ''}
        </DeadlineBanner>
      )}
      {alternatives.isPending ? (
        <Skeleton className="h-20 rounded-[18px]" />
      ) : alternatives.isError ? (
        <QueryError error={alternatives.error} onRetry={() => void alternatives.refetch()} />
      ) : items.length === 0 ? (
        <EmptyBox title="No other pandit is free">You can take a full refund.</EmptyBox>
      ) : (
        <RadioGroup value={picked} onValueChange={setPicked} aria-label="Other pandits" className="gap-2.5">
          {items.map((a) => {
            const rating = a.pujaRating ?? a.rating;
            return (
              <ChoiceRow
                key={a.astrologerId}
                value={a.astrologerId}
                checked={picked === a.astrologerId}
                dotEnd
                className="rounded-[18px] p-3.5"
              >
                <span className="flex items-center gap-3">
                  <InitialsAvatar name={a.name} src={a.avatar} size={44} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-[15px] font-bold">{a.name || 'Pandit'}</span>
                    <span className="text-[13px] text-muted-foreground">
                      {[
                        rating ? `★ ${rating.toFixed(1)}` : null,
                        a.pujasCompleted ? `${formatNumber(a.pujasCompleted)} poojas` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'New pandit'}
                    </span>
                    {a.availableAtYourTime ? (
                      <Badge variant="live">Free at your time</Badge>
                    ) : (
                      <span className="text-[13px] font-semibold text-saffron-text">
                        Next free: {slotText(a.nextAvailableAt)}
                      </span>
                    )}
                  </span>
                </span>
              </ChoiceRow>
            );
          })}
        </RadioGroup>
      )}
      {items.length > 0 && (
        <Button size="lg" disabled={!chosen || countdown.expired || action.isPending} onClick={send}>
          {action.isPending && <Loader2 className="animate-spin" />}
          {chosen ? `Send request to ${chosen.name || 'this pandit'}` : 'Pick a pandit'}
        </Button>
      )}
      <Button variant="outline" disabled={countdown.expired || action.isPending} onClick={onRefund}>
        Get full refund
      </Button>
    </Card>
  );
}

function DoneAsk({
  booking: b,
  onReview,
  onProblem,
}: {
  booking: Booking;
  onReview: () => void;
  onProblem: () => void;
}) {
  const action = useUserBookingAction();
  const auto = toDate(b.autoCompleteAt);
  return (
    <Card className="gap-3 rounded-[20px] border-2 border-saffron bg-saffron-wash">
      <span className="text-base font-bold">Was your pooja done?</span>
      <span className="text-sm leading-relaxed text-ink-soft">
        Please check the photos and video below. If you do not reply
        {auto ? ` by ${slotText(auto)}` : ' in 2 days'}, we will mark it done.
      </span>
      {b.markedDoneNote && (
        <span className="rounded-xl bg-card px-3 py-2 text-sm leading-relaxed">
          <b>{panditName(b)}:</b> {b.markedDoneNote}
        </span>
      )}
      <Button
        size="lg"
        disabled={action.isPending}
        onClick={() => action.mutate({ type: 'confirm', id: b.id }, { onSuccess: onReview })}
      >
        {action.isPending && <Loader2 className="animate-spin" />}
        Yes, it was done
      </Button>
      <Button variant="outline" size="md" disabled={action.isPending} onClick={onProblem}>
        There was a problem
      </Button>
    </Card>
  );
}

function RateCard({ booking: b, onRate }: { booking: Booking; onRate: () => void }) {
  if (b.review?.rating) {
    return (
      <div className="rounded-2xl bg-saffron-soft px-4 py-3 text-center text-sm text-ink-soft">
        Thank you for your review.{' '}
        <b className="text-saffron-text">{'★'.repeat(Math.round(b.review.rating))}</b>
      </div>
    );
  }
  return (
    <Button
      variant="outline"
      onClick={onRate}
      className="h-auto flex-col gap-1.5 surface rounded-[20px] py-4 whitespace-normal"
    >
      <span className="text-base font-bold">How was your pooja?</span>
      <span aria-hidden className="text-[22px] tracking-[4px] text-saffron-text">
        ☆☆☆☆☆
      </span>
      <span className="text-sm font-bold text-saffron-text">Rate it →</span>
    </Button>
  );
}

/* ---- Sheets ---- */

function CancelSheet({
  booking: b,
  open,
  onClose,
}: {
  booking: Booking;
  open: boolean;
  onClose: () => void;
}) {
  const action = useUserBookingAction();
  const accepted = b.status === 'CONFIRMED';
  const amount = formatRupees(b.amount);
  return (
    <ActionSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Cancel this booking?"
      dismissible={!action.isPending}
    >
      <span
        className={cn(
          'text-[15px] leading-relaxed',
          accepted ? 'font-semibold text-danger' : 'text-ink-soft',
        )}
      >
        {accepted
          ? `The pandit has already accepted. If you cancel now, you will NOT get your ${amount} back.`
          : `Your full ${amount} will come back to your wallet.`}
      </span>
      <Button
        size="lg"
        variant="ink"
        className={cn(accepted && 'bg-danger active:bg-danger/90')}
        disabled={action.isPending}
        onClick={() => action.mutate({ type: 'cancel', id: b.id, reason: '' }, { onSuccess: onClose })}
      >
        {action.isPending && <Loader2 className="animate-spin" />}
        {accepted ? 'Cancel without refund' : 'Yes, cancel'}
      </Button>
      <Button variant="quiet" disabled={action.isPending} onClick={onClose}>
        Keep booking
      </Button>
    </ActionSheet>
  );
}

function ProblemSheet({
  booking: b,
  open,
  onClose,
}: {
  booking: Booking;
  open: boolean;
  onClose: () => void;
}) {
  const action = useUserBookingAction();
  const [code, setCode] = useState<DisputeReasonCode | ''>('');
  const [details, setDetails] = useState('');
  return (
    <ActionSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="What went wrong?"
      description="Our team will check and decide. Your money is safe till then."
      dismissible={!action.isPending}
    >
      <ChoiceList
        label="Problem"
        value={code}
        onChange={setCode}
        options={DISPUTE_REASON_CODES.map((c) => ({ value: c, label: DISPUTE_REASONS[c] }))}
      />
      <label htmlFor="problem-more" className="sr-label">
        Tell us more
      </label>
      <Textarea
        id="problem-more"
        rows={2}
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder="Tell us more (optional)"
        maxLength={1000}
      />
      <Button
        size="lg"
        disabled={!code || action.isPending}
        onClick={() =>
          code &&
          action.mutate({ type: 'dispute', id: b.id, reasonCode: code, details }, { onSuccess: onClose })
        }
      >
        {action.isPending && <Loader2 className="animate-spin" />}
        Send to our team
      </Button>
      <Button variant="quiet" disabled={action.isPending} onClick={onClose}>
        Go back
      </Button>
    </ActionSheet>
  );
}

function ReviewSheet({
  booking: b,
  open,
  onClose,
}: {
  booking: Booking;
  open: boolean;
  onClose: () => void;
}) {
  const action = useUserBookingAction();
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  return (
    <ActionSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Rate your pooja"
      dismissible={!action.isPending}
    >
      <ToggleGroup
        type="single"
        value={stars ? String(stars) : ''}
        onValueChange={(v) => v && setStars(Number(v))}
        aria-label="Rating"
        spacing={2}
        className="self-center"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <ToggleGroupItem
            key={n}
            value={String(n)}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className="size-12 rounded-xl hover:bg-transparent data-[state=on]:bg-transparent"
          >
            <Star
              className={cn('size-9', n <= stars ? 'fill-saffron text-saffron' : 'text-input')}
              strokeWidth={1.6}
            />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <label htmlFor="review-text" className="sr-label">
        Your review
      </label>
      <Textarea
        id="review-text"
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write a few words (optional)"
        maxLength={2000}
      />
      <Button
        size="lg"
        disabled={!stars || action.isPending}
        onClick={() =>
          action.mutate({ type: 'review', id: b.id, rating: stars, text }, { onSuccess: onClose })
        }
      >
        {action.isPending && <Loader2 className="animate-spin" />}
        Send review
      </Button>
      <Button variant="quiet" disabled={action.isPending} onClick={onClose}>
        Later
      </Button>
    </ActionSheet>
  );
}

function BookingSkeleton() {
  return (
    <Level2Page>
      <div className="flex h-14 items-center gap-3 bg-card px-3">
        <Skeleton className="size-10 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="flex flex-col gap-3 p-4">
        <Skeleton className="h-48 rounded-[20px]" />
        <Skeleton className="h-28 rounded-[20px]" />
      </div>
    </Level2Page>
  );
}
