// API base includes the backend's /api prefix (e.g. http://localhost:5000/api).
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export const API_ENDPOINTS = {
  products: '/products',
  productSuggestions: '/products/suggest',
  productBySlug: (slug: string) => `/products/${slug}`,
  categories: '/categories',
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
  errors?: ApiFieldError[];
  details?: unknown;

  constructor(
    message: string,
    status = 500,
    options?: { errors?: ApiFieldError[]; details?: unknown }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = options?.errors;
    this.details = options?.details;
  }
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export function resolveApiUrl(path: string): string {
  const normalizedPath = path.replace(/^\/+/, '');
  const pathWithoutDuplicatePrefix =
    /\/api$/i.test(API_BASE_URL) && /^api(?:\/|$)/i.test(normalizedPath)
      ? normalizedPath.slice(3).replace(/^\/+/, '')
      : normalizedPath;
  return `${API_BASE_URL}/${pathWithoutDuplicatePrefix}`;
}

function isFormData(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

function fallbackErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Please log in to continue.';
    case 403:
      return "You don't have permission to do that.";
    case 404:
      return 'The requested resource could not be found.';
    case 409:
      return 'The request conflicts with the current resource state.';
    case 422:
      return 'Please check the submitted information.';
    default:
      return status >= 500 ? 'The server could not complete the request.' : `Request failed (${status}).`;
  }
}

async function readErrorBody(response: Response): Promise<{
  message?: string;
  errors?: ApiFieldError[];
  details?: unknown;
}> {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      return await response.json();
    } catch {
      return {};
    }
  }

  try {
    const text = await response.text();
    return text ? { message: text } : {};
  } catch {
    return {};
  }
}

export async function fetchJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (isFormData(init.body)) {
    headers.delete('Content-Type');
  }

  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), 20000);
  let response: Response;
  try {
    response = await fetch(resolveApiUrl(path), {
      ...init,
      headers,
      credentials: init.credentials ?? 'include',
      signal: init.signal ?? timeoutController.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The request timed out. Please try again.', 504);
    }
    throw new ApiError(
      'Unable to reach the API. Check your connection and try again.',
      502
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const body = await readErrorBody(response);
    throw new ApiError(body.message || fallbackErrorMessage(response.status), response.status, {
      errors: body.errors,
      details: body.details,
    });
  }

  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await response.text();
    return (text ? (text as T) : (undefined as T));
  }

  return response.json() as Promise<T>;
}

function jsonRequest<T>(
  path: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown,
  init: Omit<RequestInit, 'method' | 'body'> = {}
): Promise<T> {
  if (body === undefined) return fetchJson<T>(path, { ...init, method });
  if (isFormData(body)) {
    return fetchJson<T>(path, { ...init, method, body });
  }

  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  return fetchJson<T>(path, {
    ...init,
    method,
    headers,
    body: JSON.stringify(body),
  });
}

export function getJson<T>(path: string, init: Omit<RequestInit, 'method' | 'body'> = {}): Promise<T> {
  return fetchJson<T>(path, { ...init, method: 'GET' });
}

export function postJson<T>(
  path: string,
  body?: unknown,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T> {
  return jsonRequest<T>(path, 'POST', body, init);
}

export function putJson<T>(
  path: string,
  body?: unknown,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T> {
  return jsonRequest<T>(path, 'PUT', body, init);
}

export function patchJson<T>(
  path: string,
  body?: unknown,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T> {
  return jsonRequest<T>(path, 'PATCH', body, init);
}

export function deleteJson<T>(
  path: string,
  body?: unknown,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T> {
  return jsonRequest<T>(path, 'DELETE', body, init);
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
