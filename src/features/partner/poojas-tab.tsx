import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { EmptyBox, SectionTitle } from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { BadgeProps } from '@/features/partner/types';
import { dayMonth, shortDuration } from '@/features/partner/format';
import { PujaImage } from '@/features/puja/components/puja-image';
import { pujaQueries } from '@/features/puja/queries';
import type { CatalogueItem } from '@/features/puja/schemas';

const APPLICATION: Record<string, { tone: BadgeProps; label: string }> = {
  APPROVED: { tone: 'live', label: 'Approved' },
  APPLIED: { tone: 'waiting', label: 'We are checking' },
  REJECTED: { tone: 'danger', label: 'Not accepted' },
  PAUSED: { tone: 'neutral', label: 'Paused by our team' },
  REMOVED: { tone: 'neutral', label: 'Removed' },
};

/** Partner Level 1 · My Poojas: the pandit's applications, then poojas they can apply for. */
export function PoojasTab() {
  const catalogue = useQuery(pujaQueries.catalogue());
  const items = catalogue.data ?? [];
  const mine = items.filter((p) => p.application);
  const more = items.filter((p) => !p.application);

  if (catalogue.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
    );
  }
  if (catalogue.isError)
    return <QueryError error={catalogue.error} onRetry={() => void catalogue.refetch()} />;

  return (
    <div className="-mt-4 flex flex-col gap-3">
      {mine.length === 0 && (
        <EmptyBox title="No poojas yet">Apply for a pooja below. Our team checks it and tells you.</EmptyBox>
      )}
      {mine.map((p) => (
        <MyPooja key={p.id} item={p} />
      ))}
      {more.length > 0 && (
        <>
          <SectionTitle className="mt-3">Add more poojas</SectionTitle>
          {more.map((p) => (
            <PoojaCard key={p.id} item={p} meta={[p.categories[0]?.name, shortDuration(p.durationMinutes)]}>
              <Button asChild size="md">
                <Link to="/a/apply/$pujaId" params={{ pujaId: p.id }}>
                  Apply for this pooja
                </Link>
              </Button>
            </PoojaCard>
          ))}
        </>
      )}
    </div>
  );
}

function MyPooja({ item: p }: { item: CatalogueItem }) {
  const app = p.application!;
  const status = APPLICATION[app.status] ?? { tone: 'neutral' as const, label: app.status };
  const done = Number(app.stats?.completed) || 0;
  const ratingCount = Number(app.stats?.ratingCount) || 0;
  const rating = ratingCount
    ? Math.round(((Number(app.stats?.ratingSum) || 0) / ratingCount) * 10) / 10
    : null;
  const meta =
    app.status === 'APPROVED'
      ? [p.categories[0]?.name, shortDuration(p.durationMinutes), `${done} done`, rating ? `${rating}★` : '']
      : app.status === 'APPLIED'
        ? [p.categories[0]?.name, shortDuration(p.durationMinutes), `Applied ${dayMonth(app.createdAt)}`]
        : [p.categories[0]?.name, shortDuration(p.durationMinutes)];

  return (
    <PoojaCard item={p} meta={meta} badge={<Badge variant={status.tone}>{status.label}</Badge>}>
      {app.status === 'REJECTED' && app.adminNote && (
        <div className="rounded-[10px] bg-canvas px-3 py-2.5 text-[13px] leading-relaxed text-ink-soft">
          <b>From our team:</b> {app.adminNote}
        </div>
      )}
      {app.status === 'APPLIED' && (
        <Button asChild variant="outline" size="md">
          <Link to="/a/apply/$pujaId" params={{ pujaId: p.id }}>
            Change details
          </Link>
        </Button>
      )}
      {/* puja-service re-opens a refused or removed application for review (pujaAstrologerService.applyForPuja). */}
      {(app.status === 'REJECTED' || app.status === 'REMOVED') && (
        <Button asChild variant="outline" size="md">
          <Link to="/a/apply/$pujaId" params={{ pujaId: p.id }}>
            Apply again
          </Link>
        </Button>
      )}
    </PoojaCard>
  );
}

function PoojaCard({
  item: p,
  meta,
  badge,
  children,
}: {
  item: CatalogueItem;
  meta: (string | undefined)[];
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5">
      <div className="flex gap-3">
        <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-sand">
          <PujaImage src={p.images[0]} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-base font-bold">{p.name}</span>
          <span className="text-[13px] text-muted-foreground">{meta.filter(Boolean).join(' · ')}</span>
          {badge && <div className="mt-1">{badge}</div>}
        </div>
      </div>
      {children}
    </div>
  );
}
