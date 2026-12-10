import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import {
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Headset,
  MessageCircle,
  Phone,
  Search,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import {
  ActionSheet,
  ChipsSingle,
  EmptyBox,
  Level1Page,
  Segmented,
  SectionTitle,
  TopTabs,
} from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { userHomeSearch, type UserHomeSearch } from '@/features/puja/nav';
import { pujaQueries } from '@/features/puja/queries';
import type { Category } from '@/features/puja/schemas';
import { BookingRow, PujaCard } from '@/features/user/cards';

export const Route = createFileRoute('/_app/u/')({
  validateSearch: userHomeSearch,
  component: UserHome,
});

/** Level 1 of the user side: one page, two tabs. Tabs, categories and segments never add history. */
function UserHome() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: '/u/' });
  const summary = useQuery(pujaQueries.userSummary());
  const tab = search.tab ?? 'poojas';

  const setSearch = useCallback(
    (patch: Partial<UserHomeSearch>) => void navigate({ search: (s) => ({ ...s, ...patch }), replace: true }),
    [navigate],
  );

  return (
    <>
      <TopTabs
        label="Pooja sections"
        value={tab}
        onChange={(t) => setSearch({ tab: t === 'poojas' ? undefined : t })}
        tabs={[
          { id: 'poojas', label: 'Poojas' },
          { id: 'bookings', label: 'My bookings', count: summary.data?.needsReply },
        ]}
      />
      {tab === 'poojas' ? (
        <PoojasTab search={search} setSearch={setSearch} />
      ) : (
        <BookingsTab seg={search.seg ?? 'active'} setSeg={(seg) => setSearch({ seg })} />
      )}
    </>
  );
}

/* ---- Poojas ---- */

