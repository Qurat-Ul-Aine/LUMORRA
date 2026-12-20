import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, FileText, Printer, RotateCcw, Tag, X } from 'lucide-react';
import { toast } from 'sonner';
import { getAdminReturnRecords, saveAdminReturnRecord } from '@/src/api/admin/ordersApi';
import {
  AdminAvatar,
  AdminListTemplate,
  AdminThumb,
  SoftPill,
} from '@/src/components/admin/AdminListTemplate';
import {
  DataTableBulkAction,
  DataTableColumn,
  DataTableFilterChip,
  DataTableRowAction,
  DataTableSortOption,
  exportRowsToCsv,
} from '@/src/components/admin/DataTable';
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
import { cn } from '@/src/lib/utils';
import { AdminReturnRecord } from '@/src/types/admin';

const STEP_ORDER: AdminReturnRecord['status'][] = [
  'submitted',
  'under-review',
  'approved',
  'pickup-scheduled',
  'resolved',
];

const STEP_LABELS: Record<AdminReturnRecord['status'], string> = {
  submitted: 'Submitted',
  'under-review': 'Under review',
  approved: 'Approved',
  'pickup-scheduled': 'Pickup',
  resolved: 'Resolved',
  rejected: 'Rejected',
};

const SORT_OPTIONS: DataTableSortOption[] = [
  { id: 'refund-desc', label: 'Highest refund amount', key: 'estimatedRefund', dir: 'desc' },
  { id: 'refund-asc', label: 'Lowest refund amount', key: 'estimatedRefund', dir: 'asc' },
  { id: 'id-desc', label: 'Newest return ID', key: 'id', dir: 'desc' },
  { id: 'customer-asc', label: 'Customer (A–Z)', key: 'customer', dir: 'asc' },
];

function ReturnStatusStepperChip({ status }: { status: AdminReturnRecord['status'] }) {
  if (status === 'rejected') {
    return (
      <SoftPill tone="error">
        <X className="h-3 w-3" />
        <span>Rejected</span>
      </SoftPill>
    );
  }

  const activeIdx = Math.max(0, STEP_ORDER.indexOf(status));
  const tone =
    status === 'resolved'
      ? 'success'
      : status === 'approved' || status === 'pickup-scheduled'
        ? 'forest'
        : 'warning';

  return (
    <div className="inline-flex flex-col gap-1">
      <SoftPill tone={tone} className="w-fit">
        <span>
          {activeIdx + 1}/{STEP_ORDER.length} {STEP_LABELS[status]}
        </span>
      </SoftPill>
      <div className="flex items-center gap-0.5 ps-0.5" aria-hidden="true">
        {STEP_ORDER.map((step, i) => (
          <span
            key={step}
            className={cn(
              'h-1 w-3.5 rounded-full transition-colors',
              i <= activeIdx
                ? status === 'resolved'
                  ? 'bg-success'
                  : 'bg-forest dark:bg-sage'
                : 'bg-line'
            )}
          />
        ))}
      </div>
    </div>
  );
}

