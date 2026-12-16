import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Award, Ban, Copy, ExternalLink, Layers, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  getAdminCustomers,
  getCustomerGroups,
  getLoyaltySettings,
  saveLoyaltySettings,
} from '@/src/api/admin/operationsApi';
import {
  AdminAvatar,
  AdminListTemplate,
  SoftPill,
  SoftPillTone,
} from '@/src/components/admin/AdminListTemplate';
import {
  DataTableColumn,
  DataTableFilterChip,
  DataTableRowAction,
  DataTableSortOption,
  exportRowsToCsv,
} from '@/src/components/admin/DataTable';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import {
  AdminCustomer,
  CustomerGroup,
  CustomerSegment,
  LoyaltySettingsConfig,
} from '@/src/types/admin';

const SEGMENT_TONES: Record<CustomerSegment, SoftPillTone> = {
  VIP: 'warning',
  New: 'forest',
  Returning: 'sage',
  Subscribed: 'neutral',
  'At-risk': 'error',
};

const SORT_OPTIONS: DataTableSortOption[] = [
  { id: 'spent-desc', label: 'Highest total spent', key: 'totalSpent', dir: 'desc' },
  { id: 'orders-desc', label: 'Most orders', key: 'ordersCount', dir: 'desc' },
  { id: 'recent-desc', label: 'Most recent order', key: 'lastOrderAt', dir: 'desc' },
  { id: 'name-asc', label: 'Name (A–Z)', key: 'name', dir: 'asc' },
];

