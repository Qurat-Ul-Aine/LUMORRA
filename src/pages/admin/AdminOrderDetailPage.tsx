import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CreditCard,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  PackageCheck,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Truck,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  addOrderInternalNote,
  addOrderTracking,
  getAdminOrderById,
  issueOrderRefund,
  saveAdminDraftOrder,
  toggleOrderRiskFlag,
  updateAdminOrderStatus,
  updateOrderShippingAddress,
} from '@/src/api/admin/ordersApi';
import {
  AdminDetailTemplate,
  DetailCard,
  DetailOverflowAction,
  DetailStatusStepper,
  FieldError,
  StepperStep,
} from '@/src/components/admin/AdminDetailTemplate';
import { AdminAvatar, SoftPill, SoftPillTone } from '@/src/components/admin/AdminListTemplate';
import { ConfirmDialog } from '@/src/components/admin/ConfirmDialog';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { STORE_CONFIG } from '@/src/config/store';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { cn } from '@/src/lib/utils';
import { ShippingAddress } from '@/src/types';
import { AdminDraftOrder, AdminOrder, AdminOrderEvent, AdminOrderStatus } from '@/src/types/admin';

const ORDER_STEPS: StepperStep<AdminOrderStatus>[] = [
  { id: 'Pending', label: 'Pending', caption: 'Placed' },
  { id: 'Confirmed', label: 'Confirmed', caption: 'Verified' },
  { id: 'Packed', label: 'Packed', caption: 'Ready' },
  { id: 'Shipped', label: 'Shipped', caption: 'Dispatched' },
  { id: 'Out for delivery', label: 'Out for delivery', caption: 'Last mile' },
  { id: 'Delivered', label: 'Delivered', caption: 'Completed' },
];

const STATUS_TONE: Record<AdminOrderStatus, SoftPillTone> = {
  Pending: 'warning',
  Confirmed: 'forest',
  Packed: 'forest',
  Shipped: 'sage',
  'Out for delivery': 'sage',
  Delivered: 'success',
  Cancelled: 'error',
};

const TIMELINE_ICON_MAP: Record<
  AdminOrderEvent['type'],
  { icon: typeof CheckCircle2; tone: string }
> = {
  payment: { icon: CreditCard, tone: 'bg-success-soft text-success' },
  shipping: { icon: Truck, tone: 'bg-forest-soft text-forest dark:text-sage' },
  status: { icon: PackageCheck, tone: 'bg-surface-subtle text-ink' },
  note: { icon: MessageSquare, tone: 'bg-warning-soft text-warning' },
  system: { icon: Sparkles, tone: 'bg-blush-soft text-ink dark:text-blush dark:bg-blush/15' },
};

