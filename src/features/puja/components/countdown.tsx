import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { pujaKeys } from '@/features/puja/queries';
import { toDate } from '@/lib/format';

/** While a booking waits past its deadline for puja-service's timer, how often to ask for its new state. */
const RECHECK_MS = 10_000;

/** "1d 4h", "3h 42m", "12m 05s": coarse when far away, to the second in the last hour. */
export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(totalSec / 86_400);
  const h = Math.floor((totalSec % 86_400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

/**
 * Time left until `deadline`, ticking every second. Once it runs out, the booking is fetched again
 * every few seconds until puja-service moves it on (its timer, or the socket, ends the wait), so the
 * screen goes to the next step without a reload.
 */
export function useCountdown(deadline: unknown, bookingId: string) {
  const end = toDate(deadline)?.getTime() ?? null;
  const [now, setNow] = useState(() => Date.now());
  const queryClient = useQueryClient();
  const expired = end !== null && now >= end;

  useEffect(() => {
    if (end === null || expired) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [end, expired]);

  useEffect(() => {
    if (!expired) return;
    const recheck = () => void queryClient.invalidateQueries({ queryKey: pujaKeys.booking(bookingId) });
    recheck();
    const t = setInterval(recheck, RECHECK_MS);
    return () => clearInterval(t);
  }, [expired, bookingId, queryClient]);

  return { left: end === null ? null : formatCountdown(end - now), expired };
}
