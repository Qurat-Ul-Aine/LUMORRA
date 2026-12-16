import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  FileText,
  Gift,
  Landmark,
  Percent,
  Plus,
  Printer,
  Receipt,
  Save,
  Settings2,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import {
  getFinanceTransactions,
  getGiftCards,
  getPaymentGateways,
  getTaxRates,
  saveGiftCards,
  savePaymentGateways,
  saveTaxRates,
} from '@/src/api/admin/contentFinanceApi';
import { getAdminOrders } from '@/src/api/admin/ordersApi';
import {
  AdminListTemplate,
  SoftPill,
  ToggleSwitch,
} from '@/src/components/admin/AdminListTemplate';
import { DataTable, DataTableColumn } from '@/src/components/admin/DataTable';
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
import { cn } from '@/src/lib/utils';
import {
  AdminOrder,
  FinanceTransaction,
  GiftCardRecord,
  PaymentGatewaySetting,
  TaxRateRule,
} from '@/src/types/admin';

type FinanceTab = 'methods' | 'overview' | 'transactions' | 'gift-cards' | 'taxes' | 'invoices';

function fmtMoney(val: number): string {
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function gatewayIcon(id: PaymentGatewaySetting['id']) {
  switch (id) {
    case 'card':
      return CreditCard;
    case 'paypal':
      return Wallet;
    case 'apple-pay':
      return Smartphone;
    case 'cod':
      return Landmark;
    default:
      return CreditCard;
  }
}

function FinanceStatTile({
  label,
  value,
  deltaPct,
  helper,
  invertGood = false,
}: {
  label: string;
  value: string;
  deltaPct: number;
  helper: string;
  invertGood?: boolean;
}) {
  const isUp = deltaPct >= 0;
  const isGood = invertGood ? !isUp : isUp;
  return (
    <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-text">{label}</p>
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
      </div>
      <div>
        <p className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-ink tabular-nums">
          {value}
        </p>
        <p className="text-[11px] text-muted-text mt-1">{helper}</p>
      </div>
    </div>
  );
}

export function AdminFinancePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<FinanceTab>('methods');

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (requested === 'payments') {
      setTab('methods');
      return;
    }
    if (
      requested === 'overview' ||
      requested === 'transactions' ||
      requested === 'methods' ||
      requested === 'gift-cards' ||
      requested === 'taxes' ||
      requested === 'invoices'
    ) {
      setTab(requested);
    }
  }, [searchParams]);

  const handleSelectTab = (next: FinanceTab) => {
    setTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [gateways, setGateways] = useState<PaymentGatewaySetting[]>([]);
  const [giftCards, setGiftCards] = useState<GiftCardRecord[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRateRule[]>([]);
  const [taxDrafts, setTaxDrafts] = useState<TaxRateRule[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);

  // Payment gateway config modal
  const [editingGateway, setEditingGateway] = useState<PaymentGatewaySetting | null>(null);

  // Gift card filters, quick-view, and modal
  const [gcStatusTab, setGcStatusTab] = useState<'all' | 'active' | 'disabled'>('all');
  const [gcSearch, setGcSearch] = useState('');
  const [gcQuickView, setGcQuickView] = useState<GiftCardRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [gcOpen, setGcOpen] = useState(false);
  const [gcEmail, setGcEmail] = useState('');
  const [gcAmount, setGcAmount] = useState('75');
  const [gcExpiry, setGcExpiry] = useState('2028-01-01');

  // Tax filters & add modal
  const [taxStatusTab, setTaxStatusTab] = useState<'all' | 'collecting' | 'exempt'>('all');
  const [taxSearch, setTaxSearch] = useState('');
  const [taxModalOpen, setTaxModalOpen] = useState(false);
  const [taxCountry, setTaxCountry] = useState('');
  const [taxRegion, setTaxRegion] = useState('');
  const [taxRate, setTaxRate] = useState('8.5');
  const [savingTaxes, setSavingTaxes] = useState(false);

  // Invoices filters & print modal
  const [invoiceTab, setInvoiceTab] = useState<'all' | 'invoice' | 'credit'>('all');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceOrder, setInvoiceOrder] = useState<AdminOrder | null>(null);

  // Transactions filter
  const [txnSearch, setTxnSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      getFinanceTransactions(),
      getPaymentGateways(),
      getGiftCards(),
      getTaxRates(),
      getAdminOrders(),
    ])
      .then(([txns, gws, gcs, taxes, ords]) => {
        if (!mounted) return;
        setTransactions(txns);
        setGateways(gws);
        setGiftCards(gcs);
        setTaxRates(taxes);
        setTaxDrafts(taxes);
        setOrders(ords);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const totalProcessed = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'Charge' && t.status === 'Succeeded')
        .reduce((s, t) => s + t.amount, 0) + 18420,
    [transactions]
  );

  const pendingPayouts = useMemo(
    () =>
      transactions
        .filter((t) => t.status === 'Pending')
        .reduce((s, t) => s + Math.max(0, t.net), 0) + 2180.5,
    [transactions]
  );

  const refundsTotal = useMemo(
    () =>
      Math.abs(transactions.filter((t) => t.type === 'Refund').reduce((s, t) => s + t.amount, 0)) + 310,
    [transactions]
  );

  const netPayout = Math.max(0, totalProcessed - refundsTotal);

  const monthlySeries = [
    { month: 'Jul', net: 14200 },
    { month: 'Aug', net: 15890 },
    { month: 'Sep', net: 17120 },
    { month: 'Oct', net: 16480 },
    { month: 'Nov', net: 19950 },
    { month: 'Dec', net: Math.round(netPayout) },
  ];

  const handleCopyCode = (code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(`Copied ${code}`);
    window.setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 1800);
  };

  const handleIssueGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gcEmail.trim()) {
      toast.error('Enter recipient email.');
      return;
    }
    const amt = Math.max(10, Number(gcAmount) || 50);
    const card: GiftCardRecord = {
      id: `gc-${Date.now()}`,
      code: `LUM-GIFT-${Math.floor(1000 + Math.random() * 9000)}`,
      recipientEmail: gcEmail.trim(),
      initialBalance: amt,
      remainingBalance: amt,
      expiresAt: gcExpiry,
      active: true,
      issuedAt: new Date().toISOString().slice(0, 10),
    };
    setGiftCards(await saveGiftCards([card, ...giftCards]));
    setGcOpen(false);
    setGcEmail('');
    toast.success(`Issued gift card ${card.code} ($${amt})`);
  };

  const handleToggleGiftCard = async (gc: GiftCardRecord) => {
    const updated = await saveGiftCards(
      giftCards.map((c) => (c.id === gc.id ? { ...c, active: !c.active } : c))
    );
    setGiftCards(updated);
    if (gcQuickView?.id === gc.id) {
      setGcQuickView({ ...gc, active: !gc.active });
    }
    toast.success(`Gift card ${gc.code} ${gc.active ? 'disabled' : 'activated'}`);
  };

  const taxDirty = useMemo(
    () => JSON.stringify(taxDrafts) !== JSON.stringify(taxRates),
    [taxDrafts, taxRates]
  );

  const handleSaveTaxDrafts = async () => {
    setSavingTaxes(true);
    try {
      const saved = await saveTaxRates(taxDrafts);
      setTaxRates(saved);
      setTaxDrafts(saved);
      toast.success('Tax rates saved');
    } finally {
      setSavingTaxes(false);
    }
  };

  const handleAddTaxRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taxCountry.trim() || !taxRegion.trim()) {
      toast.error('Enter both country and tax region.');
      return;
    }
    const created: TaxRateRule = {
      id: `tx-${Date.now()}`,
      country: taxCountry.trim(),
      region: taxRegion.trim(),
      ratePct: Math.max(0, Number(taxRate) || 0),
      enabled: true,
    };
    const next = [...taxDrafts, created];
    const saved = await saveTaxRates(next);
    setTaxRates(saved);
    setTaxDrafts(saved);
    setTaxCountry('');
    setTaxRegion('');
    setTaxRate('8.5');
    setTaxModalOpen(false);
    toast.success('Tax region added');
  };

  const handleSaveGatewayModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGateway) return;
    const next = await savePaymentGateways(
      gateways.map((g) => (g.id === editingGateway.id ? editingGateway : g))
    );
    setGateways(next);
    setEditingGateway(null);
    toast.success(`Saved ${editingGateway.name} settings`);
  };

  const filteredTxns = useMemo(() => {
    const q = txnSearch.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter(
      (t) =>
        t.id.toLowerCase().includes(q) ||
        t.orderNumber.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.method.toLowerCase().includes(q)
    );
  }, [transactions, txnSearch]);

  const filteredGiftCards = useMemo(() => {
    const q = gcSearch.trim().toLowerCase();
    return giftCards.filter((gc) => {
      if (gcStatusTab === 'active' && !gc.active) return false;
      if (gcStatusTab === 'disabled' && gc.active) return false;
      if (!q) return true;
      return (
        gc.code.toLowerCase().includes(q) ||
        gc.recipientEmail.toLowerCase().includes(q)
      );
    });
  }, [giftCards, gcStatusTab, gcSearch]);

  const filteredTaxes = useMemo(() => {
    const q = taxSearch.trim().toLowerCase();
    return taxDrafts.filter((tr) => {
      if (taxStatusTab === 'collecting' && !tr.enabled) return false;
      if (taxStatusTab === 'exempt' && tr.enabled) return false;
      if (!q) return true;
      return (
        tr.country.toLowerCase().includes(q) ||
        tr.region.toLowerCase().includes(q)
      );
    });
  }, [taxDrafts, taxStatusTab, taxSearch]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return orders.filter((ord) => {
      const isCredit = ord.refundedAmount > 0;
      if (invoiceTab === 'invoice' && isCredit) return false;
      if (invoiceTab === 'credit' && !isCredit) return false;
      if (!q) return true;
      return (
        ord.orderNumber.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.id.toLowerCase().includes(q)
      );
    });
  }, [orders, invoiceTab, invoiceSearch]);

  const txnCols: DataTableColumn<FinanceTransaction>[] = [
    {
      key: 'id',
      header: 'Transaction',
      sortable: true,
      sortValue: (t) => t.id,
      csvValue: (t) => t.id,
      render: (t) => (
        <div>
          <span className="font-mono font-semibold text-ink">{t.id}</span>
          <p className="text-[11px] text-muted-text tabular-nums">{t.orderNumber} · {t.createdAt}</p>
        </div>
      ),
    },
    {
      key: 'customerName',
      header: 'Customer',
      sortable: true,
      sortValue: (t) => t.customerName,
      csvValue: (t) => t.customerName,
      render: (t) => <span className="font-medium text-ink">{t.customerName}</span>,
    },
    {
      key: 'method',
      header: 'Method',
      csvValue: (t) => `${t.type} · ${t.method}`,
      render: (t) => (
        <span className="text-ink">
          {t.type} · {t.method}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Gross',
      align: 'right',
      sortable: true,
      sortValue: (t) => t.amount,
      csvValue: (t) => t.amount.toFixed(2),
      render: (t) => (
        <span className={cn('tabular-nums font-medium text-ink', t.amount < 0 && 'text-error')}>
          {t.amount < 0 ? `-$${Math.abs(t.amount).toFixed(2)}` : `$${t.amount.toFixed(2)}`}
        </span>
      ),
    },
    {
      key: 'fee',
      header: 'Fee',
      align: 'right',
      csvValue: (t) => t.fee.toFixed(2),
      render: (t) => <span className="tabular-nums text-muted-text">${t.fee.toFixed(2)}</span>,
    },
    {
      key: 'net',
      header: 'Net',
      align: 'right',
      sortable: true,
      sortValue: (t) => t.net,
      csvValue: (t) => t.net.toFixed(2),
      render: (t) => <span className="tabular-nums font-semibold text-ink">${t.net.toFixed(2)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      csvValue: (t) => t.status,
      render: (t) => (
        <SoftPill
          tone={
            t.status === 'Succeeded'
              ? 'success'
              : t.status === 'Pending'
                ? 'warning'
                : 'error'
          }
        >
          {t.status}
        </SoftPill>
      ),
    },
  ];

  const giftCardCols: DataTableColumn<GiftCardRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      sortable: true,
      sortValue: (gc) => gc.code,
      csvValue: (gc) => gc.code,
      render: (gc) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleCopyCode(gc.code);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-tint px-2.5 py-1 font-mono text-[11px] font-semibold text-forest dark:text-sage hover:border-forest/40 transition-colors cursor-pointer"
          title="Copy gift card code"
        >
          <span>{gc.code}</span>
          {copiedCode === gc.code ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3 opacity-70" />}
        </button>
      ),
    },
    {
      key: 'recipientEmail',
      header: 'Recipient',
      sortable: true,
      sortValue: (gc) => gc.recipientEmail,
      csvValue: (gc) => gc.recipientEmail,
      render: (gc) => (
        <div>
          <p className="font-medium text-ink">{gc.recipientEmail}</p>
          <p className="text-[11px] text-muted-text tabular-nums">Issued {gc.issuedAt}</p>
        </div>
      ),
    },
    {
      key: 'remainingBalance',
      header: 'Balance',
      align: 'right',
      sortable: true,
      sortValue: (gc) => gc.remainingBalance,
      csvValue: (gc) => `${gc.remainingBalance.toFixed(2)} / ${gc.initialBalance.toFixed(2)}`,
      render: (gc) => {
        const pct = gc.initialBalance > 0 ? Math.min(100, Math.round((gc.remainingBalance / gc.initialBalance) * 100)) : 0;
        return (
          <div className="inline-flex flex-col items-end gap-1 min-w-[110px]">
            <span className="tabular-nums text-xs">
              <strong className="font-semibold text-ink">${gc.remainingBalance.toFixed(2)}</strong>
              <span className="text-muted-text"> / ${gc.initialBalance.toFixed(0)}</span>
            </span>
            <div className="w-24 h-1.5 rounded-full bg-surface-subtle overflow-hidden">
              <div className="h-full rounded-full bg-forest dark:bg-sage" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      key: 'expiresAt',
      header: 'Expires',
      sortable: true,
      sortValue: (gc) => gc.expiresAt,
      csvValue: (gc) => gc.expiresAt,
      render: (gc) => <span className="tabular-nums text-muted-text">{gc.expiresAt}</span>,
    },
    {
      key: 'active',
      header: 'Status',
      align: 'right',
      csvValue: (gc) => (gc.active ? 'Active' : 'Disabled'),
      render: (gc) => (
        <div className="inline-flex items-center justify-end gap-2.5">
          <SoftPill tone={gc.active ? 'success' : 'neutral'}>
            {gc.active ? 'Active' : 'Disabled'}
          </SoftPill>
          <ToggleSwitch
            checked={gc.active}
            onChange={() => void handleToggleGiftCard(gc)}
            label={`Toggle gift card ${gc.code}`}
          />
        </div>
      ),
    },
  ];

  const invoiceCols: DataTableColumn<AdminOrder>[] = [
    {
      key: 'doc',
      header: 'Document',
      csvValue: (ord) => (ord.refundedAmount > 0 ? `CN-${ord.id.slice(-4)}` : `INV-${ord.id.slice(-4)}`),
      render: (ord) => {
        const isCredit = ord.refundedAmount > 0;
        return (
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-ink">
              {isCredit ? `CN-${ord.id.slice(-4)}` : `INV-${ord.id.slice(-4)}`}
            </span>
            <SoftPill tone={isCredit ? 'warning' : 'forest'}>
              {isCredit ? 'Credit Note' : 'Tax Invoice'}
            </SoftPill>
          </div>
        );
      },
    },
    {
      key: 'orderNumber',
      header: 'Order',
      sortable: true,
      sortValue: (ord) => ord.orderNumber,
      csvValue: (ord) => ord.orderNumber,
      render: (ord) => <span className="font-mono text-ink">{ord.orderNumber}</span>,
    },
    {
      key: 'customerName',
      header: 'Customer',
      sortable: true,
      sortValue: (ord) => ord.customerName,
      csvValue: (ord) => ord.customerName,
      render: (ord) => (
        <div>
          <p className="font-medium text-ink">{ord.customerName}</p>
          <p className="text-[11px] text-muted-text tabular-nums">{ord.createdAt.slice(0, 10)}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      sortable: true,
      sortValue: (ord) => (ord.refundedAmount > 0 ? ord.refundedAmount : ord.total),
      csvValue: (ord) => (ord.refundedAmount > 0 ? ord.refundedAmount : ord.total).toFixed(2),
      render: (ord) => (
        <span className="font-semibold tabular-nums text-ink">
          ${(ord.refundedAmount > 0 ? ord.refundedAmount : ord.total).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (ord) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            setInvoiceOrder(ord);
          }}
          className="gap-1.5 rounded-full"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Print / View</span>
        </Button>
      ),
    },
  ];

  const isPaymentsShell = tab === 'methods' || tab === 'overview' || tab === 'transactions';

  return (
    <div className="space-y-6">
      {/* Top Workspace Navigation */}
      <div className="flex items-center gap-1 border-b border-line overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'methods', label: 'Payments & Gateways', icon: CreditCard },
            { id: 'overview', label: 'Payouts & Settlement', icon: Wallet },
            { id: 'transactions', label: 'Transactions', icon: Receipt },
            { id: 'gift-cards', label: 'Gift Cards', icon: Gift },
            { id: 'taxes', label: 'Tax Rates', icon: Percent },
            { id: 'invoices', label: 'Invoices & Credit Notes', icon: FileText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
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

      {/* PAYMENTS VIEWS: Stat Cards (Total Processed, Pending Payouts, Refunds) + Methods Cards + Transactions */}
      {isPaymentsShell && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
                {tab === 'overview'
                  ? 'Payouts & Settlement'
                  : tab === 'transactions'
                    ? 'Transactions & Refunds'
                    : 'Payments'}
              </h1>
              <p className="text-sm text-muted-text mt-1">
                Configure storefront checkout gateways, monitor settlement batches, and audit payment captures.
              </p>
            </div>
          </div>

          {/* 3 Clean Stat Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FinanceStatTile
              label="Total processed"
              value={fmtMoney(totalProcessed)}
              deltaPct={12.4}
              helper="Gross settled charges over last 30 days"
            />
            <FinanceStatTile
              label="Pending payouts"
              value={fmtMoney(pendingPayouts)}
              deltaPct={4.8}
              helper="Next scheduled deposit Dec 15 to Mercury •••• 7710"
            />
            <FinanceStatTile
              label="Refunds"
              value={fmtMoney(refundsTotal)}
              deltaPct={-3.4}
              helper="Returned merchandise & partial credits"
              invertGood
            />
          </div>

          {/* Payment Methods Cards with Toggles & Configure Button */}
          {tab === 'methods' && (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="type-h4 font-display text-ink">Payment Methods</h2>
                    <p className="text-xs text-muted-text">
                      Enable checkout providers and adjust capture or fee policies.
                    </p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  {gateways.map((gw) => {
                    const Icon = gatewayIcon(gw.id);
                    return (
                      <div
                        key={gw.id}
                        className="rounded-[24px] border border-line bg-surface shadow-card p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="h-10 w-10 rounded-[14px] bg-surface-tint border border-line flex items-center justify-center text-forest dark:text-sage shrink-0">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm font-semibold text-ink">{gw.name}</h3>
                                <SoftPill tone={gw.enabled ? 'success' : 'neutral'}>
                                  {gw.enabled ? 'Active' : 'Disabled'}
                                </SoftPill>
                              </div>
                              <p className="text-xs text-muted-text mt-0.5 tabular-nums">
                                Fee: {gw.feeLabel} · {gw.captureMode} capture
                              </p>
                            </div>
                          </div>

                          <ToggleSwitch
                            checked={gw.enabled}
                            onChange={async () => {
                              const next = await savePaymentGateways(
                                gateways.map((g) => (g.id === gw.id ? { ...g, enabled: !g.enabled } : g))
                              );
                              setGateways(next);
                              toast.success(`${gw.name} ${!gw.enabled ? 'enabled' : 'disabled'}`);
                            }}
                            label={`Toggle ${gw.name}`}
                          />
                        </div>

                        <p className="text-xs text-muted-text leading-relaxed line-clamp-2">
                          {gw.instructions}
                        </p>

                        <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-muted-text tabular-nums">
                            {gw.id === 'cod' && gw.maxOrderAmount
                              ? `Max order $${gw.maxOrderAmount}`
                              : gw.captureMode === 'Automatic'
                                ? 'Instant authorization & capture'
                                : 'Manual capture on fulfillment'}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingGateway({ ...gw })}
                            className="gap-1.5 rounded-full shrink-0"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                            <span>Configure</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Transactions Table */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="type-h4 font-display text-ink">Recent Transactions</h2>
                    <p className="text-xs text-muted-text">Latest storefront charges, pending authorizations, and refunds.</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleSelectTab('transactions')}
                    className="text-xs text-forest dark:text-sage whitespace-nowrap shrink-0"
                  >
                    View all ({transactions.length})
                  </Button>
                </div>
                <DataTable
                  data={filteredTxns}
                  columns={txnCols}
                  loading={loading}
                  searchValue={txnSearch}
                  onSearchChange={setTxnSearch}
                  searchPlaceholder="Search transaction ID, order, or customer..."
                  exportFilename="lumora-transactions.csv"
                />
              </div>
            </>
          )}

          {/* PAYOUTS OVERVIEW */}
          {tab === 'overview' && (
            <div className="grid lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3">
                <div>
                  <h2 className="type-h4 font-display text-ink">Monthly Net Settlement</h2>
                  <p className="text-xs text-muted-text">Cleared bank deposits after gateway fees and refunds.</p>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--token-line)" strokeOpacity={0.55} vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--token-muted)' }} axisLine={{ stroke: 'var(--token-line)' }} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--token-muted)' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`} />
                      <Tooltip
                        formatter={(val) => fmtMoney(Number(val ?? 0))}
                        contentStyle={{
                          borderRadius: 14,
                          fontSize: 12,
                          borderColor: 'var(--token-line)',
                          backgroundColor: 'var(--token-white)',
                          color: 'var(--token-ink)',
                        }}
                      />
                      <Bar dataKey="net" name="Net Settlement" fill="var(--token-forest)" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3 text-xs">
                <h2 className="type-h4 font-display text-ink">Scheduled Payouts</h2>
                {[
                  { id: 'PAY-9941', date: '2026-12-08', bank: 'Mercury •••• 7710', amount: 6420.5, status: 'Deposited' },
                  { id: 'PAY-9918', date: '2026-12-01', bank: 'Mercury •••• 7710', amount: 5810.2, status: 'Deposited' },
                  { id: 'PAY-9890', date: '2026-11-24', bank: 'Mercury •••• 7710', amount: 6190.8, status: 'Deposited' },
                ].map((p) => (
                  <div key={p.id} className="py-3 border-b border-line last:border-b-0 flex justify-between items-center gap-2">
                    <div>
                      <p className="font-mono font-semibold text-ink">{p.id}</p>
                      <p className="text-[11px] text-muted-text">{p.bank} · {p.date}</p>
                    </div>
                    <div className="text-end tabular-nums">
                      <p className="font-semibold text-ink mb-0.5">${p.amount.toFixed(2)}</p>
                      <SoftPill tone="success">{p.status}</SoftPill>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FULL TRANSACTIONS TAB */}
          {tab === 'transactions' && (
            <DataTable
              data={filteredTxns}
              columns={txnCols}
              loading={loading}
              searchValue={txnSearch}
              onSearchChange={setTxnSearch}
              searchPlaceholder="Search transaction ID, order, customer, or method..."
              exportFilename="lumora-transactions.csv"
            />
          )}
        </div>
      )}

      {/* GIFT CARDS (AdminListTemplate) */}
      {tab === 'gift-cards' && (
        <AdminListTemplate
          title="Gift Cards"
          description="Issue digital store gift cards, track remaining balances, and toggle active status."
          primaryAction={
            <Button type="button" size="sm" onClick={() => setGcOpen(true)} className="gap-1.5 rounded-full">
              <Plus className="h-3.5 w-3.5" /> Issue Gift Card
            </Button>
          }
          statusTabs={[
            { id: 'all', label: 'All', count: giftCards.length },
            { id: 'active', label: 'Active', count: giftCards.filter((g) => g.active).length },
            { id: 'disabled', label: 'Disabled', count: giftCards.filter((g) => !g.active).length },
          ]}
          activeStatusTab={gcStatusTab}
          onStatusTabChange={(id) => setGcStatusTab(id as 'all' | 'active' | 'disabled')}
          data={filteredGiftCards}
          columns={giftCardCols}
          loading={loading}
          searchValue={gcSearch}
          onSearchChange={setGcSearch}
          searchPlaceholder="Search gift card code or recipient email..."
          exportFilename="lumora-gift-cards.csv"
          onRowClick={(gc) => setGcQuickView(gc)}
          emptyTitle="No gift cards match your filter"
          emptyDescription="Issue a new gift card or clear your current search filter."
          emptyAction={
            <Button type="button" size="sm" onClick={() => setGcOpen(true)} className="rounded-full">
              Issue Gift Card
            </Button>
          }
          quickView={{
            row: gcQuickView,
            onClose: () => setGcQuickView(null),
            title: (gc) => gc.code,
            subtitle: (gc) => `Recipient: ${gc.recipientEmail}`,
            badge: (gc) => (
              <SoftPill tone={gc.active ? 'success' : 'neutral'}>
                {gc.active ? 'Active' : 'Disabled'}
              </SoftPill>
            ),
            renderSummary: (gc) => (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[16px] border border-line bg-surface-tint p-3.5">
                    <p className="text-[11px] text-muted-text">Remaining balance</p>
                    <p className="font-display text-2xl font-medium tabular-nums text-ink mt-1">
                      ${gc.remainingBalance.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-[16px] border border-line bg-surface-tint p-3.5">
                    <p className="text-[11px] text-muted-text">Initial value</p>
                    <p className="font-display text-2xl font-medium tabular-nums text-ink mt-1">
                      ${gc.initialBalance.toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="rounded-[16px] border border-line p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-text">Issued date</span>
                    <span className="tabular-nums font-medium text-ink">{gc.issuedAt}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">Expiration</span>
                    <span className="tabular-nums font-medium text-ink">{gc.expiresAt}</span>
                  </div>
                </div>
              </div>
            ),
            renderActions: (gc) => (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopyCode(gc.code)}
                  className="gap-1.5 rounded-full"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Code
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleToggleGiftCard(gc)}
                  className="rounded-full"
                >
                  {gc.active ? 'Disable Card' : 'Activate Card'}
                </Button>
              </>
            ),
          }}
        />
      )}

      {/* TAX RATES (List Template Header + Inline Editable Table by Country/Region) */}
      {tab === 'taxes' && (
        <AdminListTemplate
          title="Tax Rates"
          description="Edit tax rates inline by country or regional jurisdiction, then save updates."
          primaryAction={
            <div className="flex flex-wrap items-center gap-2">
              {taxDirty && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleSaveTaxDrafts()}
                  disabled={savingTaxes}
                  className="gap-1.5 rounded-full"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingTaxes ? 'Saving...' : 'Save Changes'}</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant={taxDirty ? 'outline' : 'default'}
                onClick={() => setTaxModalOpen(true)}
                className="gap-1.5 rounded-full"
              >
                <Plus className="h-3.5 w-3.5" /> Add Tax Region
              </Button>
            </div>
          }
          statusTabs={[
            { id: 'all', label: 'All Regions', count: taxDrafts.length },
            { id: 'collecting', label: 'Collecting', count: taxDrafts.filter((r) => r.enabled).length },
            { id: 'exempt', label: 'Exempt', count: taxDrafts.filter((r) => !r.enabled).length },
          ]}
          activeStatusTab={taxStatusTab}
          onStatusTabChange={(id) => setTaxStatusTab(id as 'all' | 'collecting' | 'exempt')}
          data={filteredTaxes}
          columns={[]}
          searchValue={taxSearch}
          onSearchChange={setTaxSearch}
          searchPlaceholder="Filter tax rates by country or region..."
          showColumnVisibility={false}
          showDensityToggle={false}
          customBody={
            <div className="rounded-[24px] border border-line bg-surface shadow-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-surface-tint border-b border-line text-muted-text text-left">
                      <th className="px-4 py-3 font-medium">Country</th>
                      <th className="px-4 py-3 font-medium">State / Region / Tax Rule</th>
                      <th className="px-4 py-3 font-medium text-right w-36">Rate (%)</th>
                      <th className="px-4 py-3 font-medium text-right w-40">Status</th>
                      <th className="px-4 py-3 font-medium text-right w-16"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredTaxes.map((tr) => (
                      <tr key={tr.id} className="hover:bg-surface-tint/60 transition-colors">
                        <td className="px-4 py-2.5">
                          <Input
                            aria-label={`Country for ${tr.region}`}
                            value={tr.country}
                            onChange={(e) =>
                              setTaxDrafts((prev) =>
                                prev.map((r) => (r.id === tr.id ? { ...r, country: e.target.value } : r))
                              )
                            }
                            className="h-10 lg:h-9 text-xs"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <Input
                            aria-label={`Region for ${tr.country}`}
                            value={tr.region}
                            onChange={(e) =>
                              setTaxDrafts((prev) =>
                                prev.map((r) => (r.id === tr.id ? { ...r, region: e.target.value } : r))
                              )
                            }
                            className="h-10 lg:h-9 text-xs"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <Input
                            type="number"
                            step="0.01"
                            min={0}
                            max={40}
                            aria-label={`Rate % for ${tr.country} ${tr.region}`}
                            value={tr.ratePct}
                            onChange={(e) =>
                              setTaxDrafts((prev) =>
                                prev.map((r) =>
                                  r.id === tr.id ? { ...r, ratePct: Math.max(0, Number(e.target.value) || 0) } : r
                                )
                              )
                            }
                            className="h-10 lg:h-9 text-xs text-end tabular-nums font-semibold"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-2">
                            <SoftPill tone={tr.enabled ? 'success' : 'neutral'}>
                              {tr.enabled ? 'Collecting' : 'Exempt'}
                            </SoftPill>
                            <ToggleSwitch
                              checked={tr.enabled}
                              onChange={() =>
                                setTaxDrafts((prev) =>
                                  prev.map((r) => (r.id === tr.id ? { ...r, enabled: !r.enabled } : r))
                                )
                              }
                              label={`Toggle tax collection for ${tr.country} ${tr.region}`}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-end">
                          <button
                            type="button"
                            aria-label={`Remove ${tr.region}`}
                            onClick={() => setTaxDrafts((prev) => prev.filter((r) => r.id !== tr.id))}
                            className="h-9 w-9 inline-flex items-center justify-center rounded-full text-muted-text hover:text-error hover:bg-error-soft/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {taxDirty && (
                <div className="sticky bottom-4 z-20 mx-3 mb-3 rounded-[22px] sm:rounded-full border border-forest/30 bg-surface/95 backdrop-blur px-5 py-3 shadow-card flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-muted-text font-medium text-ink">You have unsaved changes to tax rate rules.</span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setTaxDrafts(taxRates)}
                      className="rounded-full"
                    >
                      Discard
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleSaveTaxDrafts()}
                      disabled={savingTaxes}
                      className="rounded-full"
                    >
                      Save Changes
                    </Button>
                  </div>
                </div>
              )}
            </div>
          }
        />
      )}

      {/* INVOICES & CREDIT NOTES */}
      {tab === 'invoices' && (
        <AdminListTemplate
          title="Invoices & Credit Notes"
          description="View and print customer tax invoices and refund credit notes."
          statusTabs={[
            { id: 'all', label: 'All Documents', count: orders.length },
            { id: 'invoice', label: 'Tax Invoices', count: orders.filter((o) => o.refundedAmount <= 0).length },
            { id: 'credit', label: 'Credit Notes', count: orders.filter((o) => o.refundedAmount > 0).length },
          ]}
          activeStatusTab={invoiceTab}
          onStatusTabChange={(id) => setInvoiceTab(id as 'all' | 'invoice' | 'credit')}
          data={filteredInvoices}
          columns={invoiceCols}
          loading={loading}
          searchValue={invoiceSearch}
          onSearchChange={setInvoiceSearch}
          searchPlaceholder="Search by order number or customer..."
          exportFilename="lumora-invoices.csv"
          onRowClick={(ord) => setInvoiceOrder(ord)}
        />
      )}

      {/* Configure Payment Gateway Modal */}
      <Dialog open={Boolean(editingGateway)} onOpenChange={(open) => !open && setEditingGateway(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Configure {editingGateway?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-text">
              Adjust authorization behavior and customer-facing checkout instructions.
            </DialogDescription>
          </DialogHeader>
          {editingGateway && (
            <form onSubmit={handleSaveGatewayModal} className="space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-[14px] border border-line bg-surface-tint px-3.5 py-2.5">
                <div>
                  <p className="font-medium text-ink">Enable {editingGateway.name}</p>
                  <p className="text-[11px] text-muted-text">Gateway fee: {editingGateway.feeLabel}</p>
                </div>
                <ToggleSwitch
                  checked={editingGateway.enabled}
                  onChange={() =>
                    setEditingGateway({ ...editingGateway, enabled: !editingGateway.enabled })
                  }
                  label={`Enable ${editingGateway.name}`}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Capture Mode</Label>
                <select
                  value={editingGateway.captureMode}
                  onChange={(e) =>
                    setEditingGateway({
                      ...editingGateway,
                      captureMode: e.target.value as 'Automatic' | 'Manual',
                    })
                  }
                  className="w-full h-10 rounded-[14px] border border-line bg-surface-tint text-ink px-3 text-xs"
                >
                  <option value="Automatic">Automatic Capture</option>
                  <option value="Manual">Manual Authorize</option>
                </select>
              </div>

              {editingGateway.id === 'cod' && (
                <div className="space-y-1.5">
                  <Label>Max COD Order ($)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editingGateway.maxOrderAmount ?? 350}
                    onChange={(e) =>
                      setEditingGateway({
                        ...editingGateway,
                        maxOrderAmount: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Checkout Instructions</Label>
                <textarea
                  rows={3}
                  value={editingGateway.instructions}
                  onChange={(e) =>
                    setEditingGateway({ ...editingGateway, instructions: e.target.value })
                  }
                  className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-3 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30"
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingGateway(null)}>
                  Cancel
                </Button>
                <Button type="submit">Save Configuration</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Issue Gift Card Modal */}
      <Dialog open={gcOpen} onOpenChange={setGcOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Issue Gift Card</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleIssueGiftCard} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Recipient Email</Label>
              <Input
                type="email"
                value={gcEmail}
                onChange={(e) => setGcEmail(e.target.value)}
                placeholder="guest@example.com"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Balance ($)</Label>
                <Input type="number" min={10} value={gcAmount} onChange={(e) => setGcAmount(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Expires On</Label>
                <Input type="date" value={gcExpiry} onChange={(e) => setGcExpiry(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGcOpen(false)}>Cancel</Button>
              <Button type="submit">Issue Card</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Tax Region Modal */}
      <Dialog open={taxModalOpen} onOpenChange={setTaxModalOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Add Tax Region</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddTaxRate} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Country</Label>
              <Input value={taxCountry} onChange={(e) => setTaxCountry(e.target.value)} placeholder="Canada" />
            </div>
            <div className="space-y-1">
              <Label>State / Region / Tax Name</Label>
              <Input value={taxRegion} onChange={(e) => setTaxRegion(e.target.value)} placeholder="Ontario (HST)" />
            </div>
            <div className="space-y-1">
              <Label>Rate (%)</Label>
              <Input type="number" step="0.01" min={0} value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTaxModalOpen(false)}>Cancel</Button>
              <Button type="submit">Add Tax Rate</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invoice / Credit Note Printable Dialog */}
      <Dialog open={Boolean(invoiceOrder)} onOpenChange={() => setInvoiceOrder(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              {invoiceOrder && invoiceOrder.refundedAmount > 0 ? 'Credit Note' : 'Tax Invoice'} —{' '}
              {invoiceOrder?.orderNumber}
            </DialogTitle>
          </DialogHeader>
          {invoiceOrder && (
            <div className="space-y-3 text-xs border border-line rounded-[14px] p-4 bg-surface-tint">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-display text-lg font-semibold text-ink">{STORE_CONFIG.brandName}</p>
                  <p className="text-muted-text">{STORE_CONFIG.contact.email}</p>
                </div>
                <div className="text-end">
                  <p className="font-semibold text-ink">{invoiceOrder.customerName}</p>
                  <p className="text-muted-text tabular-nums">{invoiceOrder.createdAt.slice(0, 10)}</p>
                </div>
              </div>
              <div className="border-t border-line pt-2 space-y-1 text-ink">
                {invoiceOrder.items.map((it) => (
                  <div key={it.id} className="flex justify-between">
                    <span>
                      {it.title} × {it.quantity}
                    </span>
                    <span className="tabular-nums">${(it.unitPrice * it.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-line pt-2 flex justify-between font-bold text-sm tabular-nums text-ink">
                <span>{invoiceOrder.refundedAmount > 0 ? 'Credited Amount' : 'Total Paid'}</span>
                <span>
                  $
                  {(invoiceOrder.refundedAmount > 0
                    ? invoiceOrder.refundedAmount
                    : invoiceOrder.total
                  ).toFixed(2)}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setInvoiceOrder(null)}>Close</Button>
            <Button type="button" onClick={() => window.print()} className="gap-1.5">
              <Printer className="h-3.5 w-3.5" /> Print Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
