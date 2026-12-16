import { AdminPermissionSection, AdminRole, AdminUser } from '@/src/types/admin';
import { SHARED_STORAGE_KEYS, recordAuditLog } from '@/src/api/sharedStore';
import { readAdminStorage, simulateAdminNetwork, writeAdminStorage } from './storage';

const ADMIN_SESSION_KEY = 'lumora_admin_session_v1';
const TEAM_KEY = SHARED_STORAGE_KEYS.TEAM;

export const ROLE_PERMISSIONS: Record<AdminRole, AdminPermissionSection[]> = {
  'Super Admin': [
    'overview',
    'catalog',
    'sales',
    'customers',
    'marketing',
    'content',
    'finance',
    'settings',
  ],
  Manager: ['overview', 'catalog', 'sales', 'customers', 'marketing', 'content', 'finance'],
  Support: ['overview', 'sales', 'customers', 'content'],
  'Content Editor': ['overview', 'catalog', 'content'],
};

export const SEED_ADMIN_TEAM: AdminUser[] = [
  {
    id: 'adm-1',
    name: 'Elena Vance',
    email: 'elena@lumora.store',
    role: 'Super Admin',
    avatarInitials: 'EV',
    lastLogin: '2026-12-09 09:15',
    status: 'Active',
    twoFactorEnabled: true,
    department: 'Executive Operations',
  },
  {
    id: 'adm-2',
    name: 'Marcus Reid',
    email: 'marcus@lumora.store',
    role: 'Manager',
    avatarInitials: 'MR',
    lastLogin: '2026-12-09 08:40',
    status: 'Active',
    twoFactorEnabled: true,
    department: 'Merchandising & Supply',
  },
  {
    id: 'adm-3',
    name: 'Nadia Chen',
    email: 'nadia@lumora.store',
    role: 'Support',
    avatarInitials: 'NC',
    lastLogin: '2026-12-08 18:22',
    status: 'Active',
    twoFactorEnabled: false,
    department: 'Customer Care',
  },
  {
    id: 'adm-4',
    name: 'Julian Brooks',
    email: 'julian@lumora.store',
    role: 'Content Editor',
    avatarInitials: 'JB',
    lastLogin: '2026-12-08 16:05',
    status: 'Active',
    twoFactorEnabled: false,
    department: 'Editorial & Creative',
  },
  {
    id: 'adm-5',
    name: 'Priya Sharma',
    email: 'priya@lumora.store',
    role: 'Support',
    avatarInitials: 'PS',
    lastLogin: '2026-12-08 11:32',
    status: 'Active',
    twoFactorEnabled: true,
    department: 'Returns & Escalations',
  },
  {
    id: 'adm-6',
    name: 'Theo Lindqvist',
    email: 'theo@lumora.store',
    role: 'Manager',
    avatarInitials: 'TL',
    lastLogin: '2026-12-07 19:05',
    status: 'Active',
    twoFactorEnabled: true,
    department: 'EU Logistics & Growth',
  },
];

export function canAccessSection(role: AdminRole | undefined, section: AdminPermissionSection): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(section);
}

