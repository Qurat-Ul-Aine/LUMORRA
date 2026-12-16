import { Link } from 'react-router-dom';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { Button } from './button';

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-[24px] border border-line bg-surface px-6 py-14 max-w-lg mx-auto',
        className
      )}
    >
      <div className="w-12 h-12 rounded-full bg-surface-subtle flex items-center justify-center text-forest mb-4">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="type-h3">{title}</h3>
      <p className="type-small text-muted-text mt-2 leading-relaxed prose-measure">
        {description}
      </p>
      {actionLabel && actionTo && (
        <Button asChild className="mt-6">
          <Link to={actionTo}>{actionLabel}</Link>
        </Button>
      )}
      {actionLabel && onAction && !actionTo && (
        <Button onClick={onAction} className="mt-6">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
