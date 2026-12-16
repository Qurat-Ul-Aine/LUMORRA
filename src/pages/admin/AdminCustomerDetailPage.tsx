import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  Award,
  Ban,
  CheckCircle2,
  Coins,
  History,
  Mail,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  anonymizeAdminCustomer,
  getAdminCustomerById,
  saveAdminCustomer,
} from '@/src/api/admin/operationsApi';
import { getAdminOrders } from '@/src/api/admin/ordersApi';
import {
  AdminDetailTemplate,
  DetailCard,
  DetailOverflowAction,
  FieldError,
} from '@/src/components/admin/AdminDetailTemplate';
import { AdminAvatar, SoftPill, ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { AdminCustomer, AdminOrder, CustomerSegment } from '@/src/types/admin';

type CustomerTab = 'overview' | 'orders' | 'addresses' | 'notes' | 'activity';

export function AdminCustomerDetailPage() {
  const { customerId } = useParams();
  const [customer, setCustomer] = useState<AdminCustomer | null>(null);
  const [draft, setDraft] = useState<AdminCustomer | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<CustomerTab>('overview');

  const [newTag, setNewTag] = useState('');
  const [newNote, setNewNote] = useState('');
  const [validationErrors, setValidationErrors] = useState<{ name?: string; email?: string }>({});

  // Points & credit modals
  const [pointsDelta, setPointsDelta] = useState('100');
  const [creditDelta, setCreditDelta] = useState('25');
  const [pointsOpen, setPointsOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);

  // Email, Preview & GDPR modals
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState('A note from the Lumora concierge team');
  const [emailBody, setEmailBody] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [gdprConfirmOpen, setGdprConfirmOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const [c, allOrders] = await Promise.all([
        getAdminCustomerById(customerId),
        getAdminOrders(),
      ]);
      setCustomer(c);
      setDraft(c);
      if (c) {
        setOrders(
          allOrders.filter(
            (o) =>
              o.customerId === c.id ||
              o.customerEmail.toLowerCase() === c.email.toLowerCase()
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isDirty = useMemo(() => {
    if (!customer || !draft) return false;
    return JSON.stringify(customer) !== JSON.stringify(draft);
  }, [customer, draft]);

  const validateDraft = (d: AdminCustomer) => {
    const errs: { name?: string; email?: string } = {};
    if (!d.name.trim() || d.name.trim().length < 2) {
      errs.name = 'Customer name must be at least 2 characters.';
    }
    if (!d.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    setValidationErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!draft) return;
    if (!validateDraft(draft)) {
      setActiveTab('overview');
      toast.error('Please resolve validation errors before saving.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveAdminCustomer(draft);
      setCustomer(saved);
      setDraft(saved);
      toast.success(`Saved profile for ${saved.name}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (customer) {
      setDraft(customer);
      setValidationErrors({});
      toast.info('Discarded unsaved profile changes');
    }
  };

  const handleQuickPersist = async (next: AdminCustomer, successMsg: string) => {
    const saved = await saveAdminCustomer(next);
    setCustomer(saved);
    setDraft(saved);
    toast.success(successMsg);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !newTag.trim()) return;
    const tag = newTag.trim().toLowerCase();
    if (draft.tags.includes(tag)) {
      setNewTag('');
      return;
    }
    setDraft({ ...draft, tags: [...draft.tags, tag] });
    setNewTag('');
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !newNote.trim()) return;
    await handleQuickPersist(
      {
        ...draft,
        notes: [newNote.trim(), ...draft.notes],
        timeline: [
          {
            id: `ct-${Date.now()}`,
            title: 'Staff note recorded',
            detail: newNote.trim(),
            createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          },
          ...draft.timeline,
        ],
      },
      'Note added to customer profile'
    );
    setNewNote('');
  };

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const delta = Number(pointsDelta);
    if (Number.isNaN(delta) || delta === 0) return;
    const nextPoints = Math.max(0, draft.loyaltyPoints + delta);
    await handleQuickPersist(
      {
        ...draft,
        loyaltyPoints: nextPoints,
        timeline: [
          {
            id: `ct-${Date.now()}`,
            title: `Loyalty points adjusted (${delta > 0 ? `+${delta}` : delta})`,
            detail: `New balance: ${nextPoints} pts`,
            createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          },
          ...draft.timeline,
        ],
      },
      `Updated loyalty points to ${nextPoints}`
    );
    setPointsOpen(false);
  };

  const handleAdjustCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const delta = Number(creditDelta);
    if (Number.isNaN(delta) || delta === 0) return;
    const nextCredit = Math.max(0, Number((draft.storeCredit + delta).toFixed(2)));
    await handleQuickPersist(
      {
        ...draft,
        storeCredit: nextCredit,
        timeline: [
          {
            id: `ct-${Date.now()}`,
            title: `Store credit adjusted (${delta > 0 ? `+$${delta}` : `-$${Math.abs(delta)}`})`,
            detail: `New balance: $${nextCredit.toFixed(2)}`,
            createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          },
          ...draft.timeline,
        ],
      },
      `Store credit updated to $${nextCredit.toFixed(2)}`
    );
    setCreditOpen(false);
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !emailSubject.trim() || !emailBody.trim()) {
      toast.error('Enter subject and message body.');
      return;
    }
    await handleQuickPersist(
      {
        ...draft,
        timeline: [
          {
            id: `ct-${Date.now()}`,
            title: `Email sent: "${emailSubject.trim()}"`,
            detail: emailBody.trim().slice(0, 110),
            createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          },
          ...draft.timeline,
        ],
      },
      `Email dispatched to ${draft.email}`
    );
    setEmailOpen(false);
    setEmailBody('');
  };

  const handleAnonymize = async () => {
    if (!customer) return;
    const updated = await anonymizeAdminCustomer(customer.id);
    setCustomer(updated);
    setDraft(updated);
    toast.success('Customer personal data anonymized (GDPR)');
  };

  if (!loading && !customer) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-3">
        <h1 className="font-display text-3xl font-medium text-ink">Customer not found</h1>
        <Button asChild>
          <Link to="/admin/customers">Back to Customers</Link>
        </Button>
      </div>
    );
  }

  const overflowActions: DetailOverflowAction[] = draft
    ? [
        {
          id: 'email',
          label: 'Send concierge email',
          icon: <Mail className="h-3.5 w-3.5" />,
          disabled: draft.anonymized,
          onClick: () => setEmailOpen(true),
        },
        {
          id: 'points',
          label: 'Adjust loyalty points',
          icon: <Award className="h-3.5 w-3.5" />,
          onClick: () => setPointsOpen(true),
        },
        {
          id: 'credit',
          label: 'Adjust store credit',
          icon: <Coins className="h-3.5 w-3.5" />,
          onClick: () => setCreditOpen(true),
        },
        {
          id: 'block',
          label: draft.blocked ? 'Unblock account' : 'Block account',
          icon: draft.blocked ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Ban className="h-3.5 w-3.5" />
          ),
          dividerBefore: true,
          onClick: () => setDraft({ ...draft, blocked: !draft.blocked }),
        },
        ...(!draft.anonymized
          ? [
              {
                id: 'gdpr',
                label: 'GDPR Anonymize',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                destructive: true,
                onClick: () => setGdprConfirmOpen(true),
              },
            ]
          : []),
      ]
    : [];

  return (
    <>
      <AdminDetailTemplate
        loading={loading}
        backTo="/admin/customers"
        backLabel="Back to Customers"
        title={draft?.name || 'Customer Detail'}
        statusBadge={
          draft && (
            <div className="flex flex-wrap items-center gap-2">
              <SoftPill tone={draft.blocked ? 'error' : 'success'}>
                {draft.blocked ? 'Blocked' : 'Active'}
              </SoftPill>
              <SoftPill tone="sage">{draft.segment}</SoftPill>
              <SoftPill tone="warning">{draft.loyaltyTier} Tier</SoftPill>
            </div>
          )
        }
        subtitle={
          draft && `${draft.email} · ${draft.phone} · ${draft.city}, ${draft.country}`
        }
        onPreview={draft ? () => setPreviewOpen(true) : undefined}
        previewLabel="Preview profile"
        overflowActions={overflowActions}
        onSave={handleSave}
        saveLabel="Save customer"
        saveDisabled={!isDirty}
        saving={saving}
        isDirty={isDirty}
        onDiscard={handleDiscard}
        topSlot={
          draft && (
            <section className="rounded-[24px] border border-line bg-surface p-5 sm:p-6 shadow-card space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                {/* Identity + Editable Tags */}
                <div className="flex items-start gap-4 min-w-0">
                  <AdminAvatar name={draft.name} className="w-12 h-12 text-sm" />
                  <div className="min-w-0 space-y-2">
                    <div>
                      <h2 className="font-display text-2xl font-medium text-ink truncate">
                        {draft.name}
                      </h2>
                      <p className="text-xs text-muted-text truncate">
                        {draft.city}, {draft.country} · Last order {draft.lastOrderAt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {draft.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 ps-2.5 pe-1.5 py-0.5 rounded-full bg-cream border border-line text-[11px] text-ink"
                        >
                          <span>{tag}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                tags: draft.tags.filter((t) => t !== tag),
                              })
                            }
                            aria-label={`Remove tag ${tag}`}
                            className="h-4 w-4 inline-flex items-center justify-center rounded-full hover:text-error cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      <form onSubmit={handleAddTag} className="inline-flex items-center gap-1">
                        <Input
                          value={newTag}
                          onChange={(e) => setNewTag(e.target.value)}
                          placeholder="+ tag"
                          className="h-7 w-24 text-[11px] px-2.5 rounded-full"
                        />
                        {newTag.trim() && (
                          <Button type="submit" size="sm" variant="outline" className="h-7 px-2 text-[11px]">
                            Add
                          </Button>
                        )}
                      </form>
                    </div>
                  </div>
                </div>

                {/* Key Lifetime Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                  <div className="rounded-[16px] border border-line bg-surface-tint px-4 py-3">
                    <p className="text-[11px] text-muted-text">Lifetime Value</p>
                    <p className="text-xl font-semibold text-ink tabular-nums mt-0.5">
                      ${draft.totalSpent.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-[16px] border border-line bg-surface-tint px-4 py-3">
                    <p className="text-[11px] text-muted-text">Orders</p>
                    <p className="text-xl font-semibold text-ink tabular-nums mt-0.5">
                      {draft.ordersCount}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPointsOpen(true)}
                    className="rounded-[16px] border border-line bg-surface-tint px-4 py-3 text-start hover:border-forest/40 transition-colors cursor-pointer"
                  >
                    <p className="text-[11px] text-muted-text">Loyalty Points</p>
                    <p className="text-xl font-semibold text-forest dark:text-sage tabular-nums mt-0.5">
                      {draft.loyaltyPoints}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreditOpen(true)}
                    className="rounded-[16px] border border-line bg-surface-tint px-4 py-3 text-start hover:border-forest/40 transition-colors cursor-pointer"
                  >
                    <p className="text-[11px] text-muted-text">Store Credit</p>
                    <p className="text-xl font-semibold text-ink tabular-nums mt-0.5">
                      ${draft.storeCredit.toFixed(2)}
                    </p>
                  </button>
                </div>
              </div>
            </section>
          )
        }
        settingsRail={
          draft
            ? {
                status: (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">Account Standing</p>
                        <p className="text-[11px] text-muted-text">
                          {draft.blocked ? 'Blocked from checkout' : 'Enabled for orders'}
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={!draft.blocked}
                        onChange={() => setDraft({ ...draft, blocked: !draft.blocked })}
                        label="Toggle active account standing"
                      />
                    </div>
                    {draft.anonymized && (
                      <p className="text-[11px] text-error">
                        GDPR erasure completed on this record.
                      </p>
                    )}
                  </div>
                ),
                visibility: (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">Marketing Opt-in</p>
                        <p className="text-[11px] text-muted-text">
                          {draft.acceptsMarketing
                            ? 'Subscribed to lookbooks & offers'
                            : 'Transactional emails only'}
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={draft.acceptsMarketing}
                        onChange={() =>
                          setDraft({ ...draft, acceptsMarketing: !draft.acceptsMarketing })
                        }
                        label="Toggle marketing opt-in"
                      />
                    </div>
                  </div>
                ),
            organization: (
              <div className="space-y-3.5 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="cust-segment">Customer Segment</Label>
                  <select
                    id="cust-segment"
                    value={draft.segment}
                    onChange={(e) =>
                      setDraft({ ...draft, segment: e.target.value as CustomerSegment })
                    }
                    className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs font-medium text-ink"
                  >
                    <option value="New">New</option>
                    <option value="Returning">Returning</option>
                    <option value="VIP">VIP</option>
                    <option value="At-risk">At-risk</option>
                    <option value="Subscribed">Subscribed</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cust-tier">Loyalty Tier</Label>
                  <select
                    id="cust-tier"
                    value={draft.loyaltyTier}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        loyaltyTier: e.target.value as AdminCustomer['loyaltyTier'],
                      })
                    }
                    className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs font-medium text-ink"
                  >
                    <option value="Bronze">Bronze</option>
                    <option value="Silver">Silver</option>
                    <option value="Gold">Gold</option>
                  </select>
                </div>
              </div>
            ),
            preview: (
              <div className="rounded-[18px] border border-line bg-cream p-4 space-y-2.5 text-xs">
                <div className="flex items-center gap-2.5">
                  <AdminAvatar name={draft.name} />
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">{draft.name}</p>
                    <p className="text-[11px] text-muted-text truncate">{draft.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <SoftPill tone="sage">{draft.segment}</SoftPill>
                  <SoftPill tone="warning">{draft.loyaltyTier}</SoftPill>
                </div>
                <div className="border-t border-line pt-2 flex justify-between text-ink tabular-nums font-medium">
                  <span>{draft.ordersCount} orders</span>
                  <span>${draft.totalSpent.toFixed(2)} LTV</span>
                </div>
              </div>
            ),
            }
            : undefined
        }
      >
        {draft && (
          <Tabs
            value={activeTab}
            onValueChange={(val) => setActiveTab(val as CustomerTab)}
            className="space-y-4"
          >
            <TabsList className="flex flex-wrap h-auto gap-1 p-1 bg-surface border border-line rounded-[18px]">
              <TabsTrigger value="overview" className="min-h-[40px] lg:min-h-[34px] text-xs gap-1.5">
                <User className="h-3.5 w-3.5" />
                <span>Overview</span>
              </TabsTrigger>
              <TabsTrigger value="orders" className="min-h-[40px] lg:min-h-[34px] text-xs gap-1.5">
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Orders ({orders.length})</span>
              </TabsTrigger>
              <TabsTrigger value="addresses" className="min-h-[40px] lg:min-h-[34px] text-xs gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                <span>Addresses ({draft.addresses.length})</span>
              </TabsTrigger>
              <TabsTrigger value="notes" className="min-h-[40px] lg:min-h-[34px] text-xs gap-1.5">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Notes ({draft.notes.length})</span>
              </TabsTrigger>
              <TabsTrigger value="activity" className="min-h-[40px] lg:min-h-[34px] text-xs gap-1.5">
                <Activity className="h-3.5 w-3.5" />
                <span>Activity ({draft.timeline.length})</span>
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-5 mt-0">
              <DetailCard
                title="Customer Contact Profile"
                description="Update customer identity and primary contact methods."
              >
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="cust-name">Full Name *</Label>
                    <Input
                      id="cust-name"
                      value={draft.name}
                      disabled={draft.anonymized}
                      onChange={(e) => {
                        setValidationErrors((p) => ({ ...p, name: undefined }));
                        setDraft({ ...draft, name: e.target.value });
                      }}
                    />
                    <FieldError message={validationErrors.name} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cust-email">Email Address *</Label>
                    <Input
                      id="cust-email"
                      type="email"
                      value={draft.email}
                      disabled={draft.anonymized}
                      onChange={(e) => {
                        setValidationErrors((p) => ({ ...p, email: undefined }));
                        setDraft({ ...draft, email: e.target.value });
                      }}
                    />
                    <FieldError message={validationErrors.email} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cust-phone">Phone Number</Label>
                    <Input
                      id="cust-phone"
                      value={draft.phone}
                      disabled={draft.anonymized}
                      onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1.5">
                      <Label htmlFor="cust-city">City</Label>
                      <Input
                        id="cust-city"
                        value={draft.city}
                        disabled={draft.anonymized}
                        onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="cust-country">Country</Label>
                      <Input
                        id="cust-country"
                        value={draft.country}
                        disabled={draft.anonymized}
                        onChange={(e) => setDraft({ ...draft, country: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              </DetailCard>

              <DetailCard
                title="Recent Orders Snapshot"
                description="Latest storefront purchases placed under this account."
                headerAction={
                  orders.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveTab('orders')}
                    >
                      View all orders
                    </Button>
                  )
                }
              >
                {orders.length === 0 ? (
                  <p className="text-xs text-muted-text py-4">
                    No orders matched to this customer email yet.
                  </p>
                ) : (
                  <div className="divide-y divide-line text-xs">
                    {orders.slice(0, 4).map((o) => (
                      <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <Link
                            to={`/admin/orders/${o.id}`}
                            className="font-mono font-semibold text-forest dark:text-sage hover:underline"
                          >
                            {o.orderNumber}
                          </Link>
                          <p className="text-[11px] text-muted-text mt-0.5 tabular-nums">
                            {o.createdAt.slice(0, 10)} · {o.items.length} item(s) · {o.status}
                          </p>
                        </div>
                        <span className="font-semibold tabular-nums text-ink">
                          ${o.total.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </DetailCard>
            </TabsContent>

            {/* Orders Tab */}
            <TabsContent value="orders" className="mt-0">
              <DetailCard
                title={`Order History (${orders.length})`}
                description="All completed, in-transit, and cancelled orders linked to this customer."
              >
                {orders.length === 0 ? (
                  <p className="text-xs text-muted-text py-6 text-center">
                    No orders found for this customer yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-line rounded-[14px]">
                    <table className="w-full text-xs text-start min-w-[480px]">
                      <thead className="bg-surface-tint text-muted-text">
                        <tr>
                          <th className="py-2.5 px-3 text-start">Order</th>
                          <th className="py-2.5 px-3 text-start">Date</th>
                          <th className="py-2.5 px-3 text-start">Status</th>
                          <th className="py-2.5 px-3 text-end">Items</th>
                          <th className="py-2.5 px-3 text-end">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {orders.map((o) => (
                          <tr key={o.id} className="hover:bg-surface-tint/60">
                            <td className="py-2.5 px-3">
                              <Link
                                to={`/admin/orders/${o.id}`}
                                className="font-mono font-semibold text-forest dark:text-sage hover:underline"
                              >
                                {o.orderNumber}
                              </Link>
                            </td>
                            <td className="py-2.5 px-3 text-muted-text tabular-nums">
                              {o.createdAt.slice(0, 10)}
                            </td>
                            <td className="py-2.5 px-3">
                              <SoftPill
                                tone={
                                  o.status === 'Delivered'
                                    ? 'success'
                                    : o.status === 'Cancelled'
                                      ? 'error'
                                      : 'forest'
                                }
                              >
                                {o.status}
                              </SoftPill>
                            </td>
                            <td className="py-2.5 px-3 text-end tabular-nums text-ink">
                              {o.items.reduce((s, it) => s + it.quantity, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-end font-semibold tabular-nums text-ink">
                              ${o.total.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </DetailCard>
            </TabsContent>

            {/* Addresses Tab */}
            <TabsContent value="addresses" className="mt-0">
              <DetailCard
                title="Saved Addresses"
                description="Shipping destinations saved on this customer account."
              >
                {draft.addresses.length === 0 ? (
                  <p className="text-xs text-muted-text py-4">No saved addresses on file.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3.5 text-xs">
                    {draft.addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="p-4 rounded-[16px] border border-line bg-surface-tint space-y-1 text-ink"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{addr.label}</span>
                          {addr.isDefault && <SoftPill tone="forest">Default</SoftPill>}
                        </div>
                        <p>{addr.fullAddress}</p>
                        <p>
                          {addr.city}, {addr.state} {addr.postalCode}
                        </p>
                        <p className="text-muted-text">{addr.country}</p>
                      </div>
                    ))}
                  </div>
                )}
              </DetailCard>
            </TabsContent>

            {/* Notes Tab */}
            <TabsContent value="notes" className="mt-0">
              <DetailCard
                title="Internal Concierge Notes"
                description="Private sizing preferences, styling notes, and support context visible only to staff."
              >
                <div className="space-y-4 text-xs">
                  <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Add internal customer note..."
                      className="h-11 lg:h-9 text-xs"
                    />
                    <Button type="submit" size="sm" className="min-h-[44px] lg:min-h-[36px] shrink-0 gap-1.5">
                      <Plus className="h-3.5 w-3.5" />
                      <span>Save Note</span>
                    </Button>
                  </form>

                  {draft.notes.length === 0 ? (
                    <p className="text-muted-text py-4">No staff notes added yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {draft.notes.map((n, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-[14px] bg-cream border border-line text-ink"
                        >
                          {n}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </DetailCard>
            </TabsContent>

            {/* Activity Tab */}
            <TabsContent value="activity" className="mt-0">
              <DetailCard
                title="Account Activity Timeline"
                icon={<History className="h-4 w-4" />}
                description="Historical record of orders, loyalty adjustments, emails, and moderation actions."
              >
                <div className="space-y-3 text-xs">
                  {draft.timeline.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-[14px] border border-line bg-surface-tint/60 p-3 space-y-0.5"
                    >
                      <p className="font-semibold text-ink">{ev.title}</p>
                      {ev.detail && <p className="text-muted-text">{ev.detail}</p>}
                      <p className="text-[11px] text-muted-text tabular-nums">{ev.createdAt}</p>
                    </div>
                  ))}
                </div>
              </DetailCard>
            </TabsContent>
          </Tabs>
        )}
      </AdminDetailTemplate>

      {/* Profile Summary Preview Modal */}
      {draft && (
        <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader className="pe-12">
              <DialogTitle className="font-display text-2xl font-medium">
                Concierge Profile Preview
              </DialogTitle>
            </DialogHeader>
            <div className="rounded-[20px] border border-line bg-cream p-5 space-y-4 text-xs">
              <div className="flex items-center gap-3">
                <AdminAvatar name={draft.name} className="w-12 h-12 text-sm" />
                <div>
                  <p className="font-display text-xl font-medium text-ink">{draft.name}</p>
                  <p className="text-muted-text">{draft.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="rounded-[12px] bg-surface p-2.5 border border-line">
                  <p className="text-[10px] text-muted-text">Orders</p>
                  <p className="font-semibold text-ink mt-0.5">{draft.ordersCount}</p>
                </div>
                <div className="rounded-[12px] bg-surface p-2.5 border border-line">
                  <p className="text-[10px] text-muted-text">LTV</p>
                  <p className="font-semibold text-ink mt-0.5">${draft.totalSpent.toFixed(0)}</p>
                </div>
                <div className="rounded-[12px] bg-surface p-2.5 border border-line">
                  <p className="text-[10px] text-muted-text">Points</p>
                  <p className="font-semibold text-forest dark:text-sage mt-0.5">
                    {draft.loyaltyPoints}
                  </p>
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
      )}

      {/* Loyalty Points Modal */}
      <Dialog open={pointsOpen} onOpenChange={setPointsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium flex items-center gap-2">
              <Award className="h-5 w-5 text-warning" />
              <span>Adjust Loyalty Points</span>
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdjustPoints} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Points Adjustment (use negative to deduct)</Label>
              <Input
                type="number"
                value={pointsDelta}
                onChange={(e) => setPointsDelta(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPointsOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Apply Points</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Store Credit Modal */}
      <Dialog open={creditOpen} onOpenChange={setCreditOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium flex items-center gap-2">
              <Coins className="h-5 w-5 text-forest dark:text-sage" />
              <span>Adjust Store Credit</span>
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdjustCredit} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Credit Amount ($ — use negative to deduct)</Label>
              <Input
                type="number"
                step="0.01"
                value={creditDelta}
                onChange={(e) => setCreditDelta(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Apply Credit</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Send Email Modal */}
      {draft && (
        <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader className="pe-12">
              <DialogTitle className="font-display text-2xl font-medium">
                Email {draft.name}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSendEmail} className="space-y-3 text-xs">
              <div className="space-y-1">
                <Label>Subject</Label>
                <Input
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Message</Label>
                <textarea
                  rows={4}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write a personalized concierge note..."
                  className="w-full rounded-[14px] border border-line bg-cream p-2.5 text-xs text-ink"
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEmailOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="gap-1">
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Email</span>
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      <ConfirmDialog
        open={gdprConfirmOpen}
        onOpenChange={setGdprConfirmOpen}
        title="Anonymize customer data (GDPR)?"
        description="This permanently removes personal identifiers (name, email, phone, saved addresses) while retaining anonymized financial order totals."
        confirmLabel="Anonymize Customer"
        onConfirm={handleAnonymize}
      />
    </>
  );
}
