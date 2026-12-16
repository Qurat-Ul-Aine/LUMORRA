import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FilePlus2,
  PackageCheck,
  Printer,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { bulkUpdateOrderStatus, getAdminOrders } from '@/src/api/admin/ordersApi';
import {
  AdminAvatar,
  AdminListTemplate,
  AdminThumb,
  SoftPill,
  SoftPillTone,
} from '@/src/components/admin/AdminListTemplate';
import {
  DataTableBulkAction,
  DataTableColumn,
  DataTableFilterChip,
  DataTableRowAction,
  exportRowsToCsv,
} from '@/src/components/admin/DataTable';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { STORE_CONFIG } from '@/src/config/store';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { AdminOrder, AdminOrderStatus } from '@/src/types/admin';

const STATUS_TONE: Record<AdminOrderStatus, SoftPillTone> = {
  Pending: 'warning',
  Confirmed: 'sage',
  Packed: 'neutral',
  Shipped: 'forest',
  'Out for delivery': 'forest',
  Delivered: 'success',
  Cancelled: 'error',
};

export function AdminOrdersPage() {
  const navigate = useNavigate();
  const { adminUser } = useAdminAuth();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [quickViewOrder, setQuickViewOrder] = useState<AdminOrder | null>(null);
  const [printBatch, setPrintBatch] = useState<AdminOrder[] | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      setOrders(await getAdminOrders());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const counts = useMemo(() => {
    return {
      all: orders.length,
      Pending: orders.filter((o) => o.status === 'Pending').length,
      Packed: orders.filter((o) => o.status === 'Packed').length,
      Shipped: orders.filter((o) => o.status === 'Shipped' || o.status === 'Out for delivery').length,
      Delivered: orders.filter((o) => o.status === 'Delivered').length,
      Cancelled: orders.filter((o) => o.status === 'Cancelled').length,
    };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusTab === 'Shipped') {
        if (o.status !== 'Shipped' && o.status !== 'Out for delivery') return false;
      } else if (statusTab !== 'all' && o.status !== statusTab) {
        return false;
      }

      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
      if (fulfillmentFilter !== 'all' && o.fulfillmentStatus !== fulfillmentFilter) return false;

      const orderDay = o.createdAt.slice(0, 10);
      if (dateFrom && orderDay < dateFrom) return false;
      if (dateTo && orderDay > dateTo) return false;

      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.trackingNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusTab, paymentFilter, fulfillmentFilter, dateFrom, dateTo]);

  const activeFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (paymentFilter !== 'all') {
      chips.push({
        id: 'pay',
        label: `Payment: ${paymentFilter}`,
        onRemove: () => setPaymentFilter('all'),
      });
    }
    if (fulfillmentFilter !== 'all') {
      chips.push({
        id: 'fulfill',
        label: `Fulfillment: ${fulfillmentFilter}`,
        onRemove: () => setFulfillmentFilter('all'),
      });
    }
    if (dateFrom) {
      chips.push({
        id: 'from',
        label: `From: ${dateFrom}`,
        onRemove: () => setDateFrom(''),
      });
    }
    if (dateTo) {
      chips.push({
        id: 'to',
        label: `To: ${dateTo}`,
        onRemove: () => setDateTo(''),
      });
    }
    return chips;
  }, [paymentFilter, fulfillmentFilter, dateFrom, dateTo]);

  const resetAllFilters = () => {
    setSearch('');
    setStatusTab('all');
    setPaymentFilter('all');
    setFulfillmentFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const handleBulkStatus = async (ids: string[], nextStatus: AdminOrderStatus) => {
    const updated = await bulkUpdateOrderStatus(ids, nextStatus, adminUser?.name || 'Admin');
    setOrders(updated);
    if (quickViewOrder && ids.includes(quickViewOrder.id)) {
      const refreshed = updated.find((o) => o.id === quickViewOrder.id) || null;
      setQuickViewOrder(refreshed);
    }
    toast.success(`Updated ${ids.length} order(s) to ${nextStatus}`);
  };

  const columns: DataTableColumn<AdminOrder>[] = [
    {
      key: 'orderNumber',
      header: 'Order',
      sortable: true,
      sortValue: (o) => o.orderNumber,
      csvValue: (o) => o.orderNumber,
      render: (o) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono font-semibold text-ink">{o.orderNumber}</span>
          {o.riskLevel !== 'Low' && (
            <SoftPill tone="error" className="px-2 py-0 text-[10px]">
              <AlertTriangle className="h-2.5 w-2.5" />
              {o.riskLevel}
            </SoftPill>
          )}
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      sortable: true,
      sortValue: (o) => o.customerName,
      csvValue: (o) => `${o.customerName} (${o.customerEmail})`,
      render: (o) => (
        <div className="flex items-center gap-2.5 min-w-[180px] max-w-[230px]">
          <AdminAvatar name={o.customerName} />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate">{o.customerName}</p>
            <p className="text-[11px] text-muted-text truncate">
              {o.shippingAddress.city}, {o.shippingAddress.country}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Date',
      sortable: true,
      sortValue: (o) => o.createdAt,
      csvValue: (o) => o.createdAt.slice(0, 10),
      render: (o) => (
        <span className="tabular-nums text-muted-text whitespace-nowrap">
          {o.createdAt.slice(0, 10)}
        </span>
      ),
    },
    {
      key: 'paymentStatus',
      header: 'Payment',
      sortable: true,
      sortValue: (o) => o.paymentStatus,
      csvValue: (o) => o.paymentStatus,
      render: (o) => (
        <SoftPill
          tone={
            o.paymentStatus === 'Paid'
              ? 'success'
              : o.paymentStatus === 'Pending'
                ? 'warning'
                : 'error'
          }
        >
          {o.paymentStatus}
        </SoftPill>
      ),
    },
    {
      key: 'fulfillmentStatus',
      header: 'Fulfillment',
      sortable: true,
      sortValue: (o) => o.fulfillmentStatus,
      csvValue: (o) => o.fulfillmentStatus,
      render: (o) => (
        <SoftPill
          tone={
            o.fulfillmentStatus === 'Delivered'
              ? 'success'
              : o.fulfillmentStatus === 'In Transit'
                ? 'forest'
                : o.fulfillmentStatus === 'Packed'
                  ? 'sage'
                  : o.fulfillmentStatus === 'Cancelled'
                    ? 'error'
                    : 'warning'
          }
        >
          {o.fulfillmentStatus}
        </SoftPill>
      ),
    },
    {
      key: 'itemsCount',
      header: 'Items',
      align: 'right',
      sortable: true,
      sortValue: (o) => o.items.reduce((s, i) => s + i.quantity, 0),
      csvValue: (o) => o.items.reduce((s, i) => s + i.quantity, 0),
      render: (o) => (
        <span className="tabular-nums text-muted-text">
          {o.items.reduce((s, i) => s + i.quantity, 0)}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortable: true,
      sortValue: (o) => o.total,
      csvValue: (o) => o.total.toFixed(2),
      render: (o) => <span className="font-semibold tabular-nums text-ink">${o.total.toFixed(2)}</span>,
    },
  ];

  const bulkActions: DataTableBulkAction[] = [
    { id: 'confirm', label: 'Confirm', onClick: (ids) => handleBulkStatus(ids, 'Confirmed') },
    { id: 'pack', label: 'Mark Packed', onClick: (ids) => handleBulkStatus(ids, 'Packed') },
    { id: 'ship', label: 'Mark Shipped', onClick: (ids) => handleBulkStatus(ids, 'Shipped') },
    { id: 'deliver', label: 'Mark Delivered', onClick: (ids) => handleBulkStatus(ids, 'Delivered') },
    {
      id: 'print-slips',
      label: 'Print Slips',
      onClick: (ids) => {
        const selected = orders.filter((o) => ids.includes(o.id));
        if (selected.length > 0) setPrintBatch(selected);
      },
    },
  ];

  const rowActions = (o: AdminOrder): DataTableRowAction[] => [
    {
      id: 'quick-view',
      label: 'Quick view',
      icon: <Eye className="h-3.5 w-3.5" />,
      onClick: () => setQuickViewOrder(o),
    },
    {
      id: 'open',
      label: 'Open full page',
      onClick: () => navigate(`/admin/orders/${o.id}`),
    },
    {
      id: 'pack',
      label: 'Mark Packed',
      icon: <PackageCheck className="h-3.5 w-3.5" />,
      dividerBefore: true,
      onClick: () => void handleBulkStatus([o.id], 'Packed'),
    },
    {
      id: 'ship',
      label: 'Mark Shipped',
      icon: <Truck className="h-3.5 w-3.5" />,
      onClick: () => void handleBulkStatus([o.id], 'Shipped'),
    },
    {
      id: 'deliver',
      label: 'Mark Delivered',
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      onClick: () => void handleBulkStatus([o.id], 'Delivered'),
    },
    {
      id: 'slip',
      label: 'Print packing slip',
      icon: <Printer className="h-3.5 w-3.5" />,
      dividerBefore: true,
      onClick: () => setPrintBatch([o]),
    },
  ];

  if (printBatch) {
    return (
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-line bg-surface p-4 shadow-card">
          <div>
            <h2 className="font-display text-2xl font-medium text-ink">
              Batch Packing Slips ({printBatch.length})
            </h2>
            <p className="text-xs text-muted-text">Ready for warehouse dispatch printing.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => setPrintBatch(null)}>
              Back to Orders
            </Button>
            <Button type="button" onClick={() => window.print()} className="gap-1.5">
              <Printer className="h-4 w-4" />
              <span>Print All</span>
            </Button>
          </div>
        </div>

        <div className="space-y-6">
          {printBatch.map((order) => (
            <div
              key={order.id}
              className="bg-surface border border-line rounded-[24px] p-6 text-ink break-after-page space-y-4 shadow-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-4">
                <div>
                  <p className="font-display text-2xl font-semibold tracking-[0.14em]">
                    {STORE_CONFIG.brandName}
                  </p>
                  <p className="text-xs text-muted-text">Packing Slip · Fulfillment Copy</p>
                </div>
                <div className="text-end text-xs">
                  <p className="font-mono font-bold text-sm">{order.orderNumber}</p>
                  <p className="text-muted-text">Date: {order.createdAt.slice(0, 10)}</p>
                  <p className="text-muted-text">Carrier: {order.carrier || 'Standard'}</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="eyebrow text-[10px] text-muted-text">Ship To</p>
                  <p className="font-medium mt-1">{order.shippingAddress.fullName}</p>
                  <p>{order.shippingAddress.fullAddress}</p>
                  <p>
                    {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                    {order.shippingAddress.postalCode}
                  </p>
                  <p>{order.shippingAddress.country}</p>
                  <p>{order.shippingAddress.phone}</p>
                </div>
                <div>
                  <p className="eyebrow text-[10px] text-muted-text">Packer Notes</p>
                  <p className="mt-1 text-muted-text">
                    {order.internalNotes[0] || 'Standard recyclable kraft packaging.'}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-t border-line min-w-[420px]">
                  <thead>
                    <tr className="border-b border-line text-muted-text">
                      <th className="py-2 text-start">Item</th>
                      <th className="py-2 text-start">Variant</th>
                      <th className="py-2 text-start">SKU</th>
                      <th className="py-2 text-end">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 font-medium">{item.title}</td>
                        <td className="py-2 text-muted-text">{item.variantLabel}</td>
                        <td className="py-2 font-mono">{item.sku}</td>
                        <td className="py-2 text-end font-semibold tabular-nums">{item.quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <AdminListTemplate<AdminOrder>
      title="Orders"
      description="Track payment capture, warehouse fulfillment stages, fraud flags, and packing slips."
      primaryAction={
        <Button asChild size="sm" className="gap-1.5 rounded-full">
          <Link to="/admin/draft-orders/new">
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Create draft order</span>
          </Link>
        </Button>
      }
      secondaryActions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => exportRowsToCsv(filtered, columns, 'lumora-orders.csv')}
          className="rounded-full"
        >
          Export
        </Button>
      }
      statusTabs={[
        { id: 'all', label: 'All', count: counts.all },
        { id: 'Pending', label: 'Pending', count: counts.Pending },
        { id: 'Packed', label: 'Packed', count: counts.Packed },
        { id: 'Shipped', label: 'Shipped', count: counts.Shipped },
        { id: 'Delivered', label: 'Delivered', count: counts.Delivered },
        { id: 'Cancelled', label: 'Cancelled', count: counts.Cancelled },
      ]}
      activeStatusTab={statusTab}
      onStatusTabChange={setStatusTab}
      data={filtered}
      columns={columns}
      loading={loading}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search #LUM-..., customer, email, tracking..."
      filtersSlot={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
          >
            <option value="all">All payments</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Partially Refunded">Partially Refunded</option>
            <option value="Refunded">Refunded</option>
          </select>

          <select
            aria-label="Filter by fulfillment status"
            value={fulfillmentFilter}
            onChange={(e) => setFulfillmentFilter(e.target.value)}
            className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
          >
            <option value="all">All fulfillment</option>
            <option value="Unfulfilled">Unfulfilled</option>
            <option value="Packed">Packed</option>
            <option value="In Transit">In Transit</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <div className="flex flex-wrap items-center gap-1.5">
            <Input
              type="date"
              aria-label="Orders from date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-10 lg:h-9 w-[138px] sm:w-[132px] text-xs bg-surface-tint rounded-[12px]"
            />
            <span className="text-[11px] text-muted-text">–</span>
            <Input
              type="date"
              aria-label="Orders to date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-10 lg:h-9 w-[138px] sm:w-[132px] text-xs bg-surface-tint rounded-[12px]"
            />
          </div>
        </div>
      }
      activeFilterChips={activeFilterChips}
      onClearAllFilters={resetAllFilters}
      bulkActions={bulkActions}
      rowActions={rowActions}
      exportFilename="lumora-orders.csv"
      onRowClick={(o) => setQuickViewOrder(o)}
      emptyTitle="No matching orders"
      emptyDescription="Clear active status, payment, or date filters to inspect all orders."
      emptyAction={
        <Button type="button" size="sm" variant="outline" onClick={resetAllFilters}>
          Reset filters
        </Button>
      }
      quickView={{
        row: quickViewOrder,
        onClose: () => setQuickViewOrder(null),
        title: (o) => `Order ${o.orderNumber}`,
        subtitle: (o) => `Placed ${o.createdAt.slice(0, 10)} by ${o.customerName}`,
        badge: (o) => (
          <div className="flex flex-wrap gap-1.5">
            <SoftPill tone={STATUS_TONE[o.status]}>{o.status}</SoftPill>
            <SoftPill tone={o.paymentStatus === 'Paid' ? 'success' : 'warning'}>
              {o.paymentStatus}
            </SoftPill>
          </div>
        ),
        fullPageTo: (o) => `/admin/orders/${o.id}`,
        renderSummary: (o) => (
          <div className="space-y-4">
            <div className="rounded-[14px] border border-line bg-surface-tint p-3.5 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-text">
                Customer &amp; Shipping
              </p>
              <div className="flex items-center gap-2.5 pt-0.5">
                <AdminAvatar name={o.customerName} />
                <div>
                  <p className="font-semibold text-ink">{o.customerName}</p>
                  <p className="text-[11px] text-muted-text">{o.customerEmail}</p>
                </div>
              </div>
              <p className="text-muted-text pt-1">
                {o.shippingAddress.fullAddress}, {o.shippingAddress.city},{' '}
                {o.shippingAddress.state} {o.shippingAddress.postalCode},{' '}
                {o.shippingAddress.country}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                Items ({o.items.reduce((s, i) => s + i.quantity, 0)})
              </p>
              <div className="divide-y divide-line rounded-[14px] border border-line overflow-hidden">
                {o.items.map((item) => (
                  <div key={item.id} className="p-2.5 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AdminThumb src={item.imageUrl} alt={item.title} className="w-9 h-10" />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink truncate">{item.title}</p>
                        <p className="text-[11px] text-muted-text truncate">
                          {item.variantLabel} × {item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums text-ink shrink-0">
                      ${(item.unitPrice * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-line pt-3 space-y-1 tabular-nums">
              <div className="flex justify-between text-muted-text">
                <span>Subtotal</span>
                <span>${o.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-muted-text">
                <span>Shipping</span>
                <span>${o.shippingFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold text-sm text-ink pt-1">
                <span>Total</span>
                <span>${o.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        ),
        renderActions: (o) => (
          <>
            {o.fulfillmentStatus === 'Unfulfilled' && (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleBulkStatus([o.id], 'Packed')}
                className="rounded-full"
              >
                Mark Packed
              </Button>
            )}
            {o.status === 'Packed' && (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleBulkStatus([o.id], 'Shipped')}
                className="rounded-full"
              >
                Mark Shipped
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setQuickViewOrder(null);
                setPrintBatch([o]);
              }}
              className="rounded-full gap-1.5"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Packing slip</span>
            </Button>
          </>
        ),
      }}
    />
  );
}
