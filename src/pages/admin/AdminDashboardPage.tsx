import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Globe,
  Loader2,
  PackagePlus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Star,
  Tag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { getDashboardMetrics, getModerationReviews } from '@/src/api/admin/analyticsApi';
import { getAdminOrders, getAdminReturnRecords } from '@/src/api/admin/ordersApi';
import { adjustVariantStock, getAdminProducts } from '@/src/api/admin/productsApi';
import { useStoreSync } from '@/src/api/sharedStore';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Skeleton } from '@/src/components/ui/skeleton';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { cn } from '@/src/lib/utils';
import {
  AdminOrder,
  AdminOrderStatus,
  AdminProduct,
  DashboardMetrics,
  DateRangePreset,
} from '@/src/types/admin';

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: '90d', label: '90d' },
  { id: 'custom', label: 'Custom' },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getFormattedToday(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return 'LU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

function formatRelativeTime(isoDate: string): string {
  const parsed = new Date(isoDate).getTime();
  if (Number.isNaN(parsed)) return isoDate;
  const now = Date.now();
  const diffMs = Math.max(0, now - parsed);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days <= 14) return `${days}d ago`;
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getOrderStatusBadgeClass(status: AdminOrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'bg-success-soft text-success border-success-border';
    case 'Confirmed':
    case 'Packed':
    case 'Shipped':
    case 'Out for delivery':
      return 'bg-forest-soft text-forest border-forest/20 dark:text-sage dark:border-sage/30';
    case 'Pending':
      return 'bg-warning-soft text-warning border-warning-border';
    case 'Cancelled':
      return 'bg-error-soft text-error border-error-border';
    default:
      return 'bg-surface-subtle text-muted-text border-line';
  }
}

function TrendChip({
  changePct,
  invertTrendColor = false,
}: {
  changePct: number;
  invertTrendColor?: boolean;
}) {
  const isUp = changePct >= 0;
  const isPositive = invertTrendColor ? !isUp : isUp;
  const Icon = isUp ? TrendingUp : TrendingDown;
  const sign = changePct > 0 ? '+' : '';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums border shrink-0',
        isPositive
          ? 'bg-success-soft text-success border-success-border'
          : 'bg-error-soft text-error border-error-border'
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>
        {sign}
        {changePct.toFixed(1)}%
      </span>
    </span>
  );
}

