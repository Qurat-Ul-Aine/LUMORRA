import * as React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, containerClassName, type = 'text', label, error, hint, id, placeholder, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    const errorId = error ? `${inputId}-error` : undefined;
    const hintId = hint && !error ? `${inputId}-hint` : undefined;

    if (label) {
      return (
        <div className={cn('space-y-1.5', containerClassName)}>
          <div className="relative">
            <input
              id={inputId}
              ref={ref}
              type={type}
              placeholder={placeholder ?? ' '}
              aria-invalid={error ? true : undefined}
              aria-describedby={errorId || hintId}
              className={cn(
                'peer block h-13 w-full rounded-[14px] border bg-surface px-4 pt-5 pb-1.5 text-sm text-ink transition-all duration-200 ease-lumora placeholder:text-transparent focus:placeholder:text-muted-text/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/25 disabled:cursor-not-allowed disabled:opacity-50',
                error
                  ? 'border-error focus-visible:border-error focus-visible:ring-error/25'
                  : 'border-line hover:border-forest/40 focus-visible:border-forest',
                className
              )}
              {...props}
            />
            <label
              htmlFor={inputId}
              className={cn(
                'pointer-events-none absolute start-4 top-2 origin-[0] text-[11px] font-medium transition-all duration-200 ease-lumora',
                'peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal',
                'peer-focus:top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:font-medium',
                error
                  ? 'text-error peer-placeholder-shown:text-error/80 peer-focus:text-error'
                  : 'text-forest peer-placeholder-shown:text-muted-text peer-focus:text-forest'
              )}
            >
              {label}
              {props.required && <span className="ms-0.5 text-error" aria-hidden="true">*</span>}
            </label>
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

    return (
      <div className={cn('space-y-1.5', error || hint ? containerClassName : 'contents')}>
        <input
          id={id}
          ref={ref}
          type={type}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId || hintId}
          className={cn(
            'flex h-11 w-full rounded-[14px] border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-muted-text transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/25 disabled:cursor-not-allowed disabled:opacity-50',
            error
              ? 'border-error focus-visible:border-error focus-visible:ring-error/25'
              : 'border-line hover:border-forest/40 focus-visible:border-forest',
            className
          )}
          {...props}
        />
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
Input.displayName = 'Input';

export { Input };