export function AdminOrderDetailPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { adminUser } = useAdminAuth();
  const actor = adminUser?.name || 'Admin';

  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Staged editable fields (tracked for Save / Unsaved Changes bar)
  const [draftStatus, setDraftStatus] = useState<AdminOrderStatus>('Pending');
  const [draftCarrier, setDraftCarrier] = useState('DHL Express');
  const [draftTracking, setDraftTracking] = useState('');
  const [draftRiskLevel, setDraftRiskLevel] = useState<'Low' | 'Medium' | 'High'>('Low');
  const [draftRiskReason, setDraftRiskReason] = useState('');
  const [draftAddress, setDraftAddress] = useState<ShippingAddress | null>(null);
  const [addressError, setAddressError] = useState<string | undefined>();
  const [noteInput, setNoteInput] = useState('');

  // Dialogs & Print states
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('Customer requested partial adjustment');
  const [refundError, setRefundError] = useState<string | undefined>();
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [shippedEmailPreview, setShippedEmailPreview] = useState(false);
  const [printMode, setPrintMode] = useState<'none' | 'invoice' | 'packing-slip'>('none');

  const syncDraftsFromOrder = useCallback((data: AdminOrder) => {
    setDraftStatus(data.status);
    setDraftCarrier(data.carrier || 'DHL Express');
    setDraftTracking(data.trackingNumber || '');
    setDraftRiskLevel(data.riskLevel);
    setDraftRiskReason(data.riskReason || '');
    setDraftAddress(data.shippingAddress);
    setRefundAmount(String(Math.max(0, data.total - data.refundedAmount).toFixed(2)));
    setAddressError(undefined);
  }, []);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    try {
      const data = await getAdminOrderById(orderId);
      setOrder(data);
      if (data) syncDraftsFromOrder(data);
    } finally {
      setLoading(false);
    }
  }, [orderId, syncDraftsFromOrder]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const isDirty = useMemo(() => {
    if (!order || !draftAddress) return false;
    return (
      draftStatus !== order.status ||
      draftCarrier !== (order.carrier || 'DHL Express') ||
      draftTracking !== (order.trackingNumber || '') ||
      draftRiskLevel !== order.riskLevel ||
      draftRiskReason !== (order.riskReason || '') ||
      JSON.stringify(draftAddress) !== JSON.stringify(order.shippingAddress)
    );
  }, [order, draftStatus, draftCarrier, draftTracking, draftRiskLevel, draftRiskReason, draftAddress]);

  const handleSaveChanges = async () => {
    if (!order || !draftAddress) return;
    if (!draftAddress.fullName.trim() || !draftAddress.fullAddress.trim() || !draftAddress.city.trim()) {
      setAddressError('Recipient name, street address, and city are required.');
      toast.error('Please fix shipping address fields before saving.');
      return;
    }

    setSaving(true);
    try {
      let current = order;

      if (draftStatus !== current.status) {
        current = await updateAdminOrderStatus(current.id, draftStatus, actor);
      }

      if (
        draftTracking.trim() &&
        (draftTracking.trim() !== (current.trackingNumber || '') ||
          draftCarrier.trim() !== (current.carrier || 'DHL Express'))
      ) {
        current = await addOrderTracking(
          current.id,
          draftCarrier.trim() || 'DHL Express',
          draftTracking.trim(),
          actor
        );
      }

      if (
        draftRiskLevel !== current.riskLevel ||
        draftRiskReason.trim() !== (current.riskReason || '')
      ) {
        current = await toggleOrderRiskFlag(
          current.id,
          draftRiskLevel,
          draftRiskReason.trim(),
          actor
        );
      }

      if (JSON.stringify(draftAddress) !== JSON.stringify(current.shippingAddress)) {
        current = await updateOrderShippingAddress(current.id, draftAddress, actor);
      }

      setOrder(current);
      syncDraftsFromOrder(current);
      toast.success(`Saved updates for ${current.orderNumber}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (order) {
      syncDraftsFromOrder(order);
      toast.info('Reverted unsaved order edits');
    }
  };

  const handleDuplicateAsDraft = async () => {
    if (!order) return;
    const newDraft: AdminDraftOrder = {
      id: `dft-${Date.now()}`,
      draftNumber: `#DFT-${Math.floor(1050 + Math.random() * 8900)}`,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      shippingAddress: order.shippingAddress,
      items: order.items.map((it, idx) => ({ ...it, id: `dli-${Date.now()}-${idx}` })),
      subtotal: order.subtotal,
      discount: order.discount,
      shippingFee: order.shippingFee,
      tax: order.tax,
      total: order.total,
      status: 'Open',
      note: `Duplicated from ${order.orderNumber}`,
      createdAt: new Date().toISOString(),
    };
    await saveAdminDraftOrder(newDraft);
    toast.success(`Duplicated ${order.orderNumber} into draft ${newDraft.draftNumber}`);
    navigate(`/admin/draft-orders/${newDraft.id}`);
  };

  const handleIssueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    const remaining = Math.max(0, Number((order.total - order.refundedAmount).toFixed(2)));
    const num = Number(refundAmount);
    if (Number.isNaN(num) || num <= 0 || num > remaining + 0.01) {
      setRefundError(`Enter an amount between $0.01 and $${remaining.toFixed(2)}.`);
      return;
    }
    setRefundError(undefined);
    const updated = await issueOrderRefund(
      order.id,
      num,
      refundReason.trim() || 'Admin refund',
      actor
    );
    setOrder(updated);
    syncDraftsFromOrder(updated);
    setRefundOpen(false);
    toast.success(`Issued $${num.toFixed(2)} refund`);
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    const updated = await updateAdminOrderStatus(order.id, 'Cancelled', actor);
    setOrder(updated);
    syncDraftsFromOrder(updated);
    toast.success(`${order.orderNumber} marked Cancelled`);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !noteInput.trim()) return;
    const updated = await addOrderInternalNote(order.id, noteInput.trim(), actor);
    setOrder(updated);
    setNoteInput('');
    toast.success('Internal note added');
  };

  if (!loading && !order) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-3">
        <h1 className="font-display text-3xl font-medium text-ink">Order not found</h1>
        <p className="text-xs text-muted-text">No order matched reference {orderId}.</p>
        <Button asChild>
          <Link to="/admin/orders">Back to Orders</Link>
        </Button>
      </div>
    );
  }

  if (printMode !== 'none' && order) {
    const isInvoice = printMode === 'invoice';
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-line bg-surface p-4 shadow-card">
          <div>
            <h2 className="font-display text-2xl font-medium text-ink">
              {isInvoice ? 'Printable Invoice' : 'Printable Packing Slip'} — {order.orderNumber}
            </h2>
            <p className="text-xs text-muted-text">Clean A4 / Letter formatted document.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => setPrintMode('none')}>
              Back to Order
            </Button>
            <Button type="button" onClick={() => window.print()} className="gap-1.5">
              <Printer className="h-4 w-4" />
              <span>Print {isInvoice ? 'Invoice' : 'Packing Slip'}</span>
            </Button>
          </div>
        </div>

        <div className="bg-surface border border-line rounded-[24px] p-4 sm:p-8 text-ink space-y-6 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="font-display text-3xl font-semibold tracking-[0.16em]">
                {STORE_CONFIG.brandName}
              </p>
              <p className="text-xs text-muted-text mt-1">{STORE_CONFIG.contact.email}</p>
              <p className="text-xs text-muted-text">{STORE_CONFIG.contact.phone}</p>
            </div>
            <div className="text-end text-xs space-y-1">
              <p className="eyebrow text-[10px] text-muted-text">
                {isInvoice ? 'Tax Invoice' : 'Warehouse Packing Slip'}
              </p>
              <p className="font-mono font-bold text-base">{order.orderNumber}</p>
              <p className="text-muted-text">Issued: {order.createdAt.slice(0, 10)}</p>
              {order.trackingNumber && (
                <p className="text-muted-text">
                  {order.carrier}: {order.trackingNumber}
                </p>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 text-xs">
            <div>
              <p className="eyebrow text-[10px] text-muted-text">Ship To</p>
              <p className="font-semibold mt-1">{order.shippingAddress.fullName}</p>
              <p>{order.shippingAddress.fullAddress}</p>
              <p>
                {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                {order.shippingAddress.postalCode}
              </p>
              <p>{order.shippingAddress.country}</p>
              <p>{order.shippingAddress.phone}</p>
            </div>
            {isInvoice && (
              <div>
                <p className="eyebrow text-[10px] text-muted-text">Bill To</p>
                <p className="font-semibold mt-1">{order.billingAddress.fullName}</p>
                <p>{order.billingAddress.fullAddress}</p>
                <p>
                  {order.billingAddress.city}, {order.billingAddress.state}{' '}
                  {order.billingAddress.postalCode}
                </p>
                <p>{order.billingAddress.country}</p>
                <p className="mt-1 text-muted-text">
                  Payment: {order.paymentMethod.toUpperCase()}
                  {order.cardLast4 ? ` •••• ${order.cardLast4}` : ''} ({order.paymentStatus})
                </p>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-t border-line min-w-[460px]">
              <thead>
                <tr className="border-b border-line text-muted-text">
                  <th className="py-2.5 text-start">Item</th>
                  <th className="py-2.5 text-start">SKU</th>
                  <th className="py-2.5 text-end">Qty</th>
                  {isInvoice && <th className="py-2.5 text-end">Unit Price</th>}
                  {isInvoice && <th className="py-2.5 text-end">Line Total</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5">
                      <p className="font-medium">{item.title}</p>
                      <p className="text-[11px] text-muted-text">{item.variantLabel}</p>
                    </td>
                    <td className="py-2.5 font-mono">{item.sku}</td>
                    <td className="py-2.5 text-end tabular-nums">{item.quantity}</td>
                    {isInvoice && (
                      <td className="py-2.5 text-end tabular-nums">${item.unitPrice.toFixed(2)}</td>
                    )}
                    {isInvoice && (
                      <td className="py-2.5 text-end font-semibold tabular-nums">
                        ${(item.unitPrice * item.quantity).toFixed(2)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isInvoice && (
            <div className="flex justify-end border-t border-line pt-4">
              <div className="w-64 space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-muted-text">Subtotal</span>
                  <span>${order.subtotal.toFixed(2)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-forest dark:text-sage">
                    <span>Discount</span>
                    <span>-${order.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-text">Shipping</span>
                  <span>{order.shippingFee === 0 ? 'Free' : `$${order.shippingFee.toFixed(2)}`}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-text">Tax</span>
                  <span>${order.tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm border-t border-line pt-2">
                  <span>Total</span>
                  <span>${order.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const remainingRefundable = order
    ? Math.max(0, Number((order.total - order.refundedAmount).toFixed(2)))
    : 0;

  const overflowActions: DetailOverflowAction[] = order
    ? [
        {
          id: 'invoice',
          label: 'Print invoice',
          icon: <FileText className="h-3.5 w-3.5" />,
          onClick: () => setPrintMode('invoice'),
        },
        {
          id: 'packing-slip',
          label: 'Print packing slip',
          icon: <Printer className="h-3.5 w-3.5" />,
          onClick: () => setPrintMode('packing-slip'),
        },
        {
          id: 'resend',
          label: 'Resend confirmation',
          icon: <Mail className="h-3.5 w-3.5" />,
          onClick: () => toast.success(`Confirmation email resent to ${order.customerEmail}`),
        },
        {
          id: 'refund',
          label: 'Issue refund',
          icon: <RefreshCw className="h-3.5 w-3.5" />,
          disabled: remainingRefundable <= 0,
          dividerBefore: true,
          onClick: () => setRefundOpen(true),
        },
        {
          id: 'cancel',
          label: 'Cancel order',
          icon: <Ban className="h-3.5 w-3.5" />,
          destructive: true,
          disabled: order.status === 'Cancelled' || order.status === 'Delivered',
          onClick: () => setCancelConfirmOpen(true),
        },
      ]
    : [];

  return (
    <>
      <AdminDetailTemplate
        loading={loading}
        backTo="/admin/orders"
        backLabel="Back to Orders"
        title={order?.orderNumber || 'Order Detail'}
        statusBadge={
          order && (
            <div className="flex flex-wrap items-center gap-2">
              <SoftPill tone={STATUS_TONE[draftStatus]}>{draftStatus}</SoftPill>
              <SoftPill
                tone={
                  order.paymentStatus === 'Paid'
                    ? 'success'
                    : order.paymentStatus === 'Pending'
                      ? 'warning'
                      : 'error'
                }
              >
                {order.paymentStatus}
              </SoftPill>
              {draftRiskLevel !== 'Low' && (
                <SoftPill tone="error">
                  <AlertTriangle className="h-3 w-3" />
                  {draftRiskLevel} Risk
                </SoftPill>
              )}
            </div>
          )
        }
        subtitle={
          order && (
            <span className="tabular-nums">
              Placed on {order.createdAt.slice(0, 16).replace('T', ' ')} · {order.items.length} line
              item(s) · {order.customerName}
            </span>
          )
        }
        onDuplicate={order ? handleDuplicateAsDraft : undefined}
        duplicateLabel="Duplicate as draft"
        onPreview={order ? () => setShippedEmailPreview(true) : undefined}
        previewLabel="Preview email"
        overflowActions={overflowActions}
        onSave={handleSaveChanges}
        saveLabel="Save order"
        saveDisabled={!isDirty}
        saving={saving}
        isDirty={isDirty}
        onDiscard={handleDiscard}
        topSlot={
          order && (
            <DetailStatusStepper
              steps={ORDER_STEPS}
              currentStep={draftStatus}
              cancelledState={{
                active: draftStatus === 'Cancelled',
                label: 'Order Cancelled',
                description:
                  order.paymentStatus === 'Refunded'
                    ? 'Full payment has been refunded to the customer.'
                    : 'Use the actions menu to issue any remaining refund or change status below.',
              }}
              onStepSelect={(nextStep) => setDraftStatus(nextStep)}
            />
          )
        }
        settingsRail={
          order
            ? {
            status: (
              <div className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="ord-status-select">Fulfillment Stage</Label>
                  <select
                    id="ord-status-select"
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as AdminOrderStatus)}
                    className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs font-medium text-ink"
                  >
                    {ORDER_STEPS.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="rounded-[14px] bg-surface-tint border border-line p-3 space-y-1.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-muted-text">Payment status</span>
                    <span className="font-semibold text-ink">{order.paymentStatus}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">Fulfillment</span>
                    <span className="font-semibold text-ink">{order.fulfillmentStatus}</span>
                  </div>
                </div>
              </div>
            ),
            visibility: (
              <div className="space-y-3 text-xs">
                <p className="text-[11px] text-muted-text">
                  Customer portal updates reflect the saved stage and tracking number in real time.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => toast.success(`Order status link sent to ${order.customerEmail}`)}
                    className="min-h-[44px] lg:min-h-[34px] text-xs gap-1.5 flex-1"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Resend receipt</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPrintMode('invoice')}
                    className="min-h-[44px] lg:min-h-[34px] text-xs gap-1.5"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Invoice</span>
                  </Button>
                </div>
              </div>
            ),
            organization: (
              <div className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="ord-risk-level">Fraud &amp; Risk Level</Label>
                  <select
                    id="ord-risk-level"
                    value={draftRiskLevel}
                    onChange={(e) => setDraftRiskLevel(e.target.value as 'Low' | 'Medium' | 'High')}
                    className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs font-medium text-ink"
                  >
                    <option value="Low">Low Risk</option>
                    <option value="Medium">Medium Risk</option>
                    <option value="High">High Risk</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ord-risk-note">Risk Assessment Note</Label>
                  <Input
                    id="ord-risk-note"
                    value={draftRiskReason}
                    onChange={(e) => setDraftRiskReason(e.target.value)}
                    placeholder="AVS & billing velocity matched cleanly"
                    className="text-xs"
                  />
                </div>
                <div
                  className={cn(
                    'p-3 rounded-[14px] border text-[11px] flex items-start gap-2',
                    draftRiskLevel === 'High'
                      ? 'bg-error-soft border-error-border text-error'
                      : draftRiskLevel === 'Medium'
                        ? 'bg-warning-soft border-warning-border text-warning'
                        : 'bg-success-soft border-success-border text-success'
                  )}
                >
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    {draftRiskReason.trim() || 'AVS & billing velocity matched cleanly.'}
                  </span>
                </div>
              </div>
            ),
            preview: (
              <div className="rounded-[18px] border border-line bg-cream p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-ink">{order.orderNumber}</span>
                  <SoftPill tone={STATUS_TONE[draftStatus]}>{draftStatus}</SoftPill>
                </div>
                <p className="text-[11px] text-muted-text">
                  {draftTracking
                    ? `${draftCarrier} · ${draftTracking}`
                    : 'Awaiting carrier tracking assignment'}
                </p>
                <div className="border-t border-line pt-2 flex justify-between font-semibold text-ink tabular-nums">
                  <span>{order.items.reduce((s, i) => s + i.quantity, 0)} items</span>
                  <span>${order.total.toFixed(2)}</span>
                </div>
              </div>
            ),
            }
            : undefined
        }
      >
        {order && (
          <>
            {/* Line Items */}
            <DetailCard
              title="Order Items"
              icon={<PackageCheck className="h-4 w-4" />}
              description={`${order.items.length} product line(s) awaiting or under fulfillment.`}
              noBodyPadding
            >
              <div className="divide-y divide-line">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 sm:px-6 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-14 h-16 rounded-[14px] object-cover bg-surface-subtle border border-line shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink truncate text-sm">{item.title}</p>
                        <p className="text-muted-text mt-0.5">
                          {item.variantLabel} · <span className="font-mono">{item.sku}</span>
                        </p>
                      </div>
                    </div>
                    <div className="text-end tabular-nums shrink-0">
                      <p className="text-muted-text">
                        ${item.unitPrice.toFixed(2)} × {item.quantity}
                      </p>
                      <p className="font-semibold text-ink mt-0.5 text-sm">
                        ${(item.unitPrice * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </DetailCard>

            {/* Payment Summary */}
            <DetailCard
              title="Payment Summary"
              icon={<CreditCard className="h-4 w-4" />}
              description={`Settled via ${order.paymentMethod.toUpperCase()}${order.cardLast4 ? ` •••• ${order.cardLast4}` : ''}.`}
              headerAction={
                remainingRefundable > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRefundOpen(true)}
                    className="min-h-[44px] lg:min-h-[34px] text-xs gap-1.5 text-error border-error-border hover:bg-error-soft"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Issue Refund</span>
                  </Button>
                )
              }
            >
              <div className="space-y-2.5 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-muted-text">
                    Subtotal ({order.items.reduce((s, i) => s + i.quantity, 0)} items)
                  </span>
                  <span className="text-ink">${order.subtotal.toFixed(2)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-forest dark:text-sage">
                    <span>Discount</span>
                    <span>-${order.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-text">Shipping</span>
                  <span className="text-ink">
                    {order.shippingFee === 0 ? 'Complimentary' : `$${order.shippingFee.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-text">Estimated Tax</span>
                  <span className="text-ink">${order.tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm border-t border-line pt-3 text-ink">
                  <span>Order Total</span>
                  <span>${order.total.toFixed(2)}</span>
                </div>
                {order.refundedAmount > 0 && (
                  <div className="flex justify-between text-error font-medium pt-1">
                    <span>Refunded to customer</span>
                    <span>-${order.refundedAmount.toFixed(2)}</span>
                  </div>
                )}
              </div>
            </DetailCard>

            {/* Carrier Tracking Card */}
            <DetailCard
              title="Carrier & Tracking"
              icon={<Truck className="h-4 w-4" />}
              description="Assign carrier and tracking number; saving marks the shipment in transit."
              headerAction={
                draftTracking && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShippedEmailPreview(true)}
                    className="min-h-[44px] lg:min-h-[34px] text-xs gap-1.5"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Preview email</span>
                  </Button>
                )
              }
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ord-carrier">Shipping Carrier</Label>
                  <Input
                    id="ord-carrier"
                    value={draftCarrier}
                    onChange={(e) => setDraftCarrier(e.target.value)}
                    placeholder="DHL Express, UPS Priority, FedEx"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ord-tracking">Tracking Number</Label>
                  <Input
                    id="ord-tracking"
                    value={draftTracking}
                    onChange={(e) => setDraftTracking(e.target.value)}
                    placeholder="e.g. DHL-90841129"
                    className="font-mono"
                  />
                </div>
              </div>
            </DetailCard>

            {/* Customer + Shipping & Billing Addresses */}
            <DetailCard
              title="Customer & Addresses"
              icon={<MapPin className="h-4 w-4" />}
              description="Edit the delivery destination or review customer profile details."
            >
              <div className="space-y-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line bg-surface-tint p-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <AdminAvatar name={order.customerName} />
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">{order.customerName}</p>
                      <p className="text-muted-text truncate">{order.customerEmail}</p>
                    </div>
                  </div>
                  <Button
                    asChild
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[44px] lg:min-h-[34px] gap-1.5"
                  >
                    <Link to={`/admin/customers/${order.customerId}`}>
                      <User className="h-3.5 w-3.5" />
                      <span>Customer profile</span>
                    </Link>
                  </Button>
                </div>

                {draftAddress && (
                  <div className="grid md:grid-cols-2 gap-5">
                    <div className="space-y-3">
                      <p className="eyebrow text-[10px] text-muted-text">Editable Shipping Address</p>
                      <div className="space-y-2.5">
                        <div className="space-y-1">
                          <Label htmlFor="ship-name">Recipient *</Label>
                          <Input
                            id="ship-name"
                            value={draftAddress.fullName}
                            onChange={(e) => {
                              setAddressError(undefined);
                              setDraftAddress({ ...draftAddress, fullName: e.target.value });
                            }}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="ship-street">Street Address *</Label>
                          <Input
                            id="ship-street"
                            value={draftAddress.fullAddress}
                            onChange={(e) => {
                              setAddressError(undefined);
                              setDraftAddress({ ...draftAddress, fullAddress: e.target.value });
                            }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <Label htmlFor="ship-city">City *</Label>
                            <Input
                              id="ship-city"
                              value={draftAddress.city}
                              onChange={(e) => {
                                setAddressError(undefined);
                                setDraftAddress({ ...draftAddress, city: e.target.value });
                              }}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="ship-postal">Postal Code</Label>
                            <Input
                              id="ship-postal"
                              value={draftAddress.postalCode}
                              onChange={(e) =>
                                setDraftAddress({ ...draftAddress, postalCode: e.target.value })
                              }
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <Label htmlFor="ship-state">State / Region</Label>
                            <Input
                              id="ship-state"
                              value={draftAddress.state}
                              onChange={(e) =>
                                setDraftAddress({ ...draftAddress, state: e.target.value })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="ship-country">Country</Label>
                            <Input
                              id="ship-country"
                              value={draftAddress.country}
                              onChange={(e) =>
                                setDraftAddress({ ...draftAddress, country: e.target.value })
                              }
                            />
                          </div>
                        </div>
                        <FieldError message={addressError} />
                      </div>
                    </div>

                    <div className="space-y-2 rounded-[16px] border border-line bg-surface-tint p-4 h-fit">
                      <p className="eyebrow text-[10px] text-muted-text">Billing Address</p>
                      <p className="font-semibold text-ink pt-1">{order.billingAddress.fullName}</p>
                      <p className="text-ink">{order.billingAddress.fullAddress}</p>
                      <p className="text-ink">
                        {order.billingAddress.city}, {order.billingAddress.state}{' '}
                        {order.billingAddress.postalCode}
                      </p>
                      <p className="text-muted-text">{order.billingAddress.country}</p>
                      <p className="text-muted-text pt-1">{order.billingAddress.phone}</p>
                    </div>
                  </div>
                )}
              </div>
            </DetailCard>

            {/* Timeline & Internal Notes */}
            <DetailCard
              title="Order Timeline & Internal Notes"
              icon={<MessageSquare className="h-4 w-4" />}
              description="Chronological audit trail of payments, carrier scans, and private team notes."
            >
              <div className="space-y-4">
                <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Leave a private fulfillment or support note..."
                    className="h-11 lg:h-9 text-xs"
                  />
                  <Button type="submit" size="sm" className="min-h-[44px] lg:min-h-[36px] shrink-0">
                    Post Note
                  </Button>
                </form>

                <div className="space-y-3 pt-1">
                  {order.timeline.map((ev) => {
                    const meta = TIMELINE_ICON_MAP[ev.type] || TIMELINE_ICON_MAP.system;
                    const Icon = meta.icon;
                    return (
                      <div
                        key={ev.id}
                        className="flex items-start gap-3 text-xs rounded-[14px] border border-line/70 bg-surface-tint/40 p-3"
                      >
                        <span
                          className={cn(
                            'h-7 w-7 rounded-full flex items-center justify-center shrink-0 mt-0.5',
                            meta.tone
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-ink">{ev.title}</p>
                          {ev.detail && <p className="text-muted-text mt-0.5">{ev.detail}</p>}
                          <p className="text-[11px] text-muted-text mt-1 tabular-nums">
                            {ev.actor} · {ev.createdAt}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </DetailCard>
          </>
        )}
      </AdminDetailTemplate>

      {/* Shipped Email Preview Modal */}
      {order && (
        <Dialog open={shippedEmailPreview} onOpenChange={setShippedEmailPreview}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader className="pe-12">
              <DialogTitle className="font-display text-2xl font-medium flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-forest dark:text-sage" />
                <span>Customer Notification Preview</span>
              </DialogTitle>
            </DialogHeader>
            <div className="rounded-[24px] border border-line bg-cream p-5 space-y-3 text-xs text-ink">
              <p className="text-[11px] text-muted-text">
                To: {order.customerEmail} · Subject: Update on your {STORE_CONFIG.brandName} order{' '}
                {order.orderNumber}
              </p>
              <div className="bg-surface rounded-[14px] p-4 space-y-2 border border-line">
                <p className="font-display text-lg font-medium">Hello, {order.customerName}.</p>
                <p className="text-muted-text">
                  Your order <strong>{order.orderNumber}</strong> is currently marked{' '}
                  <strong>{draftStatus}</strong>
                  {draftTracking ? ` via ${draftCarrier}` : ''}.
                </p>
                {draftTracking && (
                  <p className="font-mono bg-cream px-3 py-2 rounded-[14px] font-semibold">
                    Tracking Number: {draftTracking}
                  </p>
                )}
                {draftAddress && (
                  <p className="text-[11px] text-muted-text">
                    Delivering to: {draftAddress.fullAddress}, {draftAddress.city}
                  </p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => setShippedEmailPreview(false)}>
                Close Preview
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Refund Modal */}
      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Issue Order Refund
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-text">
              Maximum refundable balance: ${remainingRefundable.toFixed(2)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleIssueRefund} className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <Label htmlFor="refund-amt">Refund Amount ($)</Label>
              <Input
                id="refund-amt"
                type="number"
                step="0.01"
                value={refundAmount}
                onChange={(e) => {
                  setRefundError(undefined);
                  setRefundAmount(e.target.value);
                }}
              />
              <FieldError message={refundError} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refund-reason">Reason</Label>
              <Input
                id="refund-reason"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRefundOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive">
                Confirm Refund
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={cancelConfirmOpen}
        onOpenChange={setCancelConfirmOpen}
        title="Cancel this order?"
        description={`Mark ${order?.orderNumber || 'this order'} as Cancelled? You can issue any refund separately from Payment Summary.`}
        confirmLabel="Cancel order"
        onConfirm={handleCancelOrder}
      />
    </>
  );
}
