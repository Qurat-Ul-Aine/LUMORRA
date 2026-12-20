import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  canAccessSection,
  clearAdminSession,
  getStoredAdminSession,
  loginAdmin,
} from '@/src/api/admin/authApi';
import { AdminPermissionSection, AdminRole, AdminUser } from '@/src/types/admin';

const ADMIN_DARK_KEY = 'lumora_admin_dark_v1';

interface AdminAuthContextValue {
  adminUser: AdminUser | null;
  darkMode: boolean;
  toggleDarkMode: () => void;
  signIn: (email: string, password: string, roleOverride?: AdminRole) => Promise<AdminUser>;
  switchRoleDemo: (role: AdminRole) => Promise<void>;
  signOut: () => void;
  hasAccess: (section: AdminPermissionSection) => boolean;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(() => getStoredAdminSession());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ADMIN_DARK_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ADMIN_DARK_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const signIn = async (email: string, password: string, roleOverride?: AdminRole) => {
    const user = await loginAdmin(email, password, roleOverride);
    setAdminUser(user);
    return user;
  };

  const switchRoleDemo = async (role: AdminRole) => {
    const emailMap: Record<AdminRole, string> = {
      'Super Admin': 'elena@lumora.store',
      Manager: 'marcus@lumora.store',
      Support: 'nadia@lumora.store',
      'Content Editor': 'julian@lumora.store',
    };
    const user = await loginAdmin(emailMap[role], 'lumora-admin-2026', role);
    setAdminUser(user);
  };

  const signOut = () => {
    clearAdminSession();
    setAdminUser(null);
  };

  const hasAccess = (section: AdminPermissionSection) => canAccessSection(adminUser?.role, section);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'lumora_admin_session_v1') {
        setAdminUser(getStoredAdminSession());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        adminUser,
        darkMode,
        toggleDarkMode,
        signIn,
        switchRoleDemo,
        signOut,
        hasAccess,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
