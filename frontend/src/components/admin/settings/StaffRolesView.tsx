import React, { useEffect, useState } from 'react';
import { Check, Lock, Save, ShieldCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { DetailCard } from '@/src/components/admin/AdminDetailTemplate';
import { AdminAvatar, SoftPill, SoftPillTone } from '@/src/components/admin/AdminListTemplate';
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
  AdminPermissionSection,
  AdminRole,
  AdminUser,
  PermissionAction,
  RolePermissionMatrix,
  StaffLoginHistoryItem,
} from '@/src/types/admin';

const PERM_MODULES: { key: AdminPermissionSection; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'catalog', label: 'Catalog' },
  { key: 'sales', label: 'Sales' },
  { key: 'customers', label: 'Customers' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'content', label: 'Content' },
  { key: 'finance', label: 'Finance' },
  { key: 'settings', label: 'Settings' },
];

const PERM_ACTIONS: { key: PermissionAction; label: string }[] = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
];

const ROLES: AdminRole[] = ['Super Admin', 'Manager', 'Support', 'Content Editor'];

function rolePillTone(role: AdminRole): SoftPillTone {
  switch (role) {
    case 'Super Admin':
      return 'forest';
    case 'Manager':
      return 'sage';
    case 'Support':
      return 'warning';
    case 'Content Editor':
      return 'blush';
    default:
      return 'neutral';
  }
}

function MatrixCheckbox({
  checked,
  disabled,
  indeterminate = false,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  indeterminate?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        'inline-flex h-10 w-10 lg:h-8 lg:w-8 items-center justify-center rounded-lg mx-auto',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-surface-subtle/60'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-5 w-5 rounded-[6px] border inline-flex items-center justify-center transition-colors',
          checked
            ? 'bg-forest border-forest text-white'
            : indeterminate
              ? 'bg-forest/20 border-forest text-forest dark:text-sage'
              : 'bg-surface border-line hover:border-forest/50'
        )}
      >
        {checked ? (
          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
        ) : indeterminate ? (
          <span className="h-0.5 w-2.5 rounded-full bg-current" />
        ) : null}
      </span>
    </button>
  );
}

interface StaffRolesViewProps {
  team: AdminUser[];
  permMatrix: RolePermissionMatrix | null;
  loginHistory: StaffLoginHistoryItem[];
  onInvite: (payload: { name: string; email: string; role: AdminRole; department: string }) => Promise<void>;
  onToggle2FA: (memberId: string, name: string, currentlyEnabled: boolean) => Promise<void>;
  onChangeRole: (memberId: string, role: AdminRole) => Promise<void>;
  onToggleStatus: (memberId: string, name: string, currentStatus: AdminUser['status']) => Promise<void>;
  onSaveMatrix: (matrix: RolePermissionMatrix) => Promise<void>;
}

