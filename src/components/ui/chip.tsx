import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  removable?: boolean;
  onRemove?: () => void;
  count?: number | string;
}

export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  ({ className, selected = false, removable = false, onRemove, count, children, onClick, disabled, ...props }, ref) => {
    if (removable) {
      return (
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border border-line bg-surface ps-3 pe-1.5 py-1 text-xs font-medium text-ink transition-all duration-200 ease-lumora min-h-[40px] lg:min-h-[34px]',
            selected && 'border-forest bg-forest-soft text-forest',
            className
          )}
        >
          <span>{children}</span>
          {count !== undefined && (
            <span className="text-[11px] text-muted-text tabular-nums">({count})</span>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              onRemove?.();
            }}
            aria-label={`Remove ${typeof children === 'string' ? children : 'filter'}`}
            className="inline-flex h-8 w-8 lg:h-6 lg:w-6 items-center justify-center rounded-full text-muted-text hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5 lg:h-3 lg:w-3" aria-hidden="true" />
          </button>
        </span>
      );
    }

    return (
      <button
        ref={ref}
        type="button"
        disabled={disabled}
        aria-pressed={selected}
        onClick={onClick}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200 ease-lumora cursor-pointer active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 min-h-[44px] lg:min-h-[34px]',
          selected
            ? 'border-forest bg-forest text-white'
            : 'border-line bg-surface text-ink hover:border-forest/50 hover:bg-surface-subtle',
          className
        )}
        {...props}
      >
        <span>{children}</span>
        {count !== undefined && (
          <span
            className={cn(
              'text-[11px] tabular-nums',
              selected ? 'text-white/80' : 'text-muted-text'
            )}
          >
            {count}
          </span>
        )}
      </button>
    );
  }
);
Chip.displayName = 'Chip';