function PoojasTab({
  search,
  setSearch,
}: {
  search: UserHomeSearch;
  setSearch: (patch: Partial<UserHomeSearch>) => void;
}) {
  const categories = useQuery(pujaQueries.categories());
  const q = search.q ?? '';

  // Typing updates the URL after a pause, so the list does not refetch per keystroke.
  const [text, setText] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => {
      if (text.trim() !== q) setSearch({ q: text.trim() || undefined });
    }, 350);
    return () => clearTimeout(t);
  }, [text, q, setSearch]);

  const category = categories.data?.find((c) => c.id === search.cat);

  if (search.cat) {
    return (
      <Level1Page className="gap-6">
        <CategoryPoojas
          categoryId={search.cat}
          category={category}
          sort={search.sort ?? 'popular'}
          onSort={(sort) => setSearch({ sort })}
          onAll={() => setSearch({ cat: undefined, sort: undefined })}
        />
      </Level1Page>
    );
  }

  return (
    <Level1Page className="gap-6">
      {!q && <SectionTitle>Choose a category</SectionTitle>}

      <div className="relative">
        <label htmlFor="q" className="sr-label">
          Search poojas
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="q"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search a pooja, e.g. Rahu Ketu"
          className="h-[52px] rounded-2xl border-border pl-12 shadow-[0_1px_2px_rgb(31_26_23/0.04)]"
        />
      </div>

      {q ? (
        <SearchResults q={q} />
      ) : (
        <>
          <section className="flex flex-col gap-3.5" aria-label="Categories">
            {categories.isPending ? (
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-[124px] rounded-[20px]" />
                ))}
              </div>
            ) : categories.isError ? (
              <QueryError error={categories.error} onRetry={() => void categories.refetch()} />
            ) : categories.data.length === 0 ? (
              <EmptyBox title="Coming soon">We are adding poojas. Please check again in a few days.</EmptyBox>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {categories.data.map((c) => (
                  <CategoryTile
                    key={c.id}
                    category={c}
                    onPick={() => setSearch({ cat: c.id, sort: undefined })}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </Level1Page>
  );
}

function CategoryIcon({ category, size }: { category?: Category; size: 'sm' | 'lg' }) {
  return (
    <span
      className={
        size === 'sm'
          ? 'flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-saffron-soft text-saffron-text'
          : 'flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-saffron-soft text-saffron-text'
      }
    >
      {category?.image ? (
        <img src={category.image} alt="" className="size-full object-cover" />
      ) : (
        <Sparkles className={size === 'sm' ? 'size-[22px]' : 'size-7'} strokeWidth={1.8} />
      )}
    </span>
  );
}

function CategoryTile({ category: c, onPick }: { category: Category; onPick: () => void }) {
  const n = c.pujaCount ?? 0;
  return (
    <Button
      variant="outline"
      onClick={onPick}
      className="h-auto flex-col items-stretch justify-start gap-0 overflow-hidden surface rounded-[20px] p-0 text-left font-normal whitespace-normal"
    >
      {/* The category's own picture from puja-service; its initial on sand when none was uploaded. */}
      <span className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-sand">
        {c.image ? (
          <img src={c.image} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <span className="font-serif text-4xl font-bold text-saffron-text/70">{c.name.charAt(0)}</span>
        )}
      </span>
      <span className="flex flex-1 flex-col gap-1 px-3.5 pt-3 pb-3.5">
        <span className="text-[15px] leading-snug font-bold text-ink">{c.name}</span>
        {c.description && (
          <span className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{c.description}</span>
        )}
        <span
          className={
            n
              ? 'mt-auto pt-1 text-[13px] font-semibold text-saffron-text'
              : 'mt-auto pt-1 text-[13px] font-semibold text-muted-foreground'
          }
        >
          {n ? `${n} ${n === 1 ? 'pooja' : 'poojas'}` : 'Coming soon'}
        </span>
      </span>
    </Button>
  );
}

function CategoryPoojas({
  categoryId,
  category,
  sort,
  onSort,
  onAll,
}: {
  categoryId: string;
  category?: Category;
  sort: 'popular' | 'price_asc';
  onSort: (sort: 'popular' | 'price_asc') => void;
  onAll: () => void;
}) {
  const pujas = useInfiniteQuery(pujaQueries.pujaList(categoryId, '', sort));
  const items = pujas.data?.pages.flatMap((p) => p.items) ?? [];
  const total = pujas.data?.pages[0]?.total ?? items.length;

  return (
    <>
      <div className="flex flex-col gap-3.5">
        <Button
          variant="outline"
          size="sm"
          onClick={onAll}
          className="-ml-1 h-10 self-start rounded-full pr-3.5 pl-2"
        >
          <ChevronLeft className="size-5" />
          All categories
        </Button>
        <div className="flex items-center gap-3.5">
          <CategoryIcon category={category} size="lg" />
          <div className="flex flex-col gap-0.5">
            <h1 className="font-serif text-2xl leading-tight font-bold">{category?.name ?? 'Poojas'}</h1>
            {category?.description && (
              <span className="text-sm text-muted-foreground">{category.description}</span>
            )}
          </div>
        </div>
      </div>

      {pujas.isPending ? (
        <ListSkeleton />
      ) : pujas.isError ? (
        <QueryError error={pujas.error} onRetry={() => void pujas.refetch()} />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 surface px-5 py-10 text-center">
          <span className="text-base font-bold">Coming soon</span>
          <span className="text-sm leading-relaxed text-muted-foreground">
            We are adding pandits for this. Please check again in a few days.
          </span>
          <Button variant="outline" size="default" className="mt-2" onClick={onAll}>
            See other categories
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-muted-foreground">
              {total} {total === 1 ? 'pooja' : 'poojas'}
            </span>
            <SortChips value={sort} onChange={onSort} />
          </div>
          <div className="flex flex-col gap-4">
            {items.map((p) => (
              <PujaCard key={p.id} puja={p} />
            ))}
          </div>
          <MoreButton query={pujas} />
        </>
      )}
    </>
  );
}

function SortChips({
  value,
  onChange,
}: {
  value: 'popular' | 'price_asc';
  onChange: (v: 'popular' | 'price_asc') => void;
}) {
  return (
    <div className="[&_[data-slot=toggle-group-item]]:h-9 [&_[data-slot=toggle-group-item]]:px-3 [&_[data-slot=toggle-group-item]]:text-[13px]">
      <ChipsSingle
        label="Sort poojas"
        value={value}
        onChange={onChange}
        options={[
          { value: 'popular', label: 'Popular' },
          { value: 'price_asc', label: 'Lowest price' },
        ]}
      />
    </div>
  );
}

function SearchResults({ q }: { q: string }) {
  const pujas = useInfiniteQuery(pujaQueries.pujaList('', q, 'default'));
  const items = pujas.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <section className="flex flex-col gap-4">
      <span className="text-sm font-semibold text-muted-foreground">
        {pujas.isPending
          ? 'Searching…'
          : `${items.length ? (pujas.data?.pages[0]?.total ?? items.length) : 'No'} results for “${q}”`}
      </span>
      {pujas.isPending ? (
        <ListSkeleton />
      ) : pujas.isError ? (
        <QueryError error={pujas.error} onRetry={() => void pujas.refetch()} />
      ) : items.length === 0 ? (
        <EmptyBox title="No pooja found">Try another word, like Shanti or Lakshmi.</EmptyBox>
      ) : (
        <>
          {items.map((p) => (
            <PujaCard key={p.id} puja={p} />
          ))}
          <MoreButton query={pujas} />
        </>
      )}
    </section>
  );
}

function MoreButton({
  query,
}: {
  query: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };
}) {
  if (!query.hasNextPage) return null;
  return (
    <Button
      variant="outline"
      className="self-center rounded-full"
      disabled={query.isFetchingNextPage}
      onClick={() => void query.fetchNextPage()}
    >
      {query.isFetchingNextPage ? 'Loading…' : 'Show more'}
    </Button>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-[260px] rounded-[20px]" />
      ))}
    </div>
  );
}

