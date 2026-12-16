import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Mail, Send, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { getAbandonedCheckouts, sendAbandonedRecoveryEmail } from '@/src/api/admin/ordersApi';
import {
  AdminAvatar,
  AdminListTemplate,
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
import { STORE_CONFIG } from '@/src/config/store';
import { AbandonedCheckout } from '@/src/types/admin';

const SORT_OPTIONS: DataTableSortOption[] = [
  { id: 'value-desc', label: 'Highest cart value', key: 'cartValue', dir: 'desc' },
  { id: 'value-asc', label: 'Lowest cart value', key: 'cartValue', dir: 'asc' },
  { id: 'date-desc', label: 'Most recently abandoned', key: 'abandonedAt', dir: 'desc' },
  { id: 'customer-asc', label: 'Customer (A–Z)', key: 'customer', dir: 'asc' },
];

export function AdminAbandonedCheckoutsPage() {
  const [rows, setRows] = useState<AbandonedCheckout[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('all');
  const [minCartFilter, setMinCartFilter] = useState('all');

  const [quickViewRow, setQuickViewRow] = useState<AbandonedCheckout | null>(null);
  const [previewRow, setPreviewRow] = useState<AbandonedCheckout | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await getAbandonedCheckouts());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      notSent: rows.filter((r) => r.status === 'Not Sent').length,
      sent: rows.filter((r) => r.status === 'Sent').length,
      recovered: rows.filter((r) => r.status === 'Recovered').length,
    }),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusTab === 'not-sent' && r.status !== 'Not Sent') return false;
      if (statusTab === 'sent' && r.status !== 'Sent') return false;
      if (statusTab === 'recovered' && r.status !== 'Recovered') return false;

      if (minCartFilter !== 'all' && r.cartValue < Number(minCartFilter)) return false;

      if (q) {
        const hay = `${r.id} ${r.customerName} ${r.customerEmail} ${r.itemsSummary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, statusTab, minCartFilter]);

  const activeFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (minCartFilter !== 'all') {
      chips.push({
        id: 'minCart',
        label: `Cart value: $${minCartFilter}+`,
        onRemove: () => setMinCartFilter('all'),
      });
    }
    return chips;
  }, [minCartFilter]);

  const resetAllFilters = () => {
    setSearch('');
    setStatusTab('all');
    setMinCartFilter('all');
  };

  const handleSendRecovery = async (checkout: AbandonedCheckout) => {
    const updated = await sendAbandonedRecoveryEmail(checkout.id);
    setRows(updated);
    const refreshed = updated.find((r) => r.id === checkout.id) || null;
    if (quickViewRow?.id === checkout.id) setQuickViewRow(refreshed);
    setPreviewRow(null);
    toast.success(`Recovery email sent to ${checkout.customerEmail}`);
  };

  const handleSendBulkRecovery = async (ids: string[]) => {
    let latest = rows;
    for (const id of ids) {
      latest = await sendAbandonedRecoveryEmail(id);
    }
    setRows(latest);
    toast.success(`Sent ${ids.length} cart recovery email(s)`);
  };

  const columns: DataTableColumn<AbandonedCheckout>[] = [
    {
      key: 'id',
      header: 'Checkout',
      sortable: true,
      sortValue: (r) => r.id,
      csvValue: (r) => r.id,
      render: (r) => <span className="font-mono font-semibold text-ink">{r.id}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      sortable: true,
      sortValue: (r) => r.customerName,
      csvValue: (r) => `${r.customerName} <${r.customerEmail}>`,
      render: (r) => (
        <div className="flex items-center gap-2.5 min-w-[180px]">
          <AdminAvatar name={r.customerName} />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate">{r.customerName}</p>
            <p className="text-[11px] text-muted-text truncate">{r.customerEmail}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'itemsSummary',
      header: 'Cart Contents',
      csvValue: (r) => `${r.itemsSummary} (${r.itemCount} items)`,
      render: (r) => (
        <div className="min-w-0 max-w-[260px]">
          <p className="text-xs text-ink truncate">{r.itemsSummary}</p>
          <p className="text-[11px] text-muted-text tabular-nums">{r.itemCount} items</p>
        </div>
      ),
    },
    {
      key: 'cartValue',
      header: 'Cart Value',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.cartValue,
      csvValue: (r) => r.cartValue.toFixed(2),
      render: (r) => <span className="font-semibold text-ink tabular-nums">${r.cartValue.toFixed(2)}</span>,
    },
    {
      key: 'abandonedAt',
      header: 'Abandoned',
      sortable: true,
      sortValue: (r) => r.abandonedAt,
      csvValue: (r) => r.abandonedAt,
      render: (r) => <span className="text-muted-text tabular-nums whitespace-nowrap">{r.abandonedAt}</span>,
    },
    {
      key: 'status',
      header: 'Recovery Status',
      sortable: true,
      sortValue: (r) => r.status,
      csvValue: (r) => r.status,
      render: (r) => (
        <SoftPill
          tone={
            r.status === 'Recovered'
              ? 'success'
              : r.status === 'Sent'
                ? 'sage'
                : 'warning'
          }
        >
          {r.status}
        </SoftPill>
      ),
    },
  ];

  const rowActions = (r: AbandonedCheckout): DataTableRowAction[] => [
    {
      id: 'preview',
      label: 'Preview recovery email',
      icon: <Mail className="h-3.5 w-3.5" />,
      onClick: () => setPreviewRow(r),
    },
    {
      id: 'send',
      label: r.status === 'Not Sent' ? 'Send recovery email' : 'Resend recovery email',
      icon: <Send className="h-3.5 w-3.5" />,
      onClick: () => void handleSendRecovery(r),
    },
  ];

  const bulkActions: DataTableBulkAction[] = [
    {
      id: 'send-reminders',
      label: 'Send recovery emails',
      onClick: (ids) => void handleSendBulkRecovery(ids),
    },
  ];

  const pendingIds = rows.filter((r) => r.status === 'Not Sent').map((r) => r.id);

  return (
    <>
      <AdminListTemplate
        title="Abandoned Checkouts"
        description="Recover unfinished bags with personalized cart reminders and comeback codes."
        secondaryActions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportRowsToCsv(filtered, columns, 'lumora-abandoned-checkouts.csv')}
          >
            Export
          </Button>
        }
        primaryAction={
          <Button
            type="button"
            size="sm"
            disabled={pendingIds.length === 0}
            onClick={() => void handleSendBulkRecovery(pendingIds)}
            className="gap-1.5"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Send pending ({pendingIds.length})</span>
          </Button>
        }
        statusTabs={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'not-sent', label: 'Not Sent', count: counts.notSent },
          { id: 'sent', label: 'Email Sent', count: counts.sent },
          { id: 'recovered', label: 'Recovered', count: counts.recovered },
        ]}
        activeStatusTab={statusTab}
        onStatusTabChange={setStatusTab}
        data={filtered}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search checkout ID, customer, email, or items..."
        filtersSlot={
          <select
            aria-label="Filter by minimum cart value"
            value={minCartFilter}
            onChange={(e) => setMinCartFilter(e.target.value)}
            className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
          >
            <option value="all">All Cart Values</option>
            <option value="50">$50+ Carts</option>
            <option value="100">$100+ Carts</option>
            <option value="200">$200+ High-Value</option>
          </select>
        }
        activeFilterChips={activeFilterChips}
        onClearAllFilters={resetAllFilters}
        sortOptions={SORT_OPTIONS}
        bulkActions={bulkActions}
        rowActions={rowActions}
        exportFilename="lumora-abandoned-checkouts.csv"
        emptyTitle="No abandoned checkouts match"
        emptyDescription="Clear your active filters or check back as shoppers browse."
        emptyAction={
          <Button type="button" size="sm" variant="outline" onClick={resetAllFilters}>
            Clear filters
          </Button>
        }
        onRowClick={(r) => setQuickViewRow(r)}
        quickView={{
          row: quickViewRow,
          onClose: () => setQuickViewRow(null),
          title: (r) => r.customerName,
          subtitle: (r) => `${r.id} · Abandoned ${r.abandonedAt}`,
          badge: (r) => (
            <SoftPill
              tone={
                r.status === 'Recovered'
                  ? 'success'
                  : r.status === 'Sent'
                    ? 'sage'
                    : 'warning'
              }
            >
              {r.status}
            </SoftPill>
          ),
          fullPageTo: (r) => `/admin/customers?q=${encodeURIComponent(r.customerEmail)}`,
          fullPageLabel: 'Open customer profile',
          renderSummary: (r) => (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[14px] border border-line bg-surface-tint p-3">
                  <p className="text-[11px] text-muted-text">Cart Value</p>
                  <p className="text-lg font-semibold text-ink tabular-nums mt-0.5">
                    ${r.cartValue.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-[14px] border border-line bg-surface-tint p-3">
                  <p className="text-[11px] text-muted-text">Items Left Behind</p>
                  <p className="text-lg font-semibold text-ink tabular-nums mt-0.5">
                    {r.itemCount} pcs
                  </p>
                </div>
              </div>

              <div className="rounded-[14px] border border-line p-3.5 space-y-1.5">
                <p className="eyebrow text-[10px] text-muted-text flex items-center gap-1.5">
                  <ShoppingBag className="h-3 w-3" /> Bag Summary
                </p>
                <p className="font-medium text-ink">{r.itemsSummary}</p>
                <p className="text-muted-text">{r.customerEmail}</p>
                {r.recoveryEmailSentAt && (
                  <p className="text-[11px] text-forest dark:text-sage flex items-center gap-1 pt-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Sent {r.recoveryEmailSentAt}
                  </p>
                )}
              </div>

              <div className="rounded-[18px] border border-line bg-cream p-4 space-y-2">
                <p className="text-[11px] text-muted-text">
                  Email Preview · Subject: You left items in your {STORE_CONFIG.brandName} bag
                </p>
                <div className="bg-surface rounded-[14px] p-3.5 border border-line space-y-2">
                  <p className="font-display text-base font-medium text-ink">
                    Hi {r.customerName.split(' ')[0]}, still thinking it over?
                  </p>
                  <p className="text-muted-text">
                    We reserved your selection ({r.itemsSummary}) valued at{' '}
                    <strong className="text-ink">${r.cartValue.toFixed(2)}</strong>.
                  </p>
                  <p className="bg-forest-soft text-forest dark:text-sage px-3 py-2 rounded-[10px] font-medium">
                    Use code <strong>WELCOME10</strong> at checkout for 10% off your return.
                  </p>
                </div>
              </div>
            </div>
          ),
          renderActions: (r) => (
            <Button
              type="button"
              size="sm"
              onClick={() => void handleSendRecovery(r)}
              className="gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{r.status === 'Not Sent' ? 'Send recovery email' : 'Resend email'}</span>
            </Button>
          ),
        }}
      />

      {/* Email Preview Modal */}
      <Dialog open={Boolean(previewRow)} onOpenChange={() => setPreviewRow(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Send Cart Recovery Email
            </DialogTitle>
          </DialogHeader>
          {previewRow && (
            <div className="space-y-3 text-xs">
              <div className="rounded-[24px] border border-line bg-cream p-4 space-y-2 text-ink">
                <p className="text-[11px] text-muted-text">
                  To: {previewRow.customerEmail} · Subject: You left items in your {STORE_CONFIG.brandName} bag
                </p>
                <div className="bg-surface rounded-[14px] p-4 border border-line space-y-2">
                  <p className="font-display text-lg font-medium">
                    Hi {previewRow.customerName.split(' ')[0]}, still thinking it over?
                  </p>
                  <p className="text-muted-text">
                    We reserved your selection ({previewRow.itemsSummary}) valued at{' '}
                    <strong>${previewRow.cartValue.toFixed(2)}</strong>.
                  </p>
                  <p className="bg-forest-soft text-forest dark:text-sage px-3 py-2 rounded-[14px] font-medium">
                    Use code <strong>WELCOME10</strong> at checkout for 10% off your return.
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPreviewRow(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleSendRecovery(previewRow)}
                  className="gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Recovery Email</span>
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
