import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Loader2, User, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  ActionSheet,
  BottomBar,
  ChipsMulti,
  ChipsSingle,
  ChoiceRow,
  EmptyBox,
  InitialsAvatar,
  KeyValue,
  Level2Page,
  PageBar,
  SheetSuccess,
  StepTitle,
  useGoBack,
} from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup } from '@/components/ui/radio-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { isInApp } from '@/features/call/app-bridge';
import type { CreateBookingInput } from '@/features/puja/api';
import { DEFAULT_GOTRA, RELATIONS, WISH_OPTIONS } from '@/features/puja/booking-options';
import { useCreateBooking, useMe } from '@/features/puja/hooks';
import { pujaQueries } from '@/features/puja/queries';
import {
  CalendarButton,
  CalendarSheet,
  dayLabel,
  DayStrip,
  stripStartFor,
} from '@/features/puja/components/date-picker';
import type { BookableAstrologer, Booking, Puja } from '@/features/puja/schemas';
import { isValidDob, slotText } from '@/features/user/status';
import { isApiError } from '@/lib/api/errors';
import { TIME_ZONE } from '@/lib/constants';
import { formatMinutes, formatNumber, formatRupees, formatSlot, formatTime, toDateKey } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Errors the user fixes by picking another time. */
const TIME_ERRORS = new Set([
  'TIME_TAKEN',
  'TIME_NOT_AVAILABLE',
  'TIME_TOO_SOON',
  'TIME_TOO_FAR',
  'DAILY_LIMIT_REACHED',
]);
/** Errors that mean no money moved. */
const PAYMENT_ERRORS = new Set(['INSUFFICIENT_BALANCE', 'PAYMENT_FAILED']);

const IST_HOUR = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hourCycle: 'h23', timeZone: TIME_ZONE });

function partOfDay(iso: string): 'Morning' | 'Afternoon' | 'Evening' {
  const h = Number(IST_HOUR.format(new Date(iso)));
  return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
}

/** "6:00 PM" in IST. */
const timeLabel = (iso: string) => formatTime(iso).toUpperCase();

type Who = 'self' | 'family';
type Relation = (typeof RELATIONS)[number];
type Wish = (typeof WISH_OPTIONS)[number];

/**
 * Step 2 of the pooja page: three numbered steps on one page (pandit → date and time → who it is
 * for), the price against the wallet, and one main button. Paying opens a sheet; nothing here adds
 * history.
 */
