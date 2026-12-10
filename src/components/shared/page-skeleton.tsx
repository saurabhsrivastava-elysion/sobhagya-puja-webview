import { Skeleton } from '@/components/ui/skeleton';

/**
 * What the router shows while a page is still loading (its code or loader): the shape of a Level 2
 * page in the Pooja design, a header bar and a few cards, so the swap to the real page is calm.
 */
export function PageSkeleton() {
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-md flex-col" aria-busy="true" aria-label="Loading">
      <div className="flex h-14 items-center gap-3 bg-card px-4 shadow-[0_1px_0_var(--border)]">
        <Skeleton className="size-8 rounded-full" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <div className="flex flex-col gap-3.5 px-5 pt-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="surface flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-6 w-20 rounded-lg" />
            </div>
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3.5 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
