import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';

import { BackButton, BottomBar, Level2Page, SectionTitle } from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { pujaQueries } from '@/features/puja/queries';
import type { Puja } from '@/features/puja/schemas';
import { BookStep } from '@/features/user/book-step';
import { PujaPhoto, ratingText } from '@/features/user/cards';
import { cn } from '@/lib/utils';
import { formatMinutes, formatNumber, formatRupees } from '@/lib/format';

export const Route = createFileRoute('/_app/u/pujas/$pujaId')({
  validateSearch: z.object({
    /** The booking step, on the same page (switched with replace: no extra history). */
    step: z.enum(['book']).optional().catch(undefined),
    /** Pandit to preselect (old book links). */
    pandit: z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .optional()
      .catch(undefined),
  }),
  component: PujaPage,
});

/** Level 2: a pooja's details, and booking it on the same page. */
function PujaPage() {
  const { pujaId } = Route.useParams();
  const { step, pandit } = Route.useSearch();
  const navigate = useNavigate({ from: '/u/pujas/$pujaId' });
  const puja = useQuery(pujaQueries.puja(pujaId));

  const setStep = (next: 'book' | undefined) => {
    void navigate({ search: (s) => ({ ...s, step: next }), replace: true, resetScroll: true });
    window.scrollTo({ top: 0 });
  };

  if (puja.isPending) return <PujaSkeleton />;
  if (puja.isError) {
    return (
      <Level2Page className="gap-4 p-4">
        <BackButton fallback="/u" />
        <QueryError error={puja.error} onRetry={() => void puja.refetch()} />
      </Level2Page>
    );
  }

  if (step === 'book')
    return <BookStep puja={puja.data} initialPandit={pandit} onBack={() => setStep(undefined)} />;
  return <About puja={puja.data} onBook={() => setStep('book')} />;
}

const HOW = [
  ['Book', 'Pick a pandit and time. Pay from your wallet.'],
  ['Pandit accepts', 'Usually within a few hours. Then you can chat.'],
  ['Pooja is done', 'The pandit sends photos and video in the chat.'],
  ['You confirm', 'Tell us it was done. That is all.'],
] as const;

function About({ puja: p, onBook }: { puja: Puja; onBook: () => void }) {
  const reviews = useQuery(pujaQueries.pujaReviews(p.id));
  const rating = ratingText(p.rating, p.reviewCount);
  const booked = p.bookedCount ? `${formatNumber(p.bookedCount)} booked` : null;
  // Only what the pooja's record says; a fact the admin left empty is not shown.
  const facts = [
    { k: 'Time', v: formatMinutes(p.durationMinutes) },
    { k: 'Mode', v: p.mode },
    { k: 'You get', v: p.deliverables.join(', ') },
    { k: 'Language', v: p.languages.join(', ') },
  ].filter((f) => f.v && f.v !== '—');
  const reviewItems = (reviews.data?.items ?? []).filter((r) => r.rating);

  return (
    <Level2Page>
      <div className="relative h-60 shrink-0 bg-sand">
        <PujaPhoto src={p.images[0]} />
        <BackButton
          fallback="/u"
          className="absolute top-4 left-4 bg-white shadow-[0_2px_8px_rgb(31_26_23/0.12)] active:bg-white"
        />
      </div>

      <div className="relative -mt-6 flex flex-1 flex-col gap-6 rounded-t-3xl bg-background px-5 pt-6 pb-8">
        <div className="flex flex-col gap-2.5">
          {p.categories[0] && (
            <Badge variant="waiting" className="bg-saffron-soft text-saffron-strong">
              {p.categories[0].name}
            </Badge>
          )}
          <h1 className="font-serif text-[26px] leading-tight font-bold">{p.name}</h1>
          {(rating || booked) && (
            <span className="text-sm text-muted-foreground">
              {[rating, booked].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>

        <div className={cn('grid gap-2', facts.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
          {facts.map((f) => (
            <div key={f.k} className="flex flex-col gap-1 rounded-2xl border border-hairline bg-card p-3">
              <span className="text-xs text-muted-foreground">{f.k}</span>
              <span className="text-sm leading-snug font-bold">{f.v}</span>
            </div>
          ))}
        </div>

        {(p.tagline || p.description) && (
          <div className="flex flex-col gap-2 text-[15px] leading-relaxed text-ink-soft">
            {p.tagline && p.description && <p className="font-semibold text-ink">{p.tagline}</p>}
            <p className="whitespace-pre-line">{p.description || p.tagline}</p>
          </div>
        )}

        <section className="flex flex-col gap-3">
          <SectionTitle>How it works</SectionTitle>
          <ol className="flex flex-col">
            {HOW.map(([title, text], i) => (
              <li key={title} className="flex gap-3.5">
                <div className="flex flex-col items-center">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-saffron text-sm font-bold">
                    {i + 1}
                  </span>
                  <span className={i < HOW.length - 1 ? 'w-0.5 flex-1 bg-primary-tint' : 'w-0.5 flex-1'} />
                </div>
                <div className="flex flex-col gap-0.5 pt-1 pb-[18px]">
                  <span className="text-[15px] font-bold">{title}</span>
                  <span className="text-sm leading-relaxed text-muted-foreground">{text}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {reviewItems.length > 0 && (
          <section className="flex flex-col gap-3">
            <SectionTitle>What people say</SectionTitle>
            <div className="-mx-5 no-scrollbar flex gap-3 overflow-x-auto px-5 pb-1">
              {reviewItems.map((r, i) => {
                const n = Math.round(r.rating ?? 0);
                return (
                  <div
                    key={i}
                    className="flex w-[260px] shrink-0 flex-col gap-2 rounded-[18px] border border-hairline bg-card p-4"
                  >
                    <span
                      className="text-sm tracking-[2px] text-saffron-text"
                      aria-label={`${n} out of 5 stars`}
                    >
                      {'★'.repeat(n)}
                      {'☆'.repeat(5 - n)}
                    </span>
                    {r.text && (
                      <span className="line-clamp-4 text-sm leading-relaxed text-ink-soft">{r.text}</span>
                    )}
                    <span className="text-[13px] font-bold">{r.userName}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <BottomBar className="flex-row items-center gap-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-[22px] font-bold">{formatRupees(p.price)}</span>
          <span className="text-xs text-muted-foreground">Full refund if pandit says no</span>
        </div>
        <Button size="lg" className="h-[54px] flex-1 rounded-2xl" onClick={onBook}>
          Book now
        </Button>
      </BottomBar>
    </Level2Page>
  );
}

function PujaSkeleton() {
  return (
    <Level2Page>
      <Skeleton className="h-60 rounded-none" />
      <div className="flex flex-col gap-4 p-5">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-8 w-3/4" />
        <div className="grid grid-cols-3 gap-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
        <Skeleton className="h-24" />
      </div>
    </Level2Page>
  );
}
