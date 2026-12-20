import React, { useMemo, useState } from 'react';
import {
  AlignJustify,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Inbox,
  List,
  MoreHorizontal,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import { Input } from '@/src/components/ui/input';
import { Skeleton } from '@/src/components/ui/skeleton';
import { cn } from '@/src/lib/utils';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  csvValue?: (row: T) => string | number;
  defaultHidden?: boolean;
  widthClass?: string;
  render: (row: T) => React.ReactNode;
}

export interface DataTableSavedView {
  id: string;
  label: string;
  predicate?: () => void;
}

export interface DataTableBulkAction {
  id: string;
  label: string;
  destructive?: boolean;
  onClick: (selectedIds: string[]) => void;
}

export interface DataTableRowAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
  onClick: () => void;
}

export interface DataTableFilterChip {
  id: string;
  label: string;
  onRemove: () => void;
}

export interface DataTableSortOption {
  id: string;
  label: string;
  key: string;
  dir: 'asc' | 'desc';
}

export function exportRowsToCsv<T>(
  rows: T[],
  columns: DataTableColumn<T>[],
  filename: string
) {
  const exportCols = columns.filter((c) => c.csvValue || c.sortValue);
  const headers = exportCols.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
  const lines = rows.map((row) =>
    exportCols
      .map((col) => {
        const raw = col.csvValue ? col.csvValue(row) : col.sortValue ? col.sortValue(row) : '';
        return `"${String(raw ?? '').replace(/"/g, '""')}"`;
      })
      .join(',')
  );
  const csv = [headers, ...lines].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

interface DataTableProps<T extends { id: string }> {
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
  density?: 'comfortable' | 'compact';
  onDensityChange?: (d: 'comfortable' | 'compact') => void;
  savedViews?: { id: string; label: string }[];
  activeViewId?: string;
  onSelectView?: (id: string) => void;
  onSaveCustomView?: (name: string) => void;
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
  storageKey?: string;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  loading = false,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filtersSlot,
  activeFilterChips = [],
  onClearAllFilters,
  sortOptions,
  showColumnVisibility = true,
  showDensityToggle = true,
  density: controlledDensity,
  onDensityChange,
  savedViews,
  activeViewId,
  onSelectView,
  onSaveCustomView,
  bulkActions = [],
  enableSelection,
  rowActions,
  exportFilename,
  onExportOverride,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try clearing active filters or creating a new entry.',
  emptyAction,
  onRowClick,
  customBody,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [internalDensity, setInternalDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const density = controlledDensity ?? internalDensity;

  const [hiddenCols, setHiddenCols] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    columns.forEach((c) => {
      if (c.defaultHidden) map[c.key] = true;
    });
    return map;
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const setDensity = (d: 'comfortable' | 'compact') => {
    setInternalDensity(d);
    onDensityChange?.(d);
  };

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols[c.key]),
    [columns, hiddenCols]
  );

  const computedSortOptions = useMemo<DataTableSortOption[]>(() => {
    if (sortOptions && sortOptions.length > 0) return sortOptions;
    const opts: DataTableSortOption[] = [];
    columns.forEach((c) => {
      if (c.sortable && c.sortValue) {
        opts.push({ id: `${c.key}:asc`, label: `${c.header} (A–Z / Low)`, key: c.key, dir: 'asc' });
        opts.push({ id: `${c.key}:desc`, label: `${c.header} (Z–A / High)`, key: c.key, dir: 'desc' });
      }
    });
    return opts;
  }, [sortOptions, columns]);

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col || !col.sortValue) return data;
    const getter = col.sortValue;
    return [...data].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [data, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sortedData.slice((safePage - 1) * pageSize, safePage * pageSize);

  const hasSelectionColumn = Boolean(enableSelection ?? bulkActions.length > 0);
  const pageRowIds = pageRows.map((r) => r.id);
  const allPageSelected =
    pageRowIds.length > 0 && pageRowIds.every((id) => selectedIds.includes(id));

  const toggleAllPage = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageRowIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageRowIds])));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleSaveViewClick = () => {
    if (!onSaveCustomView) return;
    const name = window.prompt('Save current view as:');
    if (name && name.trim()) onSaveCustomView(name.trim());
  };

  const allChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (searchValue && searchValue.trim() && onSearchChange) {
      chips.push({
        id: '__search__',
        label: `Search: "${searchValue.trim()}"`,
        onRemove: () => {
          onSearchChange('');
          setPage(1);
        },
      });
    }
    return [...chips, ...activeFilterChips];
  }, [searchValue, onSearchChange, activeFilterChips]);

  const activeSortId = sortKey ? `${sortKey}:${sortDir}` : '';
  const cellPy = density === 'compact' ? 'py-1.5' : 'py-3';

  return (
    <>
      <div className="rounded-[24px] border border-line bg-surface overflow-hidden shadow-card">
        {/* Optional Legacy Saved Views Bar (kept for backward compatibility) */}
        {savedViews && savedViews.length > 0 && (
          <div className="px-3 sm:px-4 pt-2.5 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-surface-tint">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
              {savedViews.map((v) => {
                const active = activeViewId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      onSelectView?.(v.id);
                      setPage(1);
                      setSelectedIds([]);
                    }}
                    className={cn(
                      'px-3.5 py-2.5 lg:py-2 min-h-[44px] lg:min-h-0 text-xs font-medium rounded-t-[14px] border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                      active
                        ? 'border-forest text-forest dark:border-sage dark:text-ink bg-surface'
                        : 'border-transparent text-muted-text hover:text-ink'
                    )}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
            {onSaveCustomView && (
              <button
                type="button"
                onClick={handleSaveViewClick}
                className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 text-[11px] font-medium text-forest dark:text-sage hover:underline px-2 pb-1.5 cursor-pointer shrink-0"
              >
                <Bookmark className="h-3 w-3" />
                <span>Save view</span>
              </button>
            )}
          </div>
        )}

        {/* Unified Toolbar inside Card */}
        <div className="p-3 sm:p-4 border-b border-line space-y-2.5 bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Left: Search + Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 w-full lg:w-auto">
              {onSearchChange && (
                <div className="relative w-full sm:w-64 shrink-0">
                  <Search className="h-3.5 w-3.5 text-muted-text absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={searchValue ?? ''}
                    onChange={(e) => {
                      onSearchChange(e.target.value);
                      setPage(1);
                    }}
                    placeholder={searchPlaceholder}
                    className="ps-8 pe-7 h-10 lg:h-9 text-xs bg-surface-tint rounded-[12px]"
                  />
                  {searchValue && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        onSearchChange('');
                        setPage(1);
                      }}
                      className="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-muted-text hover:text-ink cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
              {filtersSlot}
            </div>

            {/* Right: Sort + Column Visibility + Density Toggle + Export */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {computedSortOptions.length > 0 && (
                <div className="relative inline-flex items-center">
                  <ArrowUpDown className="h-3.5 w-3.5 text-muted-text absolute start-2.5 pointer-events-none" />
                  <select
                    aria-label="Sort rows"
                    value={activeSortId}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        setSortKey(null);
                        return;
                      }
                      const match = computedSortOptions.find((o) => o.id === val);
                      if (match) {
                        setSortKey(match.key);
                        setSortDir(match.dir);
                      }
                    }}
                    className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint ps-8 pe-3 text-xs text-ink cursor-pointer focus:outline-none focus:ring-2 focus:ring-forest/30"
                  >
                    <option value="">Sort: Default</option>
                    {computedSortOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {showColumnVisibility && columns.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-10 lg:h-9 rounded-[12px] text-xs gap-1.5 px-3"
                    >
                      <Columns3 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Columns</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52 p-1.5">
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-text">
                      Toggle Columns
                    </p>
                    {columns.map((col) => {
                      const visible = !hiddenCols[col.key];
                      return (
                        <DropdownMenuItem
                          key={col.key}
                          onSelect={(e) => {
                            e.preventDefault();
                            setHiddenCols((prev) => ({ ...prev, [col.key]: visible }));
                          }}
                          className="rounded-[10px] px-2.5 py-1.5 text-xs justify-between cursor-pointer"
                        >
                          <span className="truncate">{col.header}</span>
                          {visible && <Check className="h-3.5 w-3.5 text-forest dark:text-sage shrink-0" />}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {showDensityToggle && (
                <div
                  role="group"
                  aria-label="Row density"
                  className="inline-flex items-center p-0.5 rounded-[12px] border border-line bg-surface-tint"
                >
                  <button
                    type="button"
                    title="Comfortable row density"
                    aria-label="Comfortable row density"
                    onClick={() => setDensity('comfortable')}
                    className={cn(
                      'h-9 w-9 lg:h-8 lg:w-8 rounded-[10px] flex items-center justify-center transition-colors cursor-pointer',
                      density === 'comfortable'
                        ? 'bg-surface text-ink shadow-card'
                        : 'text-muted-text hover:text-ink'
                    )}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Compact row density"
                    aria-label="Compact row density"
                    onClick={() => setDensity('compact')}
                    className={cn(
                      'h-9 w-9 lg:h-8 lg:w-8 rounded-[10px] flex items-center justify-center transition-colors cursor-pointer',
                      density === 'compact'
                        ? 'bg-surface text-ink shadow-card'
                        : 'text-muted-text hover:text-ink'
                    )}
                  >
                    <AlignJustify className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {(exportFilename || onExportOverride) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (onExportOverride) {
                      onExportOverride();
                      return;
                    }
                    if (!exportFilename) return;
                    const rowsToExport =
                      selectedIds.length > 0
                        ? sortedData.filter((r) => selectedIds.includes(r.id))
                        : sortedData;
                    exportRowsToCsv(rowsToExport, columns, exportFilename);
                  }}
                  className="h-10 lg:h-9 rounded-[12px] text-xs gap-1.5 px-3"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {selectedIds.length > 0 ? `Export (${selectedIds.length})` : 'Export'}
                  </span>
                </Button>
              )}
            </div>
          </div>

          {/* Active Filter Chips Row */}
          {allChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs">
              <span className="text-[11px] text-muted-text me-1">Active filters:</span>
              {allChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest-soft text-forest dark:bg-forest/25 dark:text-sage border border-forest/15 text-[11px] font-medium hover:opacity-85 transition-opacity cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3 shrink-0" />
                </button>
              ))}
              {onClearAllFilters && (
                <button
                  type="button"
                  onClick={() => {
                    onClearAllFilters();
                    setPage(1);
                  }}
                  className="px-2 py-1 text-[11px] font-medium text-muted-text hover:text-ink underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
          )}
        </div>

        {/* Custom Body Slot (e.g. Two-Pane Support Inbox) OR Standard Sticky Table */}
        {customBody ? (
          customBody
        ) : (
          <>
            <div className="overflow-x-auto max-h-[640px]">
              <table className="w-full text-xs text-start border-collapse">
                <thead className="sticky top-0 z-10 bg-cream border-b border-line text-muted-text">
                  <tr>
                    {hasSelectionColumn && (
                      <th className="w-10 px-3 py-2.5 text-start">
                        <input
                          type="checkbox"
                          aria-label="Select all rows on page"
                          checked={allPageSelected}
                          onChange={toggleAllPage}
                          className="h-4 w-4 accent-[var(--token-forest)] cursor-pointer rounded"
                        />
                      </th>
                    )}
                    {visibleColumns.map((col) => (
                      <th
                        key={col.key}
                        className={cn(
                          'px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap select-none',
                          col.align === 'right' ? 'text-end' : 'text-start',
                          col.widthClass
                        )}
                      >
                        {col.sortable && col.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.key)}
                            className={cn(
                              'inline-flex items-center gap-1 min-h-[36px] lg:min-h-0 hover:text-ink cursor-pointer uppercase tracking-[0.06em]',
                              col.align === 'right' && 'flex-row-reverse'
                            )}
                          >
                            <span>{col.header}</span>
                            {sortKey === col.key ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="h-3 w-3 text-forest dark:text-sage" />
                              ) : (
                                <ArrowDown className="h-3 w-3 text-forest dark:text-sage" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-45" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    ))}
                    {rowActions && (
                      <th className="w-11 px-2 py-2.5 text-end">
                        <span className="sr-only">Actions</span>
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-line">
                  {loading ? (
                    Array.from({ length: 6 }).map((_, idx) => (
                      <tr key={idx}>
                        {hasSelectionColumn && (
                          <td className={cn('px-3', cellPy)}>
                            <Skeleton className="h-4 w-4 rounded" />
                          </td>
                        )}
                        {visibleColumns.map((col) => (
                          <td key={col.key} className={cn('px-3', cellPy)}>
                            <Skeleton className="h-4 w-full max-w-[160px]" />
                          </td>
                        ))}
                        {rowActions && (
                          <td className={cn('px-2', cellPy)}>
                            <Skeleton className="h-6 w-6 rounded-full ms-auto" />
                          </td>
                        )}
                      </tr>
                    ))
                  ) : pageRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={
                          visibleColumns.length +
                          (hasSelectionColumn ? 1 : 0) +
                          (rowActions ? 1 : 0)
                        }
                        className="px-6 py-14 text-center"
                      >
                        <div className="max-w-sm mx-auto space-y-2.5">
                          <div className="w-11 h-11 rounded-full bg-surface-tint border border-line text-muted-text flex items-center justify-center mx-auto">
                            <Inbox className="h-5 w-5" />
                          </div>
                          <p className="font-display text-2xl font-medium text-ink">
                            {emptyTitle}
                          </p>
                          <p className="text-xs text-muted-text leading-relaxed">
                            {emptyDescription}
                          </p>
                          {emptyAction && <div className="pt-1.5">{emptyAction}</div>}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((row) => {
                      const isSelected = selectedIds.includes(row.id);
                      const actions = rowActions ? rowActions(row) : [];
                      return (
                        <tr
                          key={row.id}
                          onClick={() => onRowClick?.(row)}
                          className={cn(
                            'group transition-colors hover:bg-surface-tint/85',
                            isSelected && 'bg-forest-soft/55 dark:bg-forest/20',
                            onRowClick && 'cursor-pointer'
                          )}
                        >
                          {hasSelectionColumn && (
                            <td
                              className={cn('px-3', cellPy)}
                              onClick={(e) => {
                                e.stopPropagation();
                              }}
                            >
                              <input
                                type="checkbox"
                                aria-label={`Select row ${row.id}`}
                                checked={isSelected}
                                onChange={() => toggleRow(row.id)}
                                className="h-4 w-4 accent-[var(--token-forest)] cursor-pointer rounded"
                              />
                            </td>
                          )}
                          {visibleColumns.map((col) => (
                            <td
                              key={col.key}
                              className={cn(
                                'px-3 text-ink align-middle',
                                cellPy,
                                col.align === 'right' ? 'text-end tabular-nums' : 'text-start'
                              )}
                            >
                              {col.render(row)}
                            </td>
                          ))}
                          {rowActions && (
                            <td
                              className={cn('px-2 text-end align-middle', cellPy)}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    aria-label={`Row actions for ${row.id}`}
                                    className="inline-flex h-9 w-9 lg:h-8 lg:w-8 items-center justify-center rounded-full text-muted-text hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48 p-1.5">
                                  {actions.map((act) => (
                                    <React.Fragment key={act.id}>
                                      {act.dividerBefore && <DropdownMenuSeparator />}
                                      <DropdownMenuItem
                                        disabled={act.disabled}
                                        onClick={act.onClick}
                                        className={cn(
                                          'rounded-[10px] px-2.5 py-2 text-xs gap-2 cursor-pointer',
                                          act.destructive && 'text-error focus:text-error'
                                        )}
                                      >
                                        {act.icon}
                                        <span>{act.label}</span>
                                      </DropdownMenuItem>
                                    </React.Fragment>
                                  ))}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-3 sm:px-4 py-2.5 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs text-muted-text bg-surface">
              <div className="flex items-center gap-2.5 tabular-nums">
                <span>
                  Showing {sortedData.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, sortedData.length)} of {sortedData.length}
                </span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-9 lg:h-8 rounded-[10px] border border-line bg-surface-tint px-2.5 text-xs text-ink cursor-pointer"
                >
                  {[10, 25, 50].map((size) => (
                    <option key={size} value={size}>
                      {size} / page
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 tabular-nums">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-9 w-9 lg:h-8 lg:w-8 rounded-[10px]"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2">
                  Page {safePage} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-9 w-9 lg:h-8 lg:w-8 rounded-[10px]"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Floating Slide-Up Bulk Action Bar */}
      {selectedIds.length > 0 && bulkActions.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="no-print fixed bottom-5 inset-x-3 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 z-40 animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          <div className="bg-forest text-white shadow-floating border border-white/15 rounded-[20px] sm:rounded-full px-4 py-2.5 flex flex-wrap items-center justify-between sm:justify-center gap-2.5 text-xs">
            <div className="flex items-center gap-2.5 pe-2 border-e border-white/20">
              <span className="font-semibold tabular-nums whitespace-nowrap">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-white/80 hover:text-white underline cursor-pointer whitespace-nowrap"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {bulkActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    act.onClick(selectedIds);
                    setSelectedIds([]);
                  }}
                  className={cn(
                    'px-3 py-1.5 min-h-[36px] sm:min-h-0 rounded-full font-medium cursor-pointer transition-colors whitespace-nowrap',
                    act.destructive
                      ? 'bg-error hover:opacity-90 text-white'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  )}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export { Plus };