export function BookStep({
  puja,
  initialPandit,
  onBack,
}: {
  puja: Puja;
  initialPandit?: string;
  onBack: () => void;
}) {
  const me = useMe().data;
  const navigate = useNavigate();
  const goBack = useGoBack('/u');
  const pandits = useInfiniteQuery(pujaQueries.astrologers(puja.id));
  const list = useMemo(() => pandits.data?.pages.flatMap((p) => p.items) ?? [], [pandits.data]);
  const quote = useQuery(pujaQueries.quote(puja.id));
  const create = useCreateBooking();

  const [panditId, setPanditId] = useState<string>(initialPandit ?? '');
  const pandit = list.find((p) => p.astrologerId === panditId) ?? list[0];
  // `pandit` falls back to the best-rated one until the user picks (or the preselected one is not listed).

  const times = useQuery({
    ...pujaQueries.startTimes(pandit?.astrologerId ?? '', puja.id),
    enabled: Boolean(pandit),
  });
  // Free start times per IST date, from puja-service; a date with none is full.
  const timesByDay = useMemo(
    () =>
      new Map((times.data?.days ?? []).filter((d) => d.startTimes.length).map((d) => [d.date, d.startTimes])),
    [times.data],
  );
  const firstOpen = [...timesByDay.keys()].sort()[0] ?? '';
  const lastKey = times.data?.to ? toDateKey(new Date(times.data.to)) : firstOpen;
  const [dayKey, setDayKey] = useState('');
  const [stripStart, setStripStart] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [time, setTime] = useState('');
  const selectedDay = dayKey || firstOpen;
  const dayTimes = timesByDay.get(selectedDay) ?? [];
  const chosenTime = dayTimes.includes(time) ? time : '';
  const isOpenDay = (key: string) => timesByDay.has(key);
  const pickDay = (key: string, fromCalendar = false) => {
    setDayKey(key);
    setTime('');
    if (fromCalendar) setStripStart(stripStartFor(key, lastKey));
  };

  // Sankalp details.
  const [who, setWho] = useState<Who>('self');
  const [selfName, setSelfName] = useState(me?.name ?? '');
  const [relation, setRelation] = useState<Relation>('Mother');
  const [familyName, setFamilyName] = useState('');
  const [familyDob, setFamilyDob] = useState('');
  const [gotra, setGotra] = useState('');
  const [noGotra, setNoGotra] = useState(false);
  const [wishes, setWishes] = useState<Wish[]>(['Good health']);
  const [wishText, setWishText] = useState('');

  const [sheet, setSheet] = useState<'none' | 'paid' | 'failed'>('none');
  const [placed, setPlaced] = useState<Booking | null>(null);

  const name = (who === 'self' ? selfName : familyName).trim();
  const dobError = who === 'family' && familyDob.trim() !== '' && !isValidDob(familyDob);
  const dob = who === 'self' ? (me?.dateOfBirth ?? '') : familyDob.trim();

  const price = Number(quote.data?.price ?? puja.price ?? 0);
  const canPay = quote.data?.canPay !== false;
  const shortfall = Number(quote.data?.shortfall ?? 0);
  const ready = Boolean(pandit && chosenTime && name && !dobError);

  const pickPandit = (id: string) => {
    setPanditId(id);
    setDayKey('');
    setStripStart('');
    setTime('');
  };

  const pay = () => {
    if (!pandit || !chosenTime) return;
    const details: CreateBookingInput['userDetails'] = {
      name,
      bookingFor: who,
      ...(who === 'family' && { relation }),
      ...(noGotra ? { gotraUnknown: true } : gotra.trim() ? { gotra: gotra.trim() } : {}),
      ...(isValidDob(dob) && { dateOfBirth: dob }),
      ...(wishes.length > 0 && { wishes }),
      ...(wishText.trim() && { sankalp: wishText.trim() }),
    };
    create.mutate(
      { pujaId: puja.id, astrologerId: pandit.astrologerId, startTime: chosenTime, userDetails: details },
      {
        onSuccess: ({ booking }) => {
          setPlaced(booking);
          setSheet('paid');
        },
        onError: (err) => {
          if (isApiError(err) && err.code && TIME_ERRORS.has(err.code)) {
            setTime('');
            void times.refetch();
            return;
          }
          if (isApiError(err) && ((err.code && PAYMENT_ERRORS.has(err.code)) || err.status === 402)) {
            void quote.refetch();
            setSheet('failed');
          }
        },
      },
    );
  };

  const addMoney = () => {
    if (isInApp()) {
      void window.flutter_inappwebview?.callHandler('openWallet', { amount: Math.ceil(shortfall) });
    } else {
      toast.info('Add money to your wallet in the Sobhagya app, then come back here.');
    }
  };

  const seeBooking = () => {
    if (placed) void navigate({ to: '/u/bookings/$id', params: { id: placed.id }, replace: true });
  };

  const choice = [pandit?.name, chosenTime ? slotText(chosenTime) : null].filter(Boolean).join(' · ');

  return (
    <Level2Page>
      <PageBar
        fallback="/u"
        onBack={onBack}
        backLabel="Back to pooja details"
        title="Book your pooja"
        subtitle={`${puja.name}${formatMinutes(puja.durationMinutes) !== '—' ? ` · ${formatMinutes(puja.durationMinutes)}` : ''}`}
      />

      <div className="flex flex-1 flex-col gap-7 px-5 pt-5 pb-7">
        {/* 1. Pandit */}
        <section className="flex flex-col gap-3">
          <StepTitle n={1}>Choose your pandit</StepTitle>
          {pandits.isPending ? (
            <Skeleton className="h-[84px] rounded-[18px]" />
          ) : pandits.isError ? (
            <QueryError error={pandits.error} onRetry={() => void pandits.refetch()} />
          ) : list.length === 0 ? (
            <EmptyBox title="No pandit is free right now">Please check again in a few days.</EmptyBox>
          ) : (
            <RadioGroup
              value={pandit?.astrologerId ?? ''}
              onValueChange={pickPandit}
              aria-label="Pandit"
              className="gap-2.5"
            >
              {list.map((p) => (
                <PanditOption
                  key={p.astrologerId}
                  pandit={p}
                  checked={p.astrologerId === pandit?.astrologerId}
                />
              ))}
              {pandits.hasNextPage && (
                <Button
                  variant="outline"
                  className="self-center rounded-full"
                  disabled={pandits.isFetchingNextPage}
                  onClick={() => void pandits.fetchNextPage()}
                >
                  More pandits
                </Button>
              )}
            </RadioGroup>
          )}
          {pandit && <PanditReviews astrologerId={pandit.astrologerId} pujaId={puja.id} name={pandit.name} />}
        </section>

        {/* 2. Date and time */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <StepTitle n={2}>Pick a date and time</StepTitle>
            {timesByDay.size > 0 && <CalendarButton onClick={() => setCalendarOpen(true)} />}
          </div>
          {!pandit ? null : times.isPending ? (
            <Skeleton className="h-[70px] rounded-2xl" />
          ) : times.isError ? (
            <QueryError error={times.error} onRetry={() => void times.refetch()} />
          ) : timesByDay.size === 0 ? (
            <EmptyBox title="No free time">
              This pandit has no free time soon. Please choose another pandit.
            </EmptyBox>
          ) : (
            <>
              <DayStrip
                start={stripStart || stripStartFor(selectedDay, lastKey)}
                selected={selectedDay}
                isOpen={isOpenDay}
                onSelect={(key) => pickDay(key)}
              />
              {dayTimes.length === 0 && (
                <EmptyBox title="This pandit is full on this day">
                  Pick another day, or open the calendar.
                </EmptyBox>
              )}
              {(['Morning', 'Afternoon', 'Evening'] as const).map((part) => {
                const slots = dayTimes.filter((t) => partOfDay(t) === part);
                if (slots.length === 0) return null;
                return (
                  <div key={part} className="flex flex-col gap-2">
                    <span className="text-[13px] font-semibold text-muted-foreground">{part}</span>
                    <ToggleGroup
                      type="single"
                      value={slots.includes(chosenTime) ? chosenTime : ''}
                      onValueChange={(v) => v && setTime(v)}
                      aria-label={`${part} times`}
                      variant="chip"
                      spacing={2}
                      className="grid w-full grid-cols-3"
                    >
                      {slots.map((t) => (
                        <ToggleGroupItem
                          key={t}
                          value={t}
                          className="h-[46px] w-full rounded-[14px] border-border text-sm data-[state=on]:border-saffron data-[state=on]:bg-saffron data-[state=on]:text-ink"
                        >
                          {timeLabel(t)}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                );
              })}
            </>
          )}
          <CalendarSheet
            open={calendarOpen}
            onOpenChange={setCalendarOpen}
            selected={selectedDay}
            lastKey={lastKey}
            selectable={isOpenDay}
            marked={isOpenDay}
            markLabel="Pandit is free"
            greyLabel="Grey dates: full or not open"
            confirmLabel={(key) => `See times for ${dayLabel(key)}`}
            onConfirm={(key) => {
              pickDay(key, true);
              setCalendarOpen(false);
            }}
          />
        </section>

        {/* 3. Sankalp */}
        <section className="flex flex-col gap-4">
          <StepTitle n={3}>Who is the pooja for?</StepTitle>
          <p className="-mt-1.5 text-sm leading-relaxed text-muted-foreground">
            The pandit says these details in the sankalp, at the start of the pooja.
          </p>
          <RadioGroup
            value={who}
            onValueChange={(v) => setWho(v as Who)}
            aria-label="Booking for"
            className="grid grid-cols-2 gap-2.5"
          >
            <WhoOption value="self" checked={who === 'self'} icon={User} label="Myself" sub="Your own name" />
            <WhoOption
              value="family"
              checked={who === 'family'}
              icon={Users}
              label="Family"
              sub="Parent, spouse, child…"
            />
          </RadioGroup>

          {who === 'self' ? (
            me?.name ? (
              <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-3">
                <InitialsAvatar name={me.name} src={me.avatar} size={44} />
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-bold">{me.name}</span>
                  <span className="text-[13px] text-muted-foreground">
                    From your profile{me.dateOfBirth ? ` · Born ${me.dateOfBirth}` : ''}
                  </span>
                </div>
              </div>
            ) : (
              <Field id="self-name" label="Your full name">
                <Input
                  id="self-name"
                  value={selfName}
                  onChange={(e) => setSelfName(e.target.value)}
                  maxLength={120}
                />
              </Field>
            )
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold">Relation</span>
                <ChipsSingle
                  label="Relation"
                  value={relation}
                  onChange={setRelation}
                  options={RELATIONS.map((r) => ({ value: r, label: r }))}
                />
              </div>
              <Field id="fam-name" label="Their full name">
                <Input
                  id="fam-name"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="e.g. Sunita Gupta"
                  maxLength={120}
                />
              </Field>
              <Field
                id="fam-dob"
                label="Date of birth"
                optional
                error={dobError ? 'Use DD/MM/YYYY, e.g. 14/03/1965' : undefined}
              >
                <Input
                  id="fam-dob"
                  value={familyDob}
                  onChange={(e) => setFamilyDob(e.target.value.replace(/[^\d/]/g, '').slice(0, 10))}
                  placeholder="DD/MM/YYYY"
                  inputMode="numeric"
                  aria-invalid={dobError || undefined}
                />
              </Field>
            </>
          )}

          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-semibold">Gotra</span>
            {!noGotra && (
              <>
                <label htmlFor="gotra" className="sr-label">
                  Gotra
                </label>
                <Input
                  id="gotra"
                  value={gotra}
                  onChange={(e) => setGotra(e.target.value)}
                  placeholder="e.g. Kashyap, Bharadwaj, Vashishtha"
                  maxLength={120}
                />
              </>
            )}
            <Label
              htmlFor="no-gotra"
              className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold"
            >
              <Checkbox id="no-gotra" checked={noGotra} onCheckedChange={(v) => setNoGotra(v === true)} />I
              don&apos;t know the gotra
            </Label>
            {noGotra && (
              <div className="rounded-xl bg-saffron-soft px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">
                No problem. As is the custom, the pandit will take the sankalp with{' '}
                <b>{DEFAULT_GOTRA} gotra</b>.
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">Your wish</span>
              <span className="text-[13px] text-muted-foreground">Pick one or more, or write your own.</span>
            </div>
            <ChipsMulti
              label="Wishes"
              value={wishes}
              onChange={setWishes}
              options={WISH_OPTIONS}
              tone="chip-ink"
            />
            <label htmlFor="wish" className="sr-label">
              Write your wish
            </label>
            <Textarea
              id="wish"
              rows={2}
              value={wishText}
              onChange={(e) => setWishText(e.target.value)}
              placeholder="e.g. Peace and good health for my family"
              maxLength={1000}
            />
          </div>
        </section>

        {/* Money: only when the wallet is short of the price, so the user sees how much to add. */}
        {!canPay && quote.data && (
          <section className="flex flex-col gap-2.5 surface p-4">
            <KeyValue k="Pooja price">{formatRupees(price)}</KeyValue>
            <KeyValue k="Wallet balance">{formatRupees(quote.data.balance)}</KeyValue>
            <div className="flex justify-between gap-3 border-t border-hairline pt-2.5 text-sm">
              <span className="text-muted-foreground">You need</span>
              <span className="font-bold text-danger">{formatRupees(shortfall)} more</span>
            </div>
          </section>
        )}
      </div>

      <BottomBar>
        {choice && <span className="text-center text-sm text-ink-soft">{choice}</span>}
        {canPay ? (
          <Button size="lg" disabled={!ready || create.isPending} onClick={pay}>
            {create.isPending && <Loader2 className="animate-spin" />}
            {create.isPending ? 'Booking…' : `Pay ${formatRupees(price)} and book`}
          </Button>
        ) : (
          <Button size="lg" onClick={addMoney}>
            Add {formatRupees(Math.ceil(shortfall))} to wallet
          </Button>
        )}
      </BottomBar>

      <ActionSheet
        open={sheet === 'paid'}
        onOpenChange={(o) => !o && seeBooking()}
        title="Booking placed"
        hideTitle
      >
        <SheetSuccess title="Booking placed">
          {placed?.status === 'PAYMENT_PENDING' ? (
            'We are confirming your payment. This takes a minute.'
          ) : (
            <>
              {pandit?.name ?? 'The pandit'} will reply by{' '}
              <b className="text-ink">{slotText(placed?.acceptDeadline)}</b>.
            </>
          )}
        </SheetSuccess>
        <div className="flex flex-col gap-2.5 rounded-2xl bg-canvas px-4 py-3.5">
          <KeyValue k="Pooja">{slotText(placed?.slotStart)}</KeyValue>
          <KeyValue k="Paid from wallet">{formatRupees(placed?.amount ?? price)}</KeyValue>
        </div>
        <span className="text-center text-[13px] leading-relaxed text-muted-foreground">
          If the pandit says no, your full {formatRupees(placed?.amount ?? price)} comes back to your wallet.
        </span>
        <Button size="lg" onClick={seeBooking}>
          See my booking
        </Button>
        <Button variant="quiet" onClick={goBack}>
          Back to poojas
        </Button>
      </ActionSheet>

      <ActionSheet
        open={sheet === 'failed'}
        onOpenChange={(o) => !o && setSheet('none')}
        title="Payment did not go through"
        description="No money was taken from your wallet. Please try again."
      >
        <Button
          size="lg"
          disabled={create.isPending}
          onClick={() => {
            setSheet('none');
            if (quote.data?.canPay !== false) pay();
          }}
        >
          Try again
        </Button>
        <Button variant="quiet" onClick={() => setSheet('none')}>
          Close
        </Button>
      </ActionSheet>
    </Level2Page>
  );
}

function PanditOption({ pandit: p, checked }: { pandit: BookableAstrologer; checked: boolean }) {
  const rating = p.pujaRating ?? p.rating;
  const meta = [
    rating ? `★ ${rating.toFixed(1)}` : null,
    p.yearsOfExperienceNumber ? `${p.yearsOfExperienceNumber} yrs` : p.pujaExperience || null,
    p.pujasCompleted ? `${formatNumber(p.pujasCompleted)} poojas` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const langs = [(p.pujaLanguages.length ? p.pujaLanguages : p.languages).join(', '), p.templeOrCity]
    .filter(Boolean)
    .join(' · ');
  const nextFree = p.nextAvailableAt ? `Next free ${formatSlot(p.nextAvailableAt)}` : null;
  return (
    <ChoiceRow value={p.astrologerId} checked={checked} dotEnd className="gap-3 rounded-[18px] p-3.5">
      <span className="flex items-center gap-3">
        <InitialsAvatar name={p.name} src={p.avatar} size={48} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[15px] font-bold">{p.name || 'Pandit'}</span>
            {p.isTopRated && (
              <Badge variant="count" className="h-auto rounded-md px-1.5 py-0.5 text-[11px]">
                Top rated
              </Badge>
            )}
          </span>
          {meta && <span className="text-[13px] text-muted-foreground">{meta}</span>}
          {langs && <span className="truncate text-[13px] text-muted-foreground">{langs}</span>}
          {nextFree && <span className="text-xs font-semibold text-live-text">{nextFree}</span>}
        </span>
      </span>
    </ChoiceRow>
  );
}

function WhoOption({
  value,
  checked,
  icon: Icon,
  label,
  sub,
}: {
  value: Who;
  checked: boolean;
  icon: typeof User;
  label: string;
  sub: string;
}) {
  return (
    <ChoiceRow value={value} checked={checked} dotEnd className="items-start rounded-[18px] p-3.5">
      <span className="flex flex-col items-start gap-1.5">
        <span
          className={cn(
            'flex size-10 items-center justify-center rounded-xl',
            checked ? 'bg-saffron text-ink' : 'bg-saffron-soft text-saffron-text',
          )}
        >
          <Icon className="size-5" />
        </span>
        <span className="text-[15px] font-bold">{label}</span>
        <span className="text-xs text-muted-foreground">{sub}</span>
      </span>
    </ChoiceRow>
  );
}

function Field({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm font-semibold">
        {label} {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {children}
      {error && <span className="text-[13px] text-danger">{error}</span>}
    </div>
  );
}

/** What users said about the chosen pandit for this pooja (puja-service `/astrologers/:id/reviews`). */
function PanditReviews({
  astrologerId,
  pujaId,
  name,
}: {
  astrologerId: string;
  pujaId: string;
  name: string;
}) {
  const reviews = useQuery(pujaQueries.astrologerReviews(astrologerId, pujaId));
  const items = (reviews.data?.items ?? []).filter((r) => r.rating);
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold text-muted-foreground">
        What people say about {name || 'this pandit'}
        {reviews.data && reviews.data.total > items.length ? ` · ${reviews.data.total} reviews` : ''}
      </span>
      <div className="-mx-5 no-scrollbar flex gap-2.5 overflow-x-auto px-5 pb-1">
        {items.map((r, i) => (
          <div key={i} className="flex w-60 shrink-0 flex-col gap-1.5 surface p-3.5">
            <span
              className="text-sm tracking-[2px] text-saffron-text"
              aria-label={`${r.rating} out of 5 stars`}
            >
              {'★'.repeat(Number(r.rating))}
              {'☆'.repeat(5 - Number(r.rating))}
            </span>
            {r.text && (
              <span className="line-clamp-3 text-[13px] leading-relaxed text-ink-soft">{r.text}</span>
            )}
            <span className="text-xs font-bold">{r.userName}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
