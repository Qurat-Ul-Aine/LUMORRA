import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  FilePlus2,
  FileText,
  Mail,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  convertDraftToLiveOrder,
  deleteAdminDraftOrder,
  getAdminDraftOrderById,
  saveAdminDraftOrder,
} from '@/src/api/admin/ordersApi';
import { getAdminProducts } from '@/src/api/admin/productsApi';
import {
  AdminDetailTemplate,
  DetailCard,
  DetailOverflowAction,
  DetailStatusStepper,
  FieldError,
  StepperStep,
} from '@/src/components/admin/AdminDetailTemplate';
import { SoftPill, SoftPillTone } from '@/src/components/admin/AdminListTemplate';
import { ConfirmDialog } from '@/src/components/admin/ConfirmDialog';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { STORE_CONFIG } from '@/src/config/store';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import {
  AdminDraftOrder,
  AdminDraftOrderStatus,
  AdminOrderLineItem,
  AdminProduct,
} from '@/src/types/admin';

const DRAFT_STEPS: StepperStep<AdminDraftOrderStatus>[] = [
  { id: 'Open', label: 'Open Draft', caption: 'Composing' },
  { id: 'Invoice Sent', label: 'Invoice Sent', caption: 'Awaiting payment' },
  { id: 'Completed', label: 'Completed', caption: 'Converted to order' },
];

const STATUS_TONE: Record<AdminDraftOrderStatus, SoftPillTone> = {
  Open: 'warning',
  'Invoice Sent': 'forest',
  Completed: 'success',
  Cancelled: 'error',
};

function createBlankDraft(): AdminDraftOrder {
  return {
    id: `dft-${Date.now()}`,
    draftNumber: `#DFT-${Math.floor(1050 + Math.random() * 8900)}`,
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    shippingAddress: {
      fullName: '',
      phone: '',
      country: 'United States',
      state: 'CA',
      city: '',
      postalCode: '',
      fullAddress: '',
    },
    items: [],
    subtotal: 0,
    discount: 0,
    shippingFee: 0,
    tax: 0,
    total: 0,
    status: 'Open',
    note: '',
    createdAt: new Date().toISOString(),
  };
}

type DraftErrors = {
  items?: string;
  customerName?: string;
  customerEmail?: string;
  street?: string;
  city?: string;
};

