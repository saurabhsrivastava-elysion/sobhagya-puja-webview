import { useRouter } from '@tanstack/react-router';
import { Check, ChevronLeft } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

/*
 * The "Pooja Partner App" design, composed from shadcn/ui (src/components/ui), which carries the
 * design's variants: Button default|ink|outline|soft|quiet (size lg = 52px), Badge
 * live|confirmed|waiting|neutral|danger|count, TabsList pill|segment, Toggle chip|chip-ink.
 * Use those directly; this file only adds the page structure the design repeats.
 *
 * Navigation rules:
 * - Level 1 is one page per side; its tabs (TopTabs) switch with replace, so they add no history.
 * - Anything tapped on Level 1 opens a Level 2 page: exactly +1 history. Back there is history.back().
 * - Every action on Level 2 is a bottom sheet (ActionSheet) on the same page: sheets add no history.
 * - No bottom tab bar: the host app owns the top bar. Buttons are saffron or ink only.
 */

/* ---- Level 1: floating tabs ---- */

export interface TopTab<T extends string> {
  id: T;
  label: string;
  /** Saffron count badge; hidden at 0. */
  count?: number | null;
}

/** The floating Level 1 tab bar (shadcn Tabs, `pill` list). Content renders below it as normal children. */
export function TopTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: TopTab<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)} className="contents">
      <div className="pointer-events-none fixed inset-x-0 top-3 z-30 mx-auto max-w-md px-4">
        <TabsList
          variant="pill"
          aria-label={label}
          className="pointer-events-auto"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              <span className="truncate">{t.label}</span>
              {!!t.count && t.count > 0 && <CountBadge value={t.count} />}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
    </Tabs>
  );
}

/** An in-page segmented control (Active · 4 | Past · 2): shadcn Tabs, `segment` list. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)}>
      <TabsList
        variant="segment"
        aria-label={label}
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((o) => (
          <TabsTrigger key={o.id} value={o.id}>
            {o.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function CountBadge({ value, className }: { value: number; className?: string }) {
  return (
    <Badge variant="count" className={className}>
      {value > 99 ? '99+' : value}
    </Badge>
  );
}

/** Body of a Level 1 page: clears the floating tabs. */
export function Level1Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main className={cn('mx-auto flex w-full max-w-md flex-col gap-7 px-5 pt-[88px] pb-10', className)}>
      {children}
    </main>
  );
}

/* ---- Level 2: header with back, sticky bottom bar ---- */

/** history.back() when this webview has history, else replace to `fallback` (opened from a notification). */
export function useGoBack(fallback: string) {
  const router = useRouter();
  return () => {
    if (router.history.canGoBack()) router.history.back();
    else void router.navigate({ to: fallback, replace: true });
  };
}

export function BackButton({
  fallback,
  label = 'Back',
  onClick,
  className,
}: {
  fallback: string;
  label?: string;
  /** Overrides history back (e.g. a step on the same page). */
  onClick?: () => void;
  className?: string;
}) {
  const goBack = useGoBack(fallback);
  return (
    <Button variant="ghost" size="icon" aria-label={label} onClick={onClick ?? goBack} className={className}>
      <ChevronLeft strokeWidth={2} />
    </Button>
  );
}

/** Level 2 header: back, optional avatar, title and subtitle, optional actions on the right. */
export function PageBar({
  fallback,
  onBack,
  backLabel,
  title,
  subtitle,
  leading,
  trailing,
}: {
  fallback: string;
  onBack?: () => void;
  backLabel?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 bg-card px-3 py-1.5 shadow-[0_1px_0_var(--border)]">
      <BackButton fallback={fallback} onClick={onBack} label={backLabel} />
      {leading}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base font-bold">{title}</span>
        {subtitle && <span className="truncate text-[13px] text-muted-foreground">{subtitle}</span>}
      </div>
      {trailing}
    </header>
  );
}

/** Full-height Level 2 page: header, scrolling body, bottom bar. */
export function Level2Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto flex min-h-svh w-full max-w-md flex-col', className)}>{children}</div>;
}

/** The one main action, always at the bottom in thumb reach. */
export function BottomBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-20 mt-auto flex flex-col gap-2.5 bg-card px-5 pt-3.5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-bar',
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ---- Sheets ---- */

/**
 * A bottom sheet on the same page (shadcn Sheet, side="bottom"). Adds no history; Escape or the scrim
 * closes it. Content stacks with 14px gaps like the design.
 */
