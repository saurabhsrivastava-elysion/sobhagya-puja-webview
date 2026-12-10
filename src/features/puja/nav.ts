import { z } from 'zod';

/**
 * Search params of the two Level 1 pages. Tabs, categories and segments switch with
 * `replace: true`, so Level 1 never adds history (design rule); only opening a Level 2 page does.
 */

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

/** `/u`: Poojas | My bookings. */
export const userHomeSearch = z.object({
  tab: z.enum(['poojas', 'bookings']).optional().catch(undefined),
  /** Category id: shows only that category's poojas on the Poojas tab. */
  cat: objectId.optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
  sort: z.enum(['popular', 'price_asc']).optional().catch(undefined),
  /** My bookings: Active | Past. */
  seg: z.enum(['active', 'past']).optional().catch(undefined),
});
export type UserHomeSearch = z.infer<typeof userHomeSearch>;

/** `/a`: Home | Chats | My Poojas. */
export const partnerHomeSearch = z.object({
  tab: z.enum(['home', 'chats', 'poojas']).optional().catch(undefined),
  /** Selected day of the bookings strip (IST, YYYY-MM-DD); today when absent. */
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
});
export type PartnerHomeSearch = z.infer<typeof partnerHomeSearch>;