export function AdminDraftOrderDetailPage() {
  const { draftId } = useParams<{ draftId?: string }>();
  const isNew = !draftId || draftId === 'new';
  const navigate = useNavigate();
  const { adminUser } = useAdminAuth();
  const actor = adminUser?.name || 'Admin';

  const [initialDraft, setInitialDraft] = useState<AdminDraftOrder | null>(null);
  const [form, setForm] = useState<AdminDraftOrder>(createBlankDraft);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});

  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [unsavedCancelOpen, setUnsavedCancelOpen] = useState(false);

  const recalculateTotals = useCallback(
    (draft: AdminDraftOrder, discountOverride?: number, shippingOverride?: number): AdminDraftOrder => {
      const subtotal = Number(
        draft.items.reduce((s, item) => s + item.unitPrice * item.quantity, 0).toFixed(2)
      );
      const discount = Math.max(0, discountOverride ?? draft.discount);
      const shippingFee = Math.max(0, shippingOverride ?? draft.shippingFee);
      const taxable = Math.max(0, subtotal - discount);
      const tax = Number((taxable * 0.08).toFixed(2));
      const total = Number(Math.max(0, taxable + shippingFee + tax).toFixed(2));
      return { ...draft, subtotal, discount, shippingFee, tax, total };
    },
    []
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const prods = await getAdminProducts();
      setProducts(prods);
      if (prods[0]) setSelectedProductId(prods[0].id);

      if (isNew) {
        const blank = createBlankDraft();
        if (prods[0]) {
          blank.items = [
            {
              id: `dli-${Date.now()}`,
              productId: prods[0].id,
              title: prods[0].title,
              sku: prods[0].sku,
              variantLabel: prods[0].variants[0]?.title || 'Default',
              imageUrl: prods[0].images[0]?.url || '',
              quantity: 1,
              unitPrice: prods[0].price,
            },
          ];
        }
        const computed = recalculateTotals(blank);
        setInitialDraft(computed);
        setForm(computed);
      } else {
        const found = await getAdminDraftOrderById(draftId!);
        if (!found) {
          setNotFound(true);
        } else {
          setInitialDraft(found);
          setForm(found);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [draftId, isNew, recalculateTotals]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isDirty = useMemo(() => {
    if (!initialDraft) return false;
    return JSON.stringify(initialDraft) !== JSON.stringify(form);
  }, [initialDraft, form]);

  const validate = (d: AdminDraftOrder): boolean => {
    const next: DraftErrors = {};
    if (d.items.length === 0) {
      next.items = 'Add at least one line item to this draft order.';
    }
    if (!d.customerName.trim()) {
      next.customerName = 'Customer name is required.';
    }
    if (!d.customerEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.customerEmail.trim())) {
      next.customerEmail = 'Enter a valid customer email address.';
    }
    if (!d.shippingAddress.fullAddress.trim()) {
      next.street = 'Street address is required.';
    }
    if (!d.shippingAddress.city.trim()) {
      next.city = 'City is required.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async (): Promise<AdminDraftOrder | null> => {
    if (!validate(form)) {
      toast.error('Please resolve the highlighted validation errors.');
      return null;
    }
    setSaving(true);
    try {
      const payload: AdminDraftOrder = recalculateTotals({
        ...form,
        shippingAddress: {
          ...form.shippingAddress,
          fullName: form.shippingAddress.fullName || form.customerName.trim(),
          phone: form.shippingAddress.phone || form.customerPhone.trim(),
        },
      });
      await saveAdminDraftOrder(payload);
      setInitialDraft(payload);
      setForm(payload);
      toast.success(`Saved draft order ${payload.draftNumber}`);
      if (isNew) {
        navigate(`/admin/draft-orders/${payload.id}`, { replace: true });
      }
      return payload;
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (initialDraft) {
      setForm(initialDraft);
      setErrors({});
      toast.info('Reverted unsaved draft order changes');
    }
  };

  const handleAddLineItem = () => {
    const prod = products.find((p) => p.id === selectedProductId);
    if (!prod) return;
    setErrors((e) => ({ ...e, items: undefined }));
    const existingIdx = form.items.findIndex((i) => i.productId === prod.id);
    let nextItems: AdminOrderLineItem[];
    if (existingIdx >= 0) {
      nextItems = form.items.map((it, idx) =>
        idx === existingIdx ? { ...it, quantity: it.quantity + 1 } : it
      );
    } else {
      nextItems = [
        ...form.items,
        {
          id: `dli-${Date.now()}`,
          productId: prod.id,
          title: prod.title,
          sku: prod.sku,
          variantLabel: prod.variants[0]?.title || 'Default',
          imageUrl: prod.images[0]?.url || '',
          quantity: 1,
          unitPrice: prod.price,
        },
      ];
    }
    setForm((prev) => recalculateTotals({ ...prev, items: nextItems }));
  };

  const handleConvertToOrder = async (markAsPaid: boolean) => {
    const saved = await handleSave();
    if (!saved) return;
    const { drafts, order } = await convertDraftToLiveOrder(saved.id, markAsPaid, actor);
    const updated = drafts.find((d) => d.id === saved.id);
    if (updated) {
      setInitialDraft(updated);
      setForm(updated);
    }
    toast.success(`Converted ${saved.draftNumber} into live order ${order.orderNumber}`);
    navigate(`/admin/orders/${order.id}`);
  };

  const handleSendInvoice = async () => {
    const updated = recalculateTotals({ ...form, status: 'Invoice Sent' });
    setForm(updated);
    if (!validate(updated)) return;
    await saveAdminDraftOrder(updated);
    setInitialDraft(updated);
    toast.success(`Invoice emailed to ${updated.customerEmail}`);
  };

  const handleDuplicate = async () => {
    const copy: AdminDraftOrder = {
      ...form,
      id: `dft-${Date.now()}`,
      draftNumber: `#DFT-${Math.floor(1050 + Math.random() * 8900)}`,
      status: 'Open',
      convertedOrderId: undefined,
      createdAt: new Date().toISOString(),
    };
    await saveAdminDraftOrder(copy);
    toast.success(`Duplicated as ${copy.draftNumber}`);
    navigate(`/admin/draft-orders/${copy.id}`);
  };

  const handleDelete = async () => {
    await deleteAdminDraftOrder(form.id);
    toast.success(`Deleted ${form.draftNumber}`);
    navigate('/admin/draft-orders');
  };

  if (notFound) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-3">
        <h1 className="font-display text-3xl font-medium text-ink">Draft order not found</h1>
        <p className="text-xs text-muted-text">No draft matched ID {draftId}.</p>
        <Button asChild>
          <Link to="/admin/draft-orders">Back to Draft Orders</Link>
        </Button>
      </div>
    );
  }

  const isCompleted = form.status === 'Completed';
  const overflowActions: DetailOverflowAction[] = [
    {
      id: 'send-invoice',
      label: 'Send invoice email',
      icon: <Mail className="h-3.5 w-3.5" />,
      disabled: isCompleted || form.status === 'Cancelled',
      onClick: () => void handleSendInvoice(),
    },
    {
      id: 'convert-paid',
      label: 'Convert & mark Paid',
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      disabled: isCompleted,
      onClick: () => void handleConvertToOrder(true),
    },
    {
      id: 'convert-unpaid',
      label: 'Convert as Payment Pending',
      icon: <ShoppingBag className="h-3.5 w-3.5" />,
      disabled: isCompleted,
      onClick: () => void handleConvertToOrder(false),
    },
    ...(!isNew
      ? [
          {
            id: 'delete',
            label: 'Delete draft order',
            icon: <Trash2 className="h-3.5 w-3.5" />,
            destructive: true,
            dividerBefore: true,
            onClick: () => setDeleteConfirmOpen(true),
          },
        ]
      : []),
  ];

  return (
    <>
      <AdminDetailTemplate
        loading={loading}
        backTo="/admin/draft-orders"
        backLabel="Back to Draft Orders"
        onBack={() =>
          isDirty ? setUnsavedCancelOpen(true) : navigate('/admin/draft-orders')
        }
        title={isNew ? 'Create Draft Order' : `Draft ${form.draftNumber}`}
        statusBadge={<SoftPill tone={STATUS_TONE[form.status]}>{form.status}</SoftPill>}
        subtitle={
          <span className="tabular-nums">
            {form.customerName || 'No customer assigned'} · {form.items.length} item(s) · $
            {form.total.toFixed(2)}
          </span>
        }
        onDuplicate={!isNew ? handleDuplicate : undefined}
        onPreview={() => setPreviewOpen(true)}
        previewLabel="Preview invoice"
        overflowActions={overflowActions}
        onSave={() => void handleSave()}
        saveLabel={isNew ? 'Save draft order' : 'Save changes'}
        saving={saving}
        isDirty={isDirty}
        onDiscard={handleDiscard}
        topSlot={
          <DetailStatusStepper
            steps={DRAFT_STEPS}
            currentStep={form.status}
            cancelledState={{
              active: form.status === 'Cancelled',
              label: 'Draft Cancelled',
              description: 'You can reopen this draft from the Status panel if needed.',
            }}
            onStepSelect={
              isCompleted
                ? undefined
                : (step) => {
                    if (step !== 'Completed') {
                      setForm({ ...form, status: step });
                    }
                  }
            }
          />
        }
        settingsRail={{
          status: (
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="dft-status">Draft Stage</Label>
                <select
                  id="dft-status"
                  disabled={isCompleted}
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as AdminDraftOrderStatus })
                  }
                  className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs font-medium text-ink disabled:opacity-60"
                >
                  <option value="Open">Open</option>
                  <option value="Invoice Sent">Invoice Sent</option>
                  {isCompleted && <option value="Completed">Completed</option>}
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              {!isCompleted ? (
                <div className="grid grid-cols-1 gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleConvertToOrder(true)}
                    className="min-h-[44px] lg:min-h-[36px] gap-1.5"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Convert to Paid Order</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleSendInvoice()}
                    className="min-h-[44px] lg:min-h-[36px] gap-1.5"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Send Invoice</span>
                  </Button>
                </div>
              ) : form.convertedOrderId ? (
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link to={`/admin/orders/${form.convertedOrderId}`}>
                    View Order #{form.convertedOrderId}
                  </Link>
                </Button>
              ) : null}
            </div>
          ),
          visibility: (
            <div className="space-y-2 text-xs">
              <p className="font-semibold text-ink">Client Invoice Delivery</p>
              <p className="text-[11px] text-muted-text">
                {form.customerEmail
                  ? `Invoices dispatch directly to ${form.customerEmail} with a secure checkout link.`
                  : 'Assign a customer email to send an interactive invoice.'}
              </p>
            </div>
          ),
          organization: (
            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-text">Channel</span>
                <span className="font-medium text-ink">Concierge / Manual</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-text">Created</span>
                <span className="font-medium text-ink">{form.createdAt.slice(0, 10)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-text">Line items</span>
                <span className="font-medium text-ink">
                  {form.items.reduce((s, it) => s + it.quantity, 0)} units
                </span>
              </div>
            </div>
          ),
          preview: (
            <div className="rounded-[18px] border border-line bg-cream p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-ink">{form.draftNumber}</span>
                <SoftPill tone={STATUS_TONE[form.status]}>{form.status}</SoftPill>
              </div>
              <p className="font-medium text-ink truncate">
                {form.customerName || 'Customer pending'}
              </p>
              <div className="border-t border-line pt-2 flex justify-between font-semibold text-ink tabular-nums">
                <span>Total due</span>
                <span>${form.total.toFixed(2)}</span>
              </div>
            </div>
          ),
        }}
      >
        {/* Line Items & Catalog Picker */}
        <DetailCard
          title="Line Items"
          icon={<Package className="h-4 w-4" />}
          description="Select catalog pieces, adjust quantities or custom unit pricing."
        >
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                aria-label="Select product to add"
                disabled={isCompleted}
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="flex-1 h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.sku}) — ${p.price.toFixed(2)}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                disabled={isCompleted}
                onClick={handleAddLineItem}
                className="min-h-[44px] lg:min-h-[36px] gap-1.5 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add product</span>
              </Button>
            </div>

            <FieldError message={errors.items} />

            {form.items.length === 0 ? (
              <div className="rounded-[16px] border border-dashed border-line p-6 text-center text-xs text-muted-text">
                No items added to this draft yet. Pick a product above to begin.
              </div>
            ) : (
              <div className="divide-y divide-line border border-line rounded-[16px] overflow-hidden">
                {form.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs bg-surface"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-11 h-12 rounded-[10px] object-cover bg-surface-subtle shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-12 rounded-[10px] bg-surface-subtle shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-ink truncate">{item.title}</p>
                        <p className="text-[11px] text-muted-text font-mono truncate">
                          {item.sku} · {item.variantLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="space-y-0.5">
                        <span className="block text-[10px] text-muted-text">Unit ($)</span>
                        <Input
                          type="number"
                          step="0.01"
                          disabled={isCompleted}
                          value={item.unitPrice}
                          onChange={(e) => {
                            const price = Math.max(0, Number(e.target.value) || 0);
                            const nextItems = form.items.map((it, i) =>
                              i === idx ? { ...it, unitPrice: price } : it
                            );
                            setForm((p) => recalculateTotals({ ...p, items: nextItems }));
                          }}
                          className="h-9 w-24 text-end tabular-nums text-xs"
                        />
                      </div>

                      <div className="space-y-0.5">
                        <span className="block text-[10px] text-muted-text">Qty</span>
                        <Input
                          type="number"
                          min={1}
                          disabled={isCompleted}
                          value={item.quantity}
                          onChange={(e) => {
                            const qty = Math.max(1, Number(e.target.value) || 1);
                            const nextItems = form.items.map((it, i) =>
                              i === idx ? { ...it, quantity: qty } : it
                            );
                            setForm((p) => recalculateTotals({ ...p, items: nextItems }));
                          }}
                          className="h-9 w-16 text-end tabular-nums text-xs"
                        />
                      </div>

                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextItems = form.items.filter((_, i) => i !== idx);
                            setForm((p) => recalculateTotals({ ...p, items: nextItems }));
                          }}
                          aria-label={`Remove ${item.title}`}
                          className="mt-4 w-9 h-9 rounded-full flex items-center justify-center text-error hover:bg-error-soft cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DetailCard>

        {/* Pricing Adjustments */}
        <DetailCard
          title="Pricing & Adjustments"
          icon={<FilePlus2 className="h-4 w-4" />}
          description="Apply custom trade discounts, bespoke shipping fees, and automatic tax calculation."
        >
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="dft-discount">Custom Discount ($)</Label>
                <Input
                  id="dft-discount"
                  type="number"
                  step="0.01"
                  disabled={isCompleted}
                  value={form.discount}
                  onChange={(e) => {
                    const disc = Math.max(0, Number(e.target.value) || 0);
                    setForm((p) => recalculateTotals(p, disc, undefined));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dft-ship">Shipping Fee ($)</Label>
                <Input
                  id="dft-ship"
                  type="number"
                  step="0.01"
                  disabled={isCompleted}
                  value={form.shippingFee}
                  onChange={(e) => {
                    const ship = Math.max(0, Number(e.target.value) || 0);
                    setForm((p) => recalculateTotals(p, undefined, ship));
                  }}
                />
              </div>
            </div>

            <div className="rounded-[16px] border border-line bg-surface-tint p-4 space-y-2 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-text">Subtotal</span>
                <span>${form.subtotal.toFixed(2)}</span>
              </div>
              {form.discount > 0 && (
                <div className="flex justify-between text-forest dark:text-sage">
                  <span>Custom Discount</span>
                  <span>-${form.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-text">Shipping</span>
                <span>{form.shippingFee === 0 ? 'Complimentary' : `$${form.shippingFee.toFixed(2)}`}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-text">Estimated Tax (8%)</span>
                <span>${form.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm border-t border-line pt-2.5 text-ink">
                <span>Draft Total</span>
                <span>${form.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </DetailCard>

        {/* Customer & Shipping Address */}
        <DetailCard
          title="Customer & Shipping Address"
          icon={<MapPin className="h-4 w-4" />}
          description="Specify customer contact information and destination address."
        >
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="dft-cust-name">Customer Name *</Label>
                <Input
                  id="dft-cust-name"
                  disabled={isCompleted}
                  value={form.customerName}
                  onChange={(e) => {
                    setErrors((er) => ({ ...er, customerName: undefined }));
                    setForm({ ...form, customerName: e.target.value });
                  }}
                  placeholder="Rachel Kim"
                />
                <FieldError message={errors.customerName} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dft-cust-email">Email Address *</Label>
                <Input
                  id="dft-cust-email"
                  type="email"
                  disabled={isCompleted}
                  value={form.customerEmail}
                  onChange={(e) => {
                    setErrors((er) => ({ ...er, customerEmail: undefined }));
                    setForm({ ...form, customerEmail: e.target.value });
                  }}
                  placeholder="rachel@atelier.com"
                />
                <FieldError message={errors.customerEmail} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dft-cust-phone">Phone Number</Label>
                <Input
                  id="dft-cust-phone"
                  disabled={isCompleted}
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  placeholder="+1 (415) 555-0144"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-line">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dft-street">Street Address *</Label>
                <Input
                  id="dft-street"
                  disabled={isCompleted}
                  value={form.shippingAddress.fullAddress}
                  onChange={(e) => {
                    setErrors((er) => ({ ...er, street: undefined }));
                    setForm({
                      ...form,
                      shippingAddress: { ...form.shippingAddress, fullAddress: e.target.value },
                    });
                  }}
                  placeholder="742 Hayes St, Suite 3"
                />
                <FieldError message={errors.street} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dft-city">City *</Label>
                <Input
                  id="dft-city"
                  disabled={isCompleted}
                  value={form.shippingAddress.city}
                  onChange={(e) => {
                    setErrors((er) => ({ ...er, city: undefined }));
                    setForm({
                      ...form,
                      shippingAddress: { ...form.shippingAddress, city: e.target.value },
                    });
                  }}
                />
                <FieldError message={errors.city} />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label htmlFor="dft-state">State / Region</Label>
                  <Input
                    id="dft-state"
                    disabled={isCompleted}
                    value={form.shippingAddress.state}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        shippingAddress: { ...form.shippingAddress, state: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dft-postal">Postal Code</Label>
                  <Input
                    id="dft-postal"
                    disabled={isCompleted}
                    value={form.shippingAddress.postalCode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        shippingAddress: { ...form.shippingAddress, postalCode: e.target.value },
                      })
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        </DetailCard>

        {/* Notes */}
        <DetailCard
          title="Order & Invoice Notes"
          icon={<FileText className="h-4 w-4" />}
          description="Internal fulfillment context or special concierge instructions included on the invoice."
        >
          <textarea
            rows={3}
            disabled={isCompleted}
            value={form.note || ''}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="e.g. VIP showroom styling pull — include complimentary linen dust bags."
            className="w-full rounded-[14px] border border-line bg-surface p-3 text-xs text-ink"
          />
        </DetailCard>
      </AdminDetailTemplate>

      {/* Invoice Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Client Invoice Preview — {form.draftNumber}
            </DialogTitle>
          </DialogHeader>
          <div className="rounded-[20px] border border-line bg-cream p-5 space-y-3 text-xs">
            <div className="flex justify-between items-start border-b border-line pb-3">
              <div>
                <p className="font-display text-lg font-semibold">{STORE_CONFIG.brandName}</p>
                <p className="text-muted-text">To: {form.customerName || 'Customer'}</p>
                <p className="text-muted-text">{form.customerEmail}</p>
              </div>
              <SoftPill tone={STATUS_TONE[form.status]}>{form.status}</SoftPill>
            </div>
            <div className="space-y-1.5">
              {form.items.map((it) => (
                <div key={it.id} className="flex justify-between tabular-nums">
                  <span>
                    {it.title} × {it.quantity}
                  </span>
                  <span className="font-medium">${(it.unitPrice * it.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-line pt-2 flex justify-between font-bold text-sm tabular-nums">
              <span>Amount Due</span>
              <span>${form.total.toFixed(2)}</span>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPreviewOpen(false)}>
              Close
            </Button>
            {!isCompleted && (
              <Button
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  void handleSendInvoice();
                }}
              >
                Send Invoice
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={`Delete draft ${form.draftNumber}?`}
        description="This permanently removes this draft order."
        confirmLabel="Delete draft"
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={unsavedCancelOpen}
        onOpenChange={setUnsavedCancelOpen}
        title="Discard unsaved draft order edits?"
        description="Your line item or customer address changes have not been saved."
        confirmLabel="Discard edits"
        onConfirm={() => navigate('/admin/draft-orders')}
      />
    </>
  );
}