export function StaffRolesView({
  team,
  permMatrix: initialMatrix,
  loginHistory,
  onInvite,
  onToggle2FA,
  onChangeRole,
  onToggleStatus,
  onSaveMatrix,
}: StaffRolesViewProps) {
  const [selectedRole, setSelectedRole] = useState<AdminRole>('Manager');
  const [matrixDraft, setMatrixDraft] = useState<RolePermissionMatrix | null>(initialMatrix);
  const [savingMatrix, setSavingMatrix] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invDept, setInvDept] = useState('Operations');
  const [invRole, setInvRole] = useState<AdminRole>('Support');

  useEffect(() => {
    setMatrixDraft(initialMatrix);
  }, [initialMatrix]);

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName.trim() || !invEmail.trim()) {
      toast.error('Enter staff name and email address.');
      return;
    }
    await onInvite({
      name: invName.trim(),
      email: invEmail.trim(),
      role: invRole,
      department: invDept.trim() || 'Operations',
    });
    setInviteOpen(false);
    setInvName('');
    setInvEmail('');
  };

  const handleToggleCell = (mod: AdminPermissionSection, act: PermissionAction, next: boolean) => {
    if (!matrixDraft) return;
    setMatrixDraft({
      ...matrixDraft,
      [selectedRole]: {
        ...matrixDraft[selectedRole],
        [mod]: {
          ...matrixDraft[selectedRole]?.[mod],
          [act]: next,
        },
      },
    });
  };

  const handleToggleRowAll = (mod: AdminPermissionSection, next: boolean) => {
    if (!matrixDraft) return;
    setMatrixDraft({
      ...matrixDraft,
      [selectedRole]: {
        ...matrixDraft[selectedRole],
        [mod]: {
          view: next,
          create: next,
          edit: next,
          delete: next,
        },
      },
    });
  };

  const handleSave = async () => {
    if (!matrixDraft) return;
    setSavingMatrix(true);
    try {
      await onSaveMatrix(matrixDraft);
    } finally {
      setSavingMatrix(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Staff &amp; Roles
          </h1>
          <p className="text-sm text-muted-text mt-1">
            Manage team accounts, enforce two-factor authentication, and configure role-based permissions.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => setInviteOpen(true)}
          className="gap-1.5 rounded-full self-start sm:self-auto"
        >
          <UserPlus className="h-3.5 w-3.5" /> Invite Staff Member
        </Button>
      </div>

      {/* Staff Members Table */}
      <DetailCard
        title={`Team Members (${team.length})`}
        description="Active staff accounts with assigned roles, 2FA verification, and latest session activity."
        noBodyPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-xs border-collapse">
            <thead>
              <tr className="bg-surface-tint border-b border-line text-muted-text text-left">
                <th className="py-3 px-5 font-medium">Staff Member</th>
                <th className="py-3 px-3 font-medium">Role</th>
                <th className="py-3 px-3 font-medium">Last Active</th>
                <th className="py-3 px-3 font-medium">Security</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {team.map((m) => (
                <tr key={m.id} className="hover:bg-surface-tint/60 transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <AdminAvatar name={m.name} />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{m.name}</p>
                        <p className="text-[11px] text-muted-text truncate">
                          {m.email} · {m.department || 'Operations'}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-2">
                      <SoftPill tone={rolePillTone(m.role)}>{m.role}</SoftPill>
                      <select
                        aria-label={`Change role for ${m.name}`}
                        value={m.role}
                        onChange={(e) => void onChangeRole(m.id, e.target.value as AdminRole)}
                        className="h-9 lg:h-8 rounded-[10px] border border-line bg-surface text-ink px-2 text-[11px] cursor-pointer"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>

                  <td className="py-3.5 px-3 tabular-nums text-muted-text whitespace-nowrap">
                    {m.lastLogin}
                  </td>

                  <td className="py-3.5 px-3">
                    <button
                      type="button"
                      onClick={() => void onToggle2FA(m.id, m.name, Boolean(m.twoFactorEnabled))}
                      className="cursor-pointer"
                      title="Click to toggle 2FA requirement"
                    >
                      <SoftPill tone={m.twoFactorEnabled ? 'forest' : 'warning'}>
                        <Lock className="h-3 w-3" />
                        <span>{m.twoFactorEnabled ? '2FA Enabled' : 'No 2FA'}</span>
                      </SoftPill>
                    </button>
                  </td>

                  <td className="py-3.5 px-3">
                    <SoftPill
                      tone={
                        m.status === 'Deactivated'
                          ? 'error'
                          : m.status === 'Invited'
                            ? 'warning'
                            : 'success'
                      }
                    >
                      {m.status}
                    </SoftPill>
                  </td>

                  <td className="py-3.5 px-5 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void onToggleStatus(m.id, m.name, m.status)}
                      className={cn(
                        'rounded-full text-[11px]',
                        m.status !== 'Deactivated' && 'text-error border-error-border hover:bg-error-soft/40'
                      )}
                    >
                      {m.status === 'Deactivated' ? 'Reactivate' : 'Deactivate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DetailCard>

      {/* Permissions Matrix */}
      {matrixDraft && (
        <DetailCard
          title="Permissions Matrix"
          description="Select a role to view or customize View, Create, Edit, and Delete access per storefront module."
          icon={<ShieldCheck className="h-4 w-4" />}
          noBodyPadding
          headerAction={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center rounded-[18px] sm:rounded-full border border-line bg-surface-tint p-1 gap-0.5">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRole(r)}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                      selectedRole === r
                        ? 'bg-forest text-white'
                        : 'text-muted-text hover:text-ink'
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                disabled={savingMatrix}
                onClick={() => void handleSave()}
                className="gap-1.5 rounded-full"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingMatrix ? 'Saving...' : 'Save Permissions'}</span>
              </Button>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-xs border-collapse">
              <thead>
                <tr className="bg-surface-tint border-b border-line text-muted-text">
                  <th className="py-3 px-5 text-left font-medium">Module</th>
                  <th className="py-3 px-3 text-center font-medium w-28">Select all</th>
                  {PERM_ACTIONS.map((act) => (
                    <th key={act.key} className="py-3 px-3 text-center font-medium w-24">
                      {act.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {PERM_MODULES.map((mod) => {
                  const rowPerms = matrixDraft[selectedRole]?.[mod.key];
                  const locked = selectedRole === 'Super Admin' && mod.key === 'settings';
                  const checkedCount = PERM_ACTIONS.filter((a) => Boolean(rowPerms?.[a.key])).length;
                  const allSelected = checkedCount === PERM_ACTIONS.length;
                  const someSelected = checkedCount > 0 && !allSelected;

                  return (
                    <tr key={mod.key} className="hover:bg-surface-tint/50 transition-colors">
                      <td className="py-3 px-5 font-medium text-ink">
                        <div className="flex items-center gap-2">
                          <span>{mod.label}</span>
                          {locked && <SoftPill tone="neutral">Locked</SoftPill>}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <MatrixCheckbox
                          checked={allSelected}
                          indeterminate={someSelected}
                          disabled={locked}
                          label={`Select all permissions for ${mod.label}`}
                          onChange={(next) => handleToggleRowAll(mod.key, next)}
                        />
                      </td>
                      {PERM_ACTIONS.map((act) => (
                        <td key={act.key} className="py-3 px-3 text-center">
                          <MatrixCheckbox
                            checked={Boolean(rowPerms?.[act.key])}
                            disabled={locked}
                            label={`${selectedRole} ${mod.label} ${act.label}`}
                            onChange={(next) => handleToggleCell(mod.key, act.key, next)}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </DetailCard>
      )}

      {/* Login History */}
      <DetailCard
        title="Staff Login History"
        description="Recent admin console authentication attempts and 2FA verification records."
        noBodyPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-xs border-collapse">
            <thead>
              <tr className="bg-surface-tint border-b border-line text-muted-text text-left">
                <th className="py-2.5 px-5 font-medium">Timestamp</th>
                <th className="py-2.5 px-3 font-medium">Staff</th>
                <th className="py-2.5 px-3 font-medium">Device &amp; Browser</th>
                <th className="py-2.5 px-3 font-medium">IP &amp; Location</th>
                <th className="py-2.5 px-5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loginHistory.map((item) => (
                <tr key={item.id} className="hover:bg-surface-tint/50">
                  <td className="py-2.5 px-5 tabular-nums text-muted-text whitespace-nowrap">
                    {item.timestamp}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-semibold text-ink">{item.userName}</span>{' '}
                    <span className="text-[11px] text-muted-text">({item.role})</span>
                  </td>
                  <td className="py-2.5 px-3 text-ink">{item.device}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-muted-text">
                    {item.ipAddress} · {item.location}
                  </td>
                  <td className="py-2.5 px-5 text-right">
                    <SoftPill
                      tone={
                        item.status === 'Blocked'
                          ? 'error'
                          : item.status === '2FA Verified'
                            ? 'success'
                            : 'neutral'
                      }
                    >
                      {item.status}
                    </SoftPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DetailCard>

      {/* Invite Team Member Modal */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Invite Team Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInviteSubmit} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Full Name</Label>
              <Input
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Alex Morgan"
              />
            </div>
            <div className="space-y-1">
              <Label>Work Email</Label>
              <Input
                type="email"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="alex@lumora.store"
              />
            </div>
            <div className="space-y-1">
              <Label>Department</Label>
              <Input
                value={invDept}
                onChange={(e) => setInvDept(e.target.value)}
                placeholder="Customer Care"
              />
            </div>
            <div className="space-y-1">
              <Label>Role</Label>
              <select
                value={invRole}
                onChange={(e) => setInvRole(e.target.value as AdminRole)}
                className="w-full h-10 rounded-[14px] border border-line bg-surface-tint text-ink px-3 text-xs"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Send Invite</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
