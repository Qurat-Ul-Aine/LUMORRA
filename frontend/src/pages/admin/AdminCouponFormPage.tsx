import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  Copy,
  Percent,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteAdminCoupon,
  getAdminCouponById,
  saveAdminCoupon,
} from '@/src/api/admin/operationsApi';
import {
  AdminDetailTemplate,
  DetailCard,
  DetailOverflowAction,
  FieldError,
} from '@/src/components/admin/AdminDetailTemplate';
import { SoftPill, ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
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
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { cn } from '@/src/lib/utils';
import { AdminCoupon } from '@/src/types/admin';

const COUPON_TYPES: {
  id: AdminCoupon['type'];
  label: string;
  description: string;
}[] = [
  { id: 'percent', label: 'Percentage', description: 'Apply % off eligible items' },
  { id: 'flat', label: 'Fixed Amount', description: 'Deduct fixed $ off order' },
  { id: 'freeship', label: 'Free Shipping', description: 'Waive standard shipping' },
  { id: 'bxgy', label: 'Buy X Get Y', description: 'Reward multi-unit carts' },
];

type CouponFormErrors = {
  code?: string;
  value?: string;
  minSpend?: string;
  dates?: string;
  appliesTarget?: string;
};

function createBlankCoupon(): AdminCoupon {
  return {
    id: `cp-${Date.now()}`,
    code: '',
    type: 'percent',
    value: 15,
    buyQty: 2,
    getQty: 1,
    minSpend: 50,
    usageCount: 0,
    usageLimit: 500,
    perCustomerLimit: 1,
    appliesTo: 'all',
    appliesTarget: '',
    startDate: '2026-12-15',
    expiresAt: '2027-06-30',
    active: true,
    isAutomatic: false,
  };
}

export function AdminCouponFormPage() {
  const { couponId } = useParams<{ couponId?: string }>();
  const isNew = !couponId || couponId === 'new';
  const navigate = useNavigate();
  const { adminUser } = useAdminAuth();
  const actor = adminUser?.name || 'Admin';

  const [initialCoupon, setInitialCoupon] = useState<AdminCoupon | null>(null);
  const [form, setForm] = useState<AdminCoupon>(createBlankCoupon);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [errors, setErrors] = useState<CouponFormErrors>({});

  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [unsavedCancelOpen, setUnsavedCancelOpen] = useState(false);

  const loadCoupon = useCallback(async () => {
    if (isNew) {
      const blank = createBlankCoupon();
      setInitialCoupon(blank);
      setForm(blank);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const found = await getAdminCouponById(couponId!);
      if (!found) {
        setNotFound(true);
      } else {
        const normalized: AdminCoupon = {
          ...found,
          buyQty: found.buyQty ?? 2,
          getQty: found.getQty ?? 1,
          appliesTarget: found.appliesTarget ?? '',
        };
        setInitialCoupon(normalized);
        setForm(normalized);
      }
    } finally {
      setLoading(false);
    }
  }, [couponId, isNew]);

  useEffect(() => {
    void loadCoupon();
  }, [loadCoupon]);

  const isDirty = useMemo(() => {
    if (!initialCoupon) return false;
    return JSON.stringify(initialCoupon) !== JSON.stringify(form);
  }, [initialCoupon, form]);

  const validate = (c: AdminCoupon): boolean => {
    const next: CouponFormErrors = {};
    const cleanCode = c.code.trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 3) {
      next.code = 'Discount code must be at least 3 characters.';
    } else if (!/^[A-Z0-9_-]+$/.test(cleanCode)) {
      next.code = 'Use uppercase letters, numbers, hyphens, or underscores only.';
    }

    if (c.type === 'percent' && (c.value <= 0 || c.value > 100)) {
      next.value = 'Percentage discount must be between 1% and 100%.';
    } else if (c.type === 'flat' && c.value <= 0) {
      next.value = 'Fixed discount amount must be greater than $0.';
    } else if (c.type === 'bxgy' && ((c.buyQty || 0) < 1 || (c.getQty || 0) < 1)) {
      next.value = 'Buy and Get quantities must each be at least 1.';
    }

    if (c.minSpend < 0) {
      next.minSpend = 'Minimum spend cannot be negative.';
    }

    if (c.expiresAt && c.startDate && c.expiresAt < c.startDate) {
      next.dates = 'Expiration date must be on or after the start date.';
    }

    if (c.appliesTo !== 'all' && !(c.appliesTarget || '').trim()) {
      next.appliesTarget = 'Specify the collection, product, or customer segment target.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validate(form)) {
      toast.error('Please fix highlighted validation errors.');
      return;
    }

    setSaving(true);
    try {
      const payload: AdminCoupon = {
        ...form,
        code: form.code.trim().toUpperCase(),
        value: form.type === 'freeship' ? 0 : form.value,
        buyQty: form.type === 'bxgy' ? form.buyQty || 2 : undefined,
        getQty: form.type === 'bxgy' ? form.getQty || 1 : undefined,
        appliesTarget:
          form.appliesTo === 'all' ? undefined : (form.appliesTarget || '').trim(),
      };
      await saveAdminCoupon(payload, actor);
      setInitialCoupon(payload);
      setForm(payload);
      toast.success(
        `${payload.isAutomatic ? 'Automatic discount' : 'Coupon'} ${payload.code} saved`
      );
      if (isNew) {
        navigate(`/admin/marketing/coupons/${payload.id}`, { replace: true });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (initialCoupon) {
      setForm(initialCoupon);
      setErrors({});
      toast.info('Reverted unsaved coupon edits');
    }
  };

  const handleDuplicate = async () => {
    const copy: AdminCoupon = {
      ...form,
      id: `cp-${Date.now()}`,
      code: `${(form.code || 'LUMORA').replace(/-COPY$/, '')}-COPY`,
      usageCount: 0,
      active: false,
    };
    await saveAdminCoupon(copy, actor);
    toast.success(`Duplicated coupon as ${copy.code}`);
    navigate(`/admin/marketing/coupons/${copy.id}`);
  };

  const handleDelete = async () => {
    await deleteAdminCoupon(form.id, actor);
    toast.success(`Deleted ${form.code}`);
    navigate('/admin/marketing?tab=discounts');
  };

  const generateRandomCode = () => {
    const prefixes = ['LUMORA', 'ATELIER', 'SEASON', 'STUDIO'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const suffix = Math.floor(10 + Math.random() * 89);
    setErrors((e) => ({ ...e, code: undefined }));
    setForm((prev) => ({ ...prev, code: `${prefix}${suffix}` }));
  };

  if (notFound) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-3">
        <h1 className="font-display text-3xl font-medium text-ink">Coupon not found</h1>
        <p className="text-xs text-muted-text">No discount matched ID {couponId}.</p>
        <Button asChild>
          <Link to="/admin/marketing?tab=discounts">Back to Discounts</Link>
        </Button>
      </div>
    );
  }

  const isExpired = form.expiresAt < '2026-12-15';
  const statusTone = !form.active ? 'neutral' : isExpired ? 'error' : 'success';
  const statusLabel = !form.active ? 'Paused' : isExpired ? 'Expired' : 'Active';

  const promoSummary = useMemo(() => {
    const minStr = form.minSpend > 0 ? ` on orders over $${form.minSpend}` : '';
    if (form.type === 'percent') return `${form.value}% off${minStr}`;
    if (form.type === 'flat') return `$${form.value} off${minStr}`;
    if (form.type === 'freeship') return `Complimentary shipping${minStr}`;
    return `Buy ${form.buyQty || 2} Get ${form.getQty || 1} (${form.value}% off reward)`;
  }, [form]);

  const usagePct =
    form.usageLimit && form.usageLimit > 0
      ? Math.min(100, Math.round((form.usageCount / form.usageLimit) * 100))
      : 0;

  const overflowActions: DetailOverflowAction[] = !isNew
    ? [
        {
          id: 'copy',
          label: 'Copy promo code',
          icon: <Copy className="h-3.5 w-3.5" />,
          onClick: () => {
            void navigator.clipboard?.writeText(form.code);
            toast.success(`Copied ${form.code}`);
          },
        },
        {
          id: 'delete',
          label: 'Delete coupon',
          icon: <Trash2 className="h-3.5 w-3.5" />,
          destructive: true,
          dividerBefore: true,
          onClick: () => setDeleteConfirmOpen(true),
        },
      ]
    : [];

  return (
    <>
      <AdminDetailTemplate
        loading={loading}
        backTo="/admin/marketing?tab=discounts"
        backLabel="Back to Discounts"
        onBack={() =>
          isDirty
            ? setUnsavedCancelOpen(true)
            : navigate('/admin/marketing?tab=discounts')
        }
        title={isNew ? 'Create Discount Coupon' : form.code || 'Edit Coupon'}
        statusBadge={
          <div className="flex flex-wrap items-center gap-2">
            <SoftPill tone={statusTone}>{statusLabel}</SoftPill>
            {form.isAutomatic && <SoftPill tone="forest">Auto-apply</SoftPill>}
          </div>
        }
        subtitle={
          <span className="tabular-nums">
            {isNew
              ? 'Configure code rules, eligibility, and scheduling'
              : `${form.usageCount} redemptions recorded · Expires ${form.expiresAt}`}
          </span>
        }
        onDuplicate={!isNew ? handleDuplicate : undefined}
        onPreview={() => setPreviewOpen(true)}
        previewLabel="Preview checkout"
        overflowActions={overflowActions}
        onSave={handleSave}
        saveLabel={isNew ? 'Create coupon' : 'Save coupon'}
        saving={saving}
        isDirty={isDirty}
        onDiscard={handleDiscard}
        settingsRail={{
          status: (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">Active at Checkout</p>
                  <p className="text-[11px] text-muted-text">
                    {form.active ? 'Eligible shoppers can redeem' : 'Paused immediately'}
                  </p>
                </div>
                <ToggleSwitch
                  checked={form.active}
                  onChange={() => setForm({ ...form, active: !form.active })}
                  label="Toggle coupon active status"
                />
              </div>
              {!isNew && (
                <div className="rounded-[14px] border border-line bg-surface-tint p-3 space-y-1.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-muted-text">Redemptions</span>
                    <span className="font-semibold text-ink">
                      {form.usageCount}
                      {form.usageLimit ? ` / ${form.usageLimit}` : ''}
                    </span>
                  </div>
                  {form.usageLimit && form.usageLimit > 0 && (
                    <div className="h-1.5 w-full rounded-full bg-line overflow-hidden">
                      <div
                        className="h-full bg-forest rounded-full transition-all"
                        style={{ width: `${usagePct}%` }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          ),
          visibility: (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">Automatic Discount</p>
                  <p className="text-[11px] text-muted-text">
                    {form.isAutomatic
                      ? 'Applied automatically in cart without typing a code'
                      : 'Requires shopper to enter promo code'}
                  </p>
                </div>
                <ToggleSwitch
                  checked={Boolean(form.isAutomatic)}
                  onChange={() => setForm({ ...form, isAutomatic: !form.isAutomatic })}
                  label="Toggle automatic checkout discount"
                />
              </div>
            </div>
          ),
          organization: (
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="cp-scope">Applies To</Label>
                <select
                  id="cp-scope"
                  value={form.appliesTo}
                  onChange={(e) => {
                    setErrors((prev) => ({ ...prev, appliesTarget: undefined }));
                    setForm({
                      ...form,
                      appliesTo: e.target.value as AdminCoupon['appliesTo'],
                    });
                  }}
                  className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs font-medium text-ink"
                >
                  <option value="all">Entire Storefront Catalog</option>
                  <option value="collections">Specific Collections / Categories</option>
                  <option value="products">Specific Products</option>
                  <option value="customers">Specific Customer Segment</option>
                </select>
              </div>

              {form.appliesTo !== 'all' && (
                <div className="space-y-1.5">
                  <Label htmlFor="cp-target">Target Scope *</Label>
                  <Input
                    id="cp-target"
                    value={form.appliesTarget || ''}
                    onChange={(e) => {
                      setErrors((prev) => ({ ...prev, appliesTarget: undefined }));
                      setForm({ ...form, appliesTarget: e.target.value });
                    }}
                    placeholder={
                      form.appliesTo === 'collections'
                        ? 'e.g. women, accessories'
                        : form.appliesTo === 'customers'
                          ? 'e.g. VIP, Gold Tier'
                          : 'e.g. Luxe Handbag'
                    }
                  />
                  <FieldError message={errors.appliesTarget} />
                </div>
              )}
            </div>
          ),
          preview: (
            <div className="rounded-[18px] border border-line bg-cream p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-forest dark:text-sage bg-surface px-2.5 py-1 rounded-lg border border-line">
                  {form.code || 'PROMOCODE'}
                </span>
                <SoftPill tone={statusTone}>{statusLabel}</SoftPill>
              </div>
              <p className="font-medium text-ink">{promoSummary}</p>
              <p className="text-[11px] text-muted-text tabular-nums">
                Valid {form.startDate} → {form.expiresAt}
              </p>
            </div>
          ),
        }}
      >
        {/* Method & Promo Code */}
        <DetailCard
          title="Discount Type & Code"
          icon={<Tag className="h-4 w-4" />}
          description="Choose how the discount is calculated and define the customer-facing promo code."
        >
          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {COUPON_TYPES.map((t) => {
                const active = form.type === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setErrors((prev) => ({ ...prev, value: undefined }));
                      setForm({
                        ...form,
                        type: t.id,
                        value: t.id === 'freeship' ? 0 : form.value || 15,
                      });
                    }}
                    className={cn(
                      'text-start rounded-[16px] border p-3.5 transition-colors cursor-pointer space-y-1',
                      active
                        ? 'border-forest bg-forest-soft/70'
                        : 'border-line bg-surface-tint/60 hover:border-forest/40'
                    )}
                  >
                    <p className="text-xs font-semibold text-ink">{t.label}</p>
                    <p className="text-[11px] text-muted-text leading-snug">{t.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="cp-code">Promo Code *</Label>
                <button
                  type="button"
                  onClick={generateRandomCode}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-forest dark:text-sage hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Generate random code</span>
                </button>
              </div>
              <Input
                id="cp-code"
                value={form.code}
                onChange={(e) => {
                  setErrors((prev) => ({ ...prev, code: undefined }));
                  setForm({ ...form, code: e.target.value.toUpperCase() });
                }}
                placeholder="e.g. SPRING20"
                className="font-mono uppercase text-sm"
              />
              <FieldError message={errors.code} />
            </div>
          </div>
        </DetailCard>

        {/* Discount Value & Minimum Spend */}
        <DetailCard
          title="Value & Minimum Purchase"
          icon={<Percent className="h-4 w-4" />}
          description="Set the discount magnitude and minimum cart subtotal threshold required to qualify."
        >
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              {form.type !== 'freeship' && (
                <div className="space-y-1.5">
                  <Label htmlFor="cp-value">
                    {form.type === 'percent'
                      ? 'Discount Percentage (%) *'
                      : form.type === 'flat'
                        ? 'Fixed Discount Amount ($) *'
                        : 'Reward Item Discount (%) *'}
                  </Label>
                  <Input
                    id="cp-value"
                    type="number"
                    min={1}
                    max={form.type === 'percent' ? 100 : undefined}
                    value={form.value}
                    onChange={(e) => {
                      setErrors((prev) => ({ ...prev, value: undefined }));
                      setForm({ ...form, value: Number(e.target.value) || 0 });
                    }}
                  />
                  <FieldError message={errors.value} />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="cp-min">Minimum Spend ($)</Label>
                <Input
                  id="cp-min"
                  type="number"
                  min={0}
                  value={form.minSpend}
                  onChange={(e) => {
                    setErrors((prev) => ({ ...prev, minSpend: undefined }));
                    setForm({ ...form, minSpend: Number(e.target.value) || 0 });
                  }}
                />
                <FieldError message={errors.minSpend} />
                <p className="text-[11px] text-muted-text">Set to 0 for no minimum cart subtotal.</p>
              </div>
            </div>

            {form.type === 'bxgy' && (
              <div className="grid sm:grid-cols-2 gap-4 pt-1 border-t border-line">
                <div className="space-y-1.5">
                  <Label htmlFor="cp-buy">Customer Buys (Quantity)</Label>
                  <Input
                    id="cp-buy"
                    type="number"
                    min={1}
                    value={form.buyQty ?? 2}
                    onChange={(e) =>
                      setForm({ ...form, buyQty: Math.max(1, Number(e.target.value) || 1) })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cp-get">Customer Gets (Quantity)</Label>
                  <Input
                    id="cp-get"
                    type="number"
                    min={1}
                    value={form.getQty ?? 1}
                    onChange={(e) =>
                      setForm({ ...form, getQty: Math.max(1, Number(e.target.value) || 1) })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </DetailCard>

        {/* Usage Limits & Active Dates */}
        <DetailCard
          title="Usage Limits & Schedule"
          icon={<Calendar className="h-4 w-4" />}
          description="Control total campaign redemptions, per-customer caps, and active start/end dates."
        >
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="cp-limit">Total Usage Limit</Label>
                <Input
                  id="cp-limit"
                  type="number"
                  min={0}
                  value={form.usageLimit ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      usageLimit: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  placeholder="Unlimited"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-per-cust">Limit Per Customer</Label>
                <Input
                  id="cp-per-cust"
                  type="number"
                  min={0}
                  value={form.perCustomerLimit ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      perCustomerLimit: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  placeholder="Unlimited"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="cp-start">Start Date</Label>
                <Input
                  id="cp-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => {
                    setErrors((prev) => ({ ...prev, dates: undefined }));
                    setForm({ ...form, startDate: e.target.value });
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-expires">Expiration Date</Label>
                <Input
                  id="cp-expires"
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => {
                    setErrors((prev) => ({ ...prev, dates: undefined }));
                    setForm({ ...form, expiresAt: e.target.value });
                  }}
                />
              </div>
            </div>
            <FieldError message={errors.dates} />
          </div>
        </DetailCard>
      </AdminDetailTemplate>

      {/* Checkout Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-forest dark:text-sage" />
              <span>Checkout Promo Preview</span>
            </DialogTitle>
          </DialogHeader>
          <div className="rounded-[20px] border border-line bg-cream p-5 space-y-3 text-xs">
            <div className="bg-surface rounded-[14px] p-4 border border-line space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">Applied Offer</span>
                <span className="font-mono font-semibold text-forest dark:text-sage">
                  {form.code || 'PROMOCODE'}
                </span>
              </div>
              <p className="text-muted-text">{promoSummary}</p>
              <div className="border-t border-line pt-2 flex justify-between tabular-nums">
                <span className="text-muted-text">Sample $120.00 bag</span>
                <span className="font-semibold text-forest dark:text-sage">
                  {form.type === 'percent'
                    ? `-$${((120 * form.value) / 100).toFixed(2)}`
                    : form.type === 'flat'
                      ? `-$${Math.min(120, form.value).toFixed(2)}`
                      : form.type === 'freeship'
                        ? 'Free shipping'
                        : 'Reward item discounted'}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setPreviewOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={`Delete coupon ${form.code}?`}
        description="This permanently removes the promo code from storefront checkout."
        confirmLabel="Delete coupon"
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={unsavedCancelOpen}
        onOpenChange={setUnsavedCancelOpen}
        title="Discard unsaved coupon changes?"
        description="You have unsaved discount rule edits that will be lost."
        confirmLabel="Discard edits"
        onConfirm={() => navigate('/admin/marketing?tab=discounts')}
      />
    </>
  );
}
