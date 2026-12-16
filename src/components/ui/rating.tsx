import { Star } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface RatingProps {
  value: number;
  count?: number;
  showStars?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function Rating({
  value,
  count,
  showStars = false,
  size = 'sm',
  className,
}: RatingProps) {
  const starDim = size === 'sm' ? 'h-3 w-3' : 'h-4 w-4';
  const roundedStars = Math.round(value);

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 tabular-nums text-muted-text',
        size === 'sm' ? 'text-[11px]' : 'text-xs',
        className
      )}
      aria-label={`Rated ${value.toFixed(1)} out of 5${count !== undefined ? ` based on ${count} reviews` : ''}`}
    >
      {showStars ? (
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <Star
              key={i}
              className={cn(
                starDim,
                i <= roundedStars ? 'fill-warning text-warning' : 'text-line'
              )}
            />
          ))}
        </span>
      ) : (
        <Star className={cn(starDim, 'fill-warning text-warning')} aria-hidden="true" />
      )}
      <span className="font-medium text-ink">{value.toFixed(1)}</span>
      {count !== undefined && <span>({count})</span>}
    </div>
  );
}
