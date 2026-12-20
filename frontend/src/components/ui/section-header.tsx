import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  align?: 'left' | 'center';
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  actionLabel,
  actionTo,
  onAction,
  align = 'left',
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'flex gap-4 mb-6',
        align === 'center'
          ? 'flex-col items-center text-center'
          : 'flex-col sm:flex-row sm:items-end sm:justify-between',
        className
      )}
    >
      <div className={cn('space-y-1.5', align === 'center' && 'max-w-measure')}>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="type-h2">{title}</h2>
        {subtitle && (
          <p className="type-small text-muted-text prose-measure">{subtitle}</p>
        )}
      </div>

      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-ink hover:text-forest transition-colors duration-200 whitespace-nowrap shrink-0"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}

      {actionLabel && !actionTo && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-ink hover:text-forest transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
