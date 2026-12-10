import { Link } from '@tanstack/react-router';
import { ChevronRight, Flower2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import type { Booking, Puja } from '@/features/puja/schemas';
import { listBadge, listMeta, needsUser, userPrompt } from '@/features/user/status';
import { formatMinutes, formatNumber, formatRupees } from '@/lib/format';
import { cn } from '@/lib/utils';

/** A pooja photo, or the design's sand placeholder. Fills its parent. */
export function PujaPhoto({ src, className }: { src?: string | null; className?: string }) {
  if (src) return <img src={src} alt="" className={cn('size-full object-cover', className)} loading="lazy" />;
  return (
    <div className={cn('flex size-full items-center justify-center bg-sand text-[#6e5236]', className)}>
      <Flower2 className="size-8 opacity-70" strokeWidth={1.5} />
    </div>
  );
}

/** "★ 4.7 · 2,848 reviews", or nothing before the first review. */
export function ratingText(
  rating: number | null | undefined,
  count: number | null | undefined,
): string | null {
  if (!rating || !count) return null;
  return `★ ${rating.toFixed(1)} · ${formatNumber(count)} review${count === 1 ? '' : 's'}`;
}

/** A pooja in a category or search list: photo, name, benefit, price, rating. */
export function PujaCard({ puja }: { puja: Puja }) {
  const rating = ratingText(puja.rating, puja.reviewCount);
  return (
    <Link
      to="/u/pujas/$pujaId"
      params={{ pujaId: puja.id }}
      className="flex flex-col overflow-hidden surface text-ink active:scale-[0.99]"
    >
      <div className="relative h-[140px] bg-sand">
        <PujaPhoto src={puja.images[0]} />
        {formatMinutes(puja.durationMinutes) !== '—' && (
          <span className="absolute top-3 left-3 flex h-[26px] items-center rounded-full bg-white px-2.5 text-xs font-bold">
            {formatMinutes(puja.durationMinutes)}
          </span>
        )}
        {puja.isMostBooked && (
          <span className="absolute top-3 right-3 flex h-[26px] items-center rounded-full bg-saffron px-2.5 text-xs font-bold">
            Most booked
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1.5 px-4 pt-3.5 pb-4">
        <span className="text-[17px] leading-snug font-bold">{puja.name}</span>
        {(puja.tagline || puja.description) && (
          <span className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {puja.tagline || puja.description}
          </span>
        )}
        <div className="mt-1.5 flex items-center justify-between border-t border-hairline pt-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-lg font-bold">{formatRupees(puja.price)}</span>
            {rating && <span className="text-xs text-muted-foreground">{rating}</span>}
          </div>
          <span className="flex h-10 items-center rounded-xl bg-saffron-soft px-4 text-sm font-bold text-saffron-strong">
            View pooja
          </span>
        </div>
      </div>
    </Link>
  );
}

/** A booking in My bookings. Bookings that wait on the user get a saffron border and a "Reply" line. */
export function BookingRow({ booking: b }: { booking: Booking }) {
  const badge = listBadge(b);
  const prompt = needsUser(b.status) ? userPrompt(b.status) : null;
  return (
    <Link
      to="/u/bookings/$id"
      params={{ id: b.id }}
      className={cn(
        'flex flex-col gap-3 rounded-[20px] bg-card text-ink active:scale-[0.99]',
        prompt
          ? 'border-2 border-saffron p-4 shadow-[0_6px_18px_rgb(120_70_20/0.08)]'
          : 'border border-hairline px-4 py-3.5 shadow-[0_1px_2px_rgb(31_26_23/0.04)]',
      )}
    >
      <div className="flex items-center gap-3">
        <div className="size-14 shrink-0 overflow-hidden rounded-[14px] bg-sand">
          {b.puja?.image ? <PujaPhoto src={b.puja.image} /> : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-bold">{b.puja?.name || 'Pooja'}</span>
          <span className="truncate text-[13px] text-muted-foreground">{listMeta(b)}</span>
          {!prompt && (
            <Badge variant={badge.tone} className="mt-0.5">
              {badge.text}
            </Badge>
          )}
        </div>
        {!prompt && <ChevronRight className="size-5 shrink-0 text-muted-foreground" />}
      </div>
      {prompt && (
        <div className="flex items-center justify-between gap-2.5 rounded-[14px] bg-saffron-soft px-3.5 py-3">
          <span className="text-sm font-semibold text-ink-soft">{prompt}</span>
          <span className="shrink-0 text-sm font-bold text-saffron-strong">Reply →</span>
        </div>
      )}
    </Link>
  );
}
