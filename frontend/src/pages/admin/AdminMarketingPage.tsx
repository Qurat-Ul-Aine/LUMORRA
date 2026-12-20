import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  Globe,
  LayoutTemplate,
  Mail,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteAdminCoupon,
  getAdminBanners,
  getAdminCoupons,
  getAdminPopups,
  getEmailCampaigns,
  getFlashSales,
  getNewsletterSubscribers,
  getSeoDefaults,
  getSeoRedirects,
  saveAdminBanner,
  saveAdminCoupon,
  saveAdminPopup,
  saveEmailCampaign,
  saveFlashSale,
  saveSeoDefaults,
  saveSeoRedirects,
  updateSubscriberStatus,
} from '@/src/api/admin/operationsApi';
import { getAdminProducts } from '@/src/api/admin/productsApi';
import {
  AdminListTemplate,
  SoftPill,
  ToggleSwitch,
} from '@/src/components/admin/AdminListTemplate';
import {
  DataTable,
  DataTableBulkAction,
  DataTableColumn,
  DataTableFilterChip,
  DataTableRowAction,
  DataTableSortOption,
  exportRowsToCsv,
} from '@/src/components/admin/DataTable';
import { HomepageBuilderTab } from '@/src/components/admin/HomepageBuilderTab';
import { RichTextEditor } from '@/src/components/admin/RichTextEditor';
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
import { cn } from '@/src/lib/utils';
import {
  AdminBanner,
  AdminCoupon,
  AdminPopupRule,
  AdminProduct,
  EmailCampaign,
  FlashSaleConfig,
  NewsletterSubscriber,
  SeoDefaultsConfig,
  SeoRedirectRule,
} from '@/src/types/admin';

type MarketingTab = 'discounts' | 'homepage' | 'newsletter' | 'popups' | 'seo';

const TYPE_LABELS: Record<AdminCoupon['type'], string> = {
  percent: 'Percentage',
  flat: 'Fixed Amount',
  freeship: 'Free Shipping',
  bxgy: 'Buy X Get Y',
};

const COUPON_SORT_OPTIONS: DataTableSortOption[] = [
  { id: 'usage-desc', label: 'Most redeemed', key: 'usageCount', dir: 'desc' },
  { id: 'code-asc', label: 'Code (A–Z)', key: 'code', dir: 'asc' },
  { id: 'expires-asc', label: 'Expiring soonest', key: 'expiresAt', dir: 'asc' },
  { id: 'value-desc', label: 'Highest value', key: 'value', dir: 'desc' },
];

