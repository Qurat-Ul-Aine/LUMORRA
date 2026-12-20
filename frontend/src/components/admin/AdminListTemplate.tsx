import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ImageIcon } from 'lucide-react';
import {
  DataTable,
  DataTableBulkAction,
  DataTableColumn,
  DataTableFilterChip,
  DataTableRowAction,
  DataTableSortOption,
} from '@/src/components/admin/DataTable';
import { Button } from '@/src/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/src/components/ui/sheet';
import { cn } from '@/src/lib/utils';

export interface StatusTabItem {
  id: string;
  label: string;
  count?: number;
}

export interface QuickViewConfig<T> {
  row: T | null;
  onClose: () => void;
  title: (row: T) => string;
  subtitle?: (row: T) => string;
  badge?: (row: T) => React.ReactNode;
  fullPageTo?: (row: T) => string | null;
  fullPageLabel?: string;
  onOpenFullPage?: (row: T) => void;
  renderSummary: (row: T) => React.ReactNode;
  renderActions?: (row: T) => React.ReactNode;
}

interface AdminListTemplateProps<T extends { id: string }> {
  title: string;
  description: string;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  belowHeaderSlot?: React.ReactNode;
  statusTabs?: StatusTabItem[];
  activeStatusTab?: string;
  onStatusTabChange?: (id: string) => void;
  data: T[];
  columns: DataTableColumn<T>[];
  loading?: boolean;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  filtersSlot?: React.ReactNode;
  activeFilterChips?: DataTableFilterChip[];
  onClearAllFilters?: () => void;
  sortOptions?: DataTableSortOption[];
  showColumnVisibility?: boolean;
  showDensityToggle?: boolean;
  bulkActions?: DataTableBulkAction[];
  enableSelection?: boolean;
  rowActions?: (row: T) => DataTableRowAction[];
  exportFilename?: string;
  onExportOverride?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  customBody?: React.ReactNode;
  belowContentSlot?: React.ReactNode;
  quickView?: QuickViewConfig<T>;
}

