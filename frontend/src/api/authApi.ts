import { STORE_CONFIG } from '@/src/config/store';
import {
  LoyaltyEntry,
  LoyaltyTier,
  SavedPaymentMethod,
  ShippingAddress,
  UserNotification,
  UserProfile,
} from '@/src/types';
import { ApiError, postJson, getJson, simulateNetwork } from './client';

const USER_KEY = 'lumora_user_v1';
const ADDRESSES_KEY = 'lumora_addresses_v1';
const PAYMENTS_KEY = 'lumora_payments_v1';
const NOTIFICATIONS_KEY = 'lumora_notifications_v1';
const LOYALTY_HISTORY_KEY = 'lumora_loyalty_history_v1';

const DEFAULT_ADDRESSES: ShippingAddress[] = [
  {
    id: 'addr-1',
    label: 'Home',
    fullName: 'Claire Bennett',
    phone: '+1 (415) 555-0194',
    country: 'United States',
    state: 'CA',
    city: 'San Francisco',
    postalCode: '94107',
    fullAddress: '480 Rhode Island St, Apt 4B',
    isDefault: true,
  },
  {
    id: 'addr-2',
    label: 'Studio',
    fullName: 'Claire Bennett',
    phone: '+44 20 7946 0921',
    country: 'United Kingdom',
    state: 'London',
    city: 'London',
    postalCode: 'E2 7DP',
    fullAddress: '24 Redchurch St, Shoreditch',
    isDefault: false,
  },
];

const DEFAULT_PAYMENTS: SavedPaymentMethod[] = [
  {
    id: 'pm-1',
    brand: 'Visa',
    last4: '4829',
    expiry: '08/28',
    holderName: 'Claire Bennett',
    isDefault: true,
  },
  {
    id: 'pm-2',
    brand: 'Mastercard',
    last4: '9104',
    expiry: '11/27',
    holderName: 'Claire Bennett',
    isDefault: false,
  },
];

const DEFAULT_NOTIFICATIONS: UserNotification[] = [
  {
    id: 'notif-1',
    title: 'Order #LUM-2026-8412 Out for Delivery',
    message: 'Your Luxe Handbag parcel is scheduled to arrive today by 6:00 PM via DHL Express.',
    date: '2 hours ago',
    read: false,
    category: 'order',
  },
  {
    id: 'notif-2',
    title: 'Spring Sale Preview — Up to 40% Off',
    message: 'Early member access is open across curated handbags, linen apparel, and botanical skincare.',
    date: 'Yesterday',
    read: false,
    category: 'offer',
  },
  {
    id: 'notif-3',
    title: 'Price Drop on Saved Item',
    message: 'Minimal Sneakers from your wishlist is now included in the seasonal edit at $79.00.',
    date: '3 days ago',
    read: true,
    category: 'wishlist',
  },
];

const DEFAULT_LOYALTY_HISTORY: LoyaltyEntry[] = [
  {
    id: 'loy-1',
    date: '2026-12-03',
    description: 'Order #LUM-2026-8412 (Luxe Handbag)',
    points: 258,
    type: 'earn',
  },
  {
    id: 'loy-2',
    date: '2026-11-26',
    description: 'Verified review on Minimal Sneakers',
    points: 50,
    type: 'earn',
  },
  {
    id: 'loy-3',
    date: '2026-11-24',
    description: 'Order #LUM-2026-7904 (Minimal Sneakers)',
    points: 158,
    type: 'earn',
  },
  {
    id: 'loy-4',
    date: '2026-11-12',
    description: 'Lumora Circle Welcome Bonus',
    points: 100,
    type: 'earn',
  },
];

export function computeLoyaltyTier(points: number): LoyaltyTier {
  if (points >= STORE_CONFIG.loyalty.tiers[2].minPoints) return 'gold';
  if (points >= STORE_CONFIG.loyalty.tiers[1].minPoints) return 'silver';
  return 'bronze';
}

export function getStoredUser(): UserProfile | null {
  return null;
}

