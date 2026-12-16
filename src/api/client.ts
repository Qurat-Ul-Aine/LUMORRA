// REST-ready API client wrapper and endpoint registry.
// Swap simulateNetwork adapters in /src/api/* for fetchJson(`${API_BASE_URL}${ENDPOINTS.products}`)
// when connecting the MERN backend without modifying UI components.

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const API_ENDPOINTS = {
  products: '/products',
  productBySlug: (slug: string) => `/products/${slug}`,
  productReviews: (productId: string) => `/products/${productId}/reviews`,
  productQuestions: (productId: string) => `/products/${productId}/questions`,
  restockAlerts: '/alerts/restock',
  priceDropAlerts: '/alerts/price-drop',
  newsletter: '/marketing/newsletter',
  referrals: '/marketing/referrals',
  couponsValidate: '/coupons/validate',
  sellers: '/sellers',
  sellerBySlug: (slug: string) => `/sellers/${slug}`,
  orders: '/orders',
  orderById: (id: string) => `/orders/${id}`,
  orderCancel: (id: string) => `/orders/${id}/cancel`,
  orderTrackGuest: '/orders/track',
  returns: '/returns',
  authLogin: '/auth/login',
  authSignup: '/auth/signup',
  authSocial: '/auth/oauth',
  authVerifyEmail: '/auth/verify-email',
  authForgotPassword: '/auth/forgot-password',
  authResetPassword: '/auth/reset-password',
  authChangePassword: '/auth/change-password',
  userProfile: '/users/me',
  userAddresses: '/users/me/addresses',
  userPayments: '/users/me/payment-methods',
  userNotifications: '/users/me/notifications',
  userLoyalty: '/users/me/loyalty',
  supportArticles: '/support/articles',
  supportTickets: '/support/tickets',
} as const;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new ApiError(errBody.message || `Request failed (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

export async function simulateNetwork<T>(
  data: T,
  ms?: number,
  options?: { shouldFail?: boolean; errorMessage?: string }
): Promise<T> {
  const delay = typeof ms === 'number' ? ms : 220 + Math.floor(Math.random() * 200);
  if (delay > 0) {
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  if (options?.shouldFail) {
    throw new ApiError(
      options.errorMessage || 'We could not reach the catalog service. Please try again.',
      503
    );
  }
  return data;
}
