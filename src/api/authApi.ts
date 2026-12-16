import { STORE_CONFIG } from '@/src/config/store';
import {
  LoyaltyEntry,
  LoyaltyTier,
  SavedPaymentMethod,
  ShippingAddress,
  UserNotification,
  UserProfile,
} from '@/src/types';
import { ApiError, simulateNetwork } from './client';

const USER_KEY = 'lumora_user_v1';
const ADDRESSES_KEY = 'lumora_addresses_v1';
const PAYMENTS_KEY = 'lumora_payments_v1';
const NOTIFICATIONS_KEY = 'lumora_notifications_v1';
const LOYALTY_HISTORY_KEY = 'lumora_loyalty_history_v1';
const LOGIN_RATE_KEY = 'lumora_login_attempts_v1';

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
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    const pts = parsed.loyaltyPoints ?? 566;
    return {
      birthday: '1994-05-14',
      emailVerified: true,
      language: 'en',
      currency: 'USD',
      loyaltyPoints: pts,
      loyaltyTier: computeLoyaltyTier(pts),
      referralCode: 'CLAIRE10',
      notificationPrefs: {
        orderUpdates: true,
        restockAndPriceDrops: true,
        seasonalEdits: false,
      },
      ...parsed,
    };
  } catch {
    return null;
  }
}

function saveUserToStorage(user: UserProfile, rememberMe = true) {
  try {
    if (rememberMe) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      sessionStorage.removeItem(USER_KEY);
    } else {
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      localStorage.removeItem(USER_KEY);
    }
  } catch {
    // ignore
  }
}

interface RateLimitState {
  failures: number;
  lockedUntil: number;
}

export function getLoginRateLimit(): { remainingAttempts: number; lockedSeconds: number } {
  try {
    const raw = localStorage.getItem(LOGIN_RATE_KEY);
    if (!raw) return { remainingAttempts: 5, lockedSeconds: 0 };
    const state: RateLimitState = JSON.parse(raw);
    const now = Date.now();
    if (state.lockedUntil > now) {
      return {
        remainingAttempts: 0,
        lockedSeconds: Math.ceil((state.lockedUntil - now) / 1000),
      };
    }
    if (state.lockedUntil && state.lockedUntil <= now) {
      localStorage.removeItem(LOGIN_RATE_KEY);
      return { remainingAttempts: 5, lockedSeconds: 0 };
    }
    return {
      remainingAttempts: Math.max(0, 5 - state.failures),
      lockedSeconds: 0,
    };
  } catch {
    return { remainingAttempts: 5, lockedSeconds: 0 };
  }
}

function recordFailedLogin(): { failures: number; lockedSeconds: number } {
  try {
    const raw = localStorage.getItem(LOGIN_RATE_KEY);
    const prev: RateLimitState = raw ? JSON.parse(raw) : { failures: 0, lockedUntil: 0 };
    const nextFailures = prev.failures + 1;
    const lockedUntil = nextFailures >= 5 ? Date.now() + 60 * 1000 : 0;
    localStorage.setItem(
      LOGIN_RATE_KEY,
      JSON.stringify({ failures: nextFailures, lockedUntil })
    );
    return {
      failures: nextFailures,
      lockedSeconds: lockedUntil ? 60 : 0,
    };
  } catch {
    return { failures: 1, lockedSeconds: 0 };
  }
}

export function resetLoginRateLimit(): void {
  try {
    localStorage.removeItem(LOGIN_RATE_KEY);
  } catch {
    // ignore
  }
}

export async function loginUser(payload: {
  identifier: string;
  password?: string;
  role?: 'buyer' | 'seller';
  rememberMe?: boolean;
}): Promise<UserProfile> {
  const rate = getLoginRateLimit();
  if (rate.lockedSeconds > 0) {
    throw new ApiError(
      `Too many failed sign-in attempts. Please wait ${rate.lockedSeconds} seconds or reset your password.`,
      429
    );
  }

  // Trigger mock invalid-password failure if user explicitly types wrongpass or < 6 chars
  if (
    payload.password !== undefined &&
    (payload.password.trim() === 'wrongpass' || payload.password.length < 6)
  ) {
    const updated = recordFailedLogin();
    await simulateNetwork(null, 150);
    if (updated.lockedSeconds > 0) {
      throw new ApiError(
        `Too many failed sign-in attempts (5/5). Account sign-in paused for ${updated.lockedSeconds} seconds.`,
        429
      );
    }
    throw new ApiError(
      `Incorrect password. ${5 - updated.failures} attempt(s) remaining before a temporary lock.`,
      401
    );
  }

  resetLoginRateLimit();

  const isPhone = /^[+\d\s()-]+$/.test(payload.identifier.trim());
  const user: UserProfile = {
    id: 'usr-101',
    name: 'Claire Bennett',
    phone: isPhone ? payload.identifier.trim() : '+1 (415) 555-0194',
    email: isPhone ? 'claire.bennett@example.com' : payload.identifier.trim(),
    role: payload.role || 'buyer',
    city: 'San Francisco',
    birthday: '1994-05-14',
    emailVerified: true,
    language: 'en',
    currency: 'USD',
    loyaltyPoints: 566,
    loyaltyTier: computeLoyaltyTier(566),
    referralCode: 'CLAIRE10',
    notificationPrefs: {
      orderUpdates: true,
      restockAndPriceDrops: true,
      seasonalEdits: false,
    },
  };
  saveUserToStorage(user, payload.rememberMe !== false);
  return simulateNetwork(user, 180);
}

