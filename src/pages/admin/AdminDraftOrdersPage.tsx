import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  FilePlus2,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  convertDraftToLiveOrder,
  deleteAdminDraftOrder,
  getAdminDraftOrders,
  saveAdminDraftOrder,
} from '@/src/api/admin/ordersApi';
import { getAdminProducts } from '@/src/api/admin/productsApi';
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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import {
  AdminDraftOrder,
  AdminDraftOrderStatus,
  AdminOrderLineItem,
  AdminProduct,
} from '@/src/types/admin';

const DRAFT_STATUS_TONE: Record<AdminDraftOrderStatus, SoftPillTone> = {
  Open: 'warning',
  'Invoice Sent': 'forest',
  Completed: 'success',
  Cancelled: 'error',
};

export function AdminDraftOrdersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { adminUser } = useAdminAuth();

  const [drafts, setDrafts] = useState<AdminDraftOrder[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('all');
  const [minTotalFilter, setMinTotalFilter] = useState('all');
  const [quickViewDraft, setQuickViewDraft] = useState<AdminDraftOrder | null>(null);

  // Builder modal state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [selectedProdId, setSelectedProdId] = useState('');
  const [selectedVarId, setSelectedVarId] = useState('');
  const [lineItems, setLineItems] = useState<AdminOrderLineItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('United States');
  const [discount, setDiscount] = useState('0');
  const [shippingFee, setShippingFee] = useState('0');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dList, pList] = await Promise.all([getAdminDraftOrders(), getAdminProducts()]);
      setDrafts(dList);
      setProducts(pList);
      if (pList[0]) {
        setSelectedProdId(pList[0].id);
        setSelectedVarId(pList[0].variants[0]?.id || '');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openBlankBuilder = () => {
    navigate('/admin/draft-orders/new');
  };

  const openDraftInBuilder = (d: AdminDraftOrder) => {
    setQuickViewDraft(null);
    navigate(`/admin/draft-orders/${d.id}`);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openBlankBuilder();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const counts = useMemo(() => {
    return {
      all: drafts.length,
      Open: drafts.filter((d) => d.status === 'Open').length,
      'Invoice Sent': drafts.filter((d) => d.status === 'Invoice Sent').length,
      Completed: drafts.filter((d) => d.status === 'Completed').length,
      Cancelled: drafts.filter((d) => d.status === 'Cancelled').length,
    };
  }, [drafts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drafts.filter((d) => {
      if (statusTab !== 'all' && d.status !== statusTab) return false;
      if (minTotalFilter !== 'all' && d.total < Number(minTotalFilter)) return false;
      if (q) {
        const hay = `${d.draftNumber} ${d.customerName} ${d.customerEmail} ${d.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [drafts, search, statusTab, minTotalFilter]);

  const activeFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (minTotalFilter !== 'all') {
      chips.push({
        id: 'minTotal',
        label: `Total ≥ $${minTotalFilter}`,
        onRemove: () => setMinTotalFilter('all'),
      });
    }
    return chips;
  }, [minTotalFilter]);

  const resetAllFilters = () => {
    setSearch('');
    setStatusTab('all');
    setMinTotalFilter('all');
  };

  const currentProd = products.find((p) => p.id === selectedProdId);
  const currentVar =
    currentProd?.variants.find((v) => v.id === selectedVarId) || currentProd?.variants[0];

  const handleAddItem = () => {
    if (!currentProd) return;
    const sku = currentVar?.sku || currentProd.sku;
    const label = currentVar?.title || 'Standard';
    const unitPrice = currentVar?.price || currentProd.price;

    setLineItems((prev) => {
      const existing = prev.find((i) => i.sku === sku);
      if (existing) {
        return prev.map((i) => (i.sku === sku ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          id: `dli-${Date.now()}`,
          productId: currentProd.id,
          title: currentProd.title,
          sku,
          variantLabel: label,
          imageUrl: currentProd.images[0]?.url || '',
          quantity: 1,
          unitPrice,
        },
      ];
    });
  };

  const subtotal = useMemo(
    () => lineItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
    [lineItems]
  );
  const discountNum = Math.max(0, Number(discount) || 0);
  const shippingNum = Math.max(0, Number(shippingFee) || 0);
  const taxNum = Number((Math.max(0, subtotal - discountNum) * 0.08).toFixed(2));
  const total = Math.max(0, Number((subtotal - discountNum + shippingNum + taxNum).toFixed(2)));

  const handleSaveDraft = async (mode: 'draft' | 'invoice' | 'convert-paid') => {
    if (lineItems.length === 0) {
      toast.error('Add at least one product.');
      return;
    }
    if (!customerName.trim() || !customerEmail.trim()) {
      toast.error('Enter customer name and email.');
      return;
    }

    setSaving(true);
    try {
      const existing = editingDraftId ? drafts.find((d) => d.id === editingDraftId) : null;
      const draftId = existing?.id || `dft-${Date.now()}`;
      const draftNumber = existing?.draftNumber || `#DFT-${Math.floor(1050 + Math.random() * 8900)}`;

      const nextDraft: AdminDraftOrder = {
        id: draftId,
        draftNumber,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim() || '+1 (555) 010-0000',
        shippingAddress: {
          fullName: customerName.trim(),
          phone: customerPhone.trim() || '+1 (555) 010-0000',
          country: country.trim() || 'United States',
          state: stateCode.trim() || 'CA',
          city: city.trim() || 'San Francisco',
          postalCode: postalCode.trim() || '94102',
          fullAddress: fullAddress.trim() || 'Concierge Pickup / Studio',
        },
        items: lineItems,
        subtotal,
        discount: discountNum,
        shippingFee: shippingNum,
        tax: taxNum,
        total,
        status: mode === 'invoice' ? 'Invoice Sent' : 'Open',
        note: note.trim() || undefined,
        createdAt: existing?.createdAt || new Date().toISOString(),
      };

      const savedList = await saveAdminDraftOrder(nextDraft);
      if (mode === 'convert-paid') {
        const res = await convertDraftToLiveOrder(draftId, true, adminUser?.name || 'Admin');
        setDrafts(res.drafts);
        setBuilderOpen(false);
        toast.success(`Converted ${draftNumber} to live order ${res.order.orderNumber}`);
        navigate(`/admin/orders/${res.order.id}`);
        return;
      }
      setDrafts(savedList);
      setBuilderOpen(false);
      toast.success(
        mode === 'invoice'
          ? `Invoice sent for ${draftNumber}`
          : `Saved draft order ${draftNumber}`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConvertExisting = async (draft: AdminDraftOrder, markPaid: boolean) => {
    const res = await convertDraftToLiveOrder(draft.id, markPaid, adminUser?.name || 'Admin');
    setDrafts(res.drafts);
    setQuickViewDraft(null);
    toast.success(`Converted ${draft.draftNumber} to order ${res.order.orderNumber}`);
  };

  const handleSendInvoice = async (draft: AdminDraftOrder) => {
    const updated: AdminDraftOrder = { ...draft, status: 'Invoice Sent' };
    const next = await saveAdminDraftOrder(updated);
    setDrafts(next);
    if (quickViewDraft?.id === draft.id) setQuickViewDraft(updated);
    toast.success(`Payment invoice sent to ${draft.customerEmail}`);
  };

  const handleDeleteDraft = async (id: string) => {
    const next = await deleteAdminDraftOrder(id);
    setDrafts(next);
    if (quickViewDraft?.id === id) setQuickViewDraft(null);
    toast.success('Draft order removed');
  };

  const columns: DataTableColumn<AdminDraftOrder>[] = [
    {
      key: 'draftNumber',
      header: 'Draft',
      sortable: true,
      sortValue: (d) => d.draftNumber,
      csvValue: (d) => d.draftNumber,
      render: (d) => <span className="font-mono font-semibold text-ink">{d.draftNumber}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      sortable: true,
      sortValue: (d) => d.customerName,
      csvValue: (d) => `${d.customerName} <${d.customerEmail}>`,
      render: (d) => (
        <div className="flex items-center gap-2.5 min-w-[180px] max-w-[240px]">
          <AdminAvatar name={d.customerName} />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate">{d.customerName}</p>
            <p className="text-[11px] text-muted-text truncate">{d.customerEmail}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      sortable: true,
      sortValue: (d) => d.createdAt,
      csvValue: (d) => d.createdAt.slice(0, 10),
      render: (d) => <span className="tabular-nums text-muted-text">{d.createdAt.slice(0, 10)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (d) => d.status,
      csvValue: (d) => d.status,
      render: (d) => <SoftPill tone={DRAFT_STATUS_TONE[d.status]}>{d.status}</SoftPill>,
    },
    {
      key: 'itemsCount',
      header: 'Items',
      align: 'right',
      sortable: true,
      sortValue: (d) => d.items.reduce((s, i) => s + i.quantity, 0),
      csvValue: (d) => d.items.reduce((s, i) => s + i.quantity, 0),
      render: (d) => (
        <span className="tabular-nums text-muted-text">
          {d.items.reduce((s, i) => s + i.quantity, 0)}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortable: true,
      sortValue: (d) => d.total,
      csvValue: (d) => d.total.toFixed(2),
      render: (d) => <span className="font-semibold tabular-nums text-ink">${d.total.toFixed(2)}</span>,
    },
  ];

  const bulkActions: DataTableBulkAction[] = [
    {
      id: 'send-invoice',
      label: 'Send invoices',
      onClick: async (ids) => {
        for (const id of ids) {
          const item = drafts.find((d) => d.id === id);
          if (item && item.status === 'Open') {
            await saveAdminDraftOrder({ ...item, status: 'Invoice Sent' });
          }
        }
        setDrafts(await getAdminDraftOrders());
        toast.success(`Marked ${ids.length} draft(s) as Invoice Sent`);
      },
    },
    {
      id: 'delete',
      label: 'Delete',
      destructive: true,
      onClick: async (ids) => {
        for (const id of ids) await deleteAdminDraftOrder(id);
        setDrafts(await getAdminDraftOrders());
        toast.success(`Deleted ${ids.length} draft order(s)`);
      },
    },
  ];

  const rowActions = (d: AdminDraftOrder): DataTableRowAction[] => [
    {
      id: 'quick-view',
      label: 'Quick view',
      icon: <Eye className="h-3.5 w-3.5" />,
      onClick: () => setQuickViewDraft(d),
    },
    {
      id: 'edit',
      label: 'Edit draft items',
      onClick: () => openDraftInBuilder(d),
    },
    {
      id: 'invoice',
      label: 'Send invoice',
      icon: <Send className="h-3.5 w-3.5" />,
      disabled: d.status === 'Completed' || d.status === 'Cancelled',
      onClick: () => void handleSendInvoice(d),
    },
    {
      id: 'convert',
      label: 'Convert to paid order',
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      disabled: d.status === 'Completed',
      onClick: () => void handleConvertExisting(d, true),
    },
    {
      id: 'delete',
      label: 'Delete draft',
      icon: <Trash2 className="h-3.5 w-3.5" />,
      destructive: true,
      dividerBefore: true,
      onClick: () => void handleDeleteDraft(d.id),
    },
  ];

  return (
    <>
      <AdminListTemplate<AdminDraftOrder>
        title="Draft Orders"
        description="Build bespoke concierge, phone, or B2B invoice quotes and convert them into live orders."
        primaryAction={
          <Button type="button" size="sm" onClick={openBlankBuilder} className="gap-1.5 rounded-full">
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Create draft order</span>
          </Button>
        }
        secondaryActions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportRowsToCsv(filtered, columns, 'lumora-draft-orders.csv')}
            className="rounded-full"
          >
            Export
          </Button>
        }
        statusTabs={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'Open', label: 'Open', count: counts.Open },
          { id: 'Invoice Sent', label: 'Invoice Sent', count: counts['Invoice Sent'] },
          { id: 'Completed', label: 'Completed', count: counts.Completed },
          { id: 'Cancelled', label: 'Cancelled', count: counts.Cancelled },
        ]}
        activeStatusTab={statusTab}
        onStatusTabChange={setStatusTab}
        data={filtered}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search #DFT-..., customer, email, or note..."
        filtersSlot={
          <select
            aria-label="Filter by minimum total"
            value={minTotalFilter}
            onChange={(e) => setMinTotalFilter(e.target.value)}
            className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
          >
            <option value="all">Any order value</option>
            <option value="100">$100+</option>
            <option value="250">$250+</option>
            <option value="400">$400+</option>
          </select>
        }
        activeFilterChips={activeFilterChips}
        onClearAllFilters={resetAllFilters}
        bulkActions={bulkActions}
        rowActions={rowActions}
        exportFilename="lumora-draft-orders.csv"
        onRowClick={(d) => setQuickViewDraft(d)}
        emptyTitle="No draft orders match"
        emptyDescription="Create a bespoke draft order or reset active filters."
        emptyAction={
          <Button type="button" size="sm" onClick={openBlankBuilder} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            <span>Create draft order</span>
          </Button>
        }
        quickView={{
          row: quickViewDraft,
          onClose: () => setQuickViewDraft(null),
          title: (d) => `Draft ${d.draftNumber}`,
          subtitle: (d) => `Created ${d.createdAt.slice(0, 10)} · ${d.customerName}`,
          badge: (d) => <SoftPill tone={DRAFT_STATUS_TONE[d.status]}>{d.status}</SoftPill>,
          fullPageTo: (d) => `/admin/draft-orders/${d.id}`,
          fullPageLabel: 'Open full draft page',
          renderSummary: (d) => (
            <div className="space-y-4">
              <div className="rounded-[14px] border border-line bg-surface-tint p-3.5 space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <AdminAvatar name={d.customerName} />
                  <div>
                    <p className="font-semibold text-ink">{d.customerName}</p>
                    <p className="text-[11px] text-muted-text">{d.customerEmail}</p>
                  </div>
                </div>
                <p className="text-muted-text pt-1">
                  {d.shippingAddress.fullAddress}, {d.shippingAddress.city},{' '}
                  {d.shippingAddress.country}
                </p>
                {d.note && (
                  <p className="text-[11px] text-ink bg-surface rounded-[10px] p-2 border border-line mt-1">
                    Note: {d.note}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                  Line Items
                </p>
                <div className="divide-y divide-line rounded-[14px] border border-line overflow-hidden">
                  {d.items.map((item) => (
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
                  <span>${d.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted-text">
                  <span>Discount</span>
                  <span>-${d.discount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-semibold text-sm text-ink pt-1">
                  <span>Total</span>
                  <span>${d.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          ),
          renderActions: (d) => (
            <>
              {d.status !== 'Completed' && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleConvertExisting(d, true)}
                    className="rounded-full gap-1.5"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Convert to paid order</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleSendInvoice(d)}
                    className="rounded-full gap-1.5"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send invoice</span>
                  </Button>
                </>
              )}
            </>
          ),
        }}
      />

      {/* Draft Order Builder Dialog */}
      <Dialog open={builderOpen} onOpenChange={setBuilderOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              {editingDraftId ? 'Edit Draft Order' : 'Create Draft Order'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 text-xs">
            <div className="space-y-3 rounded-[18px] border border-line bg-surface-tint p-4">
              <p className="font-semibold text-ink">Order Items</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedProdId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedProdId(nextId);
                    const found = products.find((p) => p.id === nextId);
                    setSelectedVarId(found?.variants[0]?.id || '');
                  }}
                  className="flex-1 h-10 rounded-[12px] border border-line bg-surface px-2.5 text-ink"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} (${p.price.toFixed(2)})
                    </option>
                  ))}
                </select>
                {currentProd && currentProd.variants.length > 0 && (
                  <select
                    value={selectedVarId}
                    onChange={(e) => setSelectedVarId(e.target.value)}
                    className="sm:w-44 h-10 rounded-[12px] border border-line bg-surface px-2.5 text-ink"
                  >
                    {currentProd.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title} ({v.stock} avail)
                      </option>
                    ))}
                  </select>
                )}
                <Button type="button" size="sm" onClick={handleAddItem} className="gap-1">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </Button>
              </div>

              {lineItems.length > 0 && (
                <div className="divide-y divide-line rounded-[12px] border border-line bg-surface">
                  {lineItems.map((item) => (
                    <div key={item.id} className="p-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AdminThumb src={item.imageUrl} alt={item.title} className="w-8 h-9" />
                        <div className="min-w-0">
                          <p className="font-semibold text-ink truncate">{item.title}</p>
                          <p className="text-[11px] text-muted-text">
                            {item.variantLabel} · ${item.unitPrice.toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) => {
                            const qty = Math.max(1, Number(e.target.value) || 1);
                            setLineItems((prev) =>
                              prev.map((li) => (li.id === item.id ? { ...li, quantity: qty } : li))
                            );
                          }}
                          className="w-16 h-8 text-end"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setLineItems((prev) => prev.filter((li) => li.id !== item.id))
                          }
                          className="text-error p-1.5 rounded-full hover:bg-error-soft cursor-pointer"
                          aria-label={`Remove ${item.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Customer Name</Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Rachel Kim"
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="rachel@example.com"
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+1 415 555 0144"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <Label>Street Address</Label>
                <Input
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder="742 Hayes St"
                />
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="San Francisco"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Discount ($)</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Shipping ($)</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={shippingFee}
                  onChange={(e) => setShippingFee(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Internal Note</Label>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VIP showroom order"
                />
              </div>
            </div>

            <div className="rounded-[14px] border border-line bg-surface-tint px-4 py-3 flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <span className="text-muted-text">
                Subtotal ${subtotal.toFixed(2)} · Tax ${taxNum.toFixed(2)}
              </span>
              <span className="text-sm font-semibold text-ink">
                Total: ${total.toFixed(2)}
              </span>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setBuilderOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => void handleSaveDraft('draft')}
            >
              Save Draft
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => void handleSaveDraft('invoice')}
            >
              Send Invoice
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveDraft('convert-paid')}
            >
              Create &amp; Mark Paid
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
