import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ImagePlus, Printer, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { getMyOrders, getReturnRequests, submitReturnRequest } from '@/src/api/ordersApi';
import { useStoreSync } from '@/src/api/sharedStore';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { Textarea } from '@/src/components/ui/textarea';
import { STORE_CONFIG } from '@/src/config/store';
import { useLocale } from '@/src/context/LocaleContext';
import { cn } from '@/src/lib/utils';
import { Order, ReturnRequest, ReturnStatus } from '@/src/types';

const RETURN_REASONS = [
  'Wrong size / fit mismatch',
  'Color or material different from listing',
  'Damaged or defective item received',
  'Missing item from shipment',
  'Changed mind within 30-day return window',
];

const RETURN_STEPS: { status: ReturnStatus; label: string }[] = [
  { status: 'submitted', label: 'Submitted' },
  { status: 'under-review', label: 'Under Review' },
  { status: 'pickup-scheduled', label: 'Pickup Scheduled' },
  { status: 'resolved', label: 'Refunded / Resolved' },
];

export function ReturnDisputePage() {
  const [searchParams] = useSearchParams();
  const { formatMoney } = useLocale();
  const initialOrderId = searchParams.get('orderId') || 'LUM-2026-8412';

  const [orders, setOrders] = useState<Order[]>([]);
  const [requests, setRequests] = useState<ReturnRequest[]>([]);

  const [orderId, setOrderId] = useState(initialOrderId);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [resolution, setResolution] = useState<'refund' | 'exchange'>('refund');
  const [refundMethod, setRefundMethod] = useState<'original' | 'store-credit'>('original');
  const [details, setDetails] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [labelPreview, setLabelPreview] = useState<ReturnRequest | null>(null);

  const syncTick = useStoreSync(['orders', 'returns']);

  useEffect(() => {
    getMyOrders().then((list) => {
      const eligible = list.filter((o) => o.status !== 'cancelled');
      setOrders(eligible);
      setOrderId((prevId) => {
        if (prevId && eligible.some((o) => o.id === prevId)) return prevId;
        const matched = eligible.find((o) => o.id === initialOrderId) || eligible[0];
        if (matched) {
          setSelectedItemIds((prevItems) =>
            prevItems.length > 0 ? prevItems : matched.items[0] ? [matched.items[0].id] : []
          );
          return matched.id;
        }
        return prevId;
      });
    });
    getReturnRequests().then(setRequests);
  }, [initialOrderId, syncTick]);

  const currentOrder = useMemo(
    () => orders.find((o) => o.id === orderId) || null,
    [orders, orderId]
  );

  const estimatedRefund = useMemo(() => {
    if (!currentOrder) return 0;
    const base = currentOrder.items
      .filter((i) => selectedItemIds.includes(i.id))
      .reduce((sum, i) => sum + i.product.price * i.quantity, 0);
    return refundMethod === 'store-credit' ? Number((base * 1.05).toFixed(2)) : base;
  }, [currentOrder, selectedItemIds, refundMethod]);

  const toggleItemSelection = (itemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.slice(0, 4 - photos.length).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotos((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrder || selectedItemIds.length === 0) {
      toast.error('Select at least one item from the order to return.');
      return;
    }
    if (details.trim().length < 5) {
      toast.error('Share a brief note explaining the return or size exchange needed.');
      return;
    }
    const itemLabels = currentOrder.items
      .filter((i) => selectedItemIds.includes(i.id))
      .map((i) => `${i.product.title} (${i.size}${i.color ? `, ${i.color.name}` : ''})`);

    setSubmitting(true);
    try {
      const created = await submitReturnRequest({
        orderId: currentOrder.id,
        productTitle: itemLabels[0],
        items: itemLabels,
        reason,
        details: details.trim(),
        resolution,
        refundMethod,
        estimatedRefund,
        photos,
      });
      setRequests((prev) => [created, ...prev]);
      setLabelPreview(created);
      setDetails('');
      setPhotos([]);
      toast.success(`Return Request ${created.id} submitted with prepaid label.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-10">
      <SeoHead
        title="Start a Return or Exchange"
        description="Submit a 30-day return or size exchange request and print your prepaid courier label."
        canonicalPath="/returns/new"
      />
      <div className="no-print">
        <Breadcrumbs items={[{ label: 'Returns & Exchanges' }]} />
      </div>

      <div>
        <h1 className="type-h1 text-ink">30-Day Return &amp; Exchange Center</h1>
        <p className="type-small text-muted-text mt-1 prose-measure">
          Select items from your order, choose refund or store credit, and generate a printable return label.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 rounded-[24px] border border-line bg-surface p-5 sm:p-6 space-y-5 shadow-card"
        >
          <h2 className="type-h3 text-ink">Start a Return Request</h2>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink">Select Order</label>
            <Select
              value={orderId}
              onValueChange={(val) => {
                setOrderId(val);
                const ord = orders.find((o) => o.id === val);
                setSelectedItemIds(ord?.items[0] ? [ord.items[0].id] : []);
              }}
            >
              <SelectTrigger aria-label="Select order ID">
                <SelectValue placeholder="Choose order" />
              </SelectTrigger>
              <SelectContent>
                {orders.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    #{o.id} ({o.items.length} {o.items.length === 1 ? 'item' : 'items'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {currentOrder && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-ink">
                Select Items to Return *
              </label>
              <div className="space-y-2">
                {currentOrder.items.map((item) => {
                  const checked = selectedItemIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={cn(
                        'flex items-center justify-between gap-3 p-3 rounded-[14px] border cursor-pointer transition-colors',
                        checked
                          ? 'border-forest bg-cream'
                          : 'border-line bg-surface hover:border-forest/40'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItemSelection(item.id)}
                          className="h-4 w-4 rounded accent-[var(--token-forest)]"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-ink truncate">
                            {item.product.title}
                          </p>
                          <p className="text-[11px] text-muted-text">
                            Size {item.size}{item.color ? ` · ${item.color.name}` : ''} · Qty {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-forest tabular-nums shrink-0">
                        {formatMoney(item.product.price * item.quantity)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink">Reason</label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger aria-label="Select return reason">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RETURN_REASONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-ink">Resolution &amp; Refund Method</label>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {(['refund', 'exchange'] as const).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => setResolution(pref)}
                  className={cn(
                    'py-2.5 px-2.5 sm:px-3 rounded-full border text-[11px] sm:text-xs font-semibold capitalize cursor-pointer min-h-[44px] transition-colors',
                    resolution === pref
                      ? 'border-forest bg-forest text-white'
                      : 'border-line bg-surface text-ink hover:border-forest/40'
                  )}
                >
                  {pref === 'refund' ? 'Return for Refund' : 'Free Size Exchange'}
                </button>
              ))}
            </div>

            {resolution === 'refund' && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setRefundMethod('original')}
                  className={cn(
                    'p-3 rounded-[14px] border text-start text-xs cursor-pointer transition-colors',
                    refundMethod === 'original'
                      ? 'border-forest bg-cream font-semibold text-forest'
                      : 'border-line text-muted-text hover:border-forest/40'
                  )}
                >
                  Original Payment
                  <span className="block font-normal text-[11px] text-muted-text">3–5 business days</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRefundMethod('store-credit')}
                  className={cn(
                    'p-3 rounded-[14px] border text-start text-xs cursor-pointer transition-colors',
                    refundMethod === 'store-credit'
                      ? 'border-forest bg-cream font-semibold text-forest'
                      : 'border-line text-muted-text hover:border-forest/40'
                  )}
                >
                  Store Credit (+5% Bonus)
                  <span className="block font-normal text-[11px] text-muted-text">
                    Instant · Est. {formatMoney(estimatedRefund)}
                  </span>
                </button>
              </div>
            )}
          </div>

          <Textarea
            label="Condition & Notes"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Note the replacement size needed or describe any defect..."
            required
          />

          <div className="space-y-2">
            <label className="text-xs font-semibold text-ink">
              Upload Photos (optional, up to 4)
            </label>
            <div className="flex flex-wrap gap-3">
              {photos.map((src, idx) => (
                <div
                  key={idx}
                  className="relative w-20 h-20 rounded-[14px] overflow-hidden border border-line"
                >
                  <img src={src} alt={`Return item photo ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove photo"
                    className="absolute top-0.5 end-0.5 w-11 h-11 lg:w-7 lg:h-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                  </button>
                </div>
              ))}
              {photos.length < 4 && (
                <label className="w-20 h-20 rounded-[14px] border border-dashed border-line bg-cream flex flex-col items-center justify-center gap-1 text-[11px] text-muted-text hover:border-forest hover:text-forest cursor-pointer transition-colors">
                  <ImagePlus className="h-5 w-5" />
                  <span>Add Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={submitting}
          >
            <RotateCcw className="h-4 w-4" />
            <span>{submitting ? 'Generating Label...' : 'Submit & Generate Return Label'}</span>
          </Button>
        </form>

        <div className="lg:col-span-6 space-y-4">
          <h2 className="type-h3 text-ink">Return Status Tracker</h2>

          {requests.map((req) => {
            const activeIdx = RETURN_STEPS.findIndex((s) => s.status === req.status);
            return (
              <div
                key={req.id}
                className="rounded-[24px] border border-line bg-surface p-5 space-y-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-line">
                  <div>
                    <p className="text-xs font-semibold text-forest tabular-nums">
                      {req.id} · Order #{req.orderId}
                    </p>
                    <h3 className="text-base font-semibold text-ink mt-0.5">
                      {req.items?.join(', ') || req.productTitle}
                    </h3>
                    <p className="text-xs text-muted-text mt-0.5">
                      {req.reason} ·{' '}
                      {req.refundMethod === 'store-credit' ? 'Store Credit' : 'Original Payment'}
                    </p>
                  </div>
                  <div className="text-end space-y-1">
                    <span className="text-xs text-muted-text tabular-nums block">
                      {req.createdAt}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setLabelPreview(req)}
                      className="min-h-[44px] lg:min-h-0 lg:h-8 text-xs"
                    >
                      <Printer className="h-3 w-3" />
                      <span>Return Label</span>
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-2 pt-1">
                  {RETURN_STEPS.map((step, idx) => {
                    const done = idx <= activeIdx;
                    return (
                      <div key={step.status} className="text-center space-y-1.5">
                        <div
                          className={cn(
                            'w-7 h-7 rounded-full mx-auto flex items-center justify-center border text-xs',
                            done
                              ? 'bg-forest border-forest text-white'
                              : 'bg-surface border-line text-muted-text'
                          )}
                        >
                          {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                        </div>
                        <p
                          className={cn(
                            'text-[11px] font-medium leading-tight',
                            done ? 'text-ink' : 'text-muted-text'
                          )}
                        >
                          {step.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="rounded-[24px] border border-line bg-cream p-4 flex items-start gap-3 text-xs text-muted-text">
            <ShieldCheck className="h-4 w-4 text-forest shrink-0 mt-0.5" />
            <span>
              Prepaid courier return labels work at any DHL, UPS, or Lumora showroom drop-off point.
            </span>
          </div>
        </div>
      </div>

      {/* Printable Prepaid Return Label Dialog */}
      <Dialog open={Boolean(labelPreview)} onOpenChange={(o) => !o && setLabelPreview(null)}>
        <DialogContent className="sm:max-w-md rounded-[24px]">
          {labelPreview && (
            <>
              <DialogHeader className="pe-12">
                <DialogTitle className="font-display text-2xl">
                  Prepaid Return Label
                </DialogTitle>
              </DialogHeader>
              <div className="rounded-[14px] border-2 border-dashed border-ink bg-surface p-5 space-y-4 text-xs">
                <div className="flex justify-between items-start border-b border-line pb-3">
                  <div>
                    <p className="font-bold text-sm">{STORE_CONFIG.brandName} RETURNS HUB</p>
                    <p className="text-muted-text">42 Crosby St, Receiving Bay 2</p>
                    <p className="text-muted-text">New York, NY 10013</p>
                  </div>
                  <div className="text-end tabular-nums">
                    <p className="font-bold text-forest">{labelPreview.id}</p>
                    <p className="text-muted-text">Order #{labelPreview.orderId}</p>
                  </div>
                </div>

                {/* Barcode Graphic */}
                <div className="py-2 text-center space-y-1.5 overflow-hidden">
                  <div className="h-14 flex items-stretch justify-center gap-[2px] px-2 sm:px-4 overflow-hidden" aria-hidden="true">
                    {Array.from({ length: 34 }).map((_, idx) => (
                      <span
                        key={idx}
                        className="bg-ink"
                        style={{ width: idx % 3 === 0 ? '3px' : idx % 2 === 0 ? '2px' : '1px' }}
                      />
                    ))}
                  </div>
                  <p className="font-mono text-xs font-semibold tracking-widest">
                    {labelPreview.returnLabelCode || `RMA-${labelPreview.id}`}
                  </p>
                </div>

                <div className="border-t border-line pt-3 space-y-1 text-muted-text">
                  <p>
                    <strong className="text-ink">Items:</strong>{' '}
                    {labelPreview.items?.join(', ') || labelPreview.productTitle}
                  </p>
                  <p>
                    <strong className="text-ink">Refund Method:</strong>{' '}
                    {labelPreview.refundMethod === 'store-credit'
                      ? 'Lumora Store Credit (+5% bonus)'
                      : 'Original Payment Method'}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => window.print()}
                className="no-print w-full"
              >
                <Printer className="h-4 w-4" />
                <span>Print Return Label</span>
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
