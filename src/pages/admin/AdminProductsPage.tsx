import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  bulkUpdateAdminProducts,
  duplicateAdminProduct,
  getAdminProducts,
  importProductsFromCsvRows,
  restoreAdminProductsSnapshot,
  saveAdminProduct,
} from '@/src/api/admin/productsApi';
import {
  AdminListTemplate,
  AdminThumb,
  SoftPill,
  ToggleSwitch,
} from '@/src/components/admin/AdminListTemplate';
import { ConfirmDialog, showUndoToast } from '@/src/components/admin/ConfirmDialog';
import {
  DataTableBulkAction,
  DataTableColumn,
  DataTableFilterChip,
  DataTableRowAction,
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
import { cn } from '@/src/lib/utils';
import { CategorySlug } from '@/src/types';
import { AdminProduct, AdminProductStatus } from '@/src/types/admin';

const SAMPLE_CSV = `title,sku,category,subCategory,brand,price,stock,status
Linen Market Tote,LUM-8801,accessories,Tote Bags,Atelier Verve,64,22,active
Botanical Hand Cream,LUM-8802,beauty,Hand Care,Aura Botanicals,28,40,active
Broken Row Item,LUM-8803,unknown_cat,General,Studio,-12,5,draft`;

interface ParsedCsvRow {
  rowNum: number;
  raw: Record<string, string>;
  valid: boolean;
  errors: string[];
  mapped?: Partial<AdminProduct>;
}

const VALID_CATEGORIES: CategorySlug[] = [
  'women',
  'men',
  'home-living',
  'beauty',
  'accessories',
];

export function AdminProductsPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<string>('all');

  const [quickViewProduct, setQuickViewProduct] = useState<AdminProduct | null>(null);

  // Bulk modals
  const [deleteTargetIds, setDeleteTargetIds] = useState<string[] | null>(null);
  const [categoryModalIds, setCategoryModalIds] = useState<string[] | null>(null);
  const [bulkCategory, setBulkCategory] = useState<CategorySlug>('women');
  const [tagModalIds, setTagModalIds] = useState<string[] | null>(null);
  const [bulkTag, setBulkTag] = useState('');

  // CSV Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [parsedCsv, setParsedCsv] = useState<ParsedCsvRow[] | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getAdminProducts();
      setProducts(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const counts = useMemo(() => {
    return {
      all: products.length,
      active: products.filter((p) => p.status === 'active').length,
      draft: products.filter((p) => p.status === 'draft').length,
      archived: products.filter((p) => p.status === 'archived').length,
      low: products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length,
      out: products.filter((p) => p.stock === 0).length,
    };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (statusTab === 'active' && p.status !== 'active') return false;
      if (statusTab === 'draft' && p.status !== 'draft') return false;
      if (statusTab === 'archived' && p.status !== 'archived') return false;
      if (statusTab === 'low' && (p.stock === 0 || p.stock > p.lowStockThreshold)) return false;
      if (statusTab === 'out' && p.stock > 0) return false;

      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (stockFilter === 'in' && p.stock <= p.lowStockThreshold) return false;
      if (stockFilter === 'low' && (p.stock === 0 || p.stock > p.lowStockThreshold)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;

      if (q) {
        const hay = `${p.title} ${p.sku} ${p.brand} ${p.category} ${p.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, statusTab, categoryFilter, stockFilter]);

  const activeFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (categoryFilter !== 'all') {
      chips.push({
        id: 'cat',
        label: `Category: ${categoryFilter.replace('-', ' & ')}`,
        onRemove: () => setCategoryFilter('all'),
      });
    }
    if (stockFilter !== 'all') {
      chips.push({
        id: 'stock',
        label: `Stock: ${stockFilter === 'in' ? 'In stock' : stockFilter === 'low' ? 'Low stock' : 'Out of stock'}`,
        onRemove: () => setStockFilter('all'),
      });
    }
    return chips;
  }, [categoryFilter, stockFilter]);

  const resetAllFilters = () => {
    setSearch('');
    setStatusTab('all');
    setCategoryFilter('all');
    setStockFilter('all');
  };

  const handleTogglePublished = async (product: AdminProduct) => {
    const nextStatus: AdminProductStatus = product.status === 'active' ? 'draft' : 'active';
    const updated = await saveAdminProduct({ ...product, status: nextStatus });
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (quickViewProduct?.id === updated.id) setQuickViewProduct(updated);
    toast.success(`${product.title} is now ${nextStatus === 'active' ? 'published' : 'draft'}`);
  };

  const handleDuplicate = async (product: AdminProduct) => {
    const clone = await duplicateAdminProduct(product.id);
    setProducts((prev) => [clone, ...prev]);
    toast.success(`Duplicated "${product.title}"`);
  };

  const handleBulkStatus = async (ids: string[], status: AdminProductStatus) => {
    const snapshot = [...products];
    const next = await bulkUpdateAdminProducts(ids, { status });
    setProducts(next);
    showUndoToast(`${ids.length} product(s) marked ${status}`, async () => {
      await restoreAdminProductsSnapshot(snapshot);
      setProducts(snapshot);
    });
  };

  const handleConfirmBulkDelete = async () => {
    if (!deleteTargetIds) return;
    const snapshot = [...products];
    const count = deleteTargetIds.length;
    const next = await bulkUpdateAdminProducts(deleteTargetIds, { delete: true });
    setProducts(next);
    if (quickViewProduct && deleteTargetIds.includes(quickViewProduct.id)) {
      setQuickViewProduct(null);
    }
    setDeleteTargetIds(null);
    showUndoToast(`${count} product(s) deleted`, async () => {
      await restoreAdminProductsSnapshot(snapshot);
      setProducts(snapshot);
    });
  };

  const handleApplyBulkCategory = async () => {
    if (!categoryModalIds) return;
    const next = await bulkUpdateAdminProducts(categoryModalIds, { category: bulkCategory });
    setProducts(next);
    setCategoryModalIds(null);
    toast.success(`Updated category for ${categoryModalIds.length} product(s)`);
  };

  const handleApplyBulkTag = async () => {
    if (!tagModalIds || !bulkTag.trim()) return;
    const next = await bulkUpdateAdminProducts(tagModalIds, { addTag: bulkTag.trim() });
    setProducts(next);
    setTagModalIds(null);
    setBulkTag('');
    toast.success(`Added tag to ${tagModalIds.length} product(s)`);
  };

  const parseCsvInput = (text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setParsedCsv([]);
      return;
    }
    const headers = lines[0].split(',').map((h) => h.trim());
    const rows: ParsedCsvRow[] = lines.slice(1).map((line, i) => {
      const cells = line.split(',').map((c) => c.trim());
      const raw: Record<string, string> = {};
      headers.forEach((h, idx) => {
        raw[h] = cells[idx] ?? '';
      });
      const errors: string[] = [];
      if (!raw.title) errors.push('Missing title');
      const price = Number(raw.price);
      if (Number.isNaN(price) || price <= 0) errors.push('Price must be > 0');
      const stock = Number(raw.stock);
      if (Number.isNaN(stock) || stock < 0) errors.push('Stock must be >= 0');
      const cat = (raw.category || 'accessories') as CategorySlug;
      if (!VALID_CATEGORIES.includes(cat)) {
        errors.push(`Unknown category "${raw.category}"`);
      }
      const valid = errors.length === 0;
      return {
        rowNum: i + 2,
        raw,
        valid,
        errors,
        mapped: valid
          ? {
              title: raw.title,
              sku: raw.sku || `IMP-${100 + i}`,
              category: cat,
              subCategory: raw.subCategory || 'General',
              brand: raw.brand || 'Lumora Studio',
              price,
              stock,
              status: (['active', 'draft', 'archived'].includes(raw.status)
                ? raw.status
                : 'draft') as AdminProductStatus,
            }
          : undefined,
      };
    });
    setParsedCsv(rows);
  };

  const handleImportValidRows = async () => {
    if (!parsedCsv) return;
    const validRows = parsedCsv.filter((r) => r.valid && r.mapped).map((r) => r.mapped!);
    if (validRows.length === 0) {
      toast.error('No valid rows to import.');
      return;
    }
    const res = await importProductsFromCsvRows(validRows);
    setProducts(res.items);
    setImportOpen(false);
    setParsedCsv(null);
    setCsvText('');
    toast.success(`Imported ${res.imported} product(s) from CSV`);
  };

  const columns: DataTableColumn<AdminProduct>[] = [
    {
      key: 'title',
      header: 'Product',
      sortable: true,
      sortValue: (p) => p.title,
      csvValue: (p) => `${p.title} (${p.sku})`,
      render: (p) => (
        <div className="flex items-center gap-3 min-w-[210px] max-w-[290px]">
          <AdminThumb src={p.images[0]?.url} alt={p.title} className="w-10 h-12 rounded-[10px]" />
          <div className="min-w-0">
            <p className="font-semibold text-ink truncate">{p.title}</p>
            <p className="text-[11px] font-mono text-muted-text truncate">
              {p.sku} · {p.variants.length} variants
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      sortValue: (p) => p.category,
      csvValue: (p) => p.category,
      render: (p) => (
        <SoftPill tone="neutral" className="capitalize">
          {p.category.replace('-', ' & ')}
        </SoftPill>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      sortable: true,
      sortValue: (p) => p.price,
      csvValue: (p) => p.price.toFixed(2),
      render: (p) => (
        <div>
          <span className="font-semibold text-ink">${p.price.toFixed(2)}</span>
          {p.compareAtPrice && p.compareAtPrice > p.price && (
            <span className="block text-[10px] text-muted-text line-through">
              ${p.compareAtPrice.toFixed(2)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      align: 'right',
      sortable: true,
      sortValue: (p) => p.stock,
      csvValue: (p) => p.stock,
      render: (p) => {
        const dotClass =
          p.stock === 0
            ? 'bg-error'
            : p.stock <= p.lowStockThreshold
              ? 'bg-warning'
              : 'bg-success';
        const stateText =
          p.stock === 0 ? 'Out' : p.stock <= p.lowStockThreshold ? `${p.stock} low` : `${p.stock} in stock`;
        return (
          <span className="inline-flex items-center justify-end gap-1.5 font-medium text-ink">
            <span className={cn('h-2 w-2 rounded-full shrink-0', dotClass)} aria-hidden="true" />
            <span>{stateText}</span>
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (p) => p.status,
      csvValue: (p) => p.status,
      render: (p) => (
        <SoftPill
          tone={p.status === 'active' ? 'success' : p.status === 'draft' ? 'warning' : 'neutral'}
          className="capitalize"
        >
          {p.status}
        </SoftPill>
      ),
    },
    {
      key: 'published',
      header: 'Published',
      align: 'right',
      csvValue: (p) => (p.status === 'active' ? 'Yes' : 'No'),
      render: (p) => (
        <div className="inline-flex justify-end">
          <ToggleSwitch
            checked={p.status === 'active'}
            onChange={() => void handleTogglePublished(p)}
            label={`Toggle published status for ${p.title}`}
          />
        </div>
      ),
    },
  ];

  const bulkActions: DataTableBulkAction[] = [
    {
      id: 'publish',
      label: 'Publish',
      onClick: (ids) => handleBulkStatus(ids, 'active'),
    },
    {
      id: 'unpublish',
      label: 'Move to draft',
      onClick: (ids) => handleBulkStatus(ids, 'draft'),
    },
    {
      id: 'category',
      label: 'Change category',
      onClick: (ids) => setCategoryModalIds(ids),
    },
    {
      id: 'tag',
      label: 'Add tag',
      onClick: (ids) => setTagModalIds(ids),
    },
    {
      id: 'delete',
      label: 'Delete',
      destructive: true,
      onClick: (ids) => setDeleteTargetIds(ids),
    },
  ];

  const rowActions = (p: AdminProduct): DataTableRowAction[] => [
    {
      id: 'quick-view',
      label: 'Quick view',
      icon: <Eye className="h-3.5 w-3.5" />,
      onClick: () => setQuickViewProduct(p),
    },
    {
      id: 'edit',
      label: 'Open full page',
      icon: <Edit3 className="h-3.5 w-3.5" />,
      onClick: () => navigate(`/admin/products/${p.id}`),
    },
    {
      id: 'toggle',
      label: p.status === 'active' ? 'Unpublish (Draft)' : 'Publish product',
      onClick: () => void handleTogglePublished(p),
    },
    {
      id: 'duplicate',
      label: 'Duplicate',
      icon: <Copy className="h-3.5 w-3.5" />,
      onClick: () => void handleDuplicate(p),
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: <Trash2 className="h-3.5 w-3.5" />,
      destructive: true,
      dividerBefore: true,
      onClick: () => setDeleteTargetIds([p.id]),
    },
  ];

  return (
    <>
      <AdminListTemplate<AdminProduct>
        title="Products"
        description="Manage catalog listings, pricing, variants, stock health, and bulk CSV imports."
        primaryAction={
          <Button asChild size="sm" className="gap-1.5 rounded-full">
            <Link to="/admin/products/new">
              <Plus className="h-3.5 w-3.5" />
              <span>Add product</span>
            </Link>
          </Button>
        }
        secondaryActions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(true)}
              className="gap-1.5 rounded-full"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exportRowsToCsv(filtered, columns, 'lumora-products.csv')}
              className="rounded-full hidden sm:inline-flex"
            >
              Export
            </Button>
          </>
        }
        statusTabs={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'active', label: 'Active', count: counts.active },
          { id: 'draft', label: 'Draft', count: counts.draft },
          { id: 'archived', label: 'Archived', count: counts.archived },
          { id: 'low', label: 'Low stock', count: counts.low },
          { id: 'out', label: 'Out of stock', count: counts.out },
        ]}
        activeStatusTab={statusTab}
        onStatusTabChange={setStatusTab}
        data={filtered}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search product, SKU, brand, or tag..."
        filtersSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
            >
              <option value="all">All categories</option>
              <option value="women">Women</option>
              <option value="men">Men</option>
              <option value="accessories">Accessories</option>
              <option value="home-living">Home &amp; Living</option>
              <option value="beauty">Beauty</option>
            </select>
            <select
              aria-label="Filter by stock status"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
            >
              <option value="all">All stock levels</option>
              <option value="in">In stock</option>
              <option value="low">Low stock</option>
              <option value="out">Out of stock</option>
            </select>
          </div>
        }
        activeFilterChips={activeFilterChips}
        onClearAllFilters={resetAllFilters}
        bulkActions={bulkActions}
        rowActions={rowActions}
        exportFilename="lumora-products.csv"
        onRowClick={(p) => setQuickViewProduct(p)}
        emptyTitle="No products found"
        emptyDescription="Clear active filters to inspect the catalog or create a new product listing."
        emptyAction={
          <Button type="button" size="sm" variant="outline" onClick={resetAllFilters}>
            Reset filters
          </Button>
        }
        quickView={{
          row: quickViewProduct,
          onClose: () => setQuickViewProduct(null),
          title: (p) => p.title,
          subtitle: (p) => `${p.brand} · SKU ${p.sku}`,
          badge: (p) => (
            <SoftPill
              tone={p.status === 'active' ? 'success' : p.status === 'draft' ? 'warning' : 'neutral'}
              className="capitalize"
            >
              {p.status}
            </SoftPill>
          ),
          fullPageTo: (p) => `/admin/products/${p.id}`,
          renderSummary: (p) => (
            <div className="space-y-4">
              <div className="flex gap-3 items-start">
                <AdminThumb
                  src={p.images[0]?.url}
                  alt={p.title}
                  className="w-20 h-24 rounded-[14px]"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-muted-text">Selling price</span>
                    <span className="font-semibold text-sm text-ink tabular-nums">
                      ${p.price.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-muted-text">Category</span>
                    <span className="capitalize text-ink">
                      {p.category.replace('-', ' & ')} / {p.subCategory}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-muted-text">Total stock</span>
                    <span className="font-semibold text-ink tabular-nums">
                      {p.stock} units
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-muted-text">Published on storefront</span>
                    <ToggleSwitch
                      checked={p.status === 'active'}
                      onChange={() => void handleTogglePublished(p)}
                      label="Toggle published"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-line pt-3 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                  Variants ({p.variants.length})
                </p>
                <div className="divide-y divide-line rounded-[14px] border border-line overflow-hidden">
                  {p.variants.slice(0, 6).map((v) => (
                    <div
                      key={v.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 bg-surface-tint/60"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">{v.title}</p>
                        <p className="text-[10px] font-mono text-muted-text">{v.sku}</p>
                      </div>
                      <div className="text-end tabular-nums shrink-0">
                        <p className="font-semibold text-ink">${v.price.toFixed(2)}</p>
                        <p
                          className={cn(
                            'text-[10px]',
                            v.stock === 0 ? 'text-error' : v.stock <= 4 ? 'text-warning' : 'text-muted-text'
                          )}
                        >
                          {v.stock} in stock
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ),
          renderActions: (p) => (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleTogglePublished(p)}
                className="rounded-full"
              >
                {p.status === 'active' ? 'Unpublish' : 'Publish'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleDuplicate(p)}
                className="rounded-full gap-1.5"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Duplicate</span>
              </Button>
            </>
          ),
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTargetIds)}
        onOpenChange={() => setDeleteTargetIds(null)}
        title={`Delete ${deleteTargetIds?.length || 0} product(s)?`}
        description="Selected items will be removed from catalog storage. You can restore immediately using Undo."
        confirmLabel="Delete products"
        onConfirm={handleConfirmBulkDelete}
      />

      {/* Bulk Change Category */}
      <Dialog open={Boolean(categoryModalIds)} onOpenChange={() => setCategoryModalIds(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Change Category</DialogTitle>
          </DialogHeader>
          <select
            value={bulkCategory}
            onChange={(e) => setBulkCategory(e.target.value as CategorySlug)}
            className="w-full h-11 lg:h-10 rounded-[14px] border border-line bg-surface px-3 text-xs text-ink"
          >
            <option value="women">Women</option>
            <option value="men">Men</option>
            <option value="accessories">Accessories</option>
            <option value="home-living">Home &amp; Living</option>
            <option value="beauty">Beauty</option>
          </select>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCategoryModalIds(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleApplyBulkCategory}>
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Add Tag */}
      <Dialog open={Boolean(tagModalIds)} onOpenChange={() => setTagModalIds(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Add Tag</DialogTitle>
          </DialogHeader>
          <Input
            value={bulkTag}
            onChange={(e) => setBulkTag(e.target.value)}
            placeholder="e.g. spring-edit"
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTagModalIds(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleApplyBulkTag}>
              Add Tag
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CSV Import Modal */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Import Products via CSV
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 rounded-full border border-dashed border-forest px-4 py-2 min-h-[44px] lg:min-h-0 font-medium text-forest dark:text-sage cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload .csv file</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setCsvText(reader.result);
                        parseCsvInput(reader.result);
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
              </label>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCsvText(SAMPLE_CSV);
                  parseCsvInput(SAMPLE_CSV);
                }}
              >
                Load sample CSV (with 1 error row)
              </Button>
            </div>

            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                parseCsvInput(e.target.value);
              }}
              placeholder="title,sku,category,subCategory,brand,price,stock,status"
              className="w-full rounded-[14px] border border-line bg-cream p-3 font-mono text-[11px] text-ink"
            />

            {parsedCsv && parsedCsv.length > 0 && (
              <div className="rounded-[14px] border border-line overflow-hidden">
                <div className="px-3 py-2 bg-cream flex flex-wrap items-center justify-between gap-2 font-medium text-ink">
                  <span>Preview &amp; Validation Report</span>
                  <span className="tabular-nums">
                    {parsedCsv.filter((r) => r.valid).length} valid ·{' '}
                    {parsedCsv.filter((r) => !r.valid).length} errors
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-line">
                  {parsedCsv.map((row) => (
                    <div
                      key={row.rowNum}
                      className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {row.valid ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5 text-error shrink-0" />
                        )}
                        <span className="font-medium truncate">
                          Row {row.rowNum}: {row.raw.title || '(empty)'}
                        </span>
                      </div>
                      {row.valid ? (
                        <span className="text-forest dark:text-sage font-mono shrink-0">
                          ${row.raw.price} · {row.raw.stock} units
                        </span>
                      ) : (
                        <span className="text-error shrink-0">{row.errors.join(', ')}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!parsedCsv || parsedCsv.filter((r) => r.valid).length === 0}
              onClick={handleImportValidRows}
            >
              Import {parsedCsv?.filter((r) => r.valid).length || 0} valid rows
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
