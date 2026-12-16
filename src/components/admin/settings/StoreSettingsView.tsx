import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Globe,
  KeyRound,
  Mail,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShoppingBag,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import { DetailCard } from '@/src/components/admin/AdminDetailTemplate';
import { SoftPill, ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
import { RichTextEditor } from '@/src/components/admin/RichTextEditor';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { cn } from '@/src/lib/utils';
import {
  AdminApiKeyRecord,
  EmailTemplateConfig,
  FullStoreSettingsConfig,
  SeoDefaultsConfig,
} from '@/src/types/admin';

export type StoreSettingsSection =
  | 'general'
  | 'checkout'
  | 'emails'
  | 'notifications'
  | 'seo'
  | 'maintenance'
  | 'api-keys';

const SAMPLE_EMAIL_VARS: Record<string, string> = {
  '{{order_number}}': '#LUM-2026-8412',
  '{{customer_name}}': 'Claire Bennett',
  '{{carrier}}': 'DHL Express',
  '{{tracking_number}}': 'DHL-884920194',
  '{{refund_amount}}': '$129.00',
  '{{top_item}}': 'Luxe Handbag',
  '{{estimated_delivery}}': 'Dec 12 – Dec 14',
};

function interpolateEmailText(raw: string): string {
  let out = raw;
  for (const [k, v] of Object.entries(SAMPLE_EMAIL_VARS)) {
    out = out.split(k).join(v);
  }
  return out;
}

function extractEmailPreviewParagraphs(html: string): string[] {
  return interpolateEmailText(html)
    .split(/<\/p>|<br\s*\/?>/i)
    .map((p) => p.replace(/<[^>]+>/g, '').trim())
    .filter(Boolean);
}

const API_SCOPE_OPTIONS = [
  'catalog:read',
  'catalog:write',
  'checkout:create',
  'orders:read',
  'inventory:write',
  'fulfillment:write',
];

interface StoreSettingsViewProps {
  initialSection?: StoreSettingsSection;
  settings: FullStoreSettingsConfig;
  seoDefaults: SeoDefaultsConfig;
  emailTemplates: EmailTemplateConfig[];
  apiKeys: AdminApiKeyRecord[];
  onSaveSettings: (nextSettings: FullStoreSettingsConfig, nextSeo: SeoDefaultsConfig) => Promise<void>;
  onSaveEmailTemplate: (tpl: EmailTemplateConfig) => Promise<void>;
  onSaveApiKeys: (keys: AdminApiKeyRecord[]) => Promise<void>;
}

export function StoreSettingsView({
  initialSection = 'general',
  settings: initialSettings,
  seoDefaults: initialSeo,
  emailTemplates: initialTemplates,
  apiKeys,
  onSaveSettings,
  onSaveEmailTemplate,
  onSaveApiKeys,
}: StoreSettingsViewProps) {
  const [section, setSection] = useState<StoreSettingsSection>(initialSection);
  const [draft, setDraft] = useState<FullStoreSettingsConfig>(initialSettings);
  const [seoDraft, setSeoDraft] = useState<SeoDefaultsConfig>(initialSeo);
  const [templates, setTemplates] = useState<EmailTemplateConfig[]>(initialTemplates);
  const [selectedTplKey, setSelectedTplKey] = useState<EmailTemplateConfig['key']>(
    initialTemplates[0]?.key || 'order-confirmation'
  );
  const [saving, setSaving] = useState(false);

  // API keys form
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>(['catalog:read', 'orders:read']);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setDraft(initialSettings);
  }, [initialSettings]);

  useEffect(() => {
    setSeoDraft(initialSeo);
  }, [initialSeo]);

  useEffect(() => {
    setTemplates(initialTemplates);
  }, [initialTemplates]);

  const isDirty = useMemo(
    () =>
      JSON.stringify(draft) !== JSON.stringify(initialSettings) ||
      JSON.stringify(seoDraft) !== JSON.stringify(initialSeo),
    [draft, initialSettings, seoDraft, initialSeo]
  );

  const activeTemplate = useMemo(
    () => templates.find((t) => t.key === selectedTplKey) || templates[0] || null,
    [templates, selectedTplKey]
  );

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await onSaveSettings(draft, seoDraft);
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setDraft(initialSettings);
    setSeoDraft(initialSeo);
  };

  const handleUpdateTemplate = (patch: Partial<EmailTemplateConfig>) => {
    if (!activeTemplate) return;
    setTemplates((prev) =>
      prev.map((t) => (t.key === activeTemplate.key ? { ...t, ...patch } : t))
    );
  };

  const handleSaveTemplate = async () => {
    if (!activeTemplate) return;
    await onSaveEmailTemplate(activeTemplate);
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) {
      toast.error('Enter a key label.');
      return;
    }
    const tokenSuffix =
      Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
    const fullSecret = `sk_live_lum_${tokenSuffix}`;
    const created: AdminApiKeyRecord = {
      id: `key-${Date.now()}`,
      name: newKeyName.trim(),
      prefix: 'sk_live_lum_',
      secretPreview: `sk_live_lum_••••••••••••${tokenSuffix.slice(-4)}`,
      scopes: newKeyScopes.length ? newKeyScopes : ['catalog:read'],
      createdAt: new Date().toISOString().slice(0, 10),
      lastUsed: 'Never',
      active: true,
    };
    await onSaveApiKeys([created, ...apiKeys]);
    setNewKeyName('');
    setRevealedSecret(fullSecret);
    toast.success('API key generated');
  };

  const MENU_ITEMS: {
    id: StoreSettingsSection;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'general', label: 'General', description: 'Brand, currency, units', icon: SlidersHorizontal },
    { id: 'checkout', label: 'Checkout', description: 'Guest flow & tax defaults', icon: ShoppingBag },
    { id: 'emails', label: 'Emails', description: 'Customer templates & preview', icon: Mail },
    { id: 'notifications', label: 'Notifications', description: 'Staff alerts & digests', icon: Bell },
    { id: 'seo', label: 'SEO', description: 'Meta defaults & legal URLs', icon: Globe },
    { id: 'maintenance', label: 'Maintenance', description: 'Storefront access & banner', icon: ShieldAlert },
    { id: 'api-keys', label: 'API keys', description: 'Tokens & webhook scopes', icon: KeyRound },
  ];

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Store Settings
          </h1>
          <p className="text-sm text-muted-text mt-1">
            Configure storefront identity, checkout policies, customer email templates, notifications, SEO, and API access.
          </p>
        </div>
        {section !== 'emails' && section !== 'api-keys' && (
          <div className="flex items-center gap-2 shrink-0">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDiscard}
                className="rounded-full"
              >
                Discard
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={saving || !isDirty}
              onClick={() => void handleSaveAll()}
              className="gap-1.5 rounded-full"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </Button>
          </div>
        )}
      </div>

      {/* Left Settings Menu + Right Panel */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Menu */}
        <aside className="lg:col-span-3 rounded-[24px] border border-line bg-surface shadow-card p-2.5 lg:sticky lg:top-20">
          <nav aria-label="Store settings sections" className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={cn(
                    'w-full text-start px-3 py-2.5 rounded-[16px] flex items-start gap-2.5 transition-colors cursor-pointer min-h-[44px]',
                    active
                      ? 'bg-forest text-white'
                      : 'text-ink hover:bg-surface-tint'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 mt-0.5 shrink-0',
                      active ? 'text-white' : 'text-muted-text'
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-tight">{item.label}</p>
                    <p
                      className={cn(
                        'text-[11px] leading-tight mt-0.5 hidden lg:block truncate',
                        active ? 'text-white/80' : 'text-muted-text'
                      )}
                    >
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Panel */}
        <div className="lg:col-span-9 space-y-5 text-xs">
          {/* GENERAL */}
          {section === 'general' && (
            <>
              <DetailCard
                title="Brand Identity &amp; Contact"
                description="Storefront display name, support channels, and physical headquarters."
              >
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label>Store Name</Label>
                      <Input
                        value={draft.brandName}
                        onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Support Email</Label>
                      <Input
                        type="email"
                        value={draft.supportEmail}
                        onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Support Phone</Label>
                      <Input
                        value={draft.supportPhone}
                        onChange={(e) => setDraft({ ...draft, supportPhone: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label>Headquarters Address</Label>
                      <Input
                        value={draft.storeAddress}
                        onChange={(e) => setDraft({ ...draft, storeAddress: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Logo URL (optional override)</Label>
                      <Input
                        value={draft.logoUrl}
                        onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Favicon URL</Label>
                      <Input
                        value={draft.faviconUrl}
                        onChange={(e) => setDraft({ ...draft, faviconUrl: e.target.value })}
                        placeholder="/favicon.ico"
                      />
                    </div>
                  </div>
                </div>
              </DetailCard>

              <DetailCard
                title="Regional Standards &amp; Units"
                description="Storefront currency formatting, order numbering pattern, and physical measurement units."
              >
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Default Currency</Label>
                    <select
                      value={draft.defaultCurrency}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          defaultCurrency: e.target.value as FullStoreSettingsConfig['defaultCurrency'],
                        })
                      }
                      className="w-full h-10 rounded-[14px] border border-line bg-surface-tint text-ink px-3"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="CAD">CAD ($)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Locale</Label>
                    <Input
                      value={draft.locale}
                      onChange={(e) => setDraft({ ...draft, locale: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Timezone</Label>
                    <Input
                      value={draft.timezone}
                      onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Order ID Format</Label>
                    <Input
                      value={draft.orderIdFormat}
                      onChange={(e) => setDraft({ ...draft, orderIdFormat: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Weight Unit</Label>
                    <select
                      value={draft.weightUnit}
                      onChange={(e) =>
                        setDraft({ ...draft, weightUnit: e.target.value as 'kg' | 'lb' })
                      }
                      className="w-full h-10 rounded-[14px] border border-line bg-surface-tint text-ink px-3"
                    >
                      <option value="kg">Kilograms (kg)</option>
                      <option value="lb">Pounds (lb)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Dimensions Unit</Label>
                    <select
                      value={draft.dimensionUnit}
                      onChange={(e) =>
                        setDraft({ ...draft, dimensionUnit: e.target.value as 'cm' | 'in' })
                      }
                      className="w-full h-10 rounded-[14px] border border-line bg-surface-tint text-ink px-3"
                    >
                      <option value="cm">Centimeters (cm)</option>
                      <option value="in">Inches (in)</option>
                    </select>
                  </div>
                </div>
              </DetailCard>
            </>
          )}

          {/* CHECKOUT */}
          {section === 'checkout' && (
            <>
              <DetailCard
                title="Checkout Taxes &amp; Gift Wrapping"
                description="Fallback sales tax rate and optional linen gift wrap surcharge."
              >
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Default Sales Tax Rate (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={30}
                      step="0.1"
                      value={draft.taxRatePercent}
                      onChange={(e) =>
                        setDraft({ ...draft, taxRatePercent: Number(e.target.value) || 0 })
                      }
                      className="tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Linen Gift Wrap Fee ($)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.5"
                      value={draft.giftWrapFee}
                      onChange={(e) =>
                        setDraft({ ...draft, giftWrapFee: Number(e.target.value) || 0 })
                      }
                      className="tabular-nums"
                    />
                  </div>
                </div>
              </DetailCard>

              <DetailCard
                title="Customer Requirements &amp; Payment Options"
                description="Control guest checkout access, required address fields, and Cash on Delivery availability."
              >
                <div className="divide-y divide-line">
                  {[
                    {
                      label: 'Allow Guest Checkout',
                      helper: 'Let shoppers complete orders without creating an account.',
                      checked: draft.guestCheckoutEnabled,
                      toggle: () =>
                        setDraft({ ...draft, guestCheckoutEnabled: !draft.guestCheckoutEnabled }),
                    },
                    {
                      label: 'Enable Cash on Delivery (COD)',
                      helper: 'Allow pay-at-door collection for eligible local zones.',
                      checked: draft.enableCod,
                      toggle: () => setDraft({ ...draft, enableCod: !draft.enableCod }),
                    },
                    {
                      label: 'Enable Linen Gift Wrapping',
                      helper: 'Present optional gift packaging and personal note at checkout.',
                      checked: draft.enableGiftWrap,
                      toggle: () =>
                        setDraft({ ...draft, enableGiftWrap: !draft.enableGiftWrap }),
                    },
                    {
                      label: 'Require Phone Number at Checkout',
                      helper: 'Ensure couriers can coordinate delivery SMS updates.',
                      checked: draft.requiredCheckoutFields.phone,
                      toggle: () =>
                        setDraft({
                          ...draft,
                          requiredCheckoutFields: {
                            ...draft.requiredCheckoutFields,
                            phone: !draft.requiredCheckoutFields.phone,
                          },
                        }),
                    },
                    {
                      label: 'Require Company Name Field',
                      helper: 'Useful for studio trade & wholesale accounts.',
                      checked: draft.requiredCheckoutFields.company,
                      toggle: () =>
                        setDraft({
                          ...draft,
                          requiredCheckoutFields: {
                            ...draft.requiredCheckoutFields,
                            company: !draft.requiredCheckoutFields.company,
                          },
                        }),
                    },
                    {
                      label: 'Require Billing Address Validation',
                      helper: 'Match billing postal code against card authorization.',
                      checked: draft.requiredCheckoutFields.billingAddress,
                      toggle: () =>
                        setDraft({
                          ...draft,
                          requiredCheckoutFields: {
                            ...draft.requiredCheckoutFields,
                            billingAddress: !draft.requiredCheckoutFields.billingAddress,
                          },
                        }),
                    },
                  ].map((row) => (
                    <div key={row.label} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-ink">{row.label}</p>
                        <p className="text-[11px] text-muted-text">{row.helper}</p>
                      </div>
                      <ToggleSwitch checked={row.checked} onChange={row.toggle} label={row.label} />
                    </div>
                  ))}
                </div>
              </DetailCard>
            </>
          )}

          {/* EMAIL TEMPLATES WITH LIVE PREVIEW */}
          {section === 'emails' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {templates.map((tpl) => {
                  const active = activeTemplate?.key === tpl.key;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => setSelectedTplKey(tpl.key)}
                      className={cn(
                        'px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap',
                        active
                          ? 'bg-forest text-white border-forest'
                          : 'bg-surface text-ink border-line hover:border-forest/40'
                      )}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>

              {activeTemplate && (
                <div className="grid xl:grid-cols-12 gap-5 items-start">
                  {/* Editor */}
                  <div className="xl:col-span-6 rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="type-h4 font-display text-ink">{activeTemplate.label}</h2>
                        <p className="text-[11px] text-muted-text">Last updated {activeTemplate.updatedAt}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <SoftPill tone={activeTemplate.enabled ? 'success' : 'neutral'}>
                          {activeTemplate.enabled ? 'Active' : 'Paused'}
                        </SoftPill>
                        <ToggleSwitch
                          checked={activeTemplate.enabled}
                          onChange={() =>
                            handleUpdateTemplate({ enabled: !activeTemplate.enabled })
                          }
                          label={`Toggle ${activeTemplate.label}`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Subject Line</Label>
                      <Input
                        value={activeTemplate.subject}
                        onChange={(e) => handleUpdateTemplate({ subject: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Email Heading</Label>
                      <Input
                        value={activeTemplate.heading}
                        onChange={(e) => handleUpdateTemplate({ heading: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <Label>Body Content</Label>
                        <span className="text-[11px] text-muted-text font-mono">
                          {'{{order_number}}'}, {'{{customer_name}}'}
                        </span>
                      </div>
                      <RichTextEditor
                        value={activeTemplate.bodyHtml}
                        onChange={(html) => handleUpdateTemplate({ bodyHtml: html })}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Footer Note</Label>
                      <Input
                        value={activeTemplate.footerText}
                        onChange={(e) => handleUpdateTemplate({ footerText: e.target.value })}
                      />
                    </div>

                    <div className="pt-1 flex justify-end">
                      <Button type="button" size="sm" onClick={() => void handleSaveTemplate()} className="gap-1.5 rounded-full">
                        <Save className="h-3.5 w-3.5" />
                        <span>Save Template</span>
                      </Button>
                    </div>
                  </div>

                  {/* Live Preview */}
                  <div className="xl:col-span-6 rounded-[24px] border border-line bg-surface-tint p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-line pb-3">
                      <span className="font-semibold text-ink shrink-0">Live Customer Email Preview</span>
                      <span className="text-muted-text truncate min-w-0 max-w-full">
                        Subject: <strong className="text-forest dark:text-sage">{interpolateEmailText(activeTemplate.subject)}</strong>
                      </span>
                    </div>

                    <div className="rounded-[20px] bg-surface border border-line p-6 space-y-4 shadow-card">
                      <div className="flex items-center justify-between border-b border-line pb-3">
                        <p className="font-display text-lg font-semibold tracking-[0.2em] text-forest dark:text-sage">
                          {draft.brandName.toUpperCase()}
                        </p>
                        <span className="text-[11px] text-muted-text">{draft.supportEmail}</span>
                      </div>

                      <h3 className="type-h4 font-display text-ink">
                        {interpolateEmailText(activeTemplate.heading)}
                      </h3>

                      <div className="space-y-2.5 text-xs text-muted-text leading-relaxed">
                        {extractEmailPreviewParagraphs(activeTemplate.bodyHtml).map((para, i) => (
                          <p key={i}>{para}</p>
                        ))}
                      </div>

                      <div className="pt-4 border-t border-line text-[11px] text-muted-text">
                        {interpolateEmailText(activeTemplate.footerText)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* NOTIFICATIONS */}
          {section === 'notifications' && (
            <DetailCard
              title="Staff Notification Alerts"
              description="Choose which storefront events trigger internal team alerts and daily summaries."
            >
              <div className="divide-y divide-line">
                {[
                  {
                    label: 'New Order Emails',
                    helper: 'Notify fulfillment staff immediately when a storefront order is placed.',
                    checked: draft.notifications.newOrderEmail,
                    toggle: () =>
                      setDraft({
                        ...draft,
                        notifications: {
                          ...draft.notifications,
                          newOrderEmail: !draft.notifications.newOrderEmail,
                        },
                      }),
                  },
                  {
                    label: 'Low Stock Threshold Alerts',
                    helper: 'Alert inventory managers when SKUs fall below reorder levels.',
                    checked: draft.notifications.lowStockAlert,
                    toggle: () =>
                      setDraft({
                        ...draft,
                        notifications: {
                          ...draft.notifications,
                          lowStockAlert: !draft.notifications.lowStockAlert,
                        },
                      }),
                  },
                  {
                    label: 'High-Risk Order Flags',
                    helper: 'Highlight mismatched billing/shipping or unusually large orders in the inbox.',
                    checked: draft.notifications.highRiskOrderAlert,
                    toggle: () =>
                      setDraft({
                        ...draft,
                        notifications: {
                          ...draft.notifications,
                          highRiskOrderAlert: !draft.notifications.highRiskOrderAlert,
                        },
                      }),
                  },
                  {
                    label: 'Daily End-of-Day Revenue Digest',
                    helper: 'Send automated 6:00 PM studio sales & fulfillment summary.',
                    checked: draft.notifications.dailySummaryDigest,
                    toggle: () =>
                      setDraft({
                        ...draft,
                        notifications: {
                          ...draft.notifications,
                          dailySummaryDigest: !draft.notifications.dailySummaryDigest,
                        },
                      }),
                  },
                ].map((row) => (
                  <div key={row.label} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-ink">{row.label}</p>
                      <p className="text-[11px] text-muted-text">{row.helper}</p>
                    </div>
                    <ToggleSwitch checked={row.checked} onChange={row.toggle} label={row.label} />
                  </div>
                ))}
              </div>
            </DetailCard>
          )}

          {/* SEO & LEGAL */}
          {section === 'seo' && (
            <>
              <DetailCard
                title="Storefront SEO Defaults"
                description="Global search title template, fallback social meta description, and sitemap health."
                headerAction={
                  <SoftPill tone="success" className="tabular-nums">
                    {seoDraft.sitemapUrlCount} indexed URLs
                  </SoftPill>
                }
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Title Suffix</Label>
                    <Input
                      value={seoDraft.titleSuffix}
                      onChange={(e) => setSeoDraft({ ...seoDraft, titleSuffix: e.target.value })}
                      placeholder="| Lumora"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Fallback Meta Description</Label>
                    <textarea
                      rows={3}
                      value={seoDraft.defaultMetaDescription}
                      onChange={(e) =>
                        setSeoDraft({ ...seoDraft, defaultMetaDescription: e.target.value })
                      }
                      className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-3 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
                    <span className="text-[11px] text-muted-text tabular-nums">
                      Sitemap last generated: {seoDraft.sitemapLastGenerated}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSeoDraft({
                          ...seoDraft,
                          sitemapLastGenerated: new Date().toISOString().slice(0, 10),
                        });
                        toast.success('Sitemap timestamp updated — save settings to publish');
                      }}
                      className="gap-1.5 rounded-full"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Refresh Sitemap
                    </Button>
                  </div>
                </div>
              </DetailCard>

              <DetailCard
                title="Legal &amp; Policy Routes"
                description="Footer and checkout policy links served across customer-facing pages."
              >
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Privacy Policy URL</Label>
                    <Input
                      value={draft.legalLinks.privacyUrl}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          legalLinks: { ...draft.legalLinks, privacyUrl: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Terms of Service URL</Label>
                    <Input
                      value={draft.legalLinks.termsUrl}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          legalLinks: { ...draft.legalLinks, termsUrl: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Returns Policy URL</Label>
                    <Input
                      value={draft.legalLinks.returnsUrl}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          legalLinks: { ...draft.legalLinks, returnsUrl: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Cookie Policy URL</Label>
                    <Input
                      value={draft.legalLinks.cookiesUrl}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          legalLinks: { ...draft.legalLinks, cookiesUrl: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>
              </DetailCard>
            </>
          )}

          {/* MAINTENANCE */}
          {section === 'maintenance' && (
            <DetailCard
              title="Storefront Maintenance Mode"
              description="Temporarily restrict public browsing during seasonal drops or catalog migrations."
              headerAction={
                <SoftPill tone={draft.maintenanceMode ? 'error' : 'success'}>
                  {draft.maintenanceMode ? 'Maintenance Active' : 'Storefront Live'}
                </SoftPill>
              }
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-[16px] border border-line bg-surface-tint p-4">
                  <div>
                    <p className="font-semibold text-ink">Enable Maintenance Mode</p>
                    <p className="text-[11px] text-muted-text">
                      Public shoppers will see your maintenance message; admin portal remains accessible.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draft.maintenanceMode}
                    onChange={() => setDraft({ ...draft, maintenanceMode: !draft.maintenanceMode })}
                    label="Enable storefront maintenance mode"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Visitor Maintenance Message</Label>
                  <textarea
                    rows={3}
                    value={draft.maintenanceMessage}
                    onChange={(e) =>
                      setDraft({ ...draft, maintenanceMessage: e.target.value })
                    }
                    className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-3 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30"
                  />
                </div>
              </div>
            </DetailCard>
          )}

          {/* API KEYS */}
          {section === 'api-keys' && (
            <DetailCard
              title="API Keys &amp; Integrations"
              description="Issue scoped tokens for headless storefront apps, ERP inventory sync, and fulfillment webhooks."
            >
              <div className="space-y-4">
                <form
                  onSubmit={handleCreateApiKey}
                  className="rounded-[16px] bg-surface-tint border border-line p-4 space-y-3"
                >
                  <div className="flex flex-wrap gap-2 items-center">
                    <Input
                      placeholder="Key label (e.g. Warehouse Sync Script)"
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                      className="flex-1 min-w-[200px] h-10 bg-surface"
                    />
                    <Button type="submit" size="sm" className="gap-1.5 rounded-full">
                      <Plus className="h-3.5 w-3.5" /> Generate API Key
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-3 text-ink pt-1">
                    {API_SCOPE_OPTIONS.map((sc) => (
                      <label
                        key={sc}
                        className="flex items-center gap-1.5 text-[11px] font-mono cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={newKeyScopes.includes(sc)}
                          onChange={(e) =>
                            setNewKeyScopes((prev) =>
                              e.target.checked ? [...prev, sc] : prev.filter((x) => x !== sc)
                            )
                          }
                          className="accent-[var(--token-forest)]"
                        />
                        <span>{sc}</span>
                      </label>
                    ))}
                  </div>
                </form>

                {revealedSecret && (
                  <div className="rounded-[16px] border border-forest/30 bg-forest-soft p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-forest dark:text-sage">
                        Copy your newly generated key now (shown once):
                      </p>
                      <p className="font-mono text-xs text-ink mt-0.5">{revealedSecret}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void navigator.clipboard?.writeText(revealedSecret);
                        toast.success('Copied API secret to clipboard');
                      }}
                      className="gap-1 rounded-full"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </Button>
                  </div>
                )}

                <div className="divide-y divide-line">
                  {apiKeys.map((keyRec) => (
                    <div
                      key={keyRec.id}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink">{keyRec.name}</span>
                          <SoftPill tone={keyRec.active ? 'success' : 'error'}>
                            {keyRec.active ? 'Active' : 'Revoked'}
                          </SoftPill>
                        </div>
                        <p className="font-mono text-[11px] text-muted-text mt-0.5 tabular-nums">
                          {keyRec.secretPreview} · Created {keyRec.createdAt} · Last used: {keyRec.lastUsed}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {keyRec.scopes.map((sc) => (
                            <SoftPill key={sc} tone="neutral" className="font-mono">
                              {sc}
                            </SoftPill>
                          ))}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await onSaveApiKeys(
                            apiKeys.map((k) =>
                              k.id === keyRec.id ? { ...k, active: !k.active } : k
                            )
                          );
                          toast.success(keyRec.active ? 'API key revoked' : 'API key reactivated');
                        }}
                        className="rounded-full"
                      >
                        {keyRec.active ? 'Revoke' : 'Activate'}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </DetailCard>
          )}
        </div>
      </div>

      {/* Unified Sticky Save Bar */}
      {isDirty && section !== 'emails' && section !== 'api-keys' && (
        <div className="sticky bottom-4 z-20 rounded-[22px] sm:rounded-full border border-forest/30 bg-surface/95 backdrop-blur px-5 py-3 shadow-card flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-ink">
            Unsaved changes in store settings
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDiscard}
              className="rounded-full"
            >
              Discard
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => void handleSaveAll()}
              className="gap-1.5 rounded-full"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
