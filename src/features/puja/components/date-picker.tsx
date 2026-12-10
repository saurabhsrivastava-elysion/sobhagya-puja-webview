import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { ActionSheet } from '@/components/design/kit';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { shiftDateKey, todayKey } from '@/lib/format';
import { cn } from '@/lib/utils';

/*
 * Date picking from the design: a strip of days with the month above it, and a Calendar button that
 * opens a month view ("Choose a date") as a sheet. The user's booking step marks days the pandit is
 * free; the pandit's home marks days with bookings. Keys are IST calendar dates (YYYY-MM-DD), as
 * puja-service groups them.
 */

const STRIP_DAYS = 6;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parts(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number);
  return [y ?? 1970, m ?? 1, d ?? 1];
}

/** Whole days from `a` to `b`. */
function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

function weekday(key: string): string {
  const [y, m, d] = parts(key);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
}

function monthTitle(key: string): string {
  const [y, m] = parts(key);
  return `${MONTHS[m - 1]} ${y}`;
}

/** "Today", or "Sat 12 Dec". */
export function dayLabel(key: string): string {
  if (key === todayKey()) return 'Today';
  const [, m, d] = parts(key);
  return `${weekday(key)} ${d} ${MONTHS[m - 1]?.slice(0, 3)}`;
}

/**
 * First day of a strip of `length` days that shows `selected`: today when it fits, else the selected
 * day (moved back so the strip does not run past `lastKey`).
 */
export function stripStartFor(selected: string, lastKey: string, length = STRIP_DAYS): string {
  const today = todayKey();
  if (daysBetween(today, selected) < length) return today;
  const latest = shiftDateKey(lastKey, -(length - 1));
  return daysBetween(latest, selected) > 0 ? latest : selected;
}

export function DayStrip({
  start,
  selected,
  isOpen,
  onSelect,
}: {
  start: string;
  selected: string;
  isOpen: (key: string) => boolean;
  onSelect: (key: string) => void;
}) {
  const keys = Array.from({ length: STRIP_DAYS }, (_, i) => shiftDateKey(start, i));
  return (
    <>
      <span className="text-[13px] font-semibold text-muted-foreground">{monthTitle(selected)}</span>
      <ToggleGroup
        type="single"
        value={selected}
        onValueChange={(v) => v && onSelect(v)}
        aria-label="Day"
        variant="chip-ink"
        spacing={2}
        className="-mx-5 no-scrollbar w-auto max-w-none flex-nowrap overflow-x-auto px-5"
      >
        {keys.map((key) => (
          <ToggleGroupItem
            key={key}
            value={key}
            aria-label={`${dayLabel(key)}${isOpen(key) ? '' : ', full'}`}
            className={cn(
              'h-[70px] w-[62px] shrink-0 flex-col gap-0.5 rounded-2xl',
              !isOpen(key) && 'text-muted-foreground',
            )}
          >
            <span className="text-xs font-semibold">{key === todayKey() ? 'Today' : weekday(key)}</span>
            <span className="text-lg font-bold">{parts(key)[2]}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </>
  );
}

export function CalendarButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className="ml-auto h-10 rounded-full px-3 font-bold"
    >
      <CalendarDays className="size-[18px]" />
      Calendar
    </Button>
  );
}

/**
 * "Choose a date": one month at a time, from this month to the last bookable one. Open dates (the
 * pandit has a free time) are bold with a saffron dot; full or not-yet-open dates are grey.
 */
export interface CalendarSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selected: string;
  /** Last date that can be picked (the booking window). */
  lastKey: string;
  /** Dates that can be picked; others are grey. */
  selectable: (key: string) => boolean;
  /** Dates with a saffron dot. */
  marked: (key: string) => boolean;
  /** What the dot means, e.g. "Pandit is free". */
  markLabel: string;
  /** Shown next to the dot legend, e.g. "Grey dates: full or not open". */
  greyLabel?: string;
  /** Main button text for the picked date. */
  confirmLabel: (key: string) => string;
  onConfirm: (key: string) => void;
}

/**
 * "Choose a date": one month at a time, from this month to the last one that can be picked. Picked
 * date in ink, today outlined in saffron, marked dates bold with a saffron dot.
 */
export function CalendarSheet({ open, onOpenChange, ...body }: CalendarSheetProps) {
  // Mounted only while open, so it starts on the selected date's month each time.
  return (
    <ActionSheet open={open} onOpenChange={onOpenChange} title="Choose a date">
      {open && <CalendarBody {...body} />}
    </ActionSheet>
  );
}

function CalendarBody({
  selected,
  lastKey,
  selectable,
  marked,
  markLabel,
  greyLabel,
  confirmLabel,
  onConfirm,
}: Omit<CalendarSheetProps, 'open' | 'onOpenChange'>) {
  const today = todayKey();
  const [pick, setPick] = useState(selected);
  const [month, setMonth] = useState(selected.slice(0, 7));

  const [y, m] = parts(`${month}-01`);
  const firstMonth = today.slice(0, 7);
  const lastMonth = lastKey.slice(0, 7);
  const shiftMonth = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(d.toISOString().slice(0, 7));
  };
  const blanks = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const keys = Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const canPick = (key: string) => key >= today && key <= lastKey && selectable(key);

  return (
    <>
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous month"
          disabled={month <= firstMonth}
          onClick={() => shiftMonth(-1)}
        >
          <ChevronLeft className="size-5" />
        </Button>
        <span className="text-base font-bold">{monthTitle(`${month}-01`)}</span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next month"
          disabled={month >= lastMonth}
          onClick={() => shiftMonth(1)}
        >
          <ChevronRight className="size-5" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1" role="grid" aria-label={monthTitle(`${month}-01`)}>
        {WEEKDAYS.map((w) => (
          <span
            key={w}
            className="flex h-7 items-center justify-center text-xs font-semibold text-muted-foreground"
          >
            {w}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`blank-${i}`} aria-hidden />
        ))}
        {keys.map((key) => {
          const free = canPick(key);
          const dot = free && marked(key);
          const on = key === pick;
          return (
            <Button
              key={key}
              variant="ghost"
              disabled={!free}
              aria-pressed={on}
              aria-label={`${parts(key)[2]} ${MONTHS[m - 1]}${free ? '' : ', not available'}`}
              onClick={() => setPick(key)}
              className={cn(
                'h-[46px] flex-col gap-[3px] rounded-xl p-0 text-[15px] disabled:opacity-100',
                free ? (dot ? 'font-bold text-ink' : 'font-medium text-ink') : 'font-medium text-[#b8aa9a]',
                key === today && !on && 'border-saffron',
                on && 'bg-ink text-white active:bg-ink',
              )}
            >
              <span>{parts(key)[2]}</span>
              <span className={cn('size-[5px] rounded-full', dot && !on ? 'bg-saffron' : 'bg-transparent')} />
            </Button>
          );
        })}
      </div>

      <div className="flex gap-4 text-[13px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-saffron" />
          {markLabel}
        </span>
        {greyLabel && <span>{greyLabel}</span>}
      </div>

      <Button size="lg" disabled={!canPick(pick)} onClick={() => onConfirm(pick)}>
        {confirmLabel(pick)}
      </Button>
    </>
  );
}