export function AdminDashboardPage() {
  const { adminUser } = useAdminAuth();
  const syncTick = useStoreSync(['orders', 'returns', 'products', 'settings']);

  const [preset, setPreset] = useState<DateRangePreset>('30d');
  const [customStart, setCustomStart] = useState('2026-11-25');
  const [customEnd, setCustomEnd] = useState('2026-12-09');
  const [comparePrev, setComparePrev] = useState(true);

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentOrders, setRecentOrders] = useState<AdminOrder[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<AdminProduct[]>([]);
  const [attentionCounts, setAttentionCounts] = useState({
    ordersToFulfil: 0,
    pendingReturns: 0,
    reviewsToModerate: 0,
    lowStockItems: 0,
  });
  const [restockingId, setRestockingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [m, orders, products, reviewsList, returnsList] = await Promise.all([
        getDashboardMetrics(preset, customStart, customEnd),
        getAdminOrders(),
        getAdminProducts(),
        getModerationReviews(),
        getAdminReturnRecords(),
      ]);

      const lowStockAll = products.filter(
        (p) => p.stock <= p.lowStockThreshold || p.variants.some((v) => v.stock <= 4)
      );

      setMetrics(m);
      setRecentOrders(orders.slice(0, 5));
      setLowStockProducts(lowStockAll.slice(0, 5));
      setAttentionCounts({
        ordersToFulfil: orders.filter(
          (o) => o.fulfillmentStatus === 'Unfulfilled' && o.status !== 'Cancelled'
        ).length,
        pendingReturns: returnsList.filter(
          (r) => r.status === 'submitted' || r.status === 'under-review'
        ).length,
        reviewsToModerate: reviewsList.filter((r) => r.status === 'Pending').length,
        lowStockItems: lowStockAll.length,
      });
    } finally {
      setLoading(false);
    }
  }, [preset, customStart, customEnd]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, syncTick]);

  const handleQuickRestock = async (product: AdminProduct) => {
    const targetVariant =
      product.variants.find((v) => v.stock <= 4) || product.variants[0];
    if (!targetVariant) return;

    setRestockingId(product.id);
    try {
      await adjustVariantStock({
        productId: product.id,
        variantId: targetVariant.id,
        delta: 10,
        reason: 'Dashboard quick restock (+10)',
        actor: adminUser?.name || 'Elena Vance',
      });
      toast.success(`Restocked +10 units for ${product.title} (${targetVariant.sku})`);
      await loadAll();
    } catch {
      toast.error('Could not restock SKU right now.');
    } finally {
      setRestockingId(null);
    }
  };

  const firstName = adminUser?.name?.split(' ')[0] || 'Elena';
  const greeting = getTimeGreeting();

  const maxTopRevenue = useMemo(() => {
    if (!metrics || metrics.topProducts.length === 0) return 1;
    return Math.max(...metrics.topProducts.map((p) => p.revenue), 1);
  }, [metrics]);

  const totalStatusOrders = useMemo(() => {
    if (!metrics) return 0;
    return metrics.ordersByStatus.reduce((sum, item) => sum + item.value, 0);
  }, [metrics]);

  const activeStatusSlices = useMemo(() => {
    if (!metrics) return [];
    return metrics.ordersByStatus.filter((s) => s.value > 0);
  }, [metrics]);

  const attentionTiles = [
    {
      label: 'Orders to fulfil',
      count: attentionCounts.ordersToFulfil,
      detail: 'Unfulfilled paid orders',
      cta: 'Fulfil',
      to: '/admin/orders',
      icon: ShoppingBag,
      toneClass: 'bg-forest-soft text-forest dark:text-sage',
    },
    {
      label: 'Pending returns',
      count: attentionCounts.pendingReturns,
      detail: 'Awaiting review',
      cta: 'Review',
      to: '/admin/returns',
      icon: RotateCcw,
      toneClass: 'bg-warning-soft text-warning',
    },
    {
      label: 'Reviews to moderate',
      count: attentionCounts.reviewsToModerate,
      detail: 'Customer submissions',
      cta: 'Moderate',
      to: '/admin/reviews',
      icon: Star,
      toneClass: 'bg-blush-soft text-ink dark:bg-blush/15 dark:text-blush',
    },
    {
      label: 'Low stock',
      count: attentionCounts.lowStockItems,
      detail: 'At or below threshold',
      cta: 'Restock',
      to: '/admin/inventory',
      icon: AlertTriangle,
      toneClass: 'bg-error-soft text-error',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Modern Executive Dashboard Hero Section */}
      <section
        aria-label="Dashboard overview hero"
        className="relative overflow-hidden rounded-[24px] border border-line bg-surface shadow-card p-5 sm:p-7"
      >
        {/* Subtle botanical tonal wash in corner */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -end-24 h-72 w-72 rounded-full bg-sage/15 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Zone: Greeting, Operational Summary, Quick Actions & Time Controls */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-text">
                <span>{getFormattedToday()}</span>
                <span aria-hidden="true">·</span>
                <span>Lumora Storefront Operations</span>
                {adminUser?.role && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-ink font-medium">{adminUser.role}</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-medium tracking-tight text-ink leading-[1.1] text-balance">
                {greeting}, {firstName}
              </h1>

              <p className="text-sm text-muted-text max-w-xl leading-relaxed">
                {loading ? (
                  'Syncing live orders, customer reviews, and inventory levels...'
                ) : (
                  <>
                    You have{' '}
                    <span className="font-semibold text-ink tabular-nums">
                      {attentionCounts.ordersToFulfil}
                    </span>{' '}
                    {attentionCounts.ordersToFulfil === 1 ? 'order' : 'orders'} ready to pack,{' '}
                    <span className="font-semibold text-ink tabular-nums">
                      {attentionCounts.reviewsToModerate}
                    </span>{' '}
                    {attentionCounts.reviewsToModerate === 1 ? 'review' : 'reviews'} awaiting moderation, and{' '}
                    <span className="font-semibold text-ink tabular-nums">
                      {attentionCounts.lowStockItems}
                    </span>{' '}
                    {attentionCounts.lowStockItems === 1 ? 'item' : 'items'} near safety stock.
                  </>
                )}
              </p>

              {/* Quick Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Button asChild size="sm" className="gap-1.5 min-h-[42px] lg:min-h-[38px]">
                  <Link to="/admin/orders">
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>
                      {attentionCounts.ordersToFulfil > 0
                        ? `Fulfil orders (${attentionCounts.ordersToFulfil})`
                        : 'View orders'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="gap-1.5 min-h-[42px] lg:min-h-[38px]"
                >
                  <Link to="/admin/products/new">
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add product</span>
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 min-h-[42px] lg:min-h-[38px] text-ink"
                >
                  <Link to="/admin/marketing/coupons/new">
                    <Tag className="h-3.5 w-3.5 text-forest dark:text-sage" />
                    <span>Create discount</span>
                  </Link>
                </Button>
              </div>
            </div>

            {/* Reporting Window & Comparison Bar */}
            <div className="pt-4 border-t border-line flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label="Date range preset"
                className="inline-flex flex-wrap items-center p-1 rounded-[16px] sm:rounded-full border border-line bg-surface-tint"
              >
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={cn(
                      'px-3 py-1.5 min-h-[36px] lg:min-h-0 rounded-full text-xs font-medium transition-colors duration-200 ease-lumora cursor-pointer whitespace-nowrap shrink-0',
                      preset === p.id
                        ? 'bg-forest text-white shadow-sm'
                        : 'text-muted-text hover:text-ink'
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={comparePrev}
                onClick={() => setComparePrev((v) => !v)}
                className="inline-flex items-center gap-2 text-xs font-medium text-ink px-3 py-1.5 min-h-[36px] lg:min-h-0 rounded-full border border-line bg-surface-tint hover:border-forest/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-200',
                    comparePrev ? 'bg-forest' : 'bg-line'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-3 w-3 transform rounded-full bg-white transition-transform duration-200',
                      comparePrev ? 'translate-x-3.5' : 'translate-x-0.5'
                    )}
                  />
                </span>
                <span>Compare previous</span>
              </button>

              {preset === 'custom' && (
                <div className="flex flex-wrap items-center gap-1.5 w-full pt-1">
                  <Calendar className="h-3.5 w-3.5 text-muted-text shrink-0" />
                  <Input
                    type="date"
                    aria-label="Start date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="h-9 text-xs w-full sm:w-36"
                  />
                  <span className="text-xs text-muted-text">to</span>
                  <Input
                    type="date"
                    aria-label="End date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="h-9 text-xs w-full sm:w-36"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Zone: Forest Storefront Pulse Card */}
          <div className="lg:col-span-5 rounded-[18px] bg-forest text-white p-5 sm:p-6 flex flex-col justify-between gap-5 relative overflow-hidden">
            {/* Subtle botanical ring highlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -end-16 h-48 w-48 rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -end-24 h-64 w-64 rounded-full border border-white/10"
            />

            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-white/75 font-medium">
                  Storefront revenue
                </p>
                <p className="text-xs text-white/70 mt-0.5">
                  {preset === 'today'
                    ? 'Today so far'
                    : preset === 'custom'
                      ? `${customStart} to ${customEnd}`
                      : `Last ${preset}`}
                </p>
              </div>
              <Link
                to="/"
                className="inline-flex items-center gap-1 text-xs font-medium text-white/90 hover:text-white underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                <span>View store</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="relative space-y-2">
              {loading || !metrics ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-44 bg-white/15 rounded-[10px]" />
                  <Skeleton className="h-4 w-32 bg-white/10 rounded-[8px]" />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-display text-4xl sm:text-[44px] font-medium tracking-tight tabular-nums leading-none">
                      $
                      {metrics.kpis.revenue.value.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-xs font-semibold tabular-nums',
                        metrics.kpis.revenue.changePct >= 0 ? 'text-sage' : 'text-blush'
                      )}
                    >
                      {metrics.kpis.revenue.changePct >= 0 ? (
                        <TrendingUp className="h-3.5 w-3.5" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {metrics.kpis.revenue.changePct > 0 ? '+' : ''}
                        {metrics.kpis.revenue.changePct.toFixed(1)}%
                      </span>
                    </span>
                  </div>
                  <p className="text-xs text-white/75">
                    {comparePrev
                      ? 'Compared with previous period'
                      : 'Gross sales across active channels'}
                  </p>
                </>
              )}
            </div>

            {/* Bottom 3-metric pulse row */}
            <div className="relative grid grid-cols-3 gap-2 sm:gap-3 pt-4 border-t border-white/15">
              <div className="min-w-0">
                <p className="text-[11px] text-white/70 truncate">Orders</p>
                <p className="font-display text-lg sm:text-xl font-medium tabular-nums mt-0.5 truncate">
                  {loading || !metrics ? '—' : metrics.kpis.orders.value.toLocaleString('en-US')}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-white/70 truncate">Avg basket</p>
                <p className="font-display text-lg sm:text-xl font-medium tabular-nums mt-0.5 truncate">
                  {loading || !metrics ? '—' : `$${metrics.kpis.aov.value.toFixed(0)}`}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-white/70 truncate">Conversion</p>
                <p className="font-display text-lg sm:text-xl font-medium tabular-nums mt-0.5 truncate">
                  {loading || !metrics ? '—' : `${metrics.kpis.conversionRate.value.toFixed(2)}%`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. "Needs attention" Strip */}
      <section aria-label="Needs attention">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {attentionTiles.map((tile) => (
            <div
              key={tile.label}
              className="rounded-[20px] border border-line bg-surface p-4 shadow-card flex items-center justify-between gap-3 transition-transform duration-200 ease-lumora hover:-translate-y-0.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={cn(
                    'h-10 w-10 rounded-[14px] flex items-center justify-center shrink-0',
                    tile.toneClass
                  )}
                >
                  <tile.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-2xl font-semibold text-ink tabular-nums leading-none">
                      {loading ? '—' : tile.count}
                    </span>
                    <span className="text-xs font-semibold text-ink truncate">
                      {tile.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-text mt-1 truncate">{tile.detail}</p>
                </div>
              </div>

              <Button
                asChild
                variant="outline"
                size="sm"
                className="shrink-0 h-9 px-3 rounded-full text-xs gap-1"
              >
                <Link to={tile.to}>
                  <span>{tile.cta}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Hero Row: Large Revenue Card (~2x width) + 3 Compact KPIs, then Secondary Row */}
      {loading || !metrics ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <Skeleton className="xl:col-span-8 h-[352px] rounded-[24px]" />
            <div className="xl:col-span-4 grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-3.5">
              <Skeleton className="h-[108px] rounded-[24px]" />
              <Skeleton className="h-[108px] rounded-[24px]" />
              <Skeleton className="h-[108px] rounded-[24px]" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Skeleton className="h-[78px] rounded-[20px]" />
            <Skeleton className="h-[78px] rounded-[20px]" />
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Primary Hero Row */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* Revenue Card (~2x width) with Real AreaChart */}
            <div className="xl:col-span-8 min-w-0 rounded-[24px] border border-line bg-surface p-5 sm:p-6 shadow-card flex flex-col justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-text">
                    Revenue
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-display text-3xl sm:text-4xl font-semibold text-ink tabular-nums tracking-tight">
                      $
                      {metrics.kpis.revenue.value.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <TrendChip changePct={metrics.kpis.revenue.changePct} />
                  </div>
                  <p className="text-xs text-muted-text">
                    Gross merchandise value ·{' '}
                    {comparePrev ? 'Compared with previous period' : 'Selected date range'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-text pt-1">
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <span className="h-2.5 w-2.5 rounded-full bg-forest" />
                    Current period
                  </span>
                  {comparePrev && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-3.5 border-t-2 border-dashed border-sage" />
                      Previous period
                    </span>
                  )}
                </div>
              </div>

              <div className="h-[236px] w-full">
                <ResponsiveContainer width="100%" height={236}>
                  <AreaChart
                    data={metrics.salesOverTime}
                    margin={{ top: 8, right: 12, bottom: 0, left: -8 }}
                  >
                    <defs>
                      <linearGradient id="lumoraRevenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--token-forest)" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="var(--token-forest)" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--token-line)"
                      opacity={0.75}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: 'var(--token-muted)' }}
                      axisLine={false}
                      tickLine={false}
                      dy={6}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'var(--token-muted)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => (v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${v}`)}
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        `$${Number(val ?? 0).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`,
                        name === 'current' ? 'Current period' : 'Previous period',
                      ]}
                      contentStyle={{
                        borderRadius: 14,
                        fontSize: 12,
                        borderColor: 'var(--token-line)',
                        backgroundColor: 'var(--token-white)',
                        color: 'var(--token-ink)',
                        boxShadow: 'var(--shadow-floating)',
                      }}
                    />
                    {comparePrev && (
                      <Area
                        type="monotone"
                        dataKey="previous"
                        name="previous"
                        stroke="var(--token-sage)"
                        strokeWidth={1.75}
                        strokeDasharray="4 4"
                        fill="transparent"
                        dot={false}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="current"
                      name="current"
                      stroke="var(--token-forest)"
                      strokeWidth={2.5}
                      fill="url(#lumoraRevenueFill)"
                      dot={false}
                      activeDot={{ r: 4.5, fill: 'var(--token-forest)', strokeWidth: 0 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Right Column: 3 Compact KPI Cards (Orders, Avg order value, Conversion) */}
            <div className="xl:col-span-4 grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-3.5">
              {[
                {
                  title: 'Orders',
                  value: metrics.kpis.orders.value.toLocaleString('en-US'),
                  changePct: metrics.kpis.orders.changePct,
                  note: comparePrev ? 'vs prev period' : 'Total placed',
                },
                {
                  title: 'Avg order value',
                  value: `$${metrics.kpis.aov.value.toFixed(2)}`,
                  changePct: metrics.kpis.aov.changePct,
                  note: comparePrev ? 'vs prev period' : 'Net basket avg',
                },
                {
                  title: 'Conversion',
                  value: `${metrics.kpis.conversionRate.value.toFixed(2)}%`,
                  changePct: metrics.kpis.conversionRate.changePct,
                  note: comparePrev ? 'vs prev period' : 'Checkout completion',
                },
              ].map((kpi) => (
                <div
                  key={kpi.title}
                  className="rounded-[24px] border border-line bg-surface p-5 shadow-card flex flex-col justify-between gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] xl:tracking-[0.14em] text-muted-text">
                      {kpi.title}
                    </span>
                    <TrendChip changePct={kpi.changePct} />
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                    <span className="font-display text-2xl sm:text-[26px] xl:text-3xl font-semibold text-ink tabular-nums leading-none">
                      {kpi.value}
                    </span>
                    <span className="text-[11px] text-muted-text">{kpi.note}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Secondary KPI Row: Refunds + New customers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-[20px] border border-line bg-surface px-5 py-3.5 shadow-card flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-3 min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-text shrink-0">
                  Refunds
                </span>
                <span className="font-display text-2xl font-semibold text-ink tabular-nums">
                  ${metrics.kpis.refunds.value.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <TrendChip changePct={metrics.kpis.refunds.changePct} invertTrendColor />
                <span className="hidden sm:inline text-[11px] text-muted-text">
                  {comparePrev ? 'vs prev period' : 'Selected window'}
                </span>
              </div>
            </div>

            <div className="rounded-[20px] border border-line bg-surface px-5 py-3.5 shadow-card flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-3 min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-text shrink-0">
                  New customers
                </span>
                <span className="font-display text-2xl font-semibold text-ink tabular-nums">
                  {metrics.kpis.newCustomers.value.toLocaleString('en-US')}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <TrendChip changePct={metrics.kpis.newCustomers.changePct} />
                <span className="hidden sm:inline text-[11px] text-muted-text">
                  {comparePrev ? 'vs prev period' : 'Selected window'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Charts Row: Sales by Category (Horizontal Bars), Orders by Status (Donut), Traffic Sources */}
      {metrics && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Sales by Category — Horizontal Bars */}
          <div className="lg:col-span-5 min-w-0 rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-ink">
                Sales by category
              </h2>
              <span className="text-[11px] text-muted-text">Gross USD</span>
            </div>
            <div className="h-[224px] w-full">
              <ResponsiveContainer width="100%" height={224}>
                <BarChart
                  data={metrics.revenueByCategory}
                  layout="vertical"
                  margin={{ top: 4, right: 16, bottom: 4, left: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="var(--token-line)"
                    opacity={0.75}
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: 'var(--token-muted)' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${v}`)}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={110}
                    tick={{ fontSize: 12, fill: 'var(--token-ink)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [`$${Number(val ?? 0).toLocaleString()}`, 'Sales']}
                    contentStyle={{
                      borderRadius: 14,
                      fontSize: 12,
                      borderColor: 'var(--token-line)',
                      backgroundColor: 'var(--token-white)',
                      color: 'var(--token-ink)',
                      boxShadow: 'var(--shadow-floating)',
                    }}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="var(--token-forest)"
                    radius={[0, 8, 8, 0]}
                    barSize={18}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Orders by Status — Donut with Total Centered + Legend with Counts */}
          <div className="lg:col-span-4 min-w-0 rounded-[24px] border border-line bg-surface p-5 shadow-card flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-ink">
                Orders by status
              </h2>
              <Link
                to="/admin/orders"
                className="text-xs font-medium text-forest dark:text-sage hover:underline whitespace-nowrap shrink-0"
              >
                View orders
              </Link>
            </div>

            <div className="relative h-[196px] w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height={196}>
                <PieChart>
                  <Pie
                    data={
                      activeStatusSlices.length > 0
                        ? activeStatusSlices
                        : [{ name: 'No orders', value: 1, color: 'var(--token-line)' }]
                    }
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={activeStatusSlices.length > 1 ? 3 : 0}
                    strokeWidth={0}
                    isAnimationActive={false}
                  >
                    {(activeStatusSlices.length > 0
                      ? activeStatusSlices
                      : [{ name: 'No orders', value: 1, color: 'var(--token-line)' }]
                    ).map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  {activeStatusSlices.length > 0 && (
                    <Tooltip
                      formatter={(val, name) => [`${Number(val ?? 0)} orders`, String(name)]}
                      contentStyle={{
                        borderRadius: 14,
                        fontSize: 12,
                        borderColor: 'var(--token-line)',
                        backgroundColor: 'var(--token-white)',
                        color: 'var(--token-ink)',
                        boxShadow: 'var(--shadow-floating)',
                      }}
                    />
                  )}
                </PieChart>
              </ResponsiveContainer>

              {/* Center Total */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-3xl font-semibold text-ink tabular-nums leading-none">
                  {totalStatusOrders}
                </span>
                <span className="text-[11px] text-muted-text mt-1">Total orders</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2.5 border-t border-line text-xs">
              {metrics.ordersByStatus.map((entry) => (
                <div
                  key={entry.name}
                  className="flex items-center justify-between gap-2 min-w-0"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="text-muted-text truncate">{entry.name}</span>
                  </span>
                  <span className="font-semibold text-ink tabular-nums shrink-0">
                    {entry.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Traffic Sources */}
          <div className="lg:col-span-3 min-w-0 rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-ink">
                Traffic sources
              </h2>
              <Globe className="h-4 w-4 text-muted-text shrink-0" />
            </div>

            <div className="space-y-3.5">
              {metrics.trafficSources.map((src) => (
                <div key={src.source} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink truncate">{src.source}</span>
                    <span className="font-semibold text-ink tabular-nums shrink-0">
                      {src.sharePct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full bg-forest transition-all duration-300"
                      style={{ width: `${src.sharePct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-text tabular-nums">
                    <span>{src.sessions.toLocaleString()} sessions</span>
                    <span>{src.conversionPct}% conv</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. Lists Row: Recent Orders, Top Products, Low Stock, Activity Feed */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Recent Orders */}
          <div className="min-w-0 rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-ink">
                Recent orders
              </h2>
              <Link
                to="/admin/orders"
                className="text-xs font-medium text-forest dark:text-sage hover:underline whitespace-nowrap shrink-0"
              >
                View all
              </Link>
            </div>

            <div className="divide-y divide-line">
              {recentOrders.map((o) => (
                <Link
                  key={o.id}
                  to={`/admin/orders/${o.id}`}
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-surface-tint -mx-2 px-2 rounded-[14px] transition-colors duration-200 ease-lumora"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-9 w-9 rounded-full bg-forest-soft text-forest dark:text-sage text-xs font-semibold flex items-center justify-center shrink-0">
                      {getInitials(o.customerName)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold font-mono text-ink">
                          {o.orderNumber}
                        </span>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-semibold border leading-none',
                            getOrderStatusBadgeClass(o.status)
                          )}
                        >
                          {o.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-text truncate mt-0.5">
                        {o.customerName} · {formatRelativeTime(o.createdAt)}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-semibold tabular-nums text-ink shrink-0">
                    ${o.total.toFixed(2)}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Top Products */}
          <div className="min-w-0 rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-ink">
                Top products
              </h2>
              <Link
                to="/admin/products"
                className="text-xs font-medium text-forest dark:text-sage hover:underline whitespace-nowrap shrink-0"
              >
                View all
              </Link>
            </div>

            <div className="divide-y divide-line">
              {metrics.topProducts.map((p) => {
                const barWidth = Math.max(8, Math.round((p.revenue / maxTopRevenue) * 100));
                return (
                  <Link
                    key={p.id}
                    to={`/admin/products/${p.id}`}
                    className="py-2.5 flex items-center justify-between gap-3 hover:bg-surface-tint -mx-2 px-2 rounded-[14px] transition-colors duration-200 ease-lumora"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <img
                        src={p.imageUrl}
                        alt={p.title}
                        className="w-10 h-10 rounded-[12px] object-cover bg-surface-subtle shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-ink truncate">{p.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 max-w-[140px] rounded-full bg-surface-subtle overflow-hidden">
                            <div
                              className="h-full rounded-full bg-forest"
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-muted-text tabular-nums shrink-0">
                            {p.units} sold
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="text-xs font-semibold tabular-nums text-forest dark:text-sage shrink-0">
                      ${p.revenue.toLocaleString()}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Low Stock */}
          <div className="min-w-0 rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-ink">
                Low stock
              </h2>
              <Link
                to="/admin/inventory"
                className="text-xs font-medium text-forest dark:text-sage hover:underline whitespace-nowrap shrink-0"
              >
                Inventory
              </Link>
            </div>

            {lowStockProducts.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-text">
                All SKUs are healthy and above safety stock thresholds.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {lowStockProducts.map((p) => {
                  const lowVariant = p.variants.find((v) => v.stock <= 4) || p.variants[0];
                  const stockVal = lowVariant ? lowVariant.stock : p.stock;
                  const threshold = Math.max(6, p.lowStockThreshold || 6);
                  const pct = Math.min(100, Math.round((stockVal / threshold) * 100));
                  const isRestocking = restockingId === p.id;

                  return (
                    <div
                      key={p.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <Link
                            to={`/admin/products/${p.id}`}
                            className="text-xs font-semibold text-ink hover:text-forest truncate"
                          >
                            {p.title}
                          </Link>
                          <span className="hidden sm:inline text-[10px] font-mono text-muted-text truncate shrink-0">
                            {lowVariant?.sku || p.sku}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 max-w-[160px] rounded-full bg-surface-subtle overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all duration-300',
                                stockVal <= 2 ? 'bg-error' : 'bg-warning'
                              )}
                              style={{ width: `${Math.max(8, pct)}%` }}
                            />
                          </div>
                          <span
                            className={cn(
                              'text-[11px] font-semibold tabular-nums shrink-0',
                              stockVal <= 2 ? 'text-error' : 'text-warning'
                            )}
                          >
                            {stockVal} left
                          </span>
                        </div>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isRestocking}
                        onClick={() => handleQuickRestock(p)}
                        className="h-9 lg:h-8 px-3 rounded-full text-xs gap-1.5 shrink-0"
                      >
                        {isRestocking ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <PackagePlus className="h-3 w-3" />
                        )}
                        <span>Restock</span>
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Activity Feed */}
          <div className="min-w-0 rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-medium text-ink">
                Activity feed
              </h2>
              <Link
                to="/admin/settings?tab=audit"
                className="text-xs font-medium text-forest dark:text-sage hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Audit log</span>
              </Link>
            </div>

            <div className="divide-y divide-line">
              {metrics.activityFeed.map((act) => (
                <div key={act.id} className="py-2.5 flex items-start gap-2.5 text-xs">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-forest/70 dark:bg-sage shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-ink leading-snug">{act.message}</p>
                    <p className="text-[11px] text-muted-text mt-0.5">
                      {act.actor} · {act.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