export function AdminReturnsPage() {
  const navigate = useNavigate();
  const { adminUser } = useAdminAuth();
  const actor = adminUser?.name || 'Admin';

  const [returns, setReturns] = useState<AdminReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('all');
  const [refundFilter, setRefundFilter] = useState('all');
  const [resolutionFilter, setResolutionFilter] = useState('all');

  const [activeReturn, setActiveReturn] = useState<AdminReturnRecord | null>(null);
  const [decisionMsg, setDecisionMsg] = useState('');
  const [refundMethod, setRefundMethod] = useState<'original' | 'store-credit'>('original');
  const [restockItem, setRestockItem] = useState(true);
  const [labelPreview, setLabelPreview] = useState<AdminReturnRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setReturns(await getAdminReturnRecords());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openInspector = (row: AdminReturnRecord) => {
    setActiveReturn(row);
    setDecisionMsg(row.decisionMessage || '');
    setRefundMethod(row.refundMethod);
    setRestockItem(row.restockItem);
  };

  const counts = useMemo(
    () => ({
      all: returns.length,
      submitted: returns.filter((r) => r.status === 'submitted').length,
      review: returns.filter((r) => r.status === 'under-review').length,
      approved: returns.filter((r) => r.status === 'approved' || r.status === 'pickup-scheduled').length,
      resolved: returns.filter((r) => r.status === 'resolved').length,
      rejected: returns.filter((r) => r.status === 'rejected').length,
    }),
    [returns]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return returns.filter((r) => {
      if (statusTab === 'submitted' && r.status !== 'submitted') return false;
      if (statusTab === 'under-review' && r.status !== 'under-review') return false;
      if (statusTab === 'approved' && r.status !== 'approved' && r.status !== 'pickup-scheduled') {
        return false;
      }
      if (statusTab === 'resolved' && r.status !== 'resolved') return false;
      if (statusTab === 'rejected' && r.status !== 'rejected') return false;

      if (refundFilter !== 'all' && r.refundMethod !== refundFilter) return false;
      if (resolutionFilter !== 'all' && r.resolution !== resolutionFilter) return false;

      if (q) {
        const hay = `${r.id} ${r.orderId} ${r.customerName} ${r.productTitle} ${r.reason} ${r.sku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [returns, search, statusTab, refundFilter, resolutionFilter]);

  const activeFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (refundFilter !== 'all') {
      chips.push({
        id: 'refund',
        label: `Refund: ${refundFilter === 'store-credit' ? 'Store credit' : 'Original payment'}`,
        onRemove: () => setRefundFilter('all'),
      });
    }
    if (resolutionFilter !== 'all') {
      chips.push({
        id: 'resolution',
        label: `Resolution: ${resolutionFilter === 'exchange' ? 'Exchange' : 'Refund'}`,
        onRemove: () => setResolutionFilter('all'),
      });
    }
    return chips;
  }, [refundFilter, resolutionFilter]);

  const resetAllFilters = () => {
    setSearch('');
    setStatusTab('all');
    setRefundFilter('all');
    setResolutionFilter('all');
  };

  const applyDecisionForRecord = async (
    target: AdminReturnRecord,
    nextStatus: AdminReturnRecord['status'],
    options?: {
      generateLabel?: boolean;
      message?: string;
      method?: 'original' | 'store-credit';
      restock?: boolean;
      requireMessage?: boolean;
    }
  ) => {
    const messageToUse = (options?.message ?? target.decisionMessage ?? '').trim();
    if (options?.requireMessage && (nextStatus === 'approved' || nextStatus === 'rejected') && !messageToUse) {
      toast.error('Enter a customer message explaining your decision.');
      return;
    }

    const method = options?.method ?? target.refundMethod;
    const restock = options?.restock ?? target.restockItem;
    const labelCode =
      options?.generateLabel || nextStatus === 'approved'
        ? target.returnLabelCode || `LBL-DHL-${Math.floor(1000 + Math.random() * 9000)}`
        : target.returnLabelCode;

    const fallbackMsg =
      nextStatus === 'approved'
        ? `Approved! Prepaid ${target.carrier || 'DHL Express'} label ${labelCode} is ready.`
        : nextStatus === 'rejected'
          ? 'Return request declined after quality inspection.'
          : undefined;

    const finalMsg = messageToUse || fallbackMsg;

    const eventTitle =
      nextStatus === 'approved'
        ? `Return approved (${method === 'store-credit' ? 'Store Credit' : 'Original Payment'})`
        : nextStatus === 'rejected'
          ? 'Return rejected'
          : `Status updated to ${nextStatus.replace('-', ' ')}`;

    const updated: AdminReturnRecord = {
      ...target,
      status: nextStatus,
      refundMethod: method,
      restockItem: restock,
      returnLabelCode: labelCode,
      carrier: labelCode ? target.carrier || 'DHL Express' : target.carrier,
      decisionMessage: finalMsg || target.decisionMessage,
      timeline: [
        {
          id: `rt-${Date.now()}`,
          title: eventTitle,
          detail: [
            finalMsg ? `Message: "${finalMsg}"` : '',
            nextStatus === 'resolved' && restock ? `Restocked +${target.quantity} to inventory` : '',
            labelCode && !target.returnLabelCode ? `Label generated: ${labelCode}` : '',
          ]
            .filter(Boolean)
            .join(' · '),
          actor,
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        },
        ...target.timeline,
      ],
    };

    const nextList = await saveAdminReturnRecord(updated);
    setReturns(nextList);
    if (activeReturn?.id === updated.id) {
      setActiveReturn(updated);
      setDecisionMsg(updated.decisionMessage || '');
    }
    toast.success(`Return ${updated.id} updated (${STEP_LABELS[nextStatus]})`);
  };

  const handleBulkDecision = async (ids: string[], nextStatus: AdminReturnRecord['status']) => {
    for (const id of ids) {
      const rec = returns.find((r) => r.id === id);
      if (rec) {
        await applyDecisionForRecord(rec, nextStatus, { generateLabel: nextStatus === 'approved' });
      }
    }
  };

  const columns: DataTableColumn<AdminReturnRecord>[] = [
    {
      key: 'id',
      header: 'Return',
      sortable: true,
      sortValue: (r) => r.id,
      csvValue: (r) => `${r.id} (#${r.orderId})`,
      render: (r) => (
        <div>
          <span className="font-mono font-semibold text-ink">{r.id}</span>
          <p className="text-[11px] text-muted-text font-mono">#{r.orderId}</p>
        </div>
      ),
    },
    {
      key: 'photos',
      header: 'Product & Customer Photos',
      csvValue: (r) => r.productTitle,
      render: (r) => (
        <div className="flex items-center gap-2.5 min-w-[200px] max-w-[260px]">
          <div className="relative shrink-0">
            <AdminThumb src={r.photos[0]} alt={r.productTitle} />
            {r.photos.length > 1 && (
              <span className="absolute -bottom-1 -end-1 rounded-full bg-ink text-surface text-[9px] font-semibold px-1.5 py-0.5 leading-none tabular-nums">
                +{r.photos.length - 1}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-ink truncate">{r.productTitle}</p>
            <p className="text-[11px] text-muted-text font-mono truncate">
              {r.sku} · Qty {r.quantity}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      sortable: true,
      sortValue: (r) => r.reason,
      csvValue: (r) => `${r.reason}: ${r.details}`,
      render: (r) => (
        <div className="max-w-[200px]">
          <p className="font-medium text-ink truncate">{r.reason}</p>
          <p className="text-[11px] text-muted-text truncate">{r.details}</p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      sortable: true,
      sortValue: (r) => r.customerName,
      csvValue: (r) => `${r.customerName} (${r.customerEmail})`,
      render: (r) => (
        <div className="flex items-center gap-2 min-w-[160px]">
          <AdminAvatar name={r.customerName} />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate">{r.customerName}</p>
            <p className="text-[11px] text-muted-text truncate">{r.customerEmail}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status Stepper',
      sortable: true,
      sortValue: (r) => r.status,
      csvValue: (r) => r.status,
      render: (r) => <ReturnStatusStepperChip status={r.status} />,
    },
    {
      key: 'estimatedRefund',
      header: 'Refund',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.estimatedRefund,
      csvValue: (r) => r.estimatedRefund.toFixed(2),
      render: (r) => (
        <div className="text-end">
          <span className="font-semibold text-ink tabular-nums">${r.estimatedRefund.toFixed(2)}</span>
          <p className="text-[10px] text-muted-text">
            {r.refundMethod === 'store-credit' ? 'Store credit' : 'Original'}
          </p>
        </div>
      ),
    },
    {
      key: 'decision',
      header: 'Quick Decision',
      align: 'right',
      render: (r) => {
        const closed = r.status === 'resolved' || r.status === 'rejected';
        if (closed) {
          return (
            <span className="text-[11px] text-muted-text whitespace-nowrap">
              {r.status === 'resolved' ? 'Completed' : 'Closed'}
            </span>
          );
        }
        return (
          <div
            className="inline-flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={r.status === 'approved' || r.status === 'pickup-scheduled'}
              onClick={() => void applyDecisionForRecord(r, 'approved', { generateLabel: true })}
              className="h-7 px-2.5 text-[11px] gap-1 text-forest dark:text-sage border-forest/25 hover:bg-forest-soft"
            >
              <Check className="h-3 w-3" />
              <span>Approve</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void applyDecisionForRecord(r, 'rejected')}
              className="h-7 px-2.5 text-[11px] gap-1 text-error border-error-border hover:bg-error-soft"
            >
              <X className="h-3 w-3" />
              <span>Reject</span>
            </Button>
          </div>
        );
      },
    },
  ];

  const rowActions = (r: AdminReturnRecord): DataTableRowAction[] => [
    {
      id: 'open-page',
      label: 'Open return detail page',
      icon: <FileText className="h-3.5 w-3.5" />,
      onClick: () => navigate(`/admin/returns/${r.id}`),
    },
    {
      id: 'inspect',
      label: 'Quick inspect drawer',
      icon: <RotateCcw className="h-3.5 w-3.5" />,
      onClick: () => openInspector(r),
    },
    {
      id: 'approve',
      label: 'Approve & issue label',
      icon: <Check className="h-3.5 w-3.5" />,
      disabled: r.status === 'approved' || r.status === 'resolved',
      onClick: () => void applyDecisionForRecord(r, 'approved', { generateLabel: true }),
    },
    {
      id: 'resolve',
      label: 'Mark refunded & resolved',
      icon: <Tag className="h-3.5 w-3.5" />,
      disabled: r.status === 'resolved',
      onClick: () => void applyDecisionForRecord(r, 'resolved'),
    },
    {
      id: 'reject',
      label: 'Reject return',
      icon: <X className="h-3.5 w-3.5" />,
      destructive: true,
      dividerBefore: true,
      disabled: r.status === 'rejected' || r.status === 'resolved',
      onClick: () => void applyDecisionForRecord(r, 'rejected'),
    },
  ];

  const bulkActions: DataTableBulkAction[] = [
    {
      id: 'approve',
      label: 'Approve & send labels',
      onClick: (ids) => void handleBulkDecision(ids, 'approved'),
    },
    {
      id: 'resolve',
      label: 'Mark resolved',
      onClick: (ids) => void handleBulkDecision(ids, 'resolved'),
    },
    {
      id: 'reject',
      label: 'Reject',
      destructive: true,
      onClick: (ids) => void handleBulkDecision(ids, 'rejected'),
    },
  ];

  return (
    <>
      <AdminListTemplate
        title="Returns & Refunds"
        description="Inspect customer photos, review return reasons, issue prepaid labels, and manage restocking."
        secondaryActions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportRowsToCsv(filtered, columns, 'lumora-returns.csv')}
          >
            Export
          </Button>
        }
        statusTabs={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'submitted', label: 'Submitted', count: counts.submitted },
          { id: 'under-review', label: 'Under Review', count: counts.review },
          { id: 'approved', label: 'Approved / Pickup', count: counts.approved },
          { id: 'resolved', label: 'Resolved', count: counts.resolved },
          { id: 'rejected', label: 'Rejected', count: counts.rejected },
        ]}
        activeStatusTab={statusTab}
        onStatusTabChange={setStatusTab}
        data={filtered}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search return ID, order, customer, SKU, or reason..."
        filtersSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by refund method"
              value={refundFilter}
              onChange={(e) => setRefundFilter(e.target.value)}
              className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
            >
              <option value="all">All Refund Methods</option>
              <option value="original">Original Payment</option>
              <option value="store-credit">Store Credit</option>
            </select>
            <select
              aria-label="Filter by resolution type"
              value={resolutionFilter}
              onChange={(e) => setResolutionFilter(e.target.value)}
              className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
            >
              <option value="all">All Resolutions</option>
              <option value="refund">Refund</option>
              <option value="exchange">Exchange</option>
            </select>
          </div>
        }
        activeFilterChips={activeFilterChips}
        onClearAllFilters={resetAllFilters}
        sortOptions={SORT_OPTIONS}
        bulkActions={bulkActions}
        rowActions={rowActions}
        exportFilename="lumora-returns.csv"
        emptyTitle="No returns match your filters"
        emptyDescription="Adjust the status tab or clear active filters to inspect return requests."
        emptyAction={
          <Button type="button" size="sm" variant="outline" onClick={resetAllFilters}>
            Clear filters
          </Button>
        }
        onRowClick={openInspector}
        quickView={{
          row: activeReturn,
          onClose: () => setActiveReturn(null),
          title: (r) => `${r.id} · ${r.productTitle}`,
          subtitle: (r) =>
            `Order #${r.orderId} · Submitted ${r.createdAt} by ${r.customerName}`,
          badge: (r) => <ReturnStatusStepperChip status={r.status} />,
          fullPageTo: (r) => `/admin/returns/${r.id}`,
          fullPageLabel: 'Open full return page',
          renderSummary: (r) => (
            <div className="space-y-4">
              {/* Customer Reason & Photos */}
              <div className="rounded-[14px] border border-line bg-cream p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-ink">
                    SKU {r.sku} · Qty {r.quantity}
                  </p>
                  <span className="font-semibold tabular-nums text-ink">
                    Est. ${r.estimatedRefund.toFixed(2)}
                  </span>
                </div>
                <p className="text-ink">
                  <strong>Reason:</strong> {r.reason}
                </p>
                <p className="text-muted-text">{r.details}</p>

                {r.photos.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="eyebrow text-[10px] text-muted-text">Customer Photos</p>
                    <div className="flex flex-wrap gap-2">
                      {r.photos.map((src, i) => (
                        <img
                          key={i}
                          src={src}
                          alt={`Return evidence ${i + 1}`}
                          className="w-20 h-24 rounded-[12px] object-cover border border-line bg-surface"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Decision Options */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>Refund Method</Label>
                  <select
                    value={refundMethod}
                    onChange={(e) =>
                      setRefundMethod(e.target.value as 'original' | 'store-credit')
                    }
                    className="w-full h-10 lg:h-9 rounded-[12px] border border-line bg-surface px-2.5 text-xs text-ink cursor-pointer"
                  >
                    <option value="original">Refund to Original Payment Method</option>
                    <option value="store-credit">Issue Store Credit (+Instant Balance)</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-ink">
                  <input
                    type="checkbox"
                    checked={restockItem}
                    onChange={(e) => setRestockItem(e.target.checked)}
                    className="h-4 w-4 accent-[var(--token-forest)]"
                  />
                  <span className="font-medium">Restock item back into sellable inventory</span>
                </label>

                <div className="space-y-1">
                  <Label>Message to Customer</Label>
                  <Input
                    value={decisionMsg}
                    onChange={(e) => setDecisionMsg(e.target.value)}
                    placeholder="e.g. Approved! Prepaid DHL return label attached."
                  />
                </div>
              </div>

              {/* Return Label Bar */}
              <div className="rounded-[14px] border border-line p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">Return Shipping Label</p>
                  <p className="text-[11px] text-muted-text">
                    {r.returnLabelCode
                      ? `${r.carrier || 'DHL Express'} · ${r.returnLabelCode}`
                      : 'No return label generated yet'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void applyDecisionForRecord(r, r.status, {
                        generateLabel: true,
                        message: decisionMsg,
                        method: refundMethod,
                        restock: restockItem,
                      })
                    }
                    className="h-9 lg:h-8 text-xs gap-1"
                  >
                    <Tag className="h-3.5 w-3.5" />
                    <span>{r.returnLabelCode ? 'Regenerate' : 'Generate Label'}</span>
                  </Button>
                  {r.returnLabelCode && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setLabelPreview(r)}
                      className="h-9 lg:h-8 text-xs gap-1"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>View Label</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* Timeline */}
              <div className="border-t border-line pt-3 space-y-2">
                <p className="eyebrow text-[10px] text-muted-text">Status Timeline</p>
                <div className="max-h-40 overflow-y-auto space-y-2">
                  {r.timeline.map((ev) => (
                    <div key={ev.id} className="border-s-2 border-forest ps-2.5">
                      <p className="font-medium text-ink">{ev.title}</p>
                      {ev.detail && <p className="text-muted-text">{ev.detail}</p>}
                      <p className="text-[10px] text-muted-text">
                        {ev.actor} · {ev.createdAt}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ),
          renderActions: (r) => (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  void applyDecisionForRecord(r, 'approved', {
                    generateLabel: true,
                    message: decisionMsg,
                    method: refundMethod,
                    restock: restockItem,
                    requireMessage: true,
                  })
                }
                className="gap-1"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Approve</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  void applyDecisionForRecord(r, 'resolved', {
                    message: decisionMsg,
                    method: refundMethod,
                    restock: restockItem,
                  })
                }
              >
                Resolve
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  void applyDecisionForRecord(r, 'rejected', {
                    message: decisionMsg,
                    method: refundMethod,
                    restock: restockItem,
                    requireMessage: true,
                  })
                }
                className="text-error border-error-border hover:bg-error-soft gap-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>Reject</span>
              </Button>
            </>
          ),
        }}
      />

      {/* Printable Return Label Preview */}
      <Dialog open={Boolean(labelPreview)} onOpenChange={() => setLabelPreview(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Prepaid Return Shipping Label
            </DialogTitle>
          </DialogHeader>
          {labelPreview && (
            <div className="border-2 border-dashed border-ink rounded-[14px] p-4 space-y-3 text-xs text-ink">
              <div className="flex flex-wrap justify-between items-center gap-2 border-b border-line pb-2">
                <span className="font-bold tracking-wider uppercase">
                  {labelPreview.carrier || 'DHL Express'}
                </span>
                <span className="font-mono font-bold">{labelPreview.returnLabelCode}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="eyebrow text-[10px] text-muted-text">From</p>
                  <p className="font-semibold">{labelPreview.customerName}</p>
                  <p className="break-all">{labelPreview.customerEmail}</p>
                </div>
                <div>
                  <p className="eyebrow text-[10px] text-muted-text">Return Hub</p>
                  <p className="font-semibold">{STORE_CONFIG.brandName} Returns</p>
                  <p>Dock 4, Edison Fulfillment Park</p>
                </div>
              </div>
              <div className="bg-ink text-surface font-mono text-center py-2 px-2 rounded-[14px] tracking-[0.2em] overflow-hidden break-all">
                {labelPreview.returnLabelCode}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLabelPreview(null)}>
              Close
            </Button>
            <Button type="button" onClick={() => window.print()} className="gap-1.5">
              <Printer className="h-3.5 w-3.5" />
              <span>Print Label</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
