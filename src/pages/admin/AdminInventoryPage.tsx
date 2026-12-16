import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  History,
  Minus,
  PackagePlus,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  adjustVariantStock,
  getAdminProducts,
  getStockHistoryLogs,
} from '@/src/api/admin/productsApi';
import {
  AdminListTemplate,
  AdminThumb,
  SoftPill,
} from '@/src/components/admin/AdminListTemplate';
import {
  DataTableBulkAction,
  DataTableColumn,
  DataTableFilterChip,
  DataTableRowAction,
  DataTableSortOption,
  exportRowsToCsv,
} from '@/src/components/admin/DataTable';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { cn } from '@/src/lib/utils';
import { AdminProduct, StockAdjustmentLog } from '@/src/types/admin';

interface InventoryRow {
  id: string;
  productId: string;
  productTitle: string;
  variantId: string;
  variantLabel: string;
  sku: string;
  category: string;
  stock: number;
  threshold: number;
  imageUrl: string;
}

const ADJUST_REASONS = [
  'Restock received',
  'Cycle count correction',
  'Damaged / defective',
  'Order fulfillment',
  'Returned to stock',
];

const SORT_OPTIONS: DataTableSortOption[] = [
  { id: 'stock-asc', label: 'Lowest stock first', key: 'stock', dir: 'asc' },
  { id: 'stock-desc', label: 'Highest stock first', key: 'stock', dir: 'desc' },
  { id: 'product-asc', label: 'Product (A–Z)', key: 'product', dir: 'asc' },
  { id: 'sku-asc', label: 'SKU (A–Z)', key: 'sku', dir: 'asc' },
];