export function adaptBackendUser(user: {
  id: string;
  name: string;
  email: string;
  role: UserProfile['role'];
  phone?: string;
}): UserProfile {
  return {
    id: String(user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    ...(user.phone ? { phone: user.phone } : {}),
  };
}

export async function restoreCustomerSession(): Promise<UserProfile | null> {
  try {
    const response = await getJson<{ user: {
      _id?: string;
      id?: string;
      name: string;
      email: string;
      role: UserProfile['role'];
      phone?: string;
    } }>('/auth/me');

    if (response.user.role !== 'customer') return null;
    return adaptBackendUser({
      id: response.user.id || response.user._id || '',
      name: response.user.name,
      email: response.user.email,
      role: response.user.role,
      phone: response.user.phone,
    });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  }
}

let csrfToken: string | null = null;
let csrfTokenExpiresAt = 0;
let csrfTokenRequest: Promise<string> | null = null;

export async function ensureCsrfToken(): Promise<string> {
  if (csrfToken && Date.now() < csrfTokenExpiresAt) return csrfToken;
  if (!csrfTokenRequest) {
    csrfTokenRequest = getJson<{ csrfToken: string; expiresAt: number }>('/auth/csrf')
      .then((response) => {
        if (!response.csrfToken || !Number.isFinite(response.expiresAt) || response.expiresAt <= Date.now()) {
          throw new ApiError('Unable to obtain a valid security token.', 502);
        }
        csrfToken = response.csrfToken;
        csrfTokenExpiresAt = response.expiresAt;
        return csrfToken;
      })
      .finally(() => {
        csrfTokenRequest = null;
      });
  }
  return csrfTokenRequest;
}

export function clearCsrfToken(): void {
  csrfToken = null;
  csrfTokenExpiresAt = 0;
}

function saveUserToStorage(user: UserProfile, rememberMe = true) {
  void user;
  void rememberMe;
}


export async function loginUser(payload: {
  identifier: string;
  password?: string;
  role?: 'buyer' | 'seller';
  rememberMe?: boolean;
}): Promise<UserProfile> {
  const email = payload.identifier.trim();
  const response = await postJson<{
    user: { id: string; name: string; email: string; role: UserProfile['role']; phone?: string };
  }>('/auth/login', { email, password: payload.password || '' }, {
    headers: { 'X-CSRF-Token': await ensureCsrfToken() },
  });

  if (response.user.role !== 'customer') {
    try {
      await postJson('/auth/logout', undefined, {
        headers: { 'X-CSRF-Token': await ensureCsrfToken() },
      });
    } finally {
      clearCsrfToken();
    }
    throw new ApiError('Staff accounts must use the staff admin sign-in.', 403);
  }

  return adaptBackendUser(response.user);
}

export async function loginWithProvider(
  provider: 'google' | 'apple'
): Promise<UserProfile> {
  void provider;
  throw new ApiError('Social sign-in is not available yet.', 501);
}

export async function signupUser(payload: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<UserProfile> {
  const response = await postJson<{
    user: { id: string; name: string; email: string; role: UserProfile['role']; phone?: string };
  }>('/auth/signup', {
    name: payload.name,
    email: payload.email,
    password: payload.password,
    ...(payload.phone ? { phone: payload.phone } : {}),
  }, {
    headers: { 'X-CSRF-Token': await ensureCsrfToken() },
  });
  return adaptBackendUser(response.user);
}

export async function verifyUserEmailCode(code: string): Promise<UserProfile | null> {
  void code;
  throw new ApiError('Email verification is not available yet.', 501);
}

export async function requestPasswordReset(email: string): Promise<never> {
  void email;
  throw new ApiError('Password reset is not available yet.', 501);
}

export async function resetPasswordWithCode(payload: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  void payload;
  throw new ApiError('Password reset is not available yet.', 501);
}

export async function changeAccountPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  return postJson('/auth/change-password', payload, {
    headers: { 'X-CSRF-Token': await ensureCsrfToken() },
  });
}

export async function updateProfile(user: UserProfile): Promise<UserProfile> {
  const pts = user.loyaltyPoints ?? 566;
  const next: UserProfile = { ...user, loyaltyTier: computeLoyaltyTier(pts) };
  const useLocal = Boolean(localStorage.getItem(USER_KEY));
  saveUserToStorage(next, useLocal || !sessionStorage.getItem(USER_KEY));
  return simulateNetwork(next, 120);
}

export async function logoutUser(): Promise<void> {
  try {
    await postJson('/auth/logout', undefined, {
      headers: { 'X-CSRF-Token': await ensureCsrfToken() },
    });
  } finally {
    clearCsrfToken();
  }
}

export async function deleteAccount(): Promise<void> {
  throw new ApiError('Account deletion is not available yet.', 501);
}

export async function getSavedAddresses(): Promise<ShippingAddress[]> {
  try {
    const raw = localStorage.getItem(ADDRESSES_KEY);
    if (!raw) {
      localStorage.setItem(ADDRESSES_KEY, JSON.stringify(DEFAULT_ADDRESSES));
      return simulateNetwork(DEFAULT_ADDRESSES, 60);
    }
    return simulateNetwork(JSON.parse(raw), 60);
  } catch {
    return DEFAULT_ADDRESSES;
  }
}

export async function saveAddress(addr: ShippingAddress): Promise<ShippingAddress[]> {
  const current = await getSavedAddresses();
  const withId: ShippingAddress = {
    ...addr,
    id: addr.id || `addr-${Date.now()}`,
  };
  let next = current.some((a) => a.id === withId.id)
    ? current.map((a) => (a.id === withId.id ? withId : a))
    : [withId, ...current];

  if (withId.isDefault) {
    next = next.map((a) => ({ ...a, isDefault: a.id === withId.id }));
  }
  localStorage.setItem(ADDRESSES_KEY, JSON.stringify(next));
  return simulateNetwork(next, 80);
}

export async function setDefaultAddress(id: string): Promise<ShippingAddress[]> {
  const current = await getSavedAddresses();
  const next = current.map((a) => ({ ...a, isDefault: a.id === id }));
  localStorage.setItem(ADDRESSES_KEY, JSON.stringify(next));
  return simulateNetwork(next, 60);
}

export async function deleteAddress(id: string): Promise<ShippingAddress[]> {
  const current = await getSavedAddresses();
  const next = current.filter((a) => a.id !== id);
  localStorage.setItem(ADDRESSES_KEY, JSON.stringify(next));
  return simulateNetwork(next, 60);
}

export async function getSavedPaymentMethods(): Promise<SavedPaymentMethod[]> {
  try {
    const raw = localStorage.getItem(PAYMENTS_KEY);
    if (!raw) {
      localStorage.setItem(PAYMENTS_KEY, JSON.stringify(DEFAULT_PAYMENTS));
      return simulateNetwork(DEFAULT_PAYMENTS, 60);
    }
    return simulateNetwork(JSON.parse(raw), 60);
  } catch {
    return DEFAULT_PAYMENTS;
  }
}

export async function savePaymentMethod(
  pm: Omit<SavedPaymentMethod, 'id'>
): Promise<SavedPaymentMethod[]> {
  const current = await getSavedPaymentMethods();
  const nextItem: SavedPaymentMethod = { ...pm, id: `pm-${Date.now()}` };
  let next = [nextItem, ...current];
  if (nextItem.isDefault) {
    next = next.map((p) => ({ ...p, isDefault: p.id === nextItem.id }));
  }
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify(next));
  return simulateNetwork(next, 80);
}

