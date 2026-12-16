import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  deleteAccount as apiDeleteAccount,
  getStoredUser,
  loginUser,
  loginWithProvider,
  logoutUser,
  signupUser,
  updateProfile,
  verifyUserEmailCode,
} from '@/src/api/authApi';
import { UserProfile } from '@/src/types';

interface AuthContextValue {
  user: UserProfile | null;
  login: (
    identifier: string,
    role?: 'buyer' | 'seller',
    options?: { password?: string; rememberMe?: boolean }
  ) => Promise<UserProfile>;
  socialLogin: (provider: 'google' | 'apple', role?: 'buyer' | 'seller') => Promise<UserProfile>;
  signup: (payload: {
    name: string;
    phone: string;
    email: string;
    role: 'buyer' | 'seller';
    city: string;
  }) => Promise<UserProfile>;
  verifyEmail: (code: string) => Promise<UserProfile | null>;
  updateUser: (next: UserProfile) => Promise<UserProfile>;
  removeAccount: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => getStoredUser());

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'lumora_user_v1') {
        setUser(getStoredUser());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = async (
    identifier: string,
    role?: 'buyer' | 'seller',
    options?: { password?: string; rememberMe?: boolean }
  ) => {
    const loggedIn = await loginUser({
      identifier,
      role,
      password: options?.password,
      rememberMe: options?.rememberMe,
    });
    setUser(loggedIn);
    window.dispatchEvent(new CustomEvent('lumora:user-login', { detail: { userId: loggedIn.id } }));
    return loggedIn;
  };

  const socialLogin = async (provider: 'google' | 'apple', role?: 'buyer' | 'seller') => {
    const loggedIn = await loginWithProvider(provider, role);
    setUser(loggedIn);
    window.dispatchEvent(new CustomEvent('lumora:user-login', { detail: { userId: loggedIn.id } }));
    return loggedIn;
  };

  const signup = async (payload: {
    name: string;
    phone: string;
    email: string;
    role: 'buyer' | 'seller';
    city: string;
  }) => {
    const created = await signupUser(payload);
    setUser(created);
    window.dispatchEvent(new CustomEvent('lumora:user-login', { detail: { userId: created.id } }));
    return created;
  };

  const verifyEmail = async (code: string) => {
    const verified = await verifyUserEmailCode(code);
    if (verified) setUser(verified);
    return verified;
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

  const logout = () => {
    logoutUser();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        socialLogin,
        signup,
        verifyEmail,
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
