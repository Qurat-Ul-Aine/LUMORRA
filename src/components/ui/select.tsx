import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { AlertCircle, Check, ChevronDown } from 'lucide-react';
import { cn } from '@/src/lib/utils';

const Select = SelectPrimitive.Root;
const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;

const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      'flex h-11 w-full items-center justify-between gap-2 rounded-[14px] border border-line bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-muted-text transition-colors duration-200 hover:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/25 focus:border-forest disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
      className
    )}
    {...props}
  >
    <span className="truncate">{children}</span>
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 text-muted-text shrink-0" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = 'popper', ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        'relative z-50 max-h-72 min-w-[8rem] overflow-hidden rounded-[24px] border border-line bg-surface text-ink shadow-floating',
        position === 'popper' && 'translate-y-1',
        className
      )}
      position={position}
      {...props}
    >
      <SelectPrimitive.Viewport
        className={cn(
          'p-1.5',
          position === 'popper' && 'w-full min-w-[var(--radix-select-trigger-width)]'
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex w-full cursor-pointer select-none items-center rounded-[14px] py-2.5 ps-8 pe-3 text-sm outline-none focus:bg-surface-subtle focus:text-forest data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className
    )}
    {...props}
  >
    <span className="absolute start-2.5 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-4 w-4 text-forest" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = SelectPrimitive.Item.displayName;

export interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
}

const SelectField = React.forwardRef<HTMLSelectElement, SelectFieldProps>(
  ({ className, containerClassName, label, error, hint, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    const errorId = error ? `${selectId}-error` : undefined;
    const hintId = hint && !error ? `${selectId}-hint` : undefined;

    return (
      <div className={cn('space-y-1.5', containerClassName)}>
        <div className="relative">
          <select
            id={selectId}
            ref={ref}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId || hintId}
            className={cn(
              'peer appearance-none block w-full rounded-[14px] border bg-surface pe-10 ps-4 text-sm text-ink transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/25 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
              label ? 'h-13 pt-5 pb-1.5' : 'h-11 py-2',
              error
                ? 'border-error focus-visible:border-error focus-visible:ring-error/25'
                : 'border-line hover:border-forest/40 focus-visible:border-forest',
              className
            )}
            {...props}
          >
            {children}
          </select>
          {label && (
            <label
              htmlFor={selectId}
              className={cn(
                'pointer-events-none absolute start-4 top-2 text-[11px] font-medium transition-colors',
                error ? 'text-error' : 'text-forest'
              )}
            >
              {label}
              {props.required && <span className="ms-0.5 text-error" aria-hidden="true">*</span>}
            </label>
          )}
          <ChevronDown
            className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-text"
            aria-hidden="true"
          />
        </div>
        {error && (
          <p id={errorId} role="alert" className="flex items-center gap-1.5 text-xs text-error">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className="text-xs text-muted-text">
            {hint}
          </p>
        )}
      </div>
    );
  }
);
SelectField.displayName = 'SelectField';

export { Select, SelectGroup, SelectValue, SelectTrigger, SelectContent, SelectItem, SelectField };
