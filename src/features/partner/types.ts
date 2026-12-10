import type { VariantProps } from 'class-variance-authority';

import type { badgeVariants } from '@/components/ui/badge';

/** A booking-state variant of the shadcn Badge. */
export type BadgeProps = Extract<
  NonNullable<VariantProps<typeof badgeVariants>['variant']>,
  'live' | 'confirmed' | 'waiting' | 'neutral' | 'danger'
>;
