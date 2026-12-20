import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Camera,
  Check,
  Coins,
  FileText,
  History,
  Printer,
  RotateCcw,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { getAdminReturnRecordById, saveAdminReturnRecord } from '@/src/api/admin/ordersApi';
import {
  AdminDetailTemplate,
  DetailCard,
  DetailOverflowAction,
  DetailStatusStepper,
  FieldError,
  StepperStep,
} from '@/src/components/admin/AdminDetailTemplate';
import { AdminThumb, SoftPill, SoftPillTone, ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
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
import { AdminReturnRecord } from '@/src/types/admin';

const RETURN_STEPS: StepperStep<AdminReturnRecord['status']>[] = [
  { id: 'submitted', label: 'Submitted', caption: 'Requested' },
  { id: 'under-review', label: 'Under Review', caption: 'Inspecting' },
  { id: 'approved', label: 'Approved', caption: 'Label ready' },
  { id: 'pickup-scheduled', label: 'Pickup', caption: 'In transit' },
  { id: 'resolved', label: 'Resolved', caption: 'Refunded' },
];

const STATUS_TONE: Record<AdminReturnRecord['status'], SoftPillTone> = {
  submitted: 'warning',
  'under-review': 'warning',
  approved: 'forest',
  'pickup-scheduled': 'sage',
  resolved: 'success',
  rejected: 'error',
};

const STATUS_LABEL: Record<AdminReturnRecord['status'], string> = {
  submitted: 'Submitted',
  'under-review': 'Under Review',
  approved: 'Approved',
  'pickup-scheduled': 'Pickup Scheduled',
  resolved: 'Resolved',
  rejected: 'Rejected',
};

export function AdminReturnDetailPage() {
  const { returnId } = useParams<{ returnId?: string }>();
  const navigate = useNavigate();
  const { adminUser } = useAdminAuth();
  const actor = adminUser?.name || 'Admin';

  const [initialRecord, setInitialRecord] = useState<AdminReturnRecord | null>(null);
  const [form, setForm] = useState<AdminReturnRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [messageError, setMessageError] = useState<string | undefined>();

  const [labelPreviewOpen, setLabelPreviewOpen] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);
  const [unsavedCancelOpen, setUnsavedCancelOpen] = useState(false);

  const loadReturn = useCallback(async () => {
    if (!returnId) return;
    setLoading(true);
    try {
      const found = await getAdminReturnRecordById(returnId);
      setInitialRecord(found);
      setForm(found);
      setMessageError(undefined);
    } finally {
      setLoading(false);
    }
  }, [returnId]);

  useEffect(() => {
    void loadReturn();
  }, [loadReturn]);

  const isDirty = useMemo(() => {
    if (!initialRecord || !form) return false;
    return JSON.stringify(initialRecord) !== JSON.stringify(form);
  }, [initialRecord, form]);

  const persistReturn = async (
    nextRecord: AdminReturnRecord,
    eventTitle: string,
    extraDetail?: string
  ) => {
    const stamped: AdminReturnRecord = {
      ...nextRecord,
      timeline: [
        {
          id: `rt-${Date.now()}`,
          title: eventTitle,
          detail: extraDetail,
          actor,
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        },
        ...nextRecord.timeline,
      ],
    };
    setSaving(true);
    try {
      const updatedList = await saveAdminReturnRecord(stamped, actor);
      const refreshed = updatedList.find((r) => r.id === stamped.id) || stamped;
      setInitialRecord(refreshed);
      setForm(refreshed);
      toast.success(`Saved return ${refreshed.id} (${STATUS_LABEL[refreshed.status]})`);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!form || !initialRecord) return;
    if (
      (form.status === 'approved' || form.status === 'rejected') &&
      !(form.decisionMessage || '').trim()
    ) {
      setMessageError('Provide a customer decision message when approving or rejecting.');
      toast.error('Please enter a message to the customer before saving.');
      return;
    }
    setMessageError(undefined);

    const statusChanged = form.status !== initialRecord.status;
    const labelCode =
      form.status === 'approved' && !form.returnLabelCode
        ? `LBL-DHL-${Math.floor(1000 + Math.random() * 9000)}`
        : form.returnLabelCode;

    const prepared: AdminReturnRecord = {
      ...form,
      returnLabelCode: labelCode,
      carrier: labelCode ? form.carrier || 'DHL Express' : form.carrier,
    };

    await persistReturn(
      prepared,
      statusChanged ? `Status updated to ${STATUS_LABEL[prepared.status]}` : 'Return details updated',
      [
        prepared.decisionMessage ? `Message: "${prepared.decisionMessage}"` : '',
        prepared.status === 'resolved' && prepared.restockItem
          ? `Restocked +${prepared.quantity} to inventory`
          : '',
        labelCode && !initialRecord.returnLabelCode ? `Label generated: ${labelCode}` : '',
      ]
        .filter(Boolean)
        .join(' · ') || undefined
    );
  };

  const handleQuickDecision = async (nextStatus: AdminReturnRecord['status']) => {
    if (!form) return;
    if (
      (nextStatus === 'approved' || nextStatus === 'rejected') &&
      !(form.decisionMessage || '').trim()
    ) {
      const defaultMsg =
        nextStatus === 'approved'
          ? `Approved! Your prepaid ${form.carrier || 'DHL Express'} return label is attached.`
          : 'Return declined after quality review.';
      const updated: AdminReturnRecord = {
        ...form,
        status: nextStatus,
        decisionMessage: defaultMsg,
        returnLabelCode:
          nextStatus === 'approved'
            ? form.returnLabelCode || `LBL-DHL-${Math.floor(1000 + Math.random() * 9000)}`
            : form.returnLabelCode,
        carrier: form.carrier || 'DHL Express',
      };
      setMessageError(undefined);
      await persistReturn(updated, `Return ${STATUS_LABEL[nextStatus].toLowerCase()}`, defaultMsg);
      return;
    }

    const updated: AdminReturnRecord = {
      ...form,
      status: nextStatus,
      returnLabelCode:
        nextStatus === 'approved'
          ? form.returnLabelCode || `LBL-DHL-${Math.floor(1000 + Math.random() * 9000)}`
          : form.returnLabelCode,
      carrier: form.carrier || 'DHL Express',
    };
    setMessageError(undefined);
    await persistReturn(
      updated,
      `Return ${STATUS_LABEL[nextStatus].toLowerCase()}`,
      updated.decisionMessage
    );
  };

  const handleGenerateLabel = () => {
    if (!form) return;
    const code = `LBL-${(form.carrier || 'DHL').split(' ')[0].toUpperCase()}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;
    setForm({
      ...form,
      carrier: form.carrier || 'DHL Express',
      returnLabelCode: code,
    });
    toast.success(`Generated label ${code} — click Save to persist`);
  };

  const handleDiscard = () => {
    if (initialRecord) {
      setForm(initialRecord);
      setMessageError(undefined);
      toast.info('Reverted unsaved return edits');
    }
  };

  if (!loading && !form) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-3">
        <h1 className="font-display text-3xl font-medium text-ink">Return not found</h1>
        <p className="text-xs text-muted-text">No return matched reference {returnId}.</p>
        <Button asChild>
          <Link to="/admin/returns">Back to Returns</Link>
        </Button>
      </div>
    );
  }

  const overflowActions: DetailOverflowAction[] = form
    ? [
        {
          id: 'approve',
          label: 'Approve & issue label',
          icon: <Check className="h-3.5 w-3.5" />,
          disabled: form.status === 'approved' || form.status === 'resolved',
          onClick: () => void handleQuickDecision('approved'),
        },
        {
          id: 'pickup',
          label: 'Mark pickup scheduled',
          icon: <Truck className="h-3.5 w-3.5" />,
          disabled: form.status === 'resolved' || form.status === 'rejected',
          onClick: () => void handleQuickDecision('pickup-scheduled'),
        },
        {
          id: 'resolve',
          label: 'Mark resolved & refunded',
          icon: <Coins className="h-3.5 w-3.5" />,
          disabled: form.status === 'resolved',
          onClick: () => void handleQuickDecision('resolved'),
        },
        {
          id: 'reject',
          label: 'Reject return',
          icon: <X className="h-3.5 w-3.5" />,
          destructive: true,
          dividerBefore: true,
          disabled: form.status === 'rejected' || form.status === 'resolved',
          onClick: () => void handleQuickDecision('rejected'),
        },
      ]
    : [];

  return (
    <>
      <AdminDetailTemplate
        loading={loading}
        backTo="/admin/returns"
        backLabel="Back to Returns"
        onBack={() => (isDirty ? setUnsavedCancelOpen(true) : navigate('/admin/returns'))}
        title={form ? `${form.id} · ${form.productTitle}` : 'Return Detail'}
        statusBadge={
          form && <SoftPill tone={STATUS_TONE[form.status]}>{STATUS_LABEL[form.status]}</SoftPill>
        }
        subtitle={
          form && (
            <span className="tabular-nums">
              Order #{form.orderId} · Requested {form.createdAt} by {form.customerName}
            </span>
          )
        }
        onPreview={form?.returnLabelCode ? () => setLabelPreviewOpen(true) : undefined}
        previewLabel="View label"
        overflowActions={overflowActions}
        onSave={() => void handleSave()}
        saveLabel="Save return"
        saveDisabled={!isDirty}
        saving={saving}
        isDirty={isDirty}
        onDiscard={handleDiscard}
        topSlot={
          form && (
            <DetailStatusStepper
              steps={RETURN_STEPS}
              currentStep={form.status}
              cancelledState={{
                active: form.status === 'rejected',
                label: 'Return Request Rejected',
                description:
                  form.decisionMessage ||
                  'Customer was notified of the inspection decision.',
              }}
              onStepSelect={(step) => setForm({ ...form, status: step })}
            />
          )
        }
        settingsRail={
          form
            ? {
            status: (
              <div className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="ret-status">Return Stage</Label>
                  <select
                    id="ret-status"
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as AdminReturnRecord['status'],
                      })
                    }
                    className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs font-medium text-ink"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="under-review">Under Review</option>
                    <option value="approved">Approved</option>
                    <option value="pickup-scheduled">Pickup Scheduled</option>
                    <option value="resolved">Resolved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                {form.status !== 'resolved' && form.status !== 'rejected' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleQuickDecision('approved')}
                      className="min-h-[44px] lg:min-h-[34px] gap-1"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleQuickDecision('rejected')}
                      className="min-h-[44px] lg:min-h-[34px] gap-1 text-error border-error-border hover:bg-error-soft"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </Button>
                  </div>
                )}
              </div>
            ),
            visibility: (
              <div className="space-y-2 text-xs">
                <p className="font-semibold text-ink">Customer Portal Notice</p>
                <p className="text-[11px] text-muted-text leading-relaxed">
                  {form.decisionMessage?.trim()
                    ? `"${form.decisionMessage}"`
                    : 'No customer-facing decision message written yet.'}
                </p>
              </div>
            ),
            organization: (
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-text">Order</span>
                  <Link
                    to={`/admin/orders/${form.orderId}`}
                    className="font-mono font-semibold text-forest dark:text-sage hover:underline"
                  >
                    #{form.orderId}
                  </Link>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-text">SKU</span>
                  <span className="font-mono text-ink">{form.sku}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-text">Requested</span>
                  <span className="capitalize font-medium text-ink">{form.resolution}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-text">Customer</span>
                  <span className="text-ink truncate">{form.customerEmail}</span>
                </div>
              </div>
            ),
            preview: (
              <div className="rounded-[18px] border border-line bg-cream p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-ink">{form.id}</span>
                  <SoftPill tone={STATUS_TONE[form.status]}>{STATUS_LABEL[form.status]}</SoftPill>
                </div>
                <p className="font-medium text-ink truncate">{form.productTitle}</p>
                <div className="border-t border-line pt-2 flex justify-between text-ink tabular-nums font-semibold">
                  <span>
                    {form.refundMethod === 'store-credit' ? 'Store Credit' : 'Original Card'}
                  </span>
                  <span>${form.estimatedRefund.toFixed(2)}</span>
                </div>
              </div>
            ),
            }
            : undefined
        }
      >
        {form && (
          <>
            {/* Customer Photos & Evidence */}
            <DetailCard
              title="Inspection Evidence & Customer Message"
              icon={<Camera className="h-4 w-4" />}
              description="Review the customer's stated reason, uploaded condition photos, and write your response."
            >
              <div className="space-y-4 text-xs">
                <div className="rounded-[16px] border border-line bg-surface-tint p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AdminThumb src={form.photos[0]} alt={form.productTitle} />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-ink truncate">
                          {form.productTitle}
                        </p>
                        <p className="text-muted-text font-mono">
                          {form.sku} · Qty {form.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold text-sm tabular-nums text-ink">
                      Est. ${form.estimatedRefund.toFixed(2)}
                    </span>
                  </div>

                  <div className="border-t border-line pt-3 space-y-1">
                    <p className="font-semibold text-ink">Reason: {form.reason}</p>
                    <p className="text-muted-text leading-relaxed">{form.details}</p>
                  </div>

                  {form.photos.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="eyebrow text-[10px] text-muted-text">
                        Submitted Photos ({form.photos.length})
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {form.photos.map((src, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setZoomPhoto(src)}
                            className="group relative rounded-[14px] overflow-hidden border border-line bg-surface cursor-zoom-in"
                          >
                            <img
                              src={src}
                              alt={`Return evidence ${i + 1}`}
                              className="w-24 h-28 object-cover group-hover:scale-105 transition-transform"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ret-msg">
                    Message to Customer {(form.status === 'approved' || form.status === 'rejected') && '*'}
                  </Label>
                  <textarea
                    id="ret-msg"
                    rows={3}
                    value={form.decisionMessage || ''}
                    onChange={(e) => {
                      setMessageError(undefined);
                      setForm({ ...form, decisionMessage: e.target.value });
                    }}
                    placeholder="e.g. Approved! Prepaid DHL Express return label attached to your account."
                    className="w-full rounded-[14px] border border-line bg-surface p-3 text-xs text-ink"
                  />
                  <FieldError message={messageError} />
                </div>
              </div>
            </DetailCard>

            {/* Refund Method & Restock */}
            <DetailCard
              title="Refund & Inventory Restock"
              icon={<RotateCcw className="h-4 w-4" />}
              description="Choose how the refund is issued and whether inspected units return to sellable stock."
            >
              <div className="space-y-4 text-xs">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="ret-method">Refund Method</Label>
                    <select
                      id="ret-method"
                      value={form.refundMethod}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          refundMethod: e.target.value as 'original' | 'store-credit',
                        })
                      }
                      className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink"
                    >
                      <option value="original">Refund to Original Payment Method</option>
                      <option value="store-credit">Issue Store Credit (+Instant Balance)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ret-amount">Estimated Refund Amount ($)</Label>
                    <Input
                      id="ret-amount"
                      type="number"
                      step="0.01"
                      min={0}
                      value={form.estimatedRefund}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          estimatedRefund: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                    />
                  </div>
                </div>

                <div className="rounded-[14px] border border-line bg-surface-tint p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">
                      Restock item back into sellable inventory
                    </p>
                    <p className="text-[11px] text-muted-text">
                      Adds +{form.quantity} unit(s) to SKU {form.sku} once resolved.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={form.restockItem}
                    onChange={() => setForm({ ...form, restockItem: !form.restockItem })}
                    label="Toggle inventory restock"
                  />
                </div>
              </div>
            </DetailCard>

            {/* Return Shipping Label */}
            <DetailCard
              title="Prepaid Return Label"
              icon={<Tag className="h-4 w-4" />}
              description="Generate a tracked return shipping label for the customer."
              headerAction={
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleGenerateLabel}
                    className="min-h-[44px] lg:min-h-[34px] gap-1.5"
                  >
                    <Tag className="h-3.5 w-3.5" />
                    <span>{form.returnLabelCode ? 'Regenerate Label' : 'Generate Label'}</span>
                  </Button>
                  {form.returnLabelCode && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setLabelPreviewOpen(true)}
                      className="min-h-[44px] lg:min-h-[34px] gap-1.5"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>View Label</span>
                    </Button>
                  )}
                </div>
              }
            >
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="ret-carrier">Return Carrier</Label>
                  <Input
                    id="ret-carrier"
                    value={form.carrier || 'DHL Express'}
                    onChange={(e) => setForm({ ...form, carrier: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ret-label-code">Label Tracking Code</Label>
                  <Input
                    id="ret-label-code"
                    value={form.returnLabelCode || ''}
                    onChange={(e) => setForm({ ...form, returnLabelCode: e.target.value })}
                    placeholder="Click Generate Label"
                    className="font-mono"
                  />
                </div>
              </div>
            </DetailCard>

            {/* Return Timeline */}
            <DetailCard
              title="Status Timeline"
              icon={<History className="h-4 w-4" />}
              description="Complete audit log of customer submission, inspections, and label generation."
            >
              <div className="space-y-3 text-xs">
                {form.timeline.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[14px] border border-line bg-surface-tint/60 p-3 space-y-0.5"
                  >
                    <p className="font-semibold text-ink">{ev.title}</p>
                    {ev.detail && <p className="text-muted-text">{ev.detail}</p>}
                    <p className="text-[11px] text-muted-text tabular-nums">
                      {ev.actor} · {ev.createdAt}
                    </p>
                  </div>
                ))}
              </div>
            </DetailCard>
          </>
        )}
      </AdminDetailTemplate>

      {/* Printable Label Modal */}
      {form && (
        <Dialog open={labelPreviewOpen} onOpenChange={setLabelPreviewOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader className="pe-12">
              <DialogTitle className="font-display text-2xl font-medium">
                Prepaid Return Shipping Label
              </DialogTitle>
            </DialogHeader>
            <div className="border-2 border-dashed border-ink rounded-[14px] p-4 space-y-3 text-xs text-ink">
              <div className="flex flex-wrap justify-between items-center gap-2 border-b border-line pb-2">
                <span className="font-bold tracking-wider uppercase">
                  {form.carrier || 'DHL Express'}
                </span>
                <span className="font-mono font-bold">{form.returnLabelCode}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="eyebrow text-[10px] text-muted-text">From</p>
                  <p className="font-semibold">{form.customerName}</p>
                  <p className="break-all">{form.customerEmail}</p>
                </div>
                <div>
                  <p className="eyebrow text-[10px] text-muted-text">Return Hub</p>
                  <p className="font-semibold">{STORE_CONFIG.brandName} Returns</p>
                  <p>Dock 4, Edison Fulfillment Park</p>
                </div>
              </div>
              <div className="bg-ink text-surface font-mono text-center py-2 px-2 rounded-[14px] tracking-[0.2em] overflow-hidden break-all">
                {form.returnLabelCode}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLabelPreviewOpen(false)}>
                Close
              </Button>
              <Button type="button" onClick={() => window.print()} className="gap-1.5">
                <Printer className="h-3.5 w-3.5" />
                <span>Print Label</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Photo Lightbox */}
      <Dialog open={Boolean(zoomPhoto)} onOpenChange={() => setZoomPhoto(null)}>
        <DialogContent className="sm:max-w-lg p-3">
          {zoomPhoto && (
            <img
              src={zoomPhoto}
              alt="Customer return evidence full size"
              className="w-full max-h-[75vh] object-contain rounded-[14px]"
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={unsavedCancelOpen}
        onOpenChange={setUnsavedCancelOpen}
        title="Discard unsaved return edits?"
        description="You have modified the return status, refund settings, or customer message without saving."
        confirmLabel="Discard edits"
        onConfirm={() => navigate('/admin/returns')}
      />
    </>
  );
}