export async function loginWithProvider(
  provider: 'google' | 'apple',
  role: 'buyer' | 'seller' = 'buyer'
): Promise<UserProfile> {
  resetLoginRateLimit();
  const user: UserProfile = {
    id: `usr-${provider}-101`,
    name: 'Claire Bennett',
    phone: '+1 (415) 555-0194',
    email: provider === 'apple' ? 'claire.bennett@icloud.com' : 'claire.bennett@gmail.com',
    role,
    city: 'San Francisco',
    birthday: '1994-05-14',
    emailVerified: true,
    language: 'en',
    currency: 'USD',
    loyaltyPoints: 566,
    loyaltyTier: computeLoyaltyTier(566),
    referralCode: 'CLAIRE10',
    notificationPrefs: {
      orderUpdates: true,
      restockAndPriceDrops: true,
      seasonalEdits: true,
    },
  };
  saveUserToStorage(user, true);
  return simulateNetwork(user, 220);
}

export async function signupUser(payload: {
  name: string;
  phone: string;
  email: string;
  role: 'buyer' | 'seller';
  city: string;
}): Promise<UserProfile> {
  const firstToken = payload.name.trim().split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '') || 'FRIEND';
  const user: UserProfile = {
    id: `usr-${Date.now()}`,
    ...payload,
    emailVerified: false,
    language: 'en',
    currency: 'USD',
    loyaltyPoints: STORE_CONFIG.loyalty.signupBonus,
    loyaltyTier: 'bronze',
    referralCode: `${firstToken}10`,
    notificationPrefs: {
      orderUpdates: true,
      restockAndPriceDrops: true,
      seasonalEdits: false,
    },
  };
  saveUserToStorage(user, true);
  return simulateNetwork(user, 180);
}

export async function verifyUserEmailCode(code: string): Promise<UserProfile | null> {
  const current = getStoredUser();
  if (!current) return null;
  if (code.trim().length < 4) {
    throw new ApiError('Enter the 6-digit verification code sent to your inbox.', 400);
  }
  const verified: UserProfile = { ...current, emailVerified: true };
  saveUserToStorage(verified, true);
  return simulateNetwork(verified, 180);
}

export async function requestPasswordReset(email: string): Promise<{ ok: true; demoCode: string }> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new ApiError('Enter a valid email address.', 400);
  }
  return simulateNetwork({ ok: true as const, demoCode: '482910' }, 220);
}

export async function resetPasswordWithCode(payload: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  if (payload.code.trim().length < 6) {
    throw new ApiError('Enter the 6-digit reset code from your email (demo: 482910).', 400);
  }
  if (payload.newPassword.length < 8) {
    throw new ApiError('Password must be at least 8 characters.', 400);
  }
  resetLoginRateLimit();
  return simulateNetwork({ ok: true as const }, 200);
}

export async function changeAccountPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  if (!payload.currentPassword || payload.currentPassword.length < 6) {
    throw new ApiError('Enter your current password.', 400);
  }
  if (payload.newPassword.length < 8) {
    throw new ApiError('New password must be at least 8 characters.', 400);
  }
  return simulateNetwork({ ok: true as const }, 180);
}

export async function updateProfile(user: UserProfile): Promise<UserProfile> {
  const pts = user.loyaltyPoints ?? 566;
  const next: UserProfile = { ...user, loyaltyTier: computeLoyaltyTier(pts) };
  const useLocal = Boolean(localStorage.getItem(USER_KEY));
  saveUserToStorage(next, useLocal || !sessionStorage.getItem(USER_KEY));
  return simulateNetwork(next, 120);
}

export function logoutUser(): void {
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export async function deleteAccount(): Promise<void> {
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(USER_KEY);
  localStorage.removeItem(ADDRESSES_KEY);
  localStorage.removeItem(PAYMENTS_KEY);
  localStorage.removeItem(NOTIFICATIONS_KEY);
  localStorage.removeItem(LOYALTY_HISTORY_KEY);
  return simulateNetwork(undefined, 180);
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
