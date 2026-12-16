import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { AdminAvatar, SoftPill, SoftPillTone } from '@/src/components/admin/AdminListTemplate';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { cn } from '@/src/lib/utils';
import { ActivityAuditLogItem } from '@/src/types/admin';

function moduleTone(mod: ActivityAuditLogItem['module']): SoftPillTone {
  switch (mod) {
    case 'order':
      return 'forest';
    case 'product':
      return 'sage';
    case 'staff':
      return 'warning';
    case 'settings':
      return 'neutral';
    case 'coupon':
      return 'blush';
    case 'content':
      return 'success';
    default:
      return 'neutral';
  }
}

function formatRelativeTime(ts: string): string {
  const normalized = ts.includes('T') ? ts : ts.replace(' ', 'T');
  const parsed = new Date(normalized).getTime();
  if (Number.isNaN(parsed)) return ts;
  const now = new Date('2026-12-09T12:00:00').getTime();
  const diffMs = Math.max(0, now - parsed);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days <= 30) return `${days}d ago`;
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

interface ActivityLogViewProps {
  entries: ActivityAuditLogItem[];
  onRefresh: () => Promise<void>;
}

export function ActivityLogView({ entries, onRefresh }: ActivityLogViewProps) {
  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);

  const uniqueActors = useMemo(
    () => Array.from(new Set(entries.map((e) => e.actor))).sort(),
    [entries]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const refTime = new Date('2026-12-09T23:59:59').getTime();

    return entries.filter((entry) => {
      if (userFilter !== 'all' && entry.actor !== userFilter) return false;
      if (moduleFilter !== 'all' && entry.module !== moduleFilter) return false;

      if (dateFilter !== 'all') {
        const normalized = entry.timestamp.includes('T')
          ? entry.timestamp
          : entry.timestamp.replace(' ', 'T');
        const ts = new Date(normalized).getTime();
        if (!Number.isNaN(ts)) {
          const daysLimit = dateFilter === 'today' ? 1 : dateFilter === '7d' ? 7 : 30;
          if (refTime - ts > daysLimit * 86400000) return false;
        }
      }

      if (!q) return true;
      return (
        entry.actor.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.targetLabel.toLowerCase().includes(q) ||
        entry.changes.some(
          (c) =>
            c.field.toLowerCase().includes(q) ||
            c.before.toLowerCase().includes(q) ||
            c.after.toLowerCase().includes(q)
        )
      );
    });
  }, [entries, userFilter, moduleFilter, dateFilter, search]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const hasFilters =
    Boolean(search.trim()) ||
    userFilter !== 'all' ||
    moduleFilter !== 'all' ||
    dateFilter !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Activity Log
          </h1>
          <p className="text-sm text-muted-text mt-1">
            Chronological audit timeline of staff actions, object mutations, and expandable before/after diffs.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={refreshing}
          onClick={() => void handleRefresh()}
          className="gap-1.5 rounded-full self-start sm:self-auto"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-[24px] border border-line bg-surface shadow-card p-4 flex flex-wrap items-center gap-2.5 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-muted-text absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, object, or changed field..."
            className="ps-9 h-10 lg:h-9 text-xs"
          />
        </div>

        <select
          aria-label="Filter by staff user"
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          className="h-10 lg:h-9 rounded-[14px] border border-line bg-surface-tint text-ink px-3 text-xs cursor-pointer"
        >
          <option value="all">All Users</option>
          {uniqueActors.map((actor) => (
            <option key={actor} value={actor}>
              {actor}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by module"
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="h-10 lg:h-9 rounded-[14px] border border-line bg-surface-tint text-ink px-3 text-xs cursor-pointer"
        >
          <option value="all">All Modules</option>
          <option value="product">Products</option>
          <option value="order">Orders</option>
          <option value="settings">Settings</option>
          <option value="staff">Staff</option>
          <option value="coupon">Coupons</option>
          <option value="content">Content</option>
        </select>

        <select
          aria-label="Filter by date range"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as 'all' | 'today' | '7d' | '30d')}
          className="h-10 lg:h-9 rounded-[14px] border border-line bg-surface-tint text-ink px-3 text-xs cursor-pointer"
        >
          <option value="all">All Time</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
        </select>

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('');
              setUserFilter('all');
              setModuleFilter('all');
              setDateFilter('all');
            }}
            className="text-xs text-muted-text hover:text-ink"
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Timeline List */}
      <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 sm:p-6">
        {filteredEntries.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-xs">
            <p className="font-medium text-ink text-sm">No activity events match your filters</p>
            <p className="text-muted-text">Adjust the user, module, or date filter to inspect earlier changes.</p>
          </div>
        ) : (
          <div className="relative space-y-5 before:content-[''] before:absolute before:top-4 before:bottom-4 before:start-4 before:w-px before:bg-line">
            {filteredEntries.map((entry) => {
              const hasDiff = entry.changes.length > 0;
              const isExpanded = Boolean(expandedIds[entry.id]);

              return (
                <div key={entry.id} className="relative ps-12">
                  {/* Timeline Avatar Node */}
                  <div className="absolute start-0 top-0.5 ring-4 ring-surface rounded-full">
                    <AdminAvatar name={entry.actor} className="h-8 w-8 text-[11px]" />
                  </div>

                  <div className="rounded-[18px] border border-line bg-surface-tint/50 hover:bg-surface-tint transition-colors p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{entry.actor}</span>
                          <span className="text-muted-text">{entry.action}</span>
                          <span className="inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium text-forest dark:text-sage">
                            {entry.targetLabel}
                          </span>
                          <SoftPill tone={moduleTone(entry.module)} className="capitalize">
                            {entry.module}
                          </SoftPill>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          title={entry.timestamp}
                          className="text-[11px] text-muted-text tabular-nums whitespace-nowrap"
                        >
                          {formatRelativeTime(entry.timestamp)} · {entry.timestamp}
                        </span>
                        {hasDiff && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(entry.id)}
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 min-h-[36px] lg:min-h-0 text-[11px] font-medium text-ink hover:border-forest/40 cursor-pointer transition-colors"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-3 w-3" />
                            ) : (
                              <ChevronRight className="h-3 w-3" />
                            )}
                            <span>
                              {isExpanded ? 'Hide diff' : `Diff (${entry.changes.length})`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expandable Before/After Diff */}
                    {hasDiff && isExpanded && (
                      <div className="mt-3 pt-3 border-t border-line overflow-x-auto">
                        <table className="w-full min-w-[420px] text-[11px] border-collapse">
                          <thead>
                            <tr className="text-left text-muted-text border-b border-line/70">
                              <th className="py-1.5 px-2.5 font-medium w-40">Field</th>
                              <th className="py-1.5 px-2.5 font-medium">Before</th>
                              <th className="py-1.5 px-2.5 font-medium">After</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line/60 font-mono">
                            {entry.changes.map((c, idx) => (
                              <tr key={idx}>
                                <td className="py-2 px-2.5 font-sans font-medium text-ink">
                                  {c.field}
                                </td>
                                <td className="py-2 px-2.5">
                                  <span className="inline-block rounded bg-error-soft/60 text-error px-2 py-0.5 line-through">
                                    {c.before || '—'}
                                  </span>
                                </td>
                                <td className="py-2 px-2.5">
                                  <span className="inline-block rounded bg-success-soft/70 text-success px-2 py-0.5 font-semibold">
                                    {c.after || '—'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