export function AdminCustomersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'directory' | 'groups'>('directory');

  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [groups, setGroups] = useState<CustomerGroup[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltySettingsConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusTab, setStatusTab] = useState<string>('All');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [marketingFilter, setMarketingFilter] = useState<string>('all');

  const [quickViewCustomer, setQuickViewCustomer] = useState<AdminCustomer | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([getAdminCustomers(), getCustomerGroups(), getLoyaltySettings()])
      .then(([c, g, l]) => {
        setCustomers(c);
        setGroups(g);
        setLoyalty(l);
      })
      .finally(() => setLoading(false));
  }, []);

  const counts = useMemo(
    () => ({
      all: customers.length,
      new: customers.filter((c) => c.segment === 'New').length,
      returning: customers.filter((c) => c.segment === 'Returning').length,
      vip: customers.filter((c) => c.segment === 'VIP').length,
      atRisk: customers.filter((c) => c.segment === 'At-risk').length,
      subscribed: customers.filter((c) => c.acceptsMarketing).length,
    }),
    [customers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusTab === 'Subscribed' && !c.acceptsMarketing) return false;
      if (statusTab !== 'All' && statusTab !== 'Subscribed' && c.segment !== statusTab) {
        return false;
      }
      if (tierFilter !== 'all' && c.loyaltyTier !== tierFilter) return false;
      if (marketingFilter === 'yes' && !c.acceptsMarketing) return false;
      if (marketingFilter === 'no' && c.acceptsMarketing) return false;

      if (q) {
        const hay = `${c.name} ${c.email} ${c.city} ${c.country} ${c.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [customers, search, statusTab, tierFilter, marketingFilter]);

  const activeFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (tierFilter !== 'all') {
      chips.push({
        id: 'tier',
        label: `Tier: ${tierFilter}`,
        onRemove: () => setTierFilter('all'),
      });
    }
    if (marketingFilter !== 'all') {
      chips.push({
        id: 'marketing',
        label: `Email opt-in: ${marketingFilter === 'yes' ? 'Subscribed' : 'Unsubscribed'}`,
        onRemove: () => setMarketingFilter('all'),
      });
    }
    return chips;
  }, [tierFilter, marketingFilter]);

  const resetAllFilters = () => {
    setSearch('');
    setStatusTab('All');
    setTierFilter('all');
    setMarketingFilter('all');
  };

  const handleSaveLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loyalty) return;
    await saveLoyaltySettings(loyalty);
    toast.success('Loyalty earn & tier settings saved');
  };

  const columns: DataTableColumn<AdminCustomer>[] = [
    {
      key: 'name',
      header: 'Customer',
      sortable: true,
      sortValue: (c) => c.name,
      csvValue: (c) => `${c.name} <${c.email}>`,
      render: (c) => (
        <div className="flex items-center gap-2.5 min-w-[200px]">
          <AdminAvatar name={c.name} />
          <div className="min-w-0">
            <p className="font-semibold text-ink flex items-center gap-1.5 truncate">
              <span className="truncate">{c.name}</span>
              {c.blocked && (
                <SoftPill tone="error" className="px-2 py-0.5 text-[10px]">
                  <Ban className="h-2.5 w-2.5" /> Blocked
                </SoftPill>
              )}
            </p>
            <p className="text-[11px] text-muted-text truncate">{c.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'segment',
      header: 'Segment',
      sortable: true,
      sortValue: (c) => c.segment,
      csvValue: (c) => c.segment,
      render: (c) => <SoftPill tone={SEGMENT_TONES[c.segment]}>{c.segment}</SoftPill>,
    },
    {
      key: 'loyaltyTier',
      header: 'Loyalty Tier',
      sortable: true,
      sortValue: (c) => c.loyaltyTier,
      csvValue: (c) => `${c.loyaltyTier} (${c.loyaltyPoints} pts)`,
      defaultHidden: true,
      render: (c) => (
        <span className="text-xs text-ink tabular-nums">
          {c.loyaltyTier} · {c.loyaltyPoints} pts
        </span>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      sortable: true,
      sortValue: (c) => c.city,
      csvValue: (c) => `${c.city}, ${c.country}`,
      render: (c) => (
        <span className="text-ink whitespace-nowrap">
          {c.city}, {c.country}
        </span>
      ),
    },
    {
      key: 'ordersCount',
      header: 'Orders',
      align: 'right',
      sortable: true,
      sortValue: (c) => c.ordersCount,
      csvValue: (c) => c.ordersCount,
      render: (c) => <span className="font-medium text-ink tabular-nums">{c.ordersCount}</span>,
    },
    {
      key: 'totalSpent',
      header: 'Total Spent',
      align: 'right',
      sortable: true,
      sortValue: (c) => c.totalSpent,
      csvValue: (c) => c.totalSpent.toFixed(2),
      render: (c) => (
        <span className="font-semibold text-ink tabular-nums">${c.totalSpent.toFixed(2)}</span>
      ),
    },
    {
      key: 'lastOrderAt',
      header: 'Last Order',
      sortable: true,
      sortValue: (c) => c.lastOrderAt,
      csvValue: (c) => c.lastOrderAt,
      render: (c) => <span className="tabular-nums text-muted-text whitespace-nowrap">{c.lastOrderAt}</span>,
    },
  ];

  const rowActions = (c: AdminCustomer): DataTableRowAction[] => [
    {
      id: 'quick-view',
      label: 'Quick view summary',
      icon: <Users className="h-3.5 w-3.5" />,
      onClick: () => setQuickViewCustomer(c),
    },
    {
      id: 'open',
      label: 'Open full customer profile',
      icon: <ExternalLink className="h-3.5 w-3.5" />,
      onClick: () => navigate(`/admin/customers/${c.id}`),
    },
    {
      id: 'copy-email',
      label: 'Copy email address',
      icon: <Copy className="h-3.5 w-3.5" />,
      onClick: () => {
        void navigator.clipboard?.writeText(c.email);
        toast.success(`Copied ${c.email}`);
      },
    },
  ];

  if (viewMode === 'groups') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
              Customer Groups &amp; Loyalty
            </h1>
            <p className="text-sm text-muted-text mt-1">
              Configure dynamic customer segments and Lumora Circle earn/redeem tier thresholds.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setViewMode('directory')}
          >
            Back to Customer Directory ({customers.length})
          </Button>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          {/* Customer Groups */}
          <div className="rounded-[24px] border border-line bg-surface p-5 space-y-4 shadow-card">
            <h2 className="font-display text-xl font-medium text-ink flex items-center gap-2">
              <Users className="h-4 w-4 text-forest dark:text-sage" />
              <span>Dynamic Customer Groups</span>
            </h2>
            <div className="space-y-3 text-xs">
              {groups.map((g) => (
                <div
                  key={g.id}
                  className="rounded-[14px] border border-line bg-surface-tint p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-ink">{g.name}</p>
                    <SoftPill tone="sage">{g.memberCount} members</SoftPill>
                  </div>
                  <p className="text-muted-text">{g.description}</p>
                  <p className="font-mono text-[11px] text-forest dark:text-sage">
                    Rule: {g.criteria}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Loyalty Settings */}
          {loyalty && (
            <form
              onSubmit={handleSaveLoyalty}
              className="rounded-[24px] border border-line bg-surface p-5 space-y-4 text-xs shadow-card"
            >
              <h2 className="font-display text-xl font-medium text-ink flex items-center gap-2">
                <Award className="h-4 w-4 text-warning" />
                <span>Loyalty Earn &amp; Tier Rules</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Points Earned per $1 Spent</Label>
                  <Input
                    type="number"
                    value={loyalty.pointsPerDollar}
                    onChange={(e) =>
                      setLoyalty({ ...loyalty, pointsPerDollar: Number(e.target.value) || 1 })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Points Needed for $1 Reward</Label>
                  <Input
                    type="number"
                    value={loyalty.pointsPerDollarRedeem}
                    onChange={(e) =>
                      setLoyalty({
                        ...loyalty,
                        pointsPerDollarRedeem: Number(e.target.value) || 10,
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Silver Tier Threshold (pts)</Label>
                  <Input
                    type="number"
                    value={loyalty.silverThreshold}
                    onChange={(e) =>
                      setLoyalty({ ...loyalty, silverThreshold: Number(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Gold Tier Threshold (pts)</Label>
                  <Input
                    type="number"
                    value={loyalty.goldThreshold}
                    onChange={(e) =>
                      setLoyalty({ ...loyalty, goldThreshold: Number(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Annual Birthday Bonus (pts)</Label>
                <Input
                  type="number"
                  value={loyalty.birthdayBonusPoints}
                  onChange={(e) =>
                    setLoyalty({ ...loyalty, birthdayBonusPoints: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <Button type="submit" size="sm">
                Save Loyalty Rules
              </Button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <AdminListTemplate
      title="Customers"
      description="Segment buyers, inspect lifetime value & store credit, and manage loyalty tiers."
      secondaryActions={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setViewMode('groups')}
            className="gap-1.5"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Groups &amp; Loyalty</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportRowsToCsv(filtered, columns, 'lumora-customers.csv')}
          >
            Export
          </Button>
        </>
      }
      statusTabs={[
        { id: 'All', label: 'All', count: counts.all },
        { id: 'New', label: 'New', count: counts.new },
        { id: 'Returning', label: 'Returning', count: counts.returning },
        { id: 'VIP', label: 'VIP', count: counts.vip },
        { id: 'At-risk', label: 'At-risk', count: counts.atRisk },
        { id: 'Subscribed', label: 'Subscribed', count: counts.subscribed },
      ]}
      activeStatusTab={statusTab}
      onStatusTabChange={setStatusTab}
      data={filtered}
      columns={columns}
      loading={loading}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search customer name, email, city, or tag..."
      filtersSlot={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by loyalty tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
          >
            <option value="all">All Loyalty Tiers</option>
            <option value="Bronze">Bronze</option>
            <option value="Silver">Silver</option>
            <option value="Gold">Gold</option>
          </select>
          <select
            aria-label="Filter by marketing subscription"
            value={marketingFilter}
            onChange={(e) => setMarketingFilter(e.target.value)}
            className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
          >
            <option value="all">All Email Preferences</option>
            <option value="yes">Marketing Subscribed</option>
            <option value="no">Not Subscribed</option>
          </select>
        </div>
      }
      activeFilterChips={activeFilterChips}
      onClearAllFilters={resetAllFilters}
      sortOptions={SORT_OPTIONS}
      rowActions={rowActions}
      exportFilename="lumora-customers.csv"
      emptyTitle="No customers match your filters"
      emptyDescription="Try clearing active segment or loyalty filters to view your customer directory."
      emptyAction={
        <Button type="button" size="sm" variant="outline" onClick={resetAllFilters}>
          Clear filters
        </Button>
      }
      onRowClick={(c) => setQuickViewCustomer(c)}
      quickView={{
        row: quickViewCustomer,
        onClose: () => setQuickViewCustomer(null),
        title: (c) => c.name,
        subtitle: (c) => `${c.email} · ${c.city}, ${c.country}`,
        badge: (c) => <SoftPill tone={SEGMENT_TONES[c.segment]}>{c.segment}</SoftPill>,
        fullPageTo: (c) => `/admin/customers/${c.id}`,
        fullPageLabel: 'Open full profile',
        renderSummary: (c) => (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-[14px] border border-line bg-surface-tint p-3">
                <p className="text-[10px] text-muted-text">Orders</p>
                <p className="text-base font-semibold text-ink tabular-nums mt-0.5">
                  {c.ordersCount}
                </p>
              </div>
              <div className="rounded-[14px] border border-line bg-surface-tint p-3">
                <p className="text-[10px] text-muted-text">Total Spent</p>
                <p className="text-base font-semibold text-ink tabular-nums mt-0.5">
                  ${c.totalSpent.toFixed(2)}
                </p>
              </div>
              <div className="rounded-[14px] border border-line bg-surface-tint p-3">
                <p className="text-[10px] text-muted-text">Store Credit</p>
                <p className="text-base font-semibold text-forest dark:text-sage tabular-nums mt-0.5">
                  ${c.storeCredit.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="rounded-[14px] border border-line p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-text">Loyalty Tier</span>
                <span className="font-semibold text-ink tabular-nums">
                  {c.loyaltyTier} ({c.loyaltyPoints} pts)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-text">Last Order</span>
                <span className="text-ink tabular-nums">{c.lastOrderAt}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-text">Email Marketing</span>
                <SoftPill tone={c.acceptsMarketing ? 'success' : 'neutral'}>
                  {c.acceptsMarketing ? 'Subscribed' : 'Opted out'}
                </SoftPill>
              </div>
            </div>

            {c.tags.length > 0 && (
              <div className="space-y-1.5">
                <p className="eyebrow text-[10px] text-muted-text">Tags</p>
                <div className="flex flex-wrap gap-1.5">
                  {c.tags.map((t) => (
                    <SoftPill key={t} tone="neutral">
                      #{t}
                    </SoftPill>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="eyebrow text-[10px] text-muted-text">Recent Activity</p>
              <div className="space-y-2">
                {c.timeline.slice(0, 4).map((ev) => (
                  <div key={ev.id} className="border-s-2 border-forest ps-2.5">
                    <p className="font-medium text-ink">{ev.title}</p>
                    <p className="text-[10px] text-muted-text tabular-nums">{ev.createdAt}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ),
        renderActions: (c) => (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              void navigator.clipboard?.writeText(c.email);
              toast.success(`Copied ${c.email}`);
            }}
            className="gap-1.5"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy email</span>
          </Button>
        ),
      }}
    />
  );
}