export async function loginAdmin(
  email: string,
  password: string,
  roleOverride?: AdminRole
): Promise<AdminUser> {
  if (password.trim().length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const team = readAdminStorage<AdminUser[]>(TEAM_KEY, SEED_ADMIN_TEAM);
  const existing = team.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (existing && existing.status === 'Deactivated') {
    throw new Error('This staff account has been deactivated. Contact a Super Admin.');
  }
  const user: AdminUser = existing
    ? {
        ...existing,
        role: roleOverride || existing.role,
        lastLogin: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }
    : {
        id: `adm-${Date.now()}`,
        name: email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        email: email.trim().toLowerCase(),
        role: roleOverride || 'Super Admin',
        avatarInitials: email.slice(0, 2).toUpperCase(),
        lastLogin: new Date().toISOString().slice(0, 16).replace('T', ' '),
        status: 'Active',
        twoFactorEnabled: false,
      };

  writeAdminStorage(ADMIN_SESSION_KEY, user);
  return simulateAdminNetwork(user, 180);
}

export function getStoredAdminSession(): AdminUser | null {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
}

export function clearAdminSession(): void {
  try {
    localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function requestAdminPasswordReset(email: string): Promise<{ ok: true }> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new Error('Enter a valid work email address.');
  }
  return simulateAdminNetwork({ ok: true as const }, 180);
}

export async function getAdminTeam(): Promise<AdminUser[]> {
  return simulateAdminNetwork(readAdminStorage<AdminUser[]>(TEAM_KEY, SEED_ADMIN_TEAM), 90);
}

export async function updateAdminMemberRole(userId: string, role: AdminRole, actor = 'Elena Vance'): Promise<AdminUser[]> {
  const prevTeam = readAdminStorage<AdminUser[]>(TEAM_KEY, SEED_ADMIN_TEAM);
  const prevUser = prevTeam.find((m) => m.id === userId);
  const team = prevTeam.map((m) => (m.id === userId ? { ...m, role } : m));
  writeAdminStorage(TEAM_KEY, team);
  if (prevUser && prevUser.role !== role) {
    recordAuditLog({
      module: 'staff',
      action: 'Updated staff role',
      targetLabel: prevUser.name,
      actor,
      changes: [{ field: 'role', before: prevUser.role, after: role }],
    });
  }
  return simulateAdminNetwork(team, 100);
}

export async function toggleAdminMemberStatus(
  userId: string,
  actor = 'Elena Vance'
): Promise<AdminUser[]> {
  const prevTeam = readAdminStorage<AdminUser[]>(TEAM_KEY, SEED_ADMIN_TEAM);
  const target = prevTeam.find((m) => m.id === userId);
  const nextStatus: AdminUser['status'] = target?.status === 'Deactivated' ? 'Active' : 'Deactivated';
  const team = prevTeam.map((m) => (m.id === userId ? { ...m, status: nextStatus } : m));
  writeAdminStorage(TEAM_KEY, team);
  if (target) {
    recordAuditLog({
      module: 'staff',
      action: nextStatus === 'Deactivated' ? 'Deactivated staff account' : 'Reactivated staff account',
      targetLabel: target.name,
      actor,
      changes: [{ field: 'status', before: target.status, after: nextStatus }],
    });
  }
  return simulateAdminNetwork(team, 100);
}

export async function toggleAdminMember2FA(
  userId: string,
  actor = 'Elena Vance'
): Promise<AdminUser[]> {
  const prevTeam = readAdminStorage<AdminUser[]>(TEAM_KEY, SEED_ADMIN_TEAM);
  const target = prevTeam.find((m) => m.id === userId);
  const nextVal = !target?.twoFactorEnabled;
  const team = prevTeam.map((m) => (m.id === userId ? { ...m, twoFactorEnabled: nextVal } : m));
  writeAdminStorage(TEAM_KEY, team);
  if (target) {
    recordAuditLog({
      module: 'staff',
      action: nextVal ? 'Enabled mandatory 2FA requirement' : 'Disabled 2FA requirement',
      targetLabel: target.name,
      actor,
      changes: [{ field: 'twoFactorEnabled', before: String(Boolean(target.twoFactorEnabled)), after: String(nextVal) }],
    });
  }
  return simulateAdminNetwork(team, 100);
}

export async function inviteAdminMember(
  payload: {
    name: string;
    email: string;
    role: AdminRole;
    department?: string;
  },
  actor = 'Elena Vance'
): Promise<AdminUser[]> {
  const team = readAdminStorage<AdminUser[]>(TEAM_KEY, SEED_ADMIN_TEAM);
  const next: AdminUser = {
    id: `adm-${Date.now()}`,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    role: payload.role,
    avatarInitials: payload.name
      .trim()
      .split(/\s+/)
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    lastLogin: 'Pending invite',
    status: 'Invited',
    twoFactorEnabled: false,
    department: payload.department || 'Operations',
  };
  const updated = [next, ...team];
  writeAdminStorage(TEAM_KEY, updated);
  recordAuditLog({
    module: 'staff',
    action: 'Invited new staff member',
    targetLabel: `${next.name} (${next.role})`,
    actor,
    changes: [{ field: 'email', before: 'none', after: next.email }],
  });
  return simulateAdminNetwork(updated, 130);
}
