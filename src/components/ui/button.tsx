import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/src/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-sans font-medium transition-all duration-200 ease-lumora focus-visible:outline-2 focus-visible:outline-forest focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary: 'bg-forest text-white hover:bg-forest-hover active:bg-forest-active',
        default: 'bg-forest text-white hover:bg-forest-hover active:bg-forest-active',
        secondary:
          'border border-line bg-surface text-ink hover:bg-surface-subtle hover:border-forest/40',
        outline:
          'border border-line bg-surface text-ink hover:bg-surface-subtle hover:border-forest/40',
        blush: 'bg-blush text-ink hover:bg-blush-hover',
        ghost: 'text-ink hover:bg-surface-subtle hover:text-forest',
        icon: 'border border-line bg-surface text-ink hover:bg-surface-subtle hover:text-forest p-0',
        destructive: 'bg-error text-white hover:opacity-90',
        link: 'text-forest underline-offset-4 hover:underline bg-transparent px-0 h-auto',
      },
      size: {
        sm: 'min-h-[44px] lg:min-h-0 h-11 lg:h-9 px-4 text-xs',
        md: 'h-11 px-6 text-sm',
        default: 'h-11 px-6 text-sm',
        lg: 'h-12 px-7 text-base',
        icon: 'h-11 w-11 lg:h-10 lg:w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, disabled, children, ...props },
    ref
  ) => {
    const resolvedSize = variant === 'icon' && !size ? 'icon' : size;
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size: resolvedSize, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size: resolvedSize, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
