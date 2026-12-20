import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { Button } from './button';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  loadMoreLabel?: string;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  onLoadMore,
  hasMore,
  loadMoreLabel = 'Load more items',
  className,
}: PaginationProps) {
  if (totalPages <= 1 && !hasMore) return null;

  const pages = Array.from({ length: totalPages }, (_, idx) => idx + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1
  );

  return (
    <div className={cn('flex flex-col items-center gap-4 pt-6', className)}>
      {hasMore && onLoadMore && (
        <Button type="button" variant="secondary" onClick={onLoadMore}>
          {loadMoreLabel}
        </Button>
      )}

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1.5">
          <Button
            type="button"
            variant="icon"
            size="icon"
            aria-label="Previous page"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          {pages.map((p, idx) => {
            const prev = pages[idx - 1];
            const showGap = prev !== undefined && p - prev > 1;
            return (
              <span key={p} className="inline-flex items-center gap-1.5">
                {showGap && (
                  <span className="px-1.5 text-xs text-muted-text" aria-hidden="true">
                    ...
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onPageChange(p)}
                  aria-current={p === currentPage ? 'page' : undefined}
                  className={cn(
                    'h-11 min-w-11 lg:h-10 lg:min-w-10 px-3.5 rounded-full text-xs font-medium tabular-nums transition-all duration-200 ease-lumora cursor-pointer active:scale-[0.98]',
                    p === currentPage
                      ? 'bg-forest text-white'
                      : 'border border-line bg-surface text-ink hover:bg-surface-subtle hover:border-forest/40'
                  )}
                >
                  {p}
                </button>
              </span>
            );
          })}

          <Button
            type="button"
            variant="icon"
            size="icon"
            aria-label="Next page"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}