/* ---- My bookings ---- */

const HELP = [
  {
    label: 'Chat with us',
    sub: 'Open Help in the Sobhagya app. We usually reply in 5 minutes',
    icon: MessageCircle,
  },
  { label: 'Call us', sub: 'Talk to our team in Hindi or English', icon: Phone },
  { label: 'Common questions', sub: 'Refunds, cancelling, pooja videos', icon: CircleHelp },
];

function BookingsTab({ seg, setSeg }: { seg: 'active' | 'past'; setSeg: (seg: 'active' | 'past') => void }) {
  const open = useInfiniteQuery(pujaQueries.bookingList('user', 'open'));
  const past = useInfiniteQuery(pujaQueries.bookingList('user', 'past'));
  const [help, setHelp] = useState(false);
  const list = seg === 'active' ? open : past;
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const count = (q: typeof open) => (q.data ? ` · ${q.data.pages[0]?.total ?? 0}` : '');

  return (
    <Level1Page className="gap-[18px] pb-28">
      <Segmented
        label="Booking list"
        value={seg}
        onChange={setSeg}
        options={[
          { id: 'active', label: `Active${count(open)}` },
          { id: 'past', label: `Past${count(past)}` },
        ]}
      />

      {list.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[84px] rounded-[20px]" />
          ))}
        </div>
      ) : list.isError ? (
        <QueryError error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyBox
          title={seg === 'active' ? 'No bookings yet' : 'No past poojas'}
          action={
            seg === 'active' ? (
              <Button asChild variant="soft" size="default">
                <Link to="/u" search={{}} replace>
                  Find a pooja
                  <ChevronRight className="size-4" />
                </Link>
              </Button>
            ) : undefined
          }
        >
          {seg === 'active'
            ? 'Your booked poojas will show here.'
            : 'Finished and cancelled poojas show here.'}
        </EmptyBox>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((b) => (
            <BookingRow key={b.id} booking={b} />
          ))}
          <MoreButton query={list} />
        </div>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-20 mx-auto flex max-w-md justify-end px-4">
        <Button
          variant="ink"
          onClick={() => setHelp(true)}
          className="pointer-events-auto h-[52px] rounded-full pr-5 pl-4 text-[15px] shadow-[0_8px_24px_rgb(31_26_23/0.28)]"
        >
          <Headset className="size-5" />
          Need help?
        </Button>
      </div>

      <ActionSheet
        open={help}
        onOpenChange={setHelp}
        title="How can we help?"
        description="Our team is here 9 AM to 9 PM, every day."
      >
        <div className="flex flex-col gap-2.5">
          {HELP.map((h) => (
            <div
              key={h.label}
              className="flex min-h-16 items-center gap-3.5 rounded-2xl border border-border bg-card px-3.5 py-2.5"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-saffron-soft text-saffron-text">
                <h.icon className="size-5" />
              </span>
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-bold">{h.label}</span>
                <span className="text-[13px] text-muted-foreground">{h.sub}</span>
              </span>
            </div>
          ))}
        </div>
        <Button variant="quiet" onClick={() => setHelp(false)}>
          Close
        </Button>
      </ActionSheet>
    </Level1Page>
  );
}