export function ActionSheet({
  open,
  onOpenChange,
  title,
  description,
  hideTitle,
  children,
  dismissible = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shown as the sheet heading unless hideTitle (it is still read by screen readers). */
  title: string;
  description?: ReactNode;
  hideTitle?: boolean;
  children: ReactNode;
  /** False while a request runs, so the sheet cannot close under it. */
  dismissible?: boolean;
}) {
  return (
    <Sheet open={open} onOpenChange={(o) => (dismissible || o ? onOpenChange(o) : undefined)}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[92svh] w-full max-w-md gap-3.5 overflow-y-auto rounded-t-[28px] border-none bg-card px-5 pt-3 pb-[max(24px,env(safe-area-inset-bottom))]"
      >
        <span aria-hidden className="h-1 w-10 shrink-0 self-center rounded-full bg-input" />
        <SheetHeader className={cn('gap-1 p-0', hideTitle && 'sr-label')}>
          <SheetTitle className="text-xl font-bold">{title}</SheetTitle>
          <SheetDescription className={cn('leading-relaxed', !description && 'sr-label')}>
            {description ?? title}
          </SheetDescription>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}

/** The round check + heading + text at the top of a "done" sheet. */
export function SheetSuccess({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5 py-2 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-saffron-soft text-saffron-text">
        <Check className="size-8" strokeWidth={2.2} />
      </div>
      <h3 className="text-xl font-bold">{title}</h3>
      {children && <div className="text-[15px] leading-relaxed text-muted-foreground">{children}</div>}
    </div>
  );
}

/* ---- Choices ---- */

/**
 * A single-choice list of bordered rows (reject reasons, problem reasons, pandits): shadcn
 * RadioGroup, each row a label so the whole row is the tap target.
 */
export function ChoiceList<T extends string>({
  value,
  onChange,
  label,
  options,
  className,
}: {
  value: T | '';
  onChange: (value: T) => void;
  label: string;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <RadioGroup
      value={value}
      onValueChange={(v) => onChange(v as T)}
      aria-label={label}
      className={cn('gap-2', className)}
    >
      {options.map((o) => (
        <ChoiceRow key={o.value} value={o.value} checked={o.value === value}>
          {o.label}
        </ChoiceRow>
      ))}
    </RadioGroup>
  );
}

/** One row of a ChoiceList; use inside a shadcn RadioGroup for custom content (e.g. a pandit card). */
export function ChoiceRow({
  value,
  checked,
  children,
  dotEnd,
  className,
}: {
  value: string;
  checked: boolean;
  children: ReactNode;
  /** Radio dot on the right (pandit cards) instead of the left. */
  dotEnd?: boolean;
  className?: string;
}) {
  const id = `choice-${value}`;
  return (
    <Label
      htmlFor={id}
      className={cn(
        'flex min-h-[46px] cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 text-[15px] font-normal text-ink',
        checked ? 'border-2 border-saffron bg-saffron-wash' : 'border border-border bg-card',
        className,
      )}
    >
      {!dotEnd && <RadioGroupItem id={id} value={value} />}
      <span className="min-w-0 flex-1 text-left">{children}</span>
      {dotEnd && <RadioGroupItem id={id} value={value} className="size-[22px] data-checked:border-[7px]" />}
    </Label>
  );
}

/** Pill chips, several on (shadcn ToggleGroup type="multiple"): languages, wishes. */
export function ChipsMulti<T extends string>({
  value,
  onChange,
  options,
  label,
  tone = 'chip',
}: {
  value: T[];
  onChange: (value: T[]) => void;
  options: readonly T[];
  label: string;
  /** `chip` turns saffron when on, `chip-ink` turns dark. */
  tone?: 'chip' | 'chip-ink';
}) {
  return (
    <ToggleGroup
      type="multiple"
      value={value}
      onValueChange={(v) => onChange(v as T[])}
      aria-label={label}
      variant={tone}
      size="chip"
      spacing={2}
      className="flex-wrap"
    >
      {options.map((o) => (
        <ToggleGroupItem key={o} value={o}>
          {o}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** Pill chips, one on (shadcn ToggleGroup type="single"): relation, sort. */
export function ChipsSingle<T extends string>({
  value,
  onChange,
  options,
  label,
  tone = 'chip-ink',
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  label: string;
  tone?: 'chip' | 'chip-ink';
}) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      // A single group lets the user unselect; keep one chosen.
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      variant={tone}
      size="chip"
      spacing={2}
      className="flex-wrap"
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/* ---- Text bits ---- */

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('text-lg font-bold', className)}>{children}</h2>;
}

/** "1  Choose your pandit": the numbered steps of the booking page. */
export function StepTitle({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-[26px] items-center justify-center rounded-full bg-ink text-[13px] font-bold text-white">
        {n}
      </span>
      <h2 className="text-[17px] font-bold">{children}</h2>
    </div>
  );
}

/** Small uppercase label over a value ("WHEN", "YOU EARN"). */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="text-xs font-semibold tracking-[0.04em] text-muted-foreground uppercase">{children}</span>;
}

/** "Name ........ Meera Iyer" inside a details card. */
export function KeyValue({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-semibold">{children}</span>
    </div>
  );
}

/** A white card with the design's hairline border (and the warm shadow on the user side). */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('surface flex flex-col gap-3 p-4', className)} {...props} />;
}

/** Initials in the design's sand circle (shadcn Avatar); a photo when there is one. */
export function InitialsAvatar({
  name,
  src,
  size = 44,
  className,
}: {
  name?: string | null;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const text =
    (name ?? '')
      .replace(/^(pt|pandit|acharya|dr)\.?\s+/i, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?';
  return (
    <Avatar className={cn('shrink-0', className)} style={{ width: size, height: size }}>
      {src ? <AvatarImage src={src} alt="" className="object-cover" /> : null}
      <AvatarFallback
        className="bg-sand font-bold text-[#6e5236]"
        style={{ fontSize: Math.round(size / 3.1) }}
      >
        {text}
      </AvatarFallback>
    </Avatar>
  );
}

/** Dashed empty box ("No bookings on this day"). */
export function EmptyBox({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-input px-4 py-8 text-center">
      <span className="text-base font-bold">{title}</span>
      {children && <span className="text-sm leading-relaxed text-muted-foreground">{children}</span>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
