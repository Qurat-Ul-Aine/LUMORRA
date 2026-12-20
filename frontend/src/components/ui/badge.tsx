import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/src/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full font-sans text-[11px] font-semibold px-2.5 py-0.5 tabular-nums transition-colors',
  {
    variants: {
      variant: {
        neutral: 'bg-surface-subtle text-ink border border-line',
        default: 'bg-surface-subtle text-ink border border-line',
        primary: 'bg-forest text-white',
        sage: 'bg-sage-soft text-forest border border-sage/30',
        blush: 'bg-blush-soft text-ink border border-blush',
        success: 'bg-success-soft text-success border border-success-border',
        warning: 'bg-warning-soft text-warning border border-warning-border',
        error: 'bg-error-soft text-error border border-error-border',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}

export { badgeVariants };