export function AdminInventoryPage() {
  const { adminUser } = useAdminAuth();
  const actor = adminUser?.name || 'Admin';

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [logs, setLogs] = useState<StockAdjustmentLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'stock' | 'history'>('stock');
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowLevelFilter, setLowLevelFilter] = useState('all');

  // Inline editable stock numbers per variant row id
  const [draftStock, setDraftStock] = useState<Record<string, number>>({});

  // Quick-view drawer & modal adjust
  const [quickViewRow, setQuickViewRow] = useState<InventoryRow | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<InventoryRow | null>(null);
  const [delta, setDelta] = useState(10);
  const [reason, setReason] = useState(ADJUST_REASONS[0]);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, history] = await Promise.all([getAdminProducts(), getStockHistoryLogs()]);
      setProducts(prods);
      setLogs(history);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows: InventoryRow[] = useMemo(() => {
    const list: InventoryRow[] = [];
    for (const p of products) {
      for (const v of p.variants) {
        list.push({
          id: `${p.id}::${v.id}`,
          productId: p.id,
          productTitle: p.title,
          variantId: v.id,
          variantLabel: v.title,
          sku: v.sku,
          category: p.category,
          stock: v.stock,
          threshold: p.lowStockThreshold,
          imageUrl: p.images[0]?.url || '',
        });
      }
    }
    return list;
  }, [products]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      healthy: rows.filter((r) => r.stock > r.threshold).length,
      low: rows.filter((r) => r.stock > 0 && r.stock <= r.threshold).length,
      out: rows.filter((r) => r.stock === 0).length,
    }),
    [rows]
  );

  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category))).sort(),
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusTab === 'healthy' && r.stock <= r.threshold) return false;
      if (statusTab === 'low' && (r.stock === 0 || r.stock > r.threshold)) return false;
      if (statusTab === 'out' && r.stock > 0) return false;

      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (lowLevelFilter === 'below-threshold' && r.stock > r.threshold) return false;
      if (lowLevelFilter === 'critical' && (r.stock === 0 || r.stock > 5)) return false;
      if (lowLevelFilter === 'zero' && r.stock > 0) return false;

      if (q) {
        const hay = `${r.productTitle} ${r.variantLabel} ${r.sku} ${r.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, statusTab, categoryFilter, lowLevelFilter]);

  const activeFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (categoryFilter !== 'all') {
      chips.push({
        id: 'cat',
        label: `Category: ${categoryFilter.replace('-', ' & ')}`,
        onRemove: () => setCategoryFilter('all'),
      });
    }
    if (lowLevelFilter !== 'all') {
      const label =
        lowLevelFilter === 'critical'
          ? 'Critical (1–5 units)'
          : lowLevelFilter === 'zero'
            ? 'Zero stock'
            : 'Low or out of stock';
      chips.push({
        id: 'lowLevel',
        label: `Stock level: ${label}`,
        onRemove: () => setLowLevelFilter('all'),
      });
    }
    return chips;
  }, [categoryFilter, lowLevelFilter]);

  const resetAllFilters = () => {
    setSearch('');
    setStatusTab('all');
    setCategoryFilter('all');
    setLowLevelFilter('all');
  };

  const commitInlineStock = async (
    row: InventoryRow,
    targetQuantity: number,
    adjReason = 'Cycle count correction'
  ) => {
    const clamped = Math.max(0, Math.round(targetQuantity));
    const diff = clamped - row.stock;
    setDraftStock((prev) => {
      const copy = { ...prev };
      delete copy[row.id];
      return copy;
    });
    if (diff === 0) return;

    const res = await adjustVariantStock({
      productId: row.productId,
      variantId: row.variantId,
      delta: diff,
      reason: adjReason,
      actor,
    });
    setProducts(res.products);
    setLogs(res.logs);
    if (quickViewRow?.id === row.id) {
      setQuickViewRow({ ...row, stock: clamped });
    }
    toast.success(`${row.sku} updated to ${clamped} units (${diff >= 0 ? `+${diff}` : diff})`);
  };

  const handleBulkRestock = async (ids: string[], addAmount = 10) => {
    let latestProducts = products;
    let latestLogs = logs;
    for (const id of ids) {
      const target = rows.find((r) => r.id === id);
      if (!target) continue;
      const res = await adjustVariantStock({
        productId: target.productId,
        variantId: target.variantId,
        delta: addAmount,
        reason: 'Restock received',
        actor,
      });
      latestProducts = res.products;
      latestLogs = res.logs;
    }
    setProducts(latestProducts);
    setLogs(latestLogs);
    toast.success(`Added +${addAmount} units across ${ids.length} variant(s)`);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const res = await adjustVariantStock({
      productId: adjustTarget.productId,
      variantId: adjustTarget.variantId,
      delta,
      reason,
      note: note.trim() || undefined,
      actor,
    });
    setProducts(res.products);
    setLogs(res.logs);
    if (quickViewRow?.id === adjustTarget.id) {
      setQuickViewRow({
        ...adjustTarget,
        stock: Math.max(0, adjustTarget.stock + delta),
      });
    }
    toast.success(
      `Adjusted ${adjustTarget.sku} by ${delta >= 0 ? `+${delta}` : delta} (${reason})`
    );
    setAdjustTarget(null);
    setNote('');
  };

  const columns: DataTableColumn<InventoryRow>[] = [
    {
      key: 'product',
      header: 'Product & Variant',
      sortable: true,
      sortValue: (r) => r.productTitle,
      csvValue: (r) => `${r.productTitle} (${r.variantLabel})`,
      render: (r) => (
        <div className="flex items-center gap-3 min-w-[210px]">
          <AdminThumb src={r.imageUrl} alt={r.productTitle} />
          <div className="min-w-0">
            <p className="font-semibold text-ink truncate">{r.productTitle}</p>
            <p className="text-[11px] text-muted-text truncate">{r.variantLabel}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'sku',
      header: 'SKU',
      sortable: true,
      sortValue: (r) => r.sku,
      csvValue: (r) => r.sku,
      render: (r) => <span className="font-mono text-[11px] text-ink">{r.sku}</span>,
    },
    {
      key: 'category',
      header: 'Category',
      csvValue: (r) => r.category,
      render: (r) => (
        <SoftPill tone="neutral" className="capitalize">
          {r.category.replace('-', ' & ')}
        </SoftPill>
      ),
    },
    {
      key: 'stockBar',
      header: 'Variant Level',
      sortable: true,
      sortValue: (r) => r.stock,
      render: (r) => {
        const cap = Math.max(20, r.threshold * 4);
        const pct = Math.min(100, Math.round((r.stock / cap) * 100));
        const toneColor =
          r.stock === 0 ? 'bg-error' : r.stock <= r.threshold ? 'bg-warning' : 'bg-forest dark:bg-sage';
        return (
          <div className="w-32 space-y-1">
            <div className="flex items-center justify-between text-[10px] text-muted-text tabular-nums">
              <span>{r.stock} avail</span>
              <span>Min {r.threshold}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-surface-subtle overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all duration-300', toneColor)}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'stock',
      header: 'Inline Stock',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.stock,
      csvValue: (r) => r.stock,
      render: (r) => {
        const currentVal = draftStock[r.id] ?? r.stock;
        const isDirty = draftStock[r.id] !== undefined && draftStock[r.id] !== r.stock;
        return (
          <div
            className="inline-flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label={`Decrease stock for ${r.sku}`}
              onClick={() => void commitInlineStock(r, r.stock - 1)}
              className="h-7 w-7 rounded-full border border-line bg-surface-tint hover:bg-surface-subtle inline-flex items-center justify-center text-ink cursor-pointer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <input
              type="number"
              min={0}
              aria-label={`Stock count for ${r.sku}`}
              value={currentVal}
              onChange={(e) =>
                setDraftStock((prev) => ({
                  ...prev,
                  [rowKey(r)]: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void commitInlineStock(r, currentVal);
                }
              }}
              className="w-14 h-7 rounded-[10px] border border-line bg-surface text-center text-xs font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-forest/30"
            />
            <button
              type="button"
              aria-label={`Increase stock for ${r.sku}`}
              onClick={() => void commitInlineStock(r, r.stock + 1)}
              className="h-7 w-7 rounded-full border border-line bg-surface-tint hover:bg-surface-subtle inline-flex items-center justify-center text-ink cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
            {isDirty && (
              <button
                type="button"
                aria-label={`Save stock for ${r.sku}`}
                onClick={() => void commitInlineStock(r, currentVal)}
                className="h-7 w-7 rounded-full bg-forest text-white inline-flex items-center justify-center cursor-pointer hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      csvValue: (r) => (r.stock === 0 ? 'Out of stock' : r.stock <= r.threshold ? 'Low stock' : 'Healthy'),
      render: (r) => (
        <SoftPill
          tone={
            r.stock === 0
              ? 'error'
              : r.stock <= r.threshold
                ? 'warning'
                : 'success'
          }
        >
          {r.stock === 0 ? 'Out of stock' : r.stock <= r.threshold ? 'Low stock' : 'Healthy'}
        </SoftPill>
      ),
    },
  ];

  const logColumns: DataTableColumn<StockAdjustmentLog>[] = [
    {
      key: 'date',
      header: 'Timestamp',
      sortable: true,
      sortValue: (l) => l.createdAt,
      csvValue: (l) => l.createdAt,
      render: (l) => <span className="font-mono text-[11px] text-muted-text">{l.createdAt}</span>,
    },
    {
      key: 'item',
      header: 'Product & SKU',
      csvValue: (l) => `${l.productTitle} (${l.variantLabel})`,
      render: (l) => (
        <div>
          <p className="font-semibold text-ink">
            {l.productTitle}{' '}
            <span className="font-normal text-muted-text">({l.variantLabel})</span>
          </p>
          <p className="font-mono text-[10px] text-muted-text">{l.sku}</p>
        </div>
      ),
    },
    {
      key: 'delta',
      header: 'Change',
      align: 'right',
      sortable: true,
      sortValue: (l) => l.delta,
      csvValue: (l) => `${l.delta} (${l.previousStock} -> ${l.newStock})`,
      render: (l) => (
        <span className={cn('font-semibold tabular-nums', l.delta >= 0 ? 'text-success' : 'text-error')}>
          {l.delta >= 0 ? `+${l.delta}` : l.delta} ({l.previousStock} → {l.newStock})
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason & Note',
      csvValue: (l) => `${l.reason} ${l.note || ''}`,
      render: (l) => (
        <div>
          <p className="font-medium text-ink">{l.reason}</p>
          {l.note && <p className="text-[11px] text-muted-text">{l.note}</p>}
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      csvValue: (l) => l.actor,
      render: (l) => <span className="text-ink">{l.actor}</span>,
    },
  ];

  const rowActions = (r: InventoryRow): DataTableRowAction[] => [
    {
      id: 'adjust',
      label: 'Adjust with reason...',
      icon: <SlidersHorizontal className="h-3.5 w-3.5" />,
      onClick: () => {
        setAdjustTarget(r);
        setDelta(10);
        setReason(ADJUST_REASONS[0]);
      },
    },
    {
      id: 'restock-10',
      label: 'Quick restock (+10)',
      icon: <PackagePlus className="h-3.5 w-3.5" />,
      onClick: () => void commitInlineStock(r, r.stock + 10, 'Restock received'),
    },
  ];

  const bulkActions: DataTableBulkAction[] = [
    {
      id: 'restock-10',
      label: 'Restock +10 units',
      onClick: (ids) => void handleBulkRestock(ids, 10),
    },
    {
      id: 'restock-25',
      label: 'Restock +25 units',
      onClick: (ids) => void handleBulkRestock(ids, 25),
    },
  ];

  if (viewMode === 'history') {
    return (
      <AdminListTemplate
        title="Inventory Stock History"
        description="Complete SKU adjustment ledger tracking restocks, cycle counts, and fulfillment deductions."
        secondaryActions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportRowsToCsv(logs, logColumns, 'lumora-stock-history.csv')}
          >
            Export CSV
          </Button>
        }
        primaryAction={
          <Button type="button" size="sm" onClick={() => setViewMode('stock')}>
            Back to Variant Stock ({rows.length})
          </Button>
        }
        data={logs}
        columns={logColumns}
        loading={loading}
        enableSelection={false}
        exportFilename="lumora-stock-history.csv"
      />
    );
  }

  return (
    <>
      <AdminListTemplate
        title="Inventory"
        description="Per-variant SKU counts, visual stock bars, inline editing, and low-stock monitoring."
        secondaryActions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViewMode('history')}
              className="gap-1.5"
            >
              <History className="h-3.5 w-3.5" />
              <span>Stock History ({logs.length})</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exportRowsToCsv(filteredRows, columns, 'lumora-inventory.csv')}
            >
              Export
            </Button>
          </>
        }
        primaryAction={
          <Button
            type="button"
            size="sm"
            onClick={() => {
              const target = filteredRows.find((r) => r.stock <= r.threshold) || filteredRows[0];
              if (target) {
                setAdjustTarget(target);
                setDelta(15);
                setReason(ADJUST_REASONS[0]);
              }
            }}
            className="gap-1.5"
          >
            <PackagePlus className="h-3.5 w-3.5" />
            <span>Log adjustment</span>
          </Button>
        }
        statusTabs={[
          { id: 'all', label: 'All SKUs', count: counts.all },
          { id: 'healthy', label: 'Healthy', count: counts.healthy },
          { id: 'low', label: 'Low Stock', count: counts.low },
          { id: 'out', label: 'Out of Stock', count: counts.out },
        ]}
        activeStatusTab={statusTab}
        onStatusTabChange={setStatusTab}
        data={filteredRows}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search product, variant, SKU..."
        filtersSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by low stock level"
              value={lowLevelFilter}
              onChange={(e) => setLowLevelFilter(e.target.value)}
              className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
            >
              <option value="all">All Stock Levels</option>
              <option value="below-threshold">Low &amp; Out of Stock</option>
              <option value="critical">Critical (1–5 left)</option>
              <option value="zero">Zero Stock Only</option>
            </select>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink capitalize cursor-pointer"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat} className="capitalize">
                  {cat.replace('-', ' & ')}
                </option>
              ))}
            </select>
          </div>
        }
        activeFilterChips={activeFilterChips}
        onClearAllFilters={resetAllFilters}
        sortOptions={SORT_OPTIONS}
        bulkActions={bulkActions}
        rowActions={rowActions}
        exportFilename="lumora-inventory.csv"
        emptyTitle="No variants match your filters"
        emptyDescription="Clear your active filters or adjust the stock view to inspect all SKUs."
        emptyAction={
          <Button type="button" size="sm" variant="outline" onClick={resetAllFilters}>
            Clear filters
          </Button>
        }
        onRowClick={(r) => setQuickViewRow(r)}
        quickView={{
          row: quickViewRow,
          onClose: () => setQuickViewRow(null),
          title: (r) => r.productTitle,
          subtitle: (r) => `${r.variantLabel} · SKU ${r.sku}`,
          badge: (r) => (
            <SoftPill
              tone={r.stock === 0 ? 'error' : r.stock <= r.threshold ? 'warning' : 'success'}
            >
              {r.stock === 0 ? 'Out of stock' : r.stock <= r.threshold ? 'Low stock' : 'Healthy'}
            </SoftPill>
          ),
          fullPageTo: (r) => `/admin/products/${r.productId}`,
          fullPageLabel: 'Open product page',
          renderSummary: (r) => {
            const skuLogs = logs.filter((l) => l.sku === r.sku).slice(0, 5);
            const cap = Math.max(20, r.threshold * 4);
            const pct = Math.min(100, Math.round((r.stock / cap) * 100));
            return (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface-tint p-3">
                  <AdminThumb src={r.imageUrl} alt={r.productTitle} className="w-12 h-12" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{r.variantLabel}</p>
                    <p className="text-[11px] text-muted-text capitalize">
                      {r.category.replace('-', ' & ')} · Safety threshold {r.threshold} units
                    </p>
                  </div>
                </div>

                <div className="rounded-[14px] border border-line p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-text">Available Units</span>
                    <span className="text-lg font-semibold text-ink tabular-nums">{r.stock}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full',
                        r.stock === 0 ? 'bg-error' : r.stock <= r.threshold ? 'bg-warning' : 'bg-forest'
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[5, 10, 25].map((amt) => (
                      <Button
                        key={amt}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void commitInlineStock(r, r.stock + amt, 'Restock received')
                        }
                        className="h-9 lg:h-8 text-[11px]"
                      >
                        +{amt} units
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="eyebrow text-[10px] text-muted-text">Recent SKU Ledger</p>
                  {skuLogs.length === 0 ? (
                    <p className="text-muted-text">No adjustments logged yet for {r.sku}.</p>
                  ) : (
                    <div className="space-y-2">
                      {skuLogs.map((l) => (
                        <div key={l.id} className="rounded-[12px] border border-line p-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-ink">{l.reason}</span>
                            <span
                              className={cn(
                                'font-semibold tabular-nums',
                                l.delta >= 0 ? 'text-success' : 'text-error'
                              )}
                            >
                              {l.delta >= 0 ? `+${l.delta}` : l.delta} ({l.previousStock} → {l.newStock})
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-text mt-0.5">
                            {l.actor} · {l.createdAt}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          },
          renderActions: (r) => (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setAdjustTarget(r);
                setDelta(10);
                setReason(ADJUST_REASONS[0]);
              }}
              className="gap-1.5"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Adjust with reason</span>
            </Button>
          ),
        }}
      />

      {/* Adjust Stock Modal */}
      <Dialog open={Boolean(adjustTarget)} onOpenChange={() => setAdjustTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Adjust Stock</DialogTitle>
          </DialogHeader>
          {adjustTarget && (
            <form onSubmit={handleAdjustSubmit} className="space-y-4 text-xs">
              <div className="rounded-[14px] bg-cream border border-line p-3">
                <p className="font-semibold text-ink">
                  {adjustTarget.productTitle} — {adjustTarget.variantLabel}
                </p>
                <p className="text-muted-text font-mono mt-0.5">
                  SKU: {adjustTarget.sku} · Current stock: {adjustTarget.stock}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-ink">Adjust Quantity (+/-)</label>
                  <Input
                    type="number"
                    value={delta}
                    onChange={(e) => setDelta(Number(e.target.value))}
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-ink">New Total</label>
                  <div className="h-11 lg:h-10 rounded-[14px] border border-line px-3 flex items-center font-semibold tabular-nums text-ink">
                    {Math.max(0, adjustTarget.stock + delta)} units
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-ink">Reason</label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full h-11 lg:h-10 rounded-[14px] border border-line bg-surface px-3 text-ink"
                >
                  {ADJUST_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-ink">Reference Note (optional)</label>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="PO number or warehouse bin..."
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit">Save adjustment</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function rowKey(r: InventoryRow) {
  return r.id;
}
