import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  deleteAccount as apiDeleteAccount,
  loginUser,
  logoutUser,
  restoreCustomerSession,
  signupUser,
  updateProfile,
} from '@/src/api/authApi';
import { UserProfile } from '@/src/types';
import { ApiError } from '@/src/api/client';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthLoading: boolean;
  login: (
    email: string,
    options: { password: string; rememberMe?: boolean }
  ) => Promise<UserProfile>;
  socialLogin: (provider: 'google' | 'apple') => Promise<UserProfile>;
  signup: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<UserProfile>;
  updateUser: (next: UserProfile) => Promise<UserProfile>;
  removeAccount: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    restoreCustomerSession()
      .then((restored) => {
        if (active) setUser(restored);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'lumora_user_v1') {
        setUser(null);
        void restoreCustomerSession().then(setUser).catch(() => setUser(null));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = async (
    email: string,
    options: { password: string; rememberMe?: boolean }
  ) => {
    const loggedIn = await loginUser({
      identifier: email,
      password: options?.password,
      rememberMe: options?.rememberMe,
    });
    setUser(loggedIn);
    window.dispatchEvent(new CustomEvent('lumora:user-login', { detail: { userId: loggedIn.id } }));
    return loggedIn;
  };

  const socialLogin = async (_provider: 'google' | 'apple') => {
    throw new ApiError('Social sign-in is not available yet.', 501);
  };

  const signup = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    const created = await signupUser(payload);
    setUser(created);
    window.dispatchEvent(new CustomEvent('lumora:user-login', { detail: { userId: created.id } }));
    return created;
  };

  const updateUser = async (next: UserProfile) => {
    const updated = await updateProfile(next);
    setUser(updated);
    return updated;
  };

  const removeAccount = async () => {
    await apiDeleteAccount();
    setUser(null);
  };

  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      try {
        localStorage.removeItem('lumora_user_v1');
        sessionStorage.removeItem('lumora_user_v1');
      } catch {
        // ignore
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthLoading,
        login,
        socialLogin,
        signup,
        updateUser,
        removeAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
