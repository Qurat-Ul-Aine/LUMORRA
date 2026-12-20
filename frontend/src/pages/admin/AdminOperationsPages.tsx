import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  Database,
  Download,
  FileText,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Truck,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  getAdminTeam,
  inviteAdminMember,
  toggleAdminMember2FA,
  toggleAdminMemberStatus,
  updateAdminMemberRole,
} from '@/src/api/admin/authApi';
import { getSeoDefaults, saveSeoDefaults } from '@/src/api/admin/operationsApi';
import {
  exportFullWorkspaceBackupJson,
  getActivityAuditLog,
  getAdminApiKeys,
  getEmailTemplates,
  getFullStoreSettings,
  getMarketplaceData,
  getPermissionsMatrix,
  getShippingSettings,
  getStaffLoginHistory,
  resetAllDemoSeedData,
  restoreWorkspaceBackupJson,
  saveAdminApiKeys,
  saveEmailTemplate,
  saveFullStoreSettings,
  saveMarketplaceApplications,
  saveMarketplacePayouts,
  saveMarketplaceSellers,
  savePermissionsMatrix,
  saveShippingSettings,
} from '@/src/api/admin/settingsReportsApi';
import { DetailCard } from '@/src/components/admin/AdminDetailTemplate';
import { SoftPill, ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
import { ConfirmDialog } from '@/src/components/admin/ConfirmDialog';
import { ActivityLogView } from '@/src/components/admin/settings/ActivityLogView';
import { ShippingSettingsView } from '@/src/components/admin/settings/ShippingSettingsView';
import { StaffRolesView } from '@/src/components/admin/settings/StaffRolesView';
import {
  StoreSettingsSection,
  StoreSettingsView,
} from '@/src/components/admin/settings/StoreSettingsView';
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
import { Skeleton } from '@/src/components/ui/skeleton';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { cn } from '@/src/lib/utils';
import {
  ActivityAuditLogItem,
  AdminApiKeyRecord,
  AdminRole,
  AdminUser,
  EmailTemplateConfig,
  FullStoreSettingsConfig,
  MarketplaceSellerRecord,
  RolePermissionMatrix,
  SellerApplication,
  SellerPayoutRequest,
  SeoDefaultsConfig,
  ShippingSettingsConfig,
  StaffLoginHistoryItem,
} from '@/src/types/admin';

type WorkspaceTab = 'store' | 'shipping' | 'staff' | 'audit' | 'marketplace' | 'backups';

export function AdminSettingsPage() {
  const { adminUser } = useAdminAuth();
  const actorName = adminUser?.name || 'Elena Vance';

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('store');
  const [storeSubSection, setStoreSubSection] = useState<StoreSettingsSection>('general');

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (requested === 'emails') {
      setActiveTab('store');
      setStoreSubSection('emails');
      return;
    }
    if (requested === 'api-backups') {
      setActiveTab('store');
      setStoreSubSection('api-keys');
      return;
    }
    if (
      requested === 'store' ||
      requested === 'shipping' ||
      requested === 'staff' ||
      requested === 'audit' ||
      requested === 'marketplace' ||
      requested === 'backups'
    ) {
      setActiveTab(requested);
      if (requested === 'store') {
        setStoreSubSection('general');
      }
    }
  }, [searchParams]);

  const handleSelectWorkspaceTab = (next: WorkspaceTab) => {
    setActiveTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const [fullSettings, setFullSettings] = useState<FullStoreSettingsConfig | null>(null);
  const [seoDefaults, setSeoDefaults] = useState<SeoDefaultsConfig | null>(null);
  const [shippingCfg, setShippingCfg] = useState<ShippingSettingsConfig | null>(null);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplateConfig[]>([]);
  const [team, setTeam] = useState<AdminUser[]>([]);
  const [permMatrix, setPermMatrix] = useState<RolePermissionMatrix | null>(null);
  const [loginHistory, setLoginHistory] = useState<StaffLoginHistoryItem[]>([]);
  const [auditLog, setAuditLog] = useState<ActivityAuditLogItem[]>([]);
  const [apiKeys, setApiKeys] = useState<AdminApiKeyRecord[]>([]);

  const [sellerApps, setSellerApps] = useState<SellerApplication[]>([]);
  const [reviewAppModal, setReviewAppModal] = useState<SellerApplication | null>(null);
  const [sellersList, setSellersList] = useState<MarketplaceSellerRecord[]>([]);
  const [sellerPayouts, setSellerPayouts] = useState<SellerPayoutRequest[]>([]);

  const [restoreJsonText, setRestoreJsonText] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const loadAllSettingsData = useCallback(async () => {
    const [full, seo, ship, tpls, members, matrix, logins, audit, keys, mkt] = await Promise.all([
      getFullStoreSettings(),
      getSeoDefaults(),
      getShippingSettings(),
      getEmailTemplates(),
      getAdminTeam(),
      getPermissionsMatrix(),
      getStaffLoginHistory(),
      getActivityAuditLog(),
      getAdminApiKeys(),
      getMarketplaceData(),
    ]);
    setFullSettings(full);
    setSeoDefaults(seo);
    setShippingCfg(ship);
    setEmailTemplates(tpls);
    setTeam(members);
    setPermMatrix(matrix);
    setLoginHistory(logins);
    setAuditLog(audit);
    setApiKeys(keys);
    setSellerApps(mkt.applications);
    setSellersList(mkt.sellers);
    setSellerPayouts(mkt.payouts);
  }, []);

  useEffect(() => {
    void loadAllSettingsData();
  }, [loadAllSettingsData]);

  if (!fullSettings || !shippingCfg || !seoDefaults) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64 rounded-[14px]" />
        <Skeleton className="h-96 w-full rounded-[24px]" />
      </div>
    );
  }

  const handleSaveStoreAndSeo = async (
    nextSettings: FullStoreSettingsConfig,
    nextSeo: SeoDefaultsConfig
  ) => {
    const [savedSettings, savedSeo] = await Promise.all([
      saveFullStoreSettings(nextSettings, actorName),
      saveSeoDefaults(nextSeo),
    ]);
    setFullSettings(savedSettings);
    setSeoDefaults(savedSeo);
    setAuditLog(await getActivityAuditLog());
    toast.success('Store settings saved');
  };

  const handleSaveShipping = async (next: ShippingSettingsConfig) => {
    const saved = await saveShippingSettings(next, actorName);
    setShippingCfg(saved);
    setAuditLog(await getActivityAuditLog());
    toast.success('Shipping zones, rates & packing slip updated');
  };

  const handleSaveEmailTemplate = async (tpl: EmailTemplateConfig) => {
    const saved = await saveEmailTemplate(tpl, actorName);
    setEmailTemplates(saved);
    setAuditLog(await getActivityAuditLog());
    toast.success(`Saved "${tpl.label}" template`);
  };

  const handleSaveApiKeys = async (keys: AdminApiKeyRecord[]) => {
    const next = await saveAdminApiKeys(keys);
    setApiKeys(next);
  };

  const handleDownloadBackup = () => {
    const json = exportFullWorkspaceBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lumora-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Workspace backup JSON downloaded');
  };

  const handleRestoreBackup = async () => {
    if (!restoreJsonText.trim()) {
      toast.error('Paste backup JSON or upload a backup file.');
      return;
    }
    try {
      const count = restoreWorkspaceBackupJson(restoreJsonText);
      await loadAllSettingsData();
      setRestoreJsonText('');
      toast.success(`Restored ${count} workspace storage key(s)`);
    } catch {
      toast.error('Invalid JSON backup file. Check format and retry.');
    }
  };

  const handleApplicationDecision = async (app: SellerApplication, decision: 'Approved' | 'Rejected') => {
    const nextApps = sellerApps.map((a) => (a.id === app.id ? { ...a, status: decision } : a));
    await saveMarketplaceApplications(nextApps);
    setSellerApps(nextApps);
    if (decision === 'Approved' && !sellersList.some((s) => s.name === app.studioName)) {
      const added: MarketplaceSellerRecord = {
        id: `seller-${Date.now()}`,
        name: app.studioName,
        slug: app.studioName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        city: app.city,
        commissionPct: fullSettings.defaultCommissionPct,
        totalOrders: 0,
        grossRevenue: 0,
        rating: 5.0,
        status: 'Active',
      };
      const nextSellers = await saveMarketplaceSellers([added, ...sellersList]);
      setSellersList(nextSellers);
    }
    setReviewAppModal(null);
    toast.success(`Seller application ${decision.toLowerCase()}`);
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Workspace Tabs */}
      <div className="flex items-center gap-1 border-b border-line overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'store', label: 'Store Settings', icon: SlidersHorizontal },
            { id: 'shipping', label: 'Shipping', icon: Truck },
            { id: 'staff', label: 'Staff & Roles', icon: ShieldCheck },
            { id: 'audit', label: 'Activity Log', icon: Activity },
            { id: 'marketplace', label: 'Marketplace', icon: Store },
            { id: 'backups', label: 'Backups & Reset', icon: Database },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectWorkspaceTab(item.id)}
              className={cn(
                'px-3.5 py-2.5 min-h-[44px] lg:min-h-0 text-xs font-medium border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors',
                active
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

      {/* STORE SETTINGS */}
      {activeTab === 'store' && (
        <StoreSettingsView
          initialSection={storeSubSection}
          settings={fullSettings}
          seoDefaults={seoDefaults}
          emailTemplates={emailTemplates}
          apiKeys={apiKeys}
          onSaveSettings={handleSaveStoreAndSeo}
          onSaveEmailTemplate={handleSaveEmailTemplate}
          onSaveApiKeys={handleSaveApiKeys}
        />
      )}

      {/* SHIPPING */}
      {activeTab === 'shipping' && (
        <ShippingSettingsView
          shippingCfg={shippingCfg}
          brandName={fullSettings.brandName}
          onSave={handleSaveShipping}
        />
      )}

      {/* STAFF & ROLES */}
      {activeTab === 'staff' && (
        <StaffRolesView
          team={team}
          permMatrix={permMatrix}
          loginHistory={loginHistory}
          onInvite={async (payload) => {
            const updated = await inviteAdminMember(payload, actorName);
            setTeam(updated);
            setAuditLog(await getActivityAuditLog());
            toast.success(`Invited ${payload.email}`);
          }}
          onToggle2FA={async (memberId, name, current) => {
            const updated = await toggleAdminMember2FA(memberId, actorName);
            setTeam(updated);
            toast.success(`2FA ${!current ? 'enabled' : 'disabled'} for ${name}`);
          }}
          onChangeRole={async (memberId, role: AdminRole) => {
            const updated = await updateAdminMemberRole(memberId, role, actorName);
            setTeam(updated);
            toast.success('Role updated');
          }}
          onToggleStatus={async (memberId, name, status) => {
            const updated = await toggleAdminMemberStatus(memberId, actorName);
            setTeam(updated);
            toast.success(status === 'Deactivated' ? `${name} reactivated` : `${name} deactivated`);
          }}
          onSaveMatrix={async (matrix) => {
            await savePermissionsMatrix(matrix, actorName);
            setPermMatrix(matrix);
            setAuditLog(await getActivityAuditLog());
            toast.success('Role permissions matrix saved');
          }}
        />
      )}

      {/* ACTIVITY LOG */}
      {activeTab === 'audit' && (
        <ActivityLogView
          entries={auditLog}
          onRefresh={async () => {
            setAuditLog(await getActivityAuditLog());
          }}
        />
      )}

      {/* MARKETPLACE */}
      {activeTab === 'marketplace' && (
        <div className="space-y-5 text-xs">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
              Marketplace
            </h1>
            <p className="text-sm text-muted-text mt-1">
              Review partner atelier applications, manage commissions, and approve seller payouts.
            </p>
          </div>

          <DetailCard
            title="Multi-Atelier Marketplace Module"
            description="Accept third-party atelier applications, review compliance documents, set commissions, and approve payouts."
            headerAction={
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 font-semibold text-ink cursor-pointer">
                  <ToggleSwitch
                    checked={fullSettings.marketplaceEnabled}
                    onChange={() =>
                      setFullSettings({
                        ...fullSettings,
                        marketplaceEnabled: !fullSettings.marketplaceEnabled,
                      })
                    }
                    label="Toggle marketplace module"
                  />
                  <span>Marketplace Active</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <Label>Commission %</Label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={fullSettings.defaultCommissionPct}
                    onChange={(e) =>
                      setFullSettings({
                        ...fullSettings,
                        defaultCommissionPct: Number(e.target.value) || 0,
                      })
                    }
                    className="w-20 h-10 lg:h-9 text-xs tabular-nums"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={async () => {
                    const saved = await saveFullStoreSettings(fullSettings, actorName);
                    setFullSettings(saved);
                    toast.success('Marketplace settings saved');
                  }}
                  className="rounded-full"
                >
                  Save
                </Button>
              </div>
            }
          >
            <div className="text-xs text-muted-text">
              {fullSettings.marketplaceEnabled
                ? 'Third-party curated ateliers are active on the storefront.'
                : 'Marketplace is currently hidden from storefront shoppers.'}
            </div>
          </DetailCard>

          {fullSettings.marketplaceEnabled && (
            <>
              <DetailCard title={`Seller Applications (${sellerApps.length})`}>
                <div className="grid md:grid-cols-2 gap-3">
                  {sellerApps.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-[16px] border border-line bg-surface-tint p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-ink">{app.studioName}</span>
                          <SoftPill
                            tone={
                              app.status === 'Approved'
                                ? 'success'
                                : app.status === 'Rejected'
                                  ? 'error'
                                  : 'warning'
                            }
                          >
                            {app.status}
                          </SoftPill>
                        </div>
                        <p className="text-[11px] text-muted-text">
                          {app.applicantName} · {app.city} · {app.category}
                        </p>
                        <p className="text-[11px] text-muted-text">{app.notes}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
                        <span className="text-[11px] font-medium text-forest dark:text-sage">
                          Docs: {app.documentStatus}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setReviewAppModal(app)}
                          className="gap-1 rounded-full"
                        >
                          <FileText className="h-3 w-3" /> Review Documents
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </DetailCard>

              <div className="grid lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7">
                  <DetailCard title="Active Ateliers &amp; Commission Rates" noBodyPadding>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[480px] text-start">
                        <thead>
                          <tr className="border-b border-line bg-surface-tint text-[11px] text-muted-text">
                            <th className="py-2.5 px-4 text-start font-medium">Atelier</th>
                            <th className="py-2.5 px-3 text-end font-medium">Orders</th>
                            <th className="py-2.5 px-3 text-end font-medium">Gross</th>
                            <th className="py-2.5 px-4 text-end font-medium">Commission %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {sellersList.map((seller) => (
                            <tr key={seller.id}>
                              <td className="py-2.5 px-4">
                                <p className="font-semibold text-ink">{seller.name}</p>
                                <p className="text-[11px] text-muted-text">{seller.city}</p>
                              </td>
                              <td className="py-2.5 px-3 text-end tabular-nums text-ink">{seller.totalOrders}</td>
                              <td className="py-2.5 px-3 text-end tabular-nums text-ink">${seller.grossRevenue.toFixed(0)}</td>
                              <td className="py-2.5 px-4 text-end">
                                <Input
                                  type="number"
                                  min={1}
                                  max={50}
                                  value={seller.commissionPct}
                                  onChange={(e) =>
                                    setSellersList((prev) =>
                                      prev.map((s) =>
                                        s.id === seller.id
                                          ? { ...s, commissionPct: Number(e.target.value) || 0 }
                                          : s
                                      )
                                    )
                                  }
                                  onBlur={async () => {
                                    await saveMarketplaceSellers(sellersList);
                                    toast.success(`Updated commission for ${seller.name}`);
                                  }}
                                  className="w-16 h-8 text-xs ms-auto text-end tabular-nums"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </DetailCard>
                </div>

                <div className="lg:col-span-5">
                  <DetailCard title="Seller Payout Queue">
                    <div className="divide-y divide-line">
                      {sellerPayouts.map((pay) => (
                        <div key={pay.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-ink">{pay.sellerName}</p>
                            <p className="text-[11px] text-muted-text tabular-nums">
                              ${pay.amount.toFixed(2)} · {pay.ordersCount} orders · {pay.requestedAt}
                            </p>
                          </div>
                          {pay.status === 'Paid' ? (
                            <SoftPill tone="success">Paid</SoftPill>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                const nextStatus = pay.status === 'Pending' ? 'Approved' : 'Paid';
                                const updated = await saveMarketplacePayouts(
                                  sellerPayouts.map((p) =>
                                    p.id === pay.id ? { ...p, status: nextStatus } : p
                                  )
                                );
                                setSellerPayouts(updated);
                                toast.success(`Payout for ${pay.sellerName} marked ${nextStatus}`);
                              }}
                              className="rounded-full"
                            >
                              {pay.status === 'Pending' ? 'Approve' : 'Mark Paid'}
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </DetailCard>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* BACKUPS & RESET */}
      {activeTab === 'backups' && (
        <div className="space-y-5 text-xs">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
              Backups &amp; Workspace Reset
            </h1>
            <p className="text-sm text-muted-text mt-1">
              Export full store JSON snapshots, restore saved configurations, or reset demo data.
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <DetailCard
              title="Data Export &amp; JSON Backup"
              description="Download a complete snapshot of products, orders, customers, coupons, homepage blocks, CMS pages, and store settings."
            >
              <Button type="button" size="sm" onClick={handleDownloadBackup} className="gap-1.5 rounded-full">
                <Download className="h-3.5 w-3.5" /> Download Full Workspace JSON
              </Button>
            </DetailCard>

            <DetailCard
              title="Restore Backup or Reset Seed"
              description="Paste an exported JSON snapshot to restore state, or reset all demo data."
            >
              <div className="space-y-3">
                <textarea
                  rows={4}
                  value={restoreJsonText}
                  onChange={(e) => setRestoreJsonText(e.target.value)}
                  placeholder="Paste exported JSON snapshot here..."
                  className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-3 font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-forest/30"
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={handleRestoreBackup} className="gap-1.5 rounded-full">
                    <Upload className="h-3.5 w-3.5" /> Restore from JSON
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setResetConfirmOpen(true)}
                    className="gap-1.5 rounded-full text-error border-error-border hover:bg-error-soft/40"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset All Demo Data
                  </Button>
                </div>
              </div>
            </DetailCard>
          </div>
        </div>
      )}

      {/* Seller Application Document Review Dialog */}
      <Dialog open={Boolean(reviewAppModal)} onOpenChange={() => setReviewAppModal(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pe-12">
            <DialogTitle className="type-h4 font-display">
              Seller Verification &amp; Documents
            </DialogTitle>
          </DialogHeader>
          {reviewAppModal && (
            <div className="space-y-3 text-xs">
              <div className="rounded-[14px] bg-surface-tint border border-line p-4 space-y-1.5">
                <p className="text-sm font-semibold text-ink">{reviewAppModal.studioName}</p>
                <p className="text-muted-text">
                  Contact: {reviewAppModal.applicantName} ({reviewAppModal.email})
                </p>
                <p className="text-muted-text">Location: {reviewAppModal.city}</p>
                <p className="font-mono text-[11px] text-ink">Tax Registration: {reviewAppModal.taxId}</p>
                <p className="text-forest dark:text-sage">Lookbook: {reviewAppModal.portfolioUrl}</p>
                <p className="pt-1 text-ink">{reviewAppModal.notes}</p>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleApplicationDecision(reviewAppModal, 'Rejected')}
                  className="text-error border-error-border hover:bg-error-soft"
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleApplicationDecision(reviewAppModal, 'Approved')}
                >
                  Approve Studio
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={resetConfirmOpen}
        onOpenChange={setResetConfirmOpen}
        title="Reset all demo workspace data?"
        description="This clears custom local changes across products, orders, content, and settings and restores the original curated Lumora seed data."
        confirmLabel="Reset Workspace"
        destructive
        onConfirm={() => {
          resetAllDemoSeedData();
          void loadAllSettingsData();
          setResetConfirmOpen(false);
          toast.success('Workspace reset to default seed');
        }}
      />
    </div>
  );
}