export function AdminListTemplate<T extends { id: string }>({
  title,
  description,
  primaryAction,
  secondaryActions,
  belowHeaderSlot,
  statusTabs,
  activeStatusTab,
  onStatusTabChange,
  data,
  columns,
  loading = false,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  filtersSlot,
  activeFilterChips,
  onClearAllFilters,
  sortOptions,
  showColumnVisibility = true,
  showDensityToggle = true,
  bulkActions,
  enableSelection,
  rowActions,
  exportFilename,
  onExportOverride,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onRowClick,
  customBody,
  belowContentSlot,
  quickView,
}: AdminListTemplateProps<T>) {
  const qvRow = quickView?.row ?? null;
  const fullPagePath = qvRow && quickView?.fullPageTo ? quickView.fullPageTo(qvRow) : null;

  return (
    <div className="space-y-5">
      {/* 1. Unified Page Header: H1 + short description left; primary + secondary right */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            {title}
          </h1>
          <p className="text-sm text-muted-text mt-1">{description}</p>
        </div>

        {(secondaryActions || primaryAction) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {secondaryActions}
            {primaryAction}
          </div>
        )}
      </div>

      {belowHeaderSlot}

      {/* 2. Status Tabs with Counts */}
      {statusTabs && statusTabs.length > 0 && (
        <div
          role="tablist"
          aria-label={`${title} status views`}
          className="flex items-center gap-1.5 border-b border-line overflow-x-auto no-scrollbar"
        >
          {statusTabs.map((tab) => {
            const active = activeStatusTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusTabChange?.(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] lg:min-h-0 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  active
                    ? 'border-forest text-forest dark:border-sage dark:text-sage font-semibold'
                    : 'border-transparent text-muted-text hover:text-ink'
                )}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums leading-none',
                      active
                        ? 'bg-forest text-white'
                        : 'bg-surface-subtle text-muted-text'
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Toolbar + Table (or Custom Workspace Body) */}
      <DataTable
        data={data}
        columns={columns}
        loading={loading}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        searchPlaceholder={searchPlaceholder}
        filtersSlot={filtersSlot}
        activeFilterChips={activeFilterChips}
        onClearAllFilters={onClearAllFilters}
        sortOptions={sortOptions}
        showColumnVisibility={showColumnVisibility}
        showDensityToggle={showDensityToggle}
        bulkActions={bulkActions}
        enableSelection={enableSelection}
        rowActions={rowActions}
        exportFilename={exportFilename}
        onExportOverride={onExportOverride}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        emptyAction={emptyAction}
        onRowClick={onRowClick}
        customBody={customBody}
      />

      {belowContentSlot}

      {/* 4. Right-Side Quick-View Drawer */}
      {quickView && (
        <Sheet open={Boolean(qvRow)} onOpenChange={(open) => !open && quickView.onClose()}>
          <SheetContent
            side="right"
            className="w-[94vw] sm:max-w-lg p-0 flex flex-col justify-between gap-0"
          >
            {qvRow && (
              <>
                <div className="p-5 sm:p-6 border-b border-line space-y-2 pe-12 bg-surface">
                  {quickView.badge && <div>{quickView.badge(qvRow)}</div>}
                  <SheetHeader className="mb-0">
                    <SheetTitle className="font-display text-2xl font-medium text-ink leading-snug">
                      {quickView.title(qvRow)}
                    </SheetTitle>
                  </SheetHeader>
                  {quickView.subtitle && (
                    <p className="text-xs text-muted-text">{quickView.subtitle(qvRow)}</p>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
                  {quickView.renderSummary(qvRow)}
                </div>

                <div className="p-4 sm:p-5 border-t border-line bg-surface-tint flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {quickView.renderActions?.(qvRow)}
                  </div>
                  {fullPagePath ? (
                    <Button asChild variant="outline" size="sm" className="gap-1.5 rounded-full ms-auto">
                      <Link to={fullPagePath} onClick={quickView.onClose}>
                        <span>{quickView.fullPageLabel || 'Open full page'}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  ) : quickView.onOpenFullPage ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => quickView.onOpenFullPage?.(qvRow)}
                      className="gap-1.5 rounded-full ms-auto"
                    >
                      <span>{quickView.fullPageLabel || 'Open full page'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

/* Shared Visual Primitives for All 10 List Pages */

export function AdminThumb({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div
        className={cn(
          'w-10 h-10 rounded-[10px] bg-surface-subtle border border-line flex items-center justify-center text-muted-text shrink-0',
          className
        )}
      >
        <ImageIcon className="h-4 w-4" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={cn(
        'w-10 h-10 rounded-[10px] object-cover border border-line bg-surface-subtle shrink-0',
        className
      )}
    />
  );
}

export function AdminAvatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase()
      : (name.slice(0, 2) || 'LU').toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cn(
        'h-8 w-8 rounded-full bg-forest-soft text-forest dark:bg-forest/30 dark:text-sage border border-forest/15 text-[11px] font-semibold flex items-center justify-center shrink-0',
        className
      )}
    >
      {initials}
    </span>
  );
}

export type SoftPillTone = 'success' | 'warning' | 'error' | 'forest' | 'sage' | 'blush' | 'neutral';

const PILL_TONES: Record<SoftPillTone, string> = {
  success: 'bg-success-soft text-success border-success-border',
  warning: 'bg-warning-soft text-warning border-warning-border',
  error: 'bg-error-soft text-error border-error-border',
  forest: 'bg-forest-soft text-forest border-forest/20 dark:bg-forest/30 dark:text-sage dark:border-sage/30',
  sage: 'bg-sage-soft text-forest border-sage/35 dark:bg-sage/20 dark:text-sage',
  blush: 'bg-blush-soft text-ink border-blush dark:bg-blush/20 dark:text-blush',
  neutral: 'bg-surface-subtle text-muted-text border-line',
};

export function SoftPill({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: SoftPillTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap tabular-nums leading-tight',
        PILL_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest',
        checked ? 'bg-forest' : 'bg-line'
      )}
    >
      <span
        className={cn(
          'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform duration-200',
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        )}
      />
    </button>
  );
}