export async function setDefaultPaymentMethod(id: string): Promise<SavedPaymentMethod[]> {
  const current = await getSavedPaymentMethods();
  const next = current.map((p) => ({ ...p, isDefault: p.id === id }));
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify(next));
  return simulateNetwork(next, 60);
}

export async function deletePaymentMethod(id: string): Promise<SavedPaymentMethod[]> {
  const current = await getSavedPaymentMethods();
  const next = current.filter((p) => p.id !== id);
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify(next));
  return simulateNetwork(next, 60);
}

export async function getNotifications(): Promise<UserNotification[]> {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_KEY);
    if (!raw) {
      localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(DEFAULT_NOTIFICATIONS));
      return simulateNetwork(DEFAULT_NOTIFICATIONS, 50);
    }
    return simulateNetwork(JSON.parse(raw), 50);
  } catch {
    return DEFAULT_NOTIFICATIONS;
  }
}

export async function markAllNotificationsRead(): Promise<UserNotification[]> {
  const current = await getNotifications();
  const next = current.map((n) => ({ ...n, read: true }));
  localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
  return simulateNetwork(next, 50);
}

export async function getLoyaltyHistory(): Promise<LoyaltyEntry[]> {
  try {
    const raw = localStorage.getItem(LOYALTY_HISTORY_KEY);
    if (!raw) {
      localStorage.setItem(LOYALTY_HISTORY_KEY, JSON.stringify(DEFAULT_LOYALTY_HISTORY));
      return simulateNetwork(DEFAULT_LOYALTY_HISTORY, 60);
    }
    return simulateNetwork(JSON.parse(raw), 60);
  } catch {
    return DEFAULT_LOYALTY_HISTORY;
  }
}

export async function redeemLoyaltyReward(): Promise<{
  pointsRemaining: number;
  couponCode: string;
  history: LoyaltyEntry[];
}> {
  const cost = STORE_CONFIG.loyalty.redeemUnitPoints;
  const user = getStoredUser();
  const currentPoints = user?.loyaltyPoints ?? 566;
  if (currentPoints < cost) {
    throw new ApiError(
      `Need at least ${cost} points to redeem a $${STORE_CONFIG.loyalty.redeemUnitCredit} reward.`,
      400
    );
  }
  const nextPoints = currentPoints - cost;
  if (user) {
    await updateProfile({
      ...user,
      loyaltyPoints: nextPoints,
      loyaltyTier: computeLoyaltyTier(nextPoints),
    });
  }
  const history = await getLoyaltyHistory();
  const entry: LoyaltyEntry = {
    id: `loy-${Date.now()}`,
    date: new Date().toISOString().split('T')[0],
    description: `Redeemed $${STORE_CONFIG.loyalty.redeemUnitCredit} Circle Reward (Code SAVE10)`,
    points: -cost,
    type: 'redeem',
  };
  const nextHistory = [entry, ...history];
  try {
    localStorage.setItem(LOYALTY_HISTORY_KEY, JSON.stringify(nextHistory));
  } catch {
    // ignore
  }
  return simulateNetwork(
    {
      pointsRemaining: nextPoints,
      couponCode: 'SAVE10',
      history: nextHistory,
    },
    180
  );
}
