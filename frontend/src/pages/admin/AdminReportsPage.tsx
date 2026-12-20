import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowDownUp,
  ArrowUpRight,
  Calendar,
  Clock,
  Download,
  Mail,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { getDetailedReports } from '@/src/api/admin/settingsReportsApi';
import { ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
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
import { Skeleton } from '@/src/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { cn } from '@/src/lib/utils';
import { DateRangePreset, DetailedReportData } from '@/src/types/admin';

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: '90d', label: '90d' },
  { id: 'custom', label: 'Custom' },
];

type ReportTab = 'sales' | 'products' | 'customers' | 'traffic' | 'returns-taxes';
type ProductSortKey =
  | 'title'
  | 'category'
  | 'unitsSold'
  | 'revenue'
  | 'marginPct'
  | 'stockOnHand'
  | 'inventoryCost'
  | 'inventoryRetail';

interface ScheduledReportRule {
  id: string;
  name: string;
  recipientEmail: string;
  frequency: 'Weekly (Mon 8:00 AM)' | 'Monthly (1st of Month)';
  reportSection: 'Executive Summary' | 'Sales & Taxes' | 'Inventory Valuation' | 'Returns & Cohorts';
  active: boolean;
}

const SCHEDULES_KEY = 'lumora_admin_scheduled_reports_v1';

const DEFAULT_SCHEDULES: ScheduledReportRule[] = [
  {
    id: 'sch-1',
    name: 'Weekly Studio Sales Digest',
    recipientEmail: 'elena@lumora.store',
    frequency: 'Weekly (Mon 8:00 AM)',
    reportSection: 'Executive Summary',
    active: true,
  },
  {
    id: 'sch-2',
    name: 'Month-End Tax & Valuation Close',
    recipientEmail: 'finance@lumora.store',
    frequency: 'Monthly (1st of Month)',
    reportSection: 'Inventory Valuation',
    active: true,
  },
];

function readSchedules(): ScheduledReportRule[] {
  try {
    const raw = localStorage.getItem(SCHEDULES_KEY);
    if (!raw) return DEFAULT_SCHEDULES;
    const parsed = JSON.parse(raw) as ScheduledReportRule[];
    return Array.isArray(parsed) ? parsed : DEFAULT_SCHEDULES;
  } catch {
    return DEFAULT_SCHEDULES;
  }
}