export function AdminMarketingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<MarketingTab>('discounts');

  // Coupons & Flash Sales
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(true);
  const [couponSearch, setCouponSearch] = useState('');
  const [couponStatusTab, setCouponStatusTab] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quickViewCoupon, setQuickViewCoupon] = useState<AdminCoupon | null>(null);

  const [flashSales, setFlashSales] = useState<FlashSaleConfig[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [couponModalOpen, setCouponModalOpen] = useState(false);

  const [code, setCode] = useState('');
  const [type, setType] = useState<AdminCoupon['type']>('percent');
  const [value, setValue] = useState('15');
  const [buyQty, setBuyQty] = useState('2');
  const [getQty, setGetQty] = useState('1');
  const [minSpend, setMinSpend] = useState('50');
  const [usageLimit, setUsageLimit] = useState('500');
  const [perCustomerLimit, setPerCustomerLimit] = useState('1');
  const [appliesTo, setAppliesTo] = useState<AdminCoupon['appliesTo']>('all');
  const [appliesTarget, setAppliesTarget] = useState('');
  const [startDate, setStartDate] = useState('2026-12-09');
  const [expiresAt, setExpiresAt] = useState('2027-06-30');
  const [isAutomatic, setIsAutomatic] = useState(false);

  // Flash Sale Scheduler Form
  const [fsTitle, setFsTitle] = useState('Midnight Linen Drop');
  const [fsDiscount, setFsDiscount] = useState('30');
  const [fsStart, setFsStart] = useState('2026-12-10T18:00');
  const [fsEnd, setFsEnd] = useState('2026-12-11T23:59');
  const [fsProductIds, setFsProductIds] = useState<string[]>([]);

  // Newsletter & Campaigns
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [subSearch, setSubSearch] = useState('');
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [campTemplate, setCampTemplate] = useState<EmailCampaign['template']>('New Arrivals');
  const [campSubject, setCampSubject] = useState('Fresh European linen arrived this morning');
  const [campPreview, setCampPreview] = useState('Discover new tones in Sage Olive & Warm Cream.');
  const [campBody, setCampBody] = useState(
    '<p>Shop the newest studio pieces with complimentary shipping over $50.</p>'
  );
  const [campSegment, setCampSegment] = useState<EmailCampaign['segment']>('All Subscribers');

  // Popups, Banners & SEO
  const [popups, setPopups] = useState<AdminPopupRule[]>([]);
  const [banners, setBanners] = useState<AdminBanner[]>([]);
  const [redirects, setRedirects] = useState<SeoRedirectRule[]>([]);
  const [seoDefaults, setSeoDefaults] = useState<SeoDefaultsConfig | null>(null);
  const [newFromPath, setNewFromPath] = useState('');
  const [newToPath, setNewToPath] = useState('');

  useEffect(() => {
    setCouponsLoading(true);
    void getAdminCoupons()
      .then(setCoupons)
      .finally(() => setCouponsLoading(false));
    void getFlashSales().then(setFlashSales);
    void getAdminProducts().then((p) => {
      setProducts(p);
      setFsProductIds(p.slice(0, 2).map((i) => i.id));
    });
    void getNewsletterSubscribers().then(setSubscribers);
    void getEmailCampaigns().then(setCampaigns);
    void getAdminPopups().then(setPopups);
    void getAdminBanners().then(setBanners);
    void getSeoRedirects().then(setRedirects);
    void getSeoDefaults().then(setSeoDefaults);
  }, []);

  useEffect(() => {
    const requestedTab = searchParams.get('tab');
    const newParam = searchParams.get('new');
    if (newParam === 'coupon') {
      navigate('/admin/marketing/coupons/new', { replace: true });
    } else if (newParam === 'banner' || requestedTab === 'popups') {
      setTab('popups');
      if (newParam === 'banner') {
        setSearchParams({ tab: 'popups' }, { replace: true });
      }
    } else if (
      requestedTab === 'homepage' ||
      requestedTab === 'newsletter' ||
      requestedTab === 'seo' ||
      requestedTab === 'discounts'
    ) {
      setTab(requestedTab);
    }
  }, [navigate, searchParams, setSearchParams]);

  const isExpired = (c: AdminCoupon) => c.expiresAt < '2026-12-15';

  const couponCounts = useMemo(
    () => ({
      all: coupons.length,
      active: coupons.filter((c) => c.active && !isExpired(c)).length,
      automatic: coupons.filter((c) => c.isAutomatic).length,
      paused: coupons.filter((c) => !c.active).length,
      expired: coupons.filter((c) => isExpired(c)).length,
    }),
    [coupons]
  );

  const filteredCoupons = useMemo(() => {
    const q = couponSearch.trim().toLowerCase();
    return coupons.filter((c) => {
      if (couponStatusTab === 'active' && (!c.active || isExpired(c))) return false;
      if (couponStatusTab === 'automatic' && !c.isAutomatic) return false;
      if (couponStatusTab === 'paused' && c.active) return false;
      if (couponStatusTab === 'expired' && !isExpired(c)) return false;

      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (scopeFilter !== 'all' && c.appliesTo !== scopeFilter) return false;

      if (q) {
        const hay = `${c.code} ${TYPE_LABELS[c.type]} ${c.appliesTarget || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [coupons, couponSearch, couponStatusTab, typeFilter, scopeFilter]);

  const couponFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (typeFilter !== 'all') {
      chips.push({
        id: 'type',
        label: `Type: ${TYPE_LABELS[typeFilter as AdminCoupon['type']]}`,
        onRemove: () => setTypeFilter('all'),
      });
    }
    if (scopeFilter !== 'all') {
      chips.push({
        id: 'scope',
        label: `Applies to: ${scopeFilter}`,
        onRemove: () => setScopeFilter('all'),
      });
    }
    return chips;
  }, [typeFilter, scopeFilter]);

  const resetCouponFilters = () => {
    setCouponSearch('');
    setCouponStatusTab('all');
    setTypeFilter('all');
    setScopeFilter('all');
  };

  const handleCopyCode = (c: AdminCoupon) => {
    void navigator.clipboard?.writeText(c.code);
    setCopiedId(c.id);
    toast.success(`Copied code "${c.code}"`);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === c.id ? null : prev));
    }, 1500);
  };

  const handleToggleCoupon = async (c: AdminCoupon) => {
    const next = await saveAdminCoupon({ ...c, active: !c.active });
    setCoupons(next);
    const refreshed = next.find((item) => item.id === c.id) || null;
    if (quickViewCoupon?.id === c.id) setQuickViewCoupon(refreshed);
    toast.success(`${c.code} ${!c.active ? 'activated' : 'paused'}`);
  };

  const handleDeleteCoupon = async (c: AdminCoupon) => {
    setCoupons(await deleteAdminCoupon(c.id));
    if (quickViewCoupon?.id === c.id) setQuickViewCoupon(null);
    toast.success(`Deleted ${c.code}`);
  };

  const handleBulkCoupons = async (ids: string[], action: 'activate' | 'pause' | 'delete') => {
    let latest = coupons;
    for (const id of ids) {
      const target = latest.find((c) => c.id === id);
      if (!target) continue;
      if (action === 'delete') {
        latest = await deleteAdminCoupon(id);
      } else {
        latest = await saveAdminCoupon({ ...target, active: action === 'activate' });
      }
    }
    setCoupons(latest);
    toast.success(
      `${ids.length} discount(s) ${action === 'delete' ? 'deleted' : action === 'activate' ? 'activated' : 'paused'}`
    );
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      toast.error('Enter a coupon code.');
      return;
    }
    const coupon: AdminCoupon = {
      id: `cp-${Date.now()}`,
      code: code.trim().toUpperCase(),
      type,
      value: type === 'freeship' ? 0 : Math.max(1, Number(value) || 10),
      buyQty: type === 'bxgy' ? Number(buyQty) || 2 : undefined,
      getQty: type === 'bxgy' ? Number(getQty) || 1 : undefined,
      minSpend: Math.max(0, Number(minSpend) || 0),
      usageCount: 0,
      usageLimit: Number(usageLimit) || undefined,
      perCustomerLimit: Number(perCustomerLimit) || undefined,
      appliesTo,
      appliesTarget: appliesTo === 'all' ? undefined : appliesTarget.trim() || 'Selected',
      startDate,
      expiresAt,
      active: true,
      isAutomatic,
    };
    setCoupons(await saveAdminCoupon(coupon));
    setCouponModalOpen(false);
    setCode('');
    toast.success(`${isAutomatic ? 'Automatic discount' : 'Coupon'} ${coupon.code} created`);
  };

  const handleScheduleFlashSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const sale: FlashSaleConfig = {
      id: `fs-${Date.now()}`,
      title: fsTitle.trim() || 'Flash Sale',
      discountPercent: Math.max(5, Math.min(80, Number(fsDiscount) || 20)),
      startAt: fsStart,
      endAt: fsEnd,
      productIds: fsProductIds,
      active: true,
    };
    setFlashSales(await saveFlashSale(sale));
    toast.success(`Flash sale "${sale.title}" scheduled`);
  };

  const handleScheduleCampaign = async (status: 'Scheduled' | 'Sent') => {
    if (!campSubject.trim()) {
      toast.error('Enter campaign subject line.');
      return;
    }
    const cmp: EmailCampaign = {
      id: `cmp-${Date.now()}`,
      name: campSubject.slice(0, 32),
      template: campTemplate,
      subject: campSubject,
      previewText: campPreview,
      bodyHtml: campBody,
      segment: campSegment,
      status,
      scheduledAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      sentCount:
        status === 'Sent'
          ? subscribers.filter((s) => s.status === 'Subscribed').length
          : undefined,
    };
    setCampaigns(await saveEmailCampaign(cmp));
    toast.success(status === 'Sent' ? 'Campaign dispatched to segment' : 'Campaign scheduled');
  };

  const handleAddRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFromPath.startsWith('/') || !newToPath.startsWith('/')) {
      toast.error('Paths must start with "/".');
      return;
    }
    const next: SeoRedirectRule[] = [
      {
        id: `red-${Date.now()}`,
        fromPath: newFromPath.trim(),
        toPath: newToPath.trim(),
        hits: 0,
        createdAt: new Date().toISOString().slice(0, 10),
      },
      ...redirects,
    ];
    setRedirects(await saveSeoRedirects(next));
    setNewFromPath('');
    setNewToPath('');
    toast.success('301 redirect created');
  };

  const formatCouponValue = (c: AdminCoupon) =>
    c.type === 'bxgy'
      ? `Buy ${c.buyQty || 2} Get ${c.getQty || 1}`
      : c.type === 'freeship'
        ? 'Free Shipping'
        : c.type === 'percent'
          ? `${c.value}% off`
          : `$${c.value} off`;

  const couponCols: DataTableColumn<AdminCoupon>[] = [
    {
      key: 'code',
      header: 'Code',
      sortable: true,
      sortValue: (c) => c.code,
      csvValue: (c) => c.code,
      render: (c) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopyCode(c);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-forest-soft px-2.5 py-0.5 font-mono text-[11px] font-bold text-forest dark:text-sage hover:bg-forest hover:text-white transition-colors cursor-pointer"
              title="Copy discount code"
            >
              <span>{c.code}</span>
              {copiedId === c.id ? (
                <Check className="h-3 w-3" />
              ) : (
                <Copy className="h-3 w-3 opacity-75" />
              )}
            </button>
            {c.isAutomatic && <SoftPill tone="sage">Auto</SoftPill>}
          </div>
          <p className="text-[11px] text-muted-text capitalize">
            {c.appliesTo}
            {c.appliesTarget ? ` (${c.appliesTarget})` : ''} · Min ${c.minSpend}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      sortable: true,
      sortValue: (c) => TYPE_LABELS[c.type],
      csvValue: (c) => TYPE_LABELS[c.type],
      render: (c) => <SoftPill tone="neutral">{TYPE_LABELS[c.type]}</SoftPill>,
    },
    {
      key: 'value',
      header: 'Value',
      align: 'right',
      sortable: true,
      sortValue: (c) => c.value,
      csvValue: formatCouponValue,
      render: (c) => (
        <span className="font-semibold text-ink tabular-nums whitespace-nowrap">
          {formatCouponValue(c)}
        </span>
      ),
    },
    {
      key: 'usageCount',
      header: 'Usage',
      sortable: true,
      sortValue: (c) => c.usageCount,
      csvValue: (c) => `${c.usageCount}/${c.usageLimit ?? '∞'}`,
      render: (c) => {
        const limit = c.usageLimit;
        const pct = limit ? Math.min(100, Math.round((c.usageCount / limit) * 100)) : 28;
        return (
          <div className="w-36 space-y-1">
            <div className="flex items-center justify-between text-[11px] tabular-nums">
              <span className="font-medium text-ink">{c.usageCount} used</span>
              <span className="text-muted-text">{limit ? `/ ${limit}` : '/ ∞'}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  pct >= 90 ? 'bg-warning' : 'bg-forest dark:bg-sage'
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'expiresAt',
      header: 'Dates',
      sortable: true,
      sortValue: (c) => c.expiresAt,
      csvValue: (c) => `${c.startDate} to ${c.expiresAt}`,
      render: (c) => (
        <span className="text-[11px] tabular-nums text-muted-text whitespace-nowrap">
          {c.startDate} → {c.expiresAt}
        </span>
      ),
    },
    {
      key: 'active',
      header: 'Active',
      align: 'right',
      csvValue: (c) => (c.active ? 'Active' : 'Paused'),
      render: (c) => (
        <div className="inline-flex items-center gap-2 justify-end">
          <SoftPill tone={c.active ? 'success' : 'neutral'}>
            {c.active ? 'Active' : 'Paused'}
          </SoftPill>
          <ToggleSwitch
            checked={c.active}
            onChange={() => void handleToggleCoupon(c)}
            label={`Toggle coupon ${c.code}`}
          />
        </div>
      ),
    },
  ];

  const couponRowActions = (c: AdminCoupon): DataTableRowAction[] => [
    {
      id: 'edit',
      label: 'Edit coupon',
      icon: <FileText className="h-3.5 w-3.5" />,
      onClick: () => navigate(`/admin/marketing/coupons/${c.id}`),
    },
    {
      id: 'copy',
      label: 'Copy coupon code',
      icon: <Copy className="h-3.5 w-3.5" />,
      onClick: () => handleCopyCode(c),
    },
    {
      id: 'toggle',
      label: c.active ? 'Pause discount' : 'Activate discount',
      icon: c.active ? (
        <PauseCircle className="h-3.5 w-3.5" />
      ) : (
        <PlayCircle className="h-3.5 w-3.5" />
      ),
      onClick: () => void handleToggleCoupon(c),
    },
    {
      id: 'delete',
      label: 'Delete discount',
      icon: <Trash2 className="h-3.5 w-3.5" />,
      destructive: true,
      dividerBefore: true,
      onClick: () => void handleDeleteCoupon(c),
    },
  ];

  const couponBulkActions: DataTableBulkAction[] = [
    {
      id: 'activate',
      label: 'Activate',
      onClick: (ids) => void handleBulkCoupons(ids, 'activate'),
    },
    {
      id: 'pause',
      label: 'Pause',
      onClick: (ids) => void handleBulkCoupons(ids, 'pause'),
    },
    {
      id: 'delete',
      label: 'Delete',
      destructive: true,
      onClick: (ids) => void handleBulkCoupons(ids, 'delete'),
    },
  ];

  const subscriberCols: DataTableColumn<NewsletterSubscriber>[] = [
    {
      key: 'email',
      header: 'Subscriber',
      sortable: true,
      sortValue: (s) => s.email,
      csvValue: (s) => `${s.name} <${s.email}>`,
      render: (s) => (
        <div>
          <p className="font-semibold text-ink">{s.name}</p>
          <p className="text-[11px] text-muted-text">{s.email}</p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      csvValue: (s) => s.source,
      render: (s) => <span className="text-xs text-ink">{s.source}</span>,
    },
    {
      key: 'subscribedAt',
      header: 'Joined',
      csvValue: (s) => s.subscribedAt,
      render: (s) => <span className="tabular-nums text-muted-text">{s.subscribedAt}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      csvValue: (s) => s.status,
      render: (s) => (
        <button
          type="button"
          onClick={async () =>
            setSubscribers(
              await updateSubscriberStatus(
                s.id,
                s.status === 'Subscribed' ? 'Unsubscribed' : 'Subscribed'
              )
            )
          }
          className={cn(
            'px-3 py-1 lg:py-0.5 min-h-[44px] lg:min-h-0 rounded-full text-xs lg:text-[11px] font-semibold cursor-pointer transition-colors',
            s.status === 'Subscribed'
              ? 'bg-success-soft text-success'
              : 'bg-error-soft text-error'
          )}
        >
          {s.status}
        </button>
      ),
    },
  ];

  const filteredSubs = subscribers.filter(
    (s) =>
      !subSearch.trim() ||
      `${s.name} ${s.email}`.toLowerCase().includes(subSearch.trim().toLowerCase())
  );

  const marketingNavStrip = (
    <div className="flex items-center gap-1 border-b border-line overflow-x-auto no-scrollbar">
      {(
        [
          { id: 'discounts', label: 'Discounts & Coupons', icon: Tag },
          { id: 'homepage', label: 'Homepage Builder', icon: LayoutTemplate },
          { id: 'newsletter', label: 'Newsletter & Campaigns', icon: Mail },
          { id: 'popups', label: 'Popups & Banners', icon: Sparkles },
          { id: 'seo', label: 'SEO & Redirects', icon: Globe },
        ] as const
      ).map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'px-3.5 py-2.5 min-h-[44px] lg:min-h-0 text-xs font-medium border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors',
              tab === item.id
                ? 'border-forest text-forest dark:border-sage dark:text-sage font-semibold'
                : 'border-transparent text-muted-text hover:text-ink'
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5">
      {tab === 'discounts' ? (
        <AdminListTemplate
          title="Discounts & Coupons"
          description="Manage promo codes, automatic checkout rules, usage caps, and timed flash sales."
          belowHeaderSlot={marketingNavStrip}
          secondaryActions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                exportRowsToCsv(filteredCoupons, couponCols, 'lumora-discounts.csv')
              }
            >
              Export
            </Button>
          }
          primaryAction={
            <Button
              type="button"
              size="sm"
              onClick={() => navigate('/admin/marketing/coupons/new')}
              className="gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create discount</span>
            </Button>
          }
          statusTabs={[
            { id: 'all', label: 'All', count: couponCounts.all },
            { id: 'active', label: 'Active', count: couponCounts.active },
            { id: 'automatic', label: 'Automatic', count: couponCounts.automatic },
            { id: 'paused', label: 'Paused', count: couponCounts.paused },
            { id: 'expired', label: 'Expired', count: couponCounts.expired },
          ]}
          activeStatusTab={couponStatusTab}
          onStatusTabChange={setCouponStatusTab}
          data={filteredCoupons}
          columns={couponCols}
          loading={couponsLoading}
          searchValue={couponSearch}
          onSearchChange={setCouponSearch}
          searchPlaceholder="Search coupon code, target collection, or discount type..."
          filtersSlot={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by discount type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="percent">Percentage (%)</option>
                <option value="flat">Fixed Amount ($)</option>
                <option value="freeship">Free Shipping</option>
                <option value="bxgy">Buy X Get Y</option>
              </select>
              <select
                aria-label="Filter by scope"
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value)}
                className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
              >
                <option value="all">All Targets</option>
                <option value="collections">Collections</option>
                <option value="products">Products</option>
                <option value="customers">Customer Segments</option>
              </select>
            </div>
          }
          activeFilterChips={couponFilterChips}
          onClearAllFilters={resetCouponFilters}
          sortOptions={COUPON_SORT_OPTIONS}
          bulkActions={couponBulkActions}
          rowActions={couponRowActions}
          exportFilename="lumora-discounts.csv"
          emptyTitle="No discounts match your filters"
          emptyDescription="Create a new promotion or clear your active filters to view all discount codes."
          emptyAction={
            <Button type="button" size="sm" onClick={() => navigate('/admin/marketing/coupons/new')}>
              Create discount
            </Button>
          }
          onRowClick={(c) => setQuickViewCoupon(c)}
          quickView={{
            row: quickViewCoupon,
            onClose: () => setQuickViewCoupon(null),
            title: (c) => c.code,
            subtitle: (c) => `${TYPE_LABELS[c.type]} · Valid ${c.startDate} to ${c.expiresAt}`,
            fullPageTo: (c) => `/admin/marketing/coupons/${c.id}`,
            fullPageLabel: 'Edit full coupon',
            badge: (c) => (
              <div className="flex items-center gap-1.5">
                <SoftPill tone={c.active ? 'success' : 'neutral'}>
                  {c.active ? 'Active' : 'Paused'}
                </SoftPill>
                {c.isAutomatic && <SoftPill tone="sage">Automatic</SoftPill>}
              </div>
            ),
            renderSummary: (c) => {
              const pct = c.usageLimit
                ? Math.min(100, Math.round((c.usageCount / c.usageLimit) * 100))
                : 28;
              return (
                <div className="space-y-4">
                  <div className="rounded-[14px] border border-line bg-surface-tint p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-muted-text">Discount Value</p>
                      <p className="text-lg font-semibold text-ink tabular-nums">
                        {formatCouponValue(c)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopyCode(c)}
                      className="gap-1.5"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy code</span>
                    </Button>
                  </div>

                  <div className="rounded-[14px] border border-line p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-text">Redemptions</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {c.usageCount} / {c.usageLimit ?? 'Unlimited'}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-surface-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full bg-forest dark:bg-sage"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-[14px] border border-line p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-text">Applies To</span>
                      <span className="font-medium text-ink capitalize">
                        {c.appliesTo}
                        {c.appliesTarget ? ` (${c.appliesTarget})` : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-text">Minimum Spend</span>
                      <span className="font-medium text-ink tabular-nums">${c.minSpend}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-text">Per-Customer Limit</span>
                      <span className="font-medium text-ink tabular-nums">
                        {c.perCustomerLimit ?? 'Unlimited'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            },
            renderActions: (c) => (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleToggleCoupon(c)}
                  className="gap-1.5"
                >
                  {c.active ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>Activate</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleDeleteCoupon(c)}
                  className="text-error border-error-border hover:bg-error-soft gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </Button>
              </>
            ),
          }}
          belowContentSlot={
            <div className="grid lg:grid-cols-12 gap-5 pt-2">
              <form
                onSubmit={handleScheduleFlashSale}
                className="lg:col-span-5 rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3 text-xs"
              >
                <h2 className="type-h4 font-display text-ink flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-warning" />
                  <span>Flash Sale Scheduler</span>
                </h2>
                <div className="space-y-1">
                  <Label>Event Title</Label>
                  <Input value={fsTitle} onChange={(e) => setFsTitle(e.target.value)} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <Label>Discount %</Label>
                    <Input
                      type="number"
                      value={fsDiscount}
                      onChange={(e) => setFsDiscount(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Start</Label>
                    <Input
                      type="datetime-local"
                      value={fsStart}
                      onChange={(e) => setFsStart(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>End</Label>
                    <Input
                      type="datetime-local"
                      value={fsEnd}
                      onChange={(e) => setFsEnd(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Included Products ({fsProductIds.length})</Label>
                  <div className="max-h-36 overflow-y-auto border border-line bg-surface-tint rounded-[14px] p-2.5 space-y-1">
                    {products.slice(0, 8).map((p) => (
                      <label
                        key={p.id}
                        className="flex items-center gap-2 cursor-pointer text-ink min-h-[36px] lg:min-h-0"
                      >
                        <input
                          type="checkbox"
                          checked={fsProductIds.includes(p.id)}
                          onChange={(e) =>
                            setFsProductIds((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((id) => id !== p.id)
                            )
                          }
                          className="accent-[var(--token-forest)]"
                        />
                        <span className="truncate">{p.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <Button type="submit" size="sm">
                  Schedule Flash Sale
                </Button>
              </form>

              <div className="lg:col-span-7 rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3 text-xs">
                <h2 className="type-h4 font-display text-ink">
                  Active &amp; Scheduled Flash Sales
                </h2>
                <div className="space-y-2.5">
                  {flashSales.map((fs) => (
                    <div
                      key={fs.id}
                      className="rounded-[14px] border border-line bg-surface-tint p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-sm text-ink">{fs.title}</p>
                        <p className="text-muted-text tabular-nums">
                          {fs.discountPercent}% off · {fs.productIds.length} products · Ends{' '}
                          {fs.endAt.replace('T', ' ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <SoftPill tone="forest" className="font-mono">
                          Countdown Active
                        </SoftPill>
                        <ToggleSwitch
                          checked={fs.active}
                          onChange={async () =>
                            setFlashSales(await saveFlashSale({ ...fs, active: !fs.active }))
                          }
                          label={`Toggle flash sale ${fs.title}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          }
        />
      ) : (
        <>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
              Marketing, Merchandising &amp; SEO
            </h1>
            <p className="text-sm text-muted-text mt-1">
              Customize homepage sections with live preview, manage email campaigns, popups, and redirects.
            </p>
          </div>

          {marketingNavStrip}

          {/* TAB 2: HOMEPAGE LIVE BUILDER */}
          {tab === 'homepage' && <HomepageBuilderTab />}

          {/* TAB 3: NEWSLETTER & EMAIL CAMPAIGNS */}
          {tab === 'newsletter' && (
            <div className="space-y-5">
              {/* Stats Row: Subscribers, Open Rate, Growth */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="eyebrow text-[10px] text-muted-text">Active Subscribers</span>
                    <SoftPill tone="success">+14.2%</SoftPill>
                  </div>
                  <p className="font-display text-3xl font-medium text-ink tabular-nums">
                    {subscribers.filter((s) => s.status === 'Subscribed').length}
                  </p>
                  <p className="text-xs text-muted-text tabular-nums">
                    Out of {subscribers.length} total contacts ({subscribers.filter((s) => s.status === 'Unsubscribed').length} opted out)
                  </p>
                </div>

                <div className="rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="eyebrow text-[10px] text-muted-text">Avg. Open Rate</span>
                    <SoftPill tone="sage">+4.1%</SoftPill>
                  </div>
                  <p className="font-display text-3xl font-medium text-ink tabular-nums">46.8%</p>
                  <p className="text-xs text-muted-text tabular-nums">
                    6.4% click-through across last {campaigns.length} campaigns
                  </p>
                </div>

                <div className="rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="eyebrow text-[10px] text-muted-text">30-Day List Growth</span>
                    <SoftPill tone="forest">Healthy</SoftPill>
                  </div>
                  <p className="font-display text-3xl font-medium text-ink tabular-nums">+14.2%</p>
                  <p className="text-xs text-muted-text">
                    Top capture source: Storefront Footer &amp; Welcome Popup
                  </p>
                </div>
              </div>

              {/* Campaign Cards Row */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-medium text-ink">
                    Email Campaigns ({campaigns.length})
                  </h2>
                  <span className="text-xs text-muted-text">
                    Click a campaign card to load its copy into the composer below
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {campaigns.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => {
                        setCampTemplate(c.template);
                        setCampSegment(c.segment);
                        setCampSubject(c.subject);
                        setCampPreview(c.previewText);
                        setCampBody(c.bodyHtml);
                        toast.info(`Loaded "${c.name}" into composer`);
                      }}
                      className="rounded-[22px] border border-line bg-surface p-4 shadow-card space-y-2.5 cursor-pointer hover:border-forest/45 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <SoftPill
                          tone={
                            c.status === 'Sent'
                              ? 'success'
                              : c.status === 'Scheduled'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {c.status}
                        </SoftPill>
                        <span className="text-[11px] font-medium text-muted-text">{c.segment}</span>
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-ink line-clamp-1">{c.subject}</p>
                        <p className="text-xs text-muted-text line-clamp-2 mt-0.5">
                          {c.previewText}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-text pt-2 border-t border-line tabular-nums">
                        <span>{c.template}</span>
                        <span>
                          {c.sentCount
                            ? `${c.sentCount.toLocaleString()} recipients`
                            : c.scheduledAt || 'Draft'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Subscribers Table + Composer Split */}
              <div className="grid lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-6 space-y-3">
                  <DataTable
                    data={filteredSubs}
                    columns={subscriberCols}
                    searchValue={subSearch}
                    onSearchChange={setSubSearch}
                    searchPlaceholder="Search subscriber email or name..."
                    exportFilename="lumora-subscribers.csv"
                  />
                </div>

                <div className="lg:col-span-6 rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between border-b border-line pb-3">
                    <div>
                      <h2 className="type-h4 font-display text-ink">Campaign Composer</h2>
                      <p className="text-[11px] text-muted-text">
                        Design and dispatch targeted editorial newsletters
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        if (!campSubject.trim()) return;
                        const draft: EmailCampaign = {
                          id: `cmp-${Date.now()}`,
                          name: campSubject.slice(0, 32),
                          template: campTemplate,
                          subject: campSubject,
                          previewText: campPreview,
                          bodyHtml: campBody,
                          segment: campSegment,
                          status: 'Draft',
                        };
                        setCampaigns(await saveEmailCampaign(draft));
                        toast.success('Saved campaign draft');
                      }}
                    >
                      Save Draft
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label>Template</Label>
                      <select
                        value={campTemplate}
                        onChange={(e) => setCampTemplate(e.target.value as EmailCampaign['template'])}
                        className="w-full h-10 rounded-[12px] border border-line bg-surface-tint text-ink px-3"
                      >
                        <option value="New Arrivals">New Arrivals</option>
                        <option value="Flash Sale">Flash Sale</option>
                        <option value="Editorial Lookbook">Editorial Lookbook</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Audience Segment</Label>
                      <select
                        value={campSegment}
                        onChange={(e) => setCampSegment(e.target.value as EmailCampaign['segment'])}
                        className="w-full h-10 rounded-[12px] border border-line bg-surface-tint text-ink px-3"
                      >
                        <option value="All Subscribers">All Subscribers</option>
                        <option value="VIP">VIP Collectors</option>
                        <option value="At-risk">At-risk Winback</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Subject Line</Label>
                    <Input value={campSubject} onChange={(e) => setCampSubject(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label>Inbox Preview Text</Label>
                    <Input value={campPreview} onChange={(e) => setCampPreview(e.target.value)} />
                  </div>
                  <RichTextEditor value={campBody} onChange={setCampBody} />

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleScheduleCampaign('Scheduled')}
                    >
                      Schedule Campaign
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleScheduleCampaign('Sent')}
                      className="gap-1.5"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send Campaign Now</span>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: POPUPS & BANNERS */}
          {tab === 'popups' && (
            <div className="space-y-6">
              {/* Storefront Popups */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-medium text-ink">
                      Onsite Popups &amp; Capture Modals
                    </h2>
                    <p className="text-xs text-muted-text">
                      Trigger timed welcome offers and exit-intent cart savers with linked coupon codes.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const created: AdminPopupRule = {
                        id: `pop-${Date.now()}`,
                        name: 'Seasonal VIP Popup',
                        type: 'Welcome Offer',
                        headline: 'Unlock 15% off your seasonal wardrobe',
                        offerText: 'Valid on full-priced orders over $60.',
                        couponCode: 'WELCOME15',
                        trigger: 'After 8 seconds on site',
                        audience: 'New visitors',
                        active: false,
                      };
                      setPopups(await saveAdminPopup(created));
                      toast.success('New popup rule added');
                    }}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Popup
                  </Button>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {popups.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <SoftPill tone="sage">{p.type}</SoftPill>
                            <SoftPill tone={p.active ? 'success' : 'neutral'}>
                              {p.active ? 'Active' : 'Paused'}
                            </SoftPill>
                          </div>
                          <h3 className="type-h4 font-display text-ink mt-2">{p.name}</h3>
                        </div>
                        <ToggleSwitch
                          checked={p.active}
                          onChange={async () => {
                            setPopups(await saveAdminPopup({ ...p, active: !p.active }));
                            toast.success(`${p.name} ${!p.active ? 'activated' : 'paused'}`);
                          }}
                          label={`Toggle popup ${p.name}`}
                        />
                      </div>

                      <div className="space-y-2.5">
                        <div className="space-y-1">
                          <Label>Headline</Label>
                          <Input
                            value={p.headline}
                            onChange={(e) =>
                              setPopups((prev) =>
                                prev.map((item) =>
                                  item.id === p.id ? { ...item, headline: e.target.value } : item
                                )
                              )
                            }
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <Label>Trigger Rule</Label>
                            <Input
                              value={p.trigger}
                              onChange={(e) =>
                                setPopups((prev) =>
                                  prev.map((item) =>
                                    item.id === p.id ? { ...item, trigger: e.target.value } : item
                                  )
                                )
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label>Offer Code</Label>
                            <Input
                              value={p.couponCode}
                              onChange={(e) =>
                                setPopups((prev) =>
                                  prev.map((item) =>
                                    item.id === p.id ? { ...item, couponCode: e.target.value } : item
                                  )
                                )
                              }
                              className="font-mono"
                            />
                          </div>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={async () => {
                          setPopups(await saveAdminPopup(p));
                          toast.success(`Saved popup "${p.name}"`);
                        }}
                      >
                        Save Targeting Rules
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Storefront Banners */}
              <div className="space-y-3 border-t border-line pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-medium text-ink">
                      Promotional Banners
                    </h2>
                    <p className="text-xs text-muted-text">
                      Manage hero, promo strip, and announcement bar placements across the storefront.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const created: AdminBanner = {
                        id: `ban-${Date.now()}`,
                        title: 'Complimentary Gift Wrap on Orders $100+',
                        subtitle: 'Selected automatically at checkout.',
                        placement: 'Announcement Bar',
                        ctaLabel: 'Shop Gifts',
                        ctaUrl: '/shop',
                        active: false,
                        updatedAt: new Date().toISOString().split('T')[0],
                      };
                      setBanners(await saveAdminBanner(created));
                      toast.success('Added new banner placement');
                    }}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Banner
                  </Button>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {banners.map((ban) => (
                    <div
                      key={ban.id}
                      className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <SoftPill tone="forest">{ban.placement}</SoftPill>
                          <SoftPill tone={ban.active ? 'success' : 'neutral'}>
                            {ban.active ? 'Active' : 'Paused'}
                          </SoftPill>
                        </div>
                        <ToggleSwitch
                          checked={ban.active}
                          onChange={async () => {
                            setBanners(
                              await saveAdminBanner({
                                ...ban,
                                active: !ban.active,
                                updatedAt: new Date().toISOString().split('T')[0],
                              })
                            );
                            toast.success(`Banner ${!ban.active ? 'enabled' : 'paused'}`);
                          }}
                          label={`Toggle banner ${ban.title}`}
                        />
                      </div>

                      <div className="space-y-2.5">
                        <div className="space-y-1">
                          <Label>Banner Headline</Label>
                          <Input
                            value={ban.title}
                            onChange={(e) =>
                              setBanners((prev) =>
                                prev.map((b) => (b.id === ban.id ? { ...b, title: e.target.value } : b))
                              )
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Subtitle</Label>
                          <Input
                            value={ban.subtitle}
                            onChange={(e) =>
                              setBanners((prev) =>
                                prev.map((b) =>
                                  b.id === ban.id ? { ...b, subtitle: e.target.value } : b
                                )
                              )
                            }
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <Label>Button Label</Label>
                            <Input
                              value={ban.ctaLabel}
                              onChange={(e) =>
                                setBanners((prev) =>
                                  prev.map((b) =>
                                    b.id === ban.id ? { ...b, ctaLabel: e.target.value } : b
                                  )
                                )
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label>Destination URL</Label>
                            <Input
                              value={ban.ctaUrl}
                              onChange={(e) =>
                                setBanners((prev) =>
                                  prev.map((b) =>
                                    b.id === ban.id ? { ...b, ctaUrl: e.target.value } : b
                                  )
                                )
                              }
                              className="font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-muted-text tabular-nums">
                          Updated {ban.updatedAt}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          onClick={async () => {
                            setBanners(
                              await saveAdminBanner({
                                ...ban,
                                updatedAt: new Date().toISOString().split('T')[0],
                              })
                            );
                            toast.success('Banner saved');
                          }}
                        >
                          Save Banner
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SEO TOOLS */}
          {tab === 'seo' && (
            <div className="grid lg:grid-cols-12 gap-5 text-xs">
              <div className="lg:col-span-7 rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-4">
                <h2 className="type-h4 font-display text-ink">301 URL Redirects</h2>
                <form onSubmit={handleAddRedirect} className="flex flex-wrap gap-2 items-center">
                  <Input
                    value={newFromPath}
                    onChange={(e) => setNewFromPath(e.target.value)}
                    placeholder="/old-path"
                    className="flex-1 min-w-[140px]"
                  />
                  <ArrowRight className="h-4 w-4 self-center text-muted-text" />
                  <Input
                    value={newToPath}
                    onChange={(e) => setNewToPath(e.target.value)}
                    placeholder="/new-destination"
                    className="flex-1 min-w-[140px]"
                  />
                  <Button type="submit" size="sm">
                    Add 301
                  </Button>
                </form>

                <div className="divide-y divide-line">
                  {redirects.map((r) => (
                    <div
                      key={r.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="font-mono min-w-0 break-all">
                        <span className="text-error">{r.fromPath}</span> →{' '}
                        <span className="text-forest dark:text-sage font-semibold">{r.toPath}</span>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums text-muted-text shrink-0">
                        <span>{r.hits} hits</span>
                        <button
                          type="button"
                          onClick={async () =>
                            setRedirects(
                              await saveSeoRedirects(redirects.filter((i) => i.id !== r.id))
                            )
                          }
                          className="text-error min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:p-1 inline-flex items-center justify-center cursor-pointer hover:opacity-80"
                          aria-label={`Delete redirect ${r.fromPath}`}
                        >
                          <Trash2 className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {seoDefaults && (
                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3">
                    <h2 className="type-h4 font-display text-ink">Meta Defaults</h2>
                    <div className="space-y-1">
                      <Label>Global Title Suffix</Label>
                      <Input
                        value={seoDefaults.titleSuffix}
                        onChange={(e) =>
                          setSeoDefaults({ ...seoDefaults, titleSuffix: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Fallback Meta Description</Label>
                      <textarea
                        rows={3}
                        value={seoDefaults.defaultMetaDescription}
                        onChange={(e) =>
                          setSeoDefaults({
                            ...seoDefaults,
                            defaultMetaDescription: e.target.value,
                          })
                        }
                        className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-3 focus:outline-none focus:ring-2 focus:ring-forest/30"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={async () => {
                        await saveSeoDefaults(seoDefaults);
                        toast.success('SEO defaults updated');
                      }}
                    >
                      Save SEO Defaults
                    </Button>
                  </div>

                  <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-2.5">
                    <h2 className="type-h4 font-display text-ink">XML Sitemap Status</h2>
                    <p className="text-muted-text">
                      Indexed URLs:{' '}
                      <strong className="text-ink tabular-nums">
                        {seoDefaults.sitemapUrlCount}
                      </strong>
                    </p>
                    <p className="text-muted-text">
                      Last built: {seoDefaults.sitemapLastGenerated}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const updated = await saveSeoDefaults({
                          ...seoDefaults,
                          sitemapLastGenerated:
                            new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
                        });
                        setSeoDefaults(updated);
                        toast.success('sitemap.xml regenerated');
                      }}
                      className="gap-1.5"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Regenerate Sitemap</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Create Discount Modal */}
      <Dialog open={couponModalOpen} onOpenChange={setCouponModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Create Discount</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveCoupon} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Code / Rule Name</Label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="AUTUMN20"
                />
              </div>
              <div className="space-y-1">
                <Label>Type</Label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as AdminCoupon['type'])}
                  className="w-full h-11 lg:h-10 rounded-[14px] border border-line bg-surface-tint text-ink px-3"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="flat">Fixed Amount ($)</option>
                  <option value="freeship">Free Shipping</option>
                  <option value="bxgy">Buy X Get Y Free</option>
                </select>
              </div>
            </div>

            {type === 'bxgy' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <Label>Customer Buys Qty (X)</Label>
                  <Input
                    type="number"
                    value={buyQty}
                    onChange={(e) => setBuyQty(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Customer Gets Free Qty (Y)</Label>
                  <Input
                    type="number"
                    value={getQty}
                    onChange={(e) => setGetQty(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <Label>Discount Value</Label>
                  <Input
                    type="number"
                    disabled={type === 'freeship'}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Minimum Order ($)</Label>
                  <Input
                    type="number"
                    value={minSpend}
                    onChange={(e) => setMinSpend(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <Label>Total Usage Limit</Label>
                <Input
                  type="number"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                />
              </div>
              <div>
                <Label>Limit Per Customer</Label>
                <Input
                  type="number"
                  value={perCustomerLimit}
                  onChange={(e) => setPerCustomerLimit(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <Label>Applies To</Label>
                <select
                  value={appliesTo}
                  onChange={(e) => setAppliesTo(e.target.value as AdminCoupon['appliesTo'])}
                  className="w-full h-11 lg:h-10 rounded-[14px] border border-line bg-surface-tint text-ink px-3"
                >
                  <option value="all">Entire Store</option>
                  <option value="collections">Specific Collection</option>
                  <option value="products">Specific Products</option>
                  <option value="customers">VIP / Customer Segment</option>
                </select>
              </div>
              <div>
                <Label>Target Name (if scoped)</Label>
                <Input
                  disabled={appliesTo === 'all'}
                  value={appliesTarget}
                  onChange={(e) => setAppliesTarget(e.target.value)}
                  placeholder="e.g. Spring Edit"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer pt-1 text-ink min-h-[44px] lg:min-h-0">
              <input
                type="checkbox"
                checked={isAutomatic}
                onChange={(e) => setIsAutomatic(e.target.checked)}
                className="accent-[var(--token-forest)]"
              />
              <span>Automatic discount (applies at checkout without entering a code)</span>
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCouponModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Discount</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