function fmtMoney(val: number): string {
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtShortMoney(val: number): string {
  if (val >= 1000) return `$${(val / 1000).toFixed(1)}k`;
  return `$${Math.round(val)}`;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface ReportTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

function ReportChartTooltip({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: ReportTooltipPayloadItem[];
  label?: string;
  formatter?: (value: number, name: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[14px] border border-line bg-surface px-3.5 py-2.5 shadow-card text-xs">
      {label && <p className="font-semibold text-ink mb-1.5">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const numVal = Number(entry.value ?? 0);
          const nameStr = entry.name || String(entry.dataKey || '');
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-muted-text">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || 'var(--token-forest)' }}
                />
                <span>{nameStr}</span>
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {formatter ? formatter(numVal, nameStr) : numVal.toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TopReportKpi({
  label,
  value,
  deltaPct,
  showCompare,
  invertGood = false,
}: {
  label: string;
  value: string;
  deltaPct: number;
  showCompare: boolean;
  invertGood?: boolean;
}) {
  const isUp = deltaPct >= 0;
  const isGood = invertGood ? !isUp : isUp;
  return (
    <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 flex flex-col justify-between gap-2">
      <p className="text-xs font-medium text-muted-text">{label}</p>
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <p className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-ink tabular-nums">
          {value}
        </p>
        {showCompare && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums',
              isGood
                ? 'bg-success-soft text-success border-success-border'
                : 'bg-error-soft text-error border-error-border'
            )}
          >
            {isUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {deltaPct > 0 ? '+' : ''}
            {deltaPct.toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  const [preset, setPreset] = useState<DateRangePreset>('30d');
  const [customStart, setCustomStart] = useState('2026-11-10');
  const [customEnd, setCustomEnd] = useState('2026-12-09');
  const [comparePrev, setComparePrev] = useState(true);
  const [activeTab, setActiveTab] = useState<ReportTab>('sales');
  const [report, setReport] = useState<DetailedReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const [productQuery, setProductQuery] = useState('');
  const [sortKey, setSortKey] = useState<ProductSortKey>('revenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [schedules, setSchedules] = useState<ScheduledReportRule[]>(() => readSchedules());
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newFrequency, setNewFrequency] = useState<ScheduledReportRule['frequency']>('Weekly (Mon 8:00 AM)');
  const [newSection, setNewSection] = useState<ScheduledReportRule['reportSection']>('Executive Summary');
  const [narrowViewport, setNarrowViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setNarrowViewport(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDetailedReports(preset, customStart, customEnd);
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [preset, customStart, customEnd]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const salesTimelineWithCompare = useMemo(() => {
    if (!report) return [];
    return report.salesTimeline.map((pt, idx) => ({
      ...pt,
      previousNet: Number((pt.net * (0.86 + ((idx % 3) * 0.03))).toFixed(2)),
    }));
  }, [report]);

  const topProductsChartData = useMemo(() => {
    if (!report) return [];
    return [...report.productPerformance]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 7)
      .map((p) => ({
        name: p.title.length > 22 ? `${p.title.slice(0, 20)}…` : p.title,
        revenue: p.revenue,
        unitsSold: p.unitsSold,
      }))
      .reverse();
  }, [report]);

  const cohortRetentionCurve = useMemo(() => {
    if (!report) return [];
    const rows = report.customerMetrics.cohortRetention;
    const keys: ('m0' | 'm1' | 'm2' | 'm3' | 'm4')[] = ['m0', 'm1', 'm2', 'm3', 'm4'];
    return keys.map((k, idx) => {
      const valid = rows.map((r) => r[k]).filter((v) => v > 0);
      const avg = valid.length ? Math.round(valid.reduce((s, v) => s + v, 0) / valid.length) : 0;
      return {
        month: `Month ${idx}`,
        retentionPct: avg,
      };
    });
  }, [report]);

  const sortedProducts = useMemo(() => {
    if (!report) return [];
    const q = productQuery.trim().toLowerCase();
    const filtered = report.productPerformance.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
    return [...filtered].sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      const cmp =
        typeof valA === 'string' && typeof valB === 'string'
          ? valA.localeCompare(valB)
          : Number(valA) - Number(valB);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [report, productQuery, sortKey, sortDir]);

  const toggleSort = (key: ProductSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'title' || key === 'category' ? 'asc' : 'desc');
    }
  };

  const handleExportCsv = () => {
    if (!report) return;
    const stamp = `${preset}-${new Date().toISOString().slice(0, 10)}`;

    if (activeTab === 'products') {
      downloadCsvFile(
        `lumora-product-performance-${stamp}.csv`,
        ['SKU', 'Product', 'Category', 'Units Sold', 'Revenue', 'Margin %', 'Stock', 'Cost Value', 'Retail Value'],
        sortedProducts.map((p) => [
          p.sku,
          p.title,
          p.category,
          p.unitsSold,
          p.revenue.toFixed(2),
          p.marginPct,
          p.stockOnHand,
          p.inventoryCost.toFixed(2),
          p.inventoryRetail.toFixed(2),
        ])
      );
      toast.success('Exported product performance CSV');
      return;
    }

    if (activeTab === 'customers') {
      downloadCsvFile(
        `lumora-cohort-retention-${stamp}.csv`,
        ['Cohort', 'Size', 'Month 0 %', 'Month 1 %', 'Month 2 %', 'Month 3 %', 'Month 4 %'],
        report.customerMetrics.cohortRetention.map((c) => [
          c.cohort,
          c.size,
          c.m0,
          c.m1,
          c.m2,
          c.m3,
          c.m4,
        ])
      );
      toast.success('Exported customer cohort CSV');
      return;
    }

    if (activeTab === 'traffic') {
      downloadCsvFile(
        `lumora-traffic-coupons-${stamp}.csv`,
        ['Source', 'Sessions', 'Conversion %', 'Attributed Revenue', 'Share %'],
        report.trafficSources.map((t) => [t.source, t.sessions, t.conversionPct, t.revenue.toFixed(2), t.sharePct])
      );
      toast.success('Exported traffic & attribution CSV');
      return;
    }

    if (activeTab === 'returns-taxes') {
      downloadCsvFile(
        `lumora-returns-taxes-${stamp}.csv`,
        ['Region', 'Rate %', 'Taxable Sales', 'Tax Collected'],
        report.taxesByRegion.map((r) => [r.region, r.ratePct, r.taxableSales.toFixed(2), r.taxCollected.toFixed(2)])
      );
      toast.success('Exported returns & regional tax CSV');
      return;
    }

    downloadCsvFile(
      `lumora-sales-summary-${stamp}.csv`,
      ['Period', 'Gross Sales', 'Net Sales', 'Orders'],
      report.salesTimeline.map((row) => [row.label, row.gross.toFixed(2), row.net.toFixed(2), row.orders])
    );
    toast.success('Exported sales report CSV');
  };

  const persistSchedules = (next: ScheduledReportRule[]) => {
    setSchedules(next);
    try {
      localStorage.setItem(SCHEDULES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleAddSchedule = () => {
    if (!newName.trim() || !newEmail.trim()) {
      toast.error('Provide both a report name and recipient email.');
      return;
    }
    const created: ScheduledReportRule = {
      id: `sch-${Date.now()}`,
      name: newName.trim(),
      recipientEmail: newEmail.trim(),
      frequency: newFrequency,
      reportSection: newSection,
      active: true,
    };
    persistSchedules([created, ...schedules]);
    setNewName('');
    setNewEmail('');
    toast.success('Scheduled report digest created');
  };

  const cohortCellClass = (pct: number) => {
    if (pct <= 0) return 'bg-surface-tint text-muted-text';
    if (pct >= 80) return 'bg-forest text-white font-semibold';
    if (pct >= 40) return 'bg-forest/75 text-white font-medium';
    if (pct >= 30) return 'bg-sage/45 text-ink font-medium';
    if (pct >= 24) return 'bg-sage/25 text-ink';
    return 'bg-surface-subtle text-ink';
  };

  return (
    <div className="space-y-6">
      {/* Header with Date Range, Compare Toggle, Export & Print */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-muted-text mt-1">
            Executive sales performance, inventory valuation, cohort retention, channel attribution, and tax summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Report date range"
            className="inline-flex flex-wrap items-center rounded-[18px] sm:rounded-full border border-line bg-surface shadow-card p-1"
          >
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={cn(
                  'px-3 py-1.5 min-h-[40px] lg:min-h-0 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0',
                  preset === p.id
                    ? 'bg-forest text-white'
                    : 'text-muted-text hover:text-ink'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Calendar className="h-3.5 w-3.5 text-muted-text shrink-0" />
              <Input
                type="date"
                aria-label="Report start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-10 lg:h-9 w-36 text-xs"
              />
              <span className="text-muted-text">to</span>
              <Input
                type="date"
                aria-label="Report end date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-10 lg:h-9 w-36 text-xs"
              />
            </div>
          )}

          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface shadow-card px-3 py-1.5 min-h-[40px] lg:min-h-[36px] text-xs font-medium text-ink">
            <ToggleSwitch
              checked={comparePrev}
              onChange={() => setComparePrev((v) => !v)}
              label="Compare to previous period"
            />
            <span className="whitespace-nowrap">Compare</span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setScheduleOpen(true)}
            className="gap-1.5 rounded-full"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Schedules ({schedules.filter((s) => s.active).length})</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={!report}
            className="gap-1.5 rounded-full"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5 rounded-full"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </Button>
        </div>
      </div>

      {/* Top Row: ONLY 4 Key Metrics */}
      {loading || !report ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-[24px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <TopReportKpi
            label="Net sales"
            value={fmtMoney(report.summary.netSales)}
            deltaPct={11.8}
            showCompare={comparePrev}
          />
          <TopReportKpi
            label="Orders"
            value={report.summary.ordersCount.toLocaleString()}
            deltaPct={8.4}
            showCompare={comparePrev}
          />
          <TopReportKpi
            label="Average order value"
            value={fmtMoney(report.summary.aov)}
            deltaPct={3.1}
            showCompare={comparePrev}
          />
          <TopReportKpi
            label="Returns rate"
            value={`${report.summary.returnsRatePct.toFixed(1)}%`}
            deltaPct={-0.6}
            showCompare={comparePrev}
            invertGood
          />
        </div>
      )}

      {/* Report Tabs: Each Tab Has One Clear Chart + Detailed Table Below */}
      {report && (
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ReportTab)}>
          <TabsList className="print:hidden">
            <TabsTrigger value="sales">Sales &amp; Finance</TabsTrigger>
            <TabsTrigger value="products">Products &amp; Inventory</TabsTrigger>
            <TabsTrigger value="customers">Customers &amp; Cohorts</TabsTrigger>
            <TabsTrigger value="traffic">Traffic &amp; Coupons</TabsTrigger>
            <TabsTrigger value="returns-taxes">Returns &amp; Taxes</TabsTrigger>
          </TabsList>

          {/* TAB 1: SALES & FINANCE */}
          <TabsContent value="sales" className="space-y-5 pt-3">
            {/* Secondary Sales Metrics inside Tab */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Gross sales</p>
                <p className="text-base font-semibold tabular-nums text-ink mt-0.5">
                  {fmtMoney(report.summary.grossSales)}
                </p>
              </div>
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Checkout conversion</p>
                <p className="text-base font-semibold tabular-nums text-forest dark:text-sage mt-0.5">
                  {report.summary.conversionPct.toFixed(2)}%
                </p>
              </div>
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Promotional discounts</p>
                <p className="text-base font-semibold tabular-nums text-error mt-0.5">
                  -{fmtMoney(report.summary.discounts)}
                </p>
              </div>
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Refunds issued</p>
                <p className="text-base font-semibold tabular-nums text-error mt-0.5">
                  -{fmtMoney(report.summary.refundsTotal)}
                </p>
              </div>
            </div>

            {/* One Clear Chart */}
            <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="type-h4 font-display text-ink">Net vs Gross Sales</h2>
                  <p className="text-xs text-muted-text">
                    Revenue progression across selected window{comparePrev ? ' with previous-period baseline' : ''}.
                  </p>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={salesTimelineWithCompare} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--token-line)" strokeOpacity={0.55} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: 'var(--token-muted)' }}
                      axisLine={{ stroke: 'var(--token-line)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'var(--token-muted)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => fmtShortMoney(Number(v))}
                    />
                    <Tooltip
                      content={<ReportChartTooltip formatter={(v) => fmtMoney(v)} />}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="gross"
                      name="Gross Sales"
                      stroke="var(--token-sage)"
                      fill="var(--token-sage)"
                      fillOpacity={0.14}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="net"
                      name="Net Sales"
                      stroke="var(--token-forest)"
                      fill="var(--token-forest)"
                      fillOpacity={0.18}
                      strokeWidth={2.5}
                    />
                    {comparePrev && (
                      <Area
                        type="monotone"
                        dataKey="previousNet"
                        name="Previous Period"
                        stroke="var(--token-muted)"
                        fill="transparent"
                        strokeDasharray="4 4"
                        strokeWidth={1.75}
                      />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Table Below */}
            <div className="rounded-[24px] border border-line bg-surface shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-line">
                <h2 className="type-h4 font-display text-ink">Financial Breakdown Ledger</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-xs">
                  <thead>
                    <tr className="border-b border-line bg-surface-tint text-left text-muted-text">
                      <th className="py-3 px-5 font-medium">Component</th>
                      <th className="py-3 px-5 font-medium">Notes</th>
                      <th className="py-3 px-5 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    <tr>
                      <td className="py-3 px-5 font-medium text-ink">Gross product sales</td>
                      <td className="py-3 px-5 text-muted-text">Merchandise subtotal across {report.summary.ordersCount} orders</td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums text-ink">{fmtMoney(report.summary.grossSales)}</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-medium text-ink">Discounts &amp; promotions</td>
                      <td className="py-3 px-5 text-muted-text">Promo codes &amp; automatic cart markdowns</td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums text-error">-{fmtMoney(report.summary.discounts)}</td>
                    </tr>
                    <tr className="bg-surface-tint/60">
                      <td className="py-3 px-5 font-semibold text-ink">Net sales</td>
                      <td className="py-3 px-5 text-muted-text">Gross merchandise revenue minus discounts</td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums text-forest dark:text-sage">{fmtMoney(report.summary.netSales)}</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-medium text-ink">Shipping collected</td>
                      <td className="py-3 px-5 text-muted-text">Standard &amp; express courier fees billed</td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums text-ink">{fmtMoney(report.summary.shippingCollected)}</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-medium text-ink">Taxes collected</td>
                      <td className="py-3 px-5 text-muted-text">Regional VAT, GST, and sales tax obligations</td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums text-ink">{fmtMoney(report.summary.taxesCollected)}</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-medium text-ink">Refunds issued</td>
                      <td className="py-3 px-5 text-muted-text">Returned merchandise &amp; partial adjustments</td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums text-error">-{fmtMoney(report.summary.refundsTotal)}</td>
                    </tr>
                    <tr className="bg-surface-tint">
                      <td className="py-3.5 px-5 font-semibold text-sm text-ink">Total net collected</td>
                      <td className="py-3.5 px-5 text-muted-text">Net sales + shipping + taxes − refunds</td>
                      <td className="py-3.5 px-5 text-right font-semibold text-sm tabular-nums text-forest dark:text-sage">
                        {fmtMoney(
                          report.summary.netSales +
                            report.summary.shippingCollected +
                            report.summary.taxesCollected -
                            report.summary.refundsTotal
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          {/* TAB 2: PRODUCTS & INVENTORY */}
          <TabsContent value="products" className="space-y-5 pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Inventory retail value</p>
                <p className="text-base font-semibold tabular-nums text-ink mt-0.5">
                  {fmtMoney(report.summary.inventoryRetailValue)}
                </p>
              </div>
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Inventory cost basis</p>
                <p className="text-base font-semibold tabular-nums text-ink mt-0.5">
                  {fmtMoney(report.summary.inventoryCostValue)}
                </p>
              </div>
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Unrealized gross margin</p>
                <p className="text-base font-semibold tabular-nums text-forest dark:text-sage mt-0.5">
                  {fmtMoney(report.summary.inventoryRetailValue - report.summary.inventoryCostValue)}
                </p>
              </div>
            </div>

            {/* One Clear Chart: Top Revenue Products */}
            <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-4">
              <div>
                <h2 className="type-h4 font-display text-ink">Top Performing Products by Revenue</h2>
                <p className="text-xs text-muted-text">Highest-grossing catalog items over the selected period.</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topProductsChartData}
                    layout="vertical"
                    margin={{ top: 4, right: narrowViewport ? 48 : 56, left: narrowViewport ? 0 : 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--token-line)" strokeOpacity={0.55} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: 'var(--token-muted)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => fmtShortMoney(Number(v))}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={narrowViewport ? 112 : 150}
                      tick={{ fontSize: 11, fill: 'var(--token-ink)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ReportChartTooltip formatter={(v) => fmtMoney(v)} />} />
                    <Bar dataKey="revenue" name="Revenue" fill="var(--token-forest)" radius={[0, 8, 8, 0]} barSize={20}>
                      <LabelList
                        dataKey="revenue"
                        position="right"
                        formatter={(v: unknown) => fmtShortMoney(Number(v ?? 0))}
                        style={{ fontSize: 11, fill: 'var(--token-ink)', fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Table Below */}
            <div className="rounded-[24px] border border-line bg-surface shadow-card overflow-hidden">
              <div className="p-5 border-b border-line flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="type-h4 font-display text-ink">Product Performance &amp; Stock Valuation</h2>
                  <p className="text-xs text-muted-text">Click any column header to sort catalog revenue and unit margins.</p>
                </div>
                <Input
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Filter by SKU, title, or category..."
                  className="h-11 lg:h-9 w-full sm:w-64 text-xs"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-xs">
                  <thead>
                    <tr className="border-b border-line bg-surface-tint text-left text-muted-text">
                      <th className="py-3 px-4 font-semibold">SKU</th>
                      <th className="py-1.5 lg:py-3 px-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => toggleSort('title')}
                          className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 hover:text-ink cursor-pointer"
                        >
                          Product <ArrowDownUp className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-1.5 lg:py-3 px-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => toggleSort('category')}
                          className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 hover:text-ink cursor-pointer"
                        >
                          Category <ArrowDownUp className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-1.5 lg:py-3 px-3 font-semibold text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('unitsSold')}
                          className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 hover:text-ink cursor-pointer"
                        >
                          Units Sold <ArrowDownUp className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-1.5 lg:py-3 px-3 font-semibold text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('revenue')}
                          className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 hover:text-ink cursor-pointer"
                        >
                          Revenue <ArrowDownUp className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-1.5 lg:py-3 px-3 font-semibold text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('marginPct')}
                          className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 hover:text-ink cursor-pointer"
                        >
                          Margin % <ArrowDownUp className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-1.5 lg:py-3 px-3 font-semibold text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('stockOnHand')}
                          className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 hover:text-ink cursor-pointer"
                        >
                          Stock <ArrowDownUp className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-1.5 lg:py-3 px-3 font-semibold text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('inventoryCost')}
                          className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 hover:text-ink cursor-pointer"
                        >
                          Cost Value <ArrowDownUp className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-1.5 lg:py-3 px-4 font-semibold text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('inventoryRetail')}
                          className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 hover:text-ink cursor-pointer"
                        >
                          Retail Value <ArrowDownUp className="h-3 w-3" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {sortedProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-surface-tint transition-colors">
                        <td className="py-2.5 px-4 font-mono text-[11px] text-muted-text">{p.sku}</td>
                        <td className="py-2.5 px-3 font-medium text-ink">{p.title}</td>
                        <td className="py-2.5 px-3 capitalize text-muted-text">{p.category}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-ink">{p.unitsSold}</td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-ink">{fmtMoney(p.revenue)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-forest dark:text-sage">
                          {p.marginPct}%
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-ink">{p.stockOnHand}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-ink">{fmtMoney(p.inventoryCost)}</td>
                        <td className="py-2.5 px-4 text-right font-medium tabular-nums text-ink">{fmtMoney(p.inventoryRetail)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          {/* TAB 3: CUSTOMERS & COHORTS */}
          <TabsContent value="customers" className="space-y-5 pt-3">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">New customers</p>
                <p className="text-lg font-semibold tabular-nums text-ink mt-0.5">{report.customerMetrics.newCustomers}</p>
              </div>
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Returning customers</p>
                <p className="text-lg font-semibold tabular-nums mt-0.5 text-forest dark:text-sage">
                  {report.customerMetrics.returningCustomers}
                </p>
              </div>
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Repeat purchase rate</p>
                <p className="text-lg font-semibold tabular-nums text-ink mt-0.5">
                  {report.customerMetrics.repeatPurchaseRatePct}%
                </p>
              </div>
              <div className="rounded-[18px] border border-line bg-surface-tint px-4 py-3">
                <p className="text-muted-text">Average lifetime value</p>
                <p className="text-lg font-semibold tabular-nums text-ink mt-0.5">{fmtMoney(report.customerMetrics.avgLtv)}</p>
              </div>
            </div>

            {/* One Clear Chart: Cohort Retention Curve */}
            <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-4">
              <div>
                <h2 className="type-h4 font-display text-ink">Average Retention Curve</h2>
                <p className="text-xs text-muted-text">Mean percentage of buyers still active across months post-first order.</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cohortRetentionCurve} margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--token-line)" strokeOpacity={0.55} vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--token-muted)' }} axisLine={{ stroke: 'var(--token-line)' }} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--token-muted)' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <Tooltip content={<ReportChartTooltip formatter={(v) => `${v}% retained`} />} />
                    <Bar dataKey="retentionPct" name="Avg Retention %" fill="var(--token-forest)" radius={[8, 8, 0, 0]} barSize={44}>
                      <LabelList
                        dataKey="retentionPct"
                        position="top"
                        formatter={(v: unknown) => `${Number(v ?? 0)}%`}
                        style={{ fontSize: 11, fill: 'var(--token-ink)', fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Cohort Retention Heat-map Table Below */}
            <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="type-h4 font-display text-ink">Monthly Cohort Retention Heatmap</h2>
                  <p className="text-xs text-muted-text">
                    Share of first-time buyers returning in subsequent months after initial purchase.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-text">
                  <span>Lower</span>
                  <span className="h-3 w-5 rounded bg-surface-subtle inline-block border border-line" />
                  <span className="h-3 w-5 rounded bg-sage/35 inline-block" />
                  <span className="h-3 w-5 rounded bg-forest/75 inline-block" />
                  <span className="h-3 w-5 rounded bg-forest inline-block" />
                  <span>Higher</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-xs border-collapse">
                  <thead>
                    <tr className="text-left text-muted-text border-b border-line">
                      <th className="py-2.5 px-3 font-semibold">Cohort</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Buyers</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Month 0</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Month 1</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Month 2</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Month 3</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Month 4</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {report.customerMetrics.cohortRetention.map((row) => (
                      <tr key={row.cohort}>
                        <td className="py-2.5 px-3 font-semibold text-ink">{row.cohort}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-muted-text">{row.size}</td>
                        {[row.m0, row.m1, row.m2, row.m3, row.m4].map((val, i) => (
                          <td key={i} className="p-1">
                            <div
                              className={cn(
                                'rounded-[12px] py-2 text-center tabular-nums',
                                cohortCellClass(val)
                              )}
                            >
                              {val > 0 ? `${val}%` : '—'}
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          {/* TAB 4: TRAFFIC & COUPONS */}
          <TabsContent value="traffic" className="space-y-5 pt-3">
            {/* One Clear Chart: Attributed Revenue by Channel */}
            <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-4">
              <div>
                <h2 className="type-h4 font-display text-ink">Attributed Revenue by Acquisition Channel</h2>
                <p className="text-xs text-muted-text">Channel revenue contribution across active storefront sessions.</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.trafficSources}
                    layout="vertical"
                    margin={{ top: 4, right: narrowViewport ? 48 : 64, left: narrowViewport ? 0 : 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--token-line)" strokeOpacity={0.55} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: 'var(--token-muted)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => fmtShortMoney(Number(v))}
                    />
                    <YAxis
                      type="category"
                      dataKey="source"
                      width={narrowViewport ? 112 : 150}
                      tick={{ fontSize: 11, fill: 'var(--token-ink)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ReportChartTooltip formatter={(v) => fmtMoney(v)} />} />
                    <Bar dataKey="revenue" name="Attributed Revenue" fill="var(--token-sage)" radius={[0, 8, 8, 0]} barSize={22}>
                      <LabelList
                        dataKey="revenue"
                        position="right"
                        formatter={(v: unknown) => fmtShortMoney(Number(v ?? 0))}
                        style={{ fontSize: 11, fill: 'var(--token-ink)', fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Tables Below */}
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="rounded-[24px] border border-line bg-surface shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-line">
                  <h2 className="type-h4 font-display text-ink">Channel Attribution</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-xs">
                    <thead>
                      <tr className="border-b border-line bg-surface-tint text-left text-muted-text">
                        <th className="py-2.5 px-4 font-semibold">Channel</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Sessions</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Conv.</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Share</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.trafficSources.map((src) => (
                        <tr key={src.source} className="hover:bg-surface-tint transition-colors">
                          <td className="py-2.5 px-4 font-medium text-ink">{src.source}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-ink">{src.sessions.toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-ink">{src.conversionPct}%</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-ink">{src.sharePct}%</td>
                          <td className="py-2.5 px-4 text-right font-semibold tabular-nums text-ink">{fmtMoney(src.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-[24px] border border-line bg-surface shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-line">
                  <h2 className="type-h4 font-display text-ink">Discount Code Performance</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-xs">
                    <thead>
                      <tr className="border-b border-line bg-surface-tint text-left text-muted-text">
                        <th className="py-2.5 px-4 font-semibold">Code</th>
                        <th className="py-2.5 px-3 font-semibold">Offer</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Uses</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Discount</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.couponPerformance.map((cp) => (
                        <tr key={cp.code} className="hover:bg-surface-tint transition-colors">
                          <td className="py-2.5 px-4 font-mono font-semibold text-forest dark:text-sage">
                            {cp.code}
                          </td>
                          <td className="py-2.5 px-3 text-ink">{cp.type}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-ink">{cp.redemptions}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-error">
                            -{fmtMoney(cp.discountGiven)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold tabular-nums text-ink">
                            {fmtMoney(cp.attributedRevenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* TAB 5: RETURNS & REGIONAL TAXES */}
          <TabsContent value="returns-taxes" className="space-y-5 pt-3">
            {/* One Clear Chart: Return Rate by Category */}
            <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-4">
              <div>
                <h2 className="type-h4 font-display text-ink">Return Rate by Product Category</h2>
                <p className="text-xs text-muted-text">Share of shipped units returned across storefront categories.</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.returnsByCategory} margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--token-line)" strokeOpacity={0.55} vertical={false} />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: 'var(--token-muted)' }} axisLine={{ stroke: 'var(--token-line)' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--token-muted)' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <Tooltip content={<ReportChartTooltip formatter={(v) => `${v}% return rate`} />} />
                    <Bar dataKey="returnRatePct" name="Return Rate %" fill="var(--token-blush)" radius={[8, 8, 0, 0]} barSize={44}>
                      <LabelList
                        dataKey="returnRatePct"
                        position="top"
                        formatter={(v: unknown) => `${Number(v ?? 0)}%`}
                        style={{ fontSize: 11, fill: 'var(--token-ink)', fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Tables Below */}
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="rounded-[24px] border border-line bg-surface shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-line">
                  <h2 className="type-h4 font-display text-ink">Returns by Category</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-xs">
                    <thead>
                      <tr className="border-b border-line bg-surface-tint text-left text-muted-text">
                        <th className="py-2.5 px-4 font-semibold">Category</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Return Rate</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Units</th>
                        <th className="py-2.5 px-4 font-semibold">Primary Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.returnsByCategory.map((row) => (
                        <tr key={row.category} className="hover:bg-surface-tint transition-colors">
                          <td className="py-2.5 px-4 font-medium text-ink">{row.category}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-ink">{row.returnRatePct}%</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-ink">{row.returnedUnits}</td>
                          <td className="py-2.5 px-4 text-muted-text">{row.topReason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-[24px] border border-line bg-surface shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-line">
                  <h2 className="type-h4 font-display text-ink">Taxes Collected by Region</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-xs">
                    <thead>
                      <tr className="border-b border-line bg-surface-tint text-left text-muted-text">
                        <th className="py-2.5 px-4 font-semibold">Region / Country</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Effective Rate</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Taxable Sales</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Tax Collected</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.taxesByRegion.map((row) => (
                        <tr key={row.region} className="hover:bg-surface-tint transition-colors">
                          <td className="py-2.5 px-4 font-medium text-ink">{row.region}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-ink">{row.ratePct}%</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-ink">{fmtMoney(row.taxableSales)}</td>
                          <td className="py-2.5 px-4 text-right font-semibold tabular-nums text-ink">{fmtMoney(row.taxCollected)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      )}

      {/* Scheduled Reports Modal */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Scheduled Email Reports</DialogTitle>
            <DialogDescription className="text-xs text-muted-text">
              Configure recurring analytical snapshots delivered directly to studio leadership and finance teams.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-xs">
            <div className="rounded-[14px] border border-line bg-surface-tint p-4 space-y-3">
              <p className="font-semibold text-ink">Add new recurring digest</p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-[11px]">Report Title</Label>
                  <Input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Friday Margin Snapshot"
                    className="h-11 lg:h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Recipient Email</Label>
                  <Input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="ops@lumora.store"
                    className="h-11 lg:h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Frequency</Label>
                  <select
                    value={newFrequency}
                    onChange={(e) => setNewFrequency(e.target.value as ScheduledReportRule['frequency'])}
                    className="w-full h-11 lg:h-9 rounded-[14px] border border-line bg-surface text-ink px-2.5 text-xs"
                  >
                    <option value="Weekly (Mon 8:00 AM)">Weekly (Mon 8:00 AM)</option>
                    <option value="Monthly (1st of Month)">Monthly (1st of Month)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Report Scope</Label>
                  <select
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value as ScheduledReportRule['reportSection'])}
                    className="w-full h-11 lg:h-9 rounded-[14px] border border-line bg-surface text-ink px-2.5 text-xs"
                  >
                    <option value="Executive Summary">Executive Summary</option>
                    <option value="Sales & Taxes">Sales &amp; Taxes</option>
                    <option value="Inventory Valuation">Inventory Valuation</option>
                    <option value="Returns & Cohorts">Returns &amp; Cohorts</option>
                  </select>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleAddSchedule}
                className="gap-1"
              >
                <Plus className="h-3.5 w-3.5" /> Add schedule
              </Button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {schedules.map((sch) => (
                <div
                  key={sch.id}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">{sch.name}</p>
                    <p className="text-[11px] text-muted-text flex items-center gap-1.5 mt-0.5">
                      <Mail className="h-3 w-3 shrink-0" />
                      <span className="truncate">{sch.recipientEmail}</span>
                      <span>·</span>
                      <span className="truncate">{sch.frequency}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        persistSchedules(
                          schedules.map((item) =>
                            item.id === sch.id ? { ...item, active: !item.active } : item
                          )
                        )
                      }
                      className={cn(
                        'px-3 py-1 lg:py-0.5 min-h-[44px] lg:min-h-0 rounded-full text-[11px] font-semibold cursor-pointer transition-colors',
                        sch.active
                          ? 'bg-success-soft text-success'
                          : 'bg-surface-subtle text-muted-text'
                      )}
                    >
                      {sch.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => persistSchedules(schedules.filter((item) => item.id !== sch.id))}
                      aria-label={`Remove ${sch.name}`}
                      className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:p-1.5 inline-flex items-center justify-center rounded-full text-muted-text hover:text-error cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setScheduleOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
