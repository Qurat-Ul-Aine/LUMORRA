import { getProductImages, isLegacyPlaceholderImage } from '@/src/data/images';
import { PRODUCTS } from '@/src/data/products';
import {
  CartItem,
  Order,
  OrderTimelineStatus,
  PaymentMethod,
  ReturnRequest,
  ShippingAddress,
} from '@/src/types';
import { AdminOrder } from '@/src/types/admin';
import { ApiError, simulateNetwork } from './client';
import {
  SHARED_STORAGE_KEYS,
  emitStoreUpdated,
  getLiveFullSettings,
  getLiveStorefrontProducts,
  readSharedJson,
  syncStorefrontOrderToAdmin,
  syncStorefrontReturnToAdmin,
  writeSharedJson,
} from './sharedStore';

const ORDERS_KEY = 'lumora_orders_v1';
const RETURNS_KEY = 'lumora_returns_v1';

const SEED_ORDERS: Order[] = [
  {
    id: 'LUM-2026-8490',
    createdAt: '2026-12-08T14:10:00Z',
    items: [
      {
        id: 'prod-2-M-Sage',
        product: PRODUCTS[1] || PRODUCTS[0],
        size: 'M',
        color: (PRODUCTS[1] || PRODUCTS[0]).colors[0],
        quantity: 1,
      },
    ],
    subtotal: 69,
    discount: 0,
    tax: 5.52,
    shippingFee: 0,
    total: 74.52,
    paymentMethod: 'card',
    shippingAddress: {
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
    status: 'confirmed',
    courier: 'DHL Tracked Standard',
    trackingNumber: 'DHL-Pending',
    estimatedDelivery: 'Estimated Dec 11 – Dec 13',
    email: 'claire.bennett@example.com',
  },
  {
    id: 'LUM-2026-8412',
    createdAt: '2026-12-03T11:20:00Z',
    items: [
      {
        id: 'prod-1-One Size-Warm Cream',
        product: PRODUCTS[0],
        size: 'One Size',
        color: PRODUCTS[0].colors[0],
        quantity: 1,
      },
    ],
    subtotal: 129,
    discount: 0,
    tax: 10.32,
    shippingFee: 0,
    total: 139.32,
    paymentMethod: 'card',
    shippingAddress: {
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
    status: 'out-for-delivery',
    courier: 'DHL Express',
    trackingNumber: 'DHL-884920194',
    estimatedDelivery: 'Today by 6:00 PM',
    email: 'claire.bennett@example.com',
  },
  {
    id: 'LUM-2026-7904',
    createdAt: '2026-11-24T15:45:00Z',
    items: [
      {
        id: 'prod-3-40-Chalk White',
        product: PRODUCTS[2],
        size: '40',
        color: PRODUCTS[2].colors[0],
        quantity: 1,
      },
    ],
    subtotal: 79,
    discount: 0,
    tax: 6.32,
    shippingFee: 0,
    total: 85.32,
    paymentMethod: 'apple-pay',
    shippingAddress: {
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
    status: 'delivered',
    courier: 'UPS Priority',
    trackingNumber: '1Z999AA101234',
    estimatedDelivery: 'Delivered on Nov 27, 2026',
    email: 'claire.bennett@example.com',
  },
];

const SEED_RETURNS: ReturnRequest[] = [
  {
    id: 'RET-4092',
    orderId: 'LUM-2026-7904',
    productTitle: 'Minimal Sneakers',
    items: ['Minimal Sneakers (Size 40)'],
    reason: 'Wrong size / fit mismatch',
    details: 'Requested an exchange from EU 40 to EU 41 within the 30-day return window.',
    resolution: 'exchange',
    refundMethod: 'original',
    returnLabelCode: 'RMA-4092-UPS',
    estimatedRefund: 79,
    photos: [],
    status: 'pickup-scheduled',
    createdAt: '2026-11-29',
  },
];

function sanitizeOrder(order: Order): Order {
  return {
    ...order,
    items: (order.items || []).map((item) => {
      const hasLegacy =
        !item.product?.images?.length ||
        item.product.images.some((img) => isLegacyPlaceholderImage(img.url));
      if (!hasLegacy) return item;
      return {
        ...item,
        product: {
          ...item.product,
          images: getProductImages(item.product.id, item.product.title),
        },
      };
    }),
  };
}

function readOrders(): Order[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(SEED_ORDERS));
      return SEED_ORDERS;
    }
    const parsed = JSON.parse(raw) as Order[];
    return parsed.map(sanitizeOrder);
  } catch {
    return SEED_ORDERS;
  }
}

function writeOrders(orders: Order[]) {
  try {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  } catch {
    // ignore
  }
}

export async function getMyOrders(): Promise<Order[]> {
  return simulateNetwork(readOrders(), 100);
}

export async function getOrderById(orderId: string): Promise<Order | null> {
  const orders = readOrders();
  const normalized = orderId.trim().toUpperCase();
  const found =
    orders.find(
      (o) =>
        o.id.toUpperCase() === normalized || o.trackingNumber.toUpperCase() === normalized
    ) || null;
  return simulateNetwork(found, 100);
}

export async function lookupGuestOrder(
  orderNumber: string,
  email: string
): Promise<Order | null> {
  const orders = readOrders();
  const normalizedId = orderNumber.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();
  const found =
    orders.find(
      (o) =>
        (o.id.toUpperCase() === normalizedId || o.trackingNumber.toUpperCase() === normalizedId) &&
        (!o.email || o.email.toLowerCase() === normalizedEmail)
    ) || null;
  return simulateNetwork(found, 160);
}

export function isOrderCancelable(order: Order): boolean {
  return order.status === 'placed' || order.status === 'confirmed';
}

export async function cancelOrder(orderId: string): Promise<Order> {
  const orders = readOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) {
    throw new ApiError('Order not found.', 404);
  }
  if (!isOrderCancelable(target)) {
    throw new ApiError('This order has already entered dispatch and can no longer be cancelled.', 400);
  }
  const updated: Order = {
    ...target,
    status: 'cancelled',
    cancelledAt: new Date().toISOString(),
    estimatedDelivery: 'Cancelled — refund issued to original payment method',
  };
  writeOrders(orders.map((o) => (o.id === orderId ? updated : o)));

  const adminOrders = readSharedJson<AdminOrder[]>(SHARED_STORAGE_KEYS.ORDERS_ADMIN);
  if (adminOrders && adminOrders.some((ao) => ao.id === orderId)) {
    const nextAdmin = adminOrders.map((ao) =>
      ao.id === orderId
        ? {
            ...ao,
            status: 'Cancelled' as const,
            timeline: [
              {
                id: `ev-${Date.now()}`,
                title: 'Cancelled by customer',
                detail: 'Storefront order cancellation before dispatch',
                actor: ao.customerName,
                createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                type: 'system' as const,
              },
              ...ao.timeline,
            ],
          }
        : ao
    );
    writeSharedJson(SHARED_STORAGE_KEYS.ORDERS_ADMIN, nextAdmin, 'orders');
  } else {
    emitStoreUpdated('orders');
  }

  return simulateNetwork(updated, 180);
}

export class CheckoutOrderError extends Error {
  code: 'payment_declined' | 'out_of_stock' | 'network_error';
  outOfStockItemId?: string;

  constructor(
    message: string,
    code: 'payment_declined' | 'out_of_stock' | 'network_error',
    outOfStockItemId?: string
  ) {
    super(message);
    this.code = code;
    this.outOfStockItemId = outOfStockItemId;
  }
}

export interface CreateOrderPayload {
  items: CartItem[];
  subtotal: number;
  discount: number;
  tax?: number;
  shippingFee: number;
  giftWrap?: boolean;
  giftWrapFee?: number;
  giftCardApplied?: number;
  orderNote?: string;
  total: number;
  couponCode?: string;
  paymentMethod: PaymentMethod;
  shippingAddress: ShippingAddress;
  billingSameAsShipping?: boolean;
  billingAddress?: ShippingAddress;
  deliveryMethod?: 'standard' | 'express' | 'pickup';
  email?: string;
  courier?: string;
  estimatedDelivery?: string;
  simulateFailure?: 'payment_declined' | 'out_of_stock' | 'network_error';
}

export async function createOrder(payload: CreateOrderPayload): Promise<Order> {
  const liveCatalog = getLiveStorefrontProducts();
  for (const item of payload.items) {
    if (item.product.id.startsWith('gift-card')) continue;
    const live = liveCatalog.find((p) => p.id === item.product.id);
    if (live && live.stock <= 0) {
      throw new CheckoutOrderError(
        `${item.product.title} sold out while you were completing checkout.`,
        'out_of_stock',
        item.id
      );
    }
  }

  if (payload.simulateFailure === 'out_of_stock' && payload.items[0]) {
    throw new CheckoutOrderError(
      `${payload.items[0].product.title} (${payload.items[0].size}) just sold out in our warehouse.`,
      'out_of_stock',
      payload.items[0].id
    );
  }
  if (payload.simulateFailure === 'payment_declined') {
    throw new CheckoutOrderError(
      'Your card issuer declined the authorization. Please verify your card details or pick another payment method.',
      'payment_declined'
    );
  }
  if (payload.simulateFailure === 'network_error') {
    throw new CheckoutOrderError(
      'Connection timed out before your payment could be confirmed. You have not been charged.',
      'network_error'
    );
  }

  const randomCode = String(Math.floor(1000 + Math.random() * 9000));
  const fullSettings = getLiveFullSettings();
  const idFormat = fullSettings.orderIdFormat || 'LUM-{YYYY}-{NNNN}';
  const formattedOrderId = idFormat
    .replace('{YYYY}', String(new Date().getFullYear()))
    .replace('{NNNN}', randomCode);
  const status: OrderTimelineStatus = payload.paymentMethod === 'cod' ? 'placed' : 'confirmed';

  const newOrder: Order = {
    id: formattedOrderId,
    createdAt: new Date().toISOString(),
    items: payload.items,
    subtotal: payload.subtotal,
    discount: payload.discount,
    tax: payload.tax,
    shippingFee: payload.shippingFee,
    giftWrap: payload.giftWrap,
    giftWrapFee: payload.giftWrapFee,
    giftCardApplied: payload.giftCardApplied,
    orderNote: payload.orderNote,
    total: payload.total,
    couponCode: payload.couponCode,
    paymentMethod: payload.paymentMethod,
    shippingAddress: payload.shippingAddress,
    billingSameAsShipping: payload.billingSameAsShipping,
    billingAddress: payload.billingAddress,
    deliveryMethod: payload.deliveryMethod,
    status,
    courier: payload.courier || 'DHL Express',
    trackingNumber: `DHL-${Math.floor(100000000 + Math.random() * 899999999)}`,
    estimatedDelivery: payload.estimatedDelivery || '2–4 Business Days',
    email: payload.email,
  };

  const existing = readOrders();
  writeOrders([newOrder, ...existing]);
  syncStorefrontOrderToAdmin(newOrder);
  return simulateNetwork(newOrder, 420);
}

function readReturns(): ReturnRequest[] {
  try {
    const raw = localStorage.getItem(RETURNS_KEY);
    if (!raw) {
      localStorage.setItem(RETURNS_KEY, JSON.stringify(SEED_RETURNS));
      return SEED_RETURNS;
    }
    return JSON.parse(raw);
  } catch {
    return SEED_RETURNS;
  }
}

export async function getReturnRequests(): Promise<ReturnRequest[]> {
  return simulateNetwork(readReturns(), 80);
}

export async function submitReturnRequest(
  payload: Omit<ReturnRequest, 'id' | 'status' | 'createdAt' | 'returnLabelCode'>
): Promise<ReturnRequest> {
  const num = Math.floor(1000 + Math.random() * 9000);
  const newReq: ReturnRequest = {
    ...payload,
    id: `RET-${num}`,
    returnLabelCode: `RMA-${num}-DHL`,
    status: 'submitted',
    createdAt: new Date().toISOString().split('T')[0],
  };
  const existing = readReturns();
  try {
    localStorage.setItem(RETURNS_KEY, JSON.stringify([newReq, ...existing]));
  } catch {
    // ignore
  }
  const matchedOrder = readOrders().find((o) => o.id === payload.orderId) || null;
  syncStorefrontReturnToAdmin(newReq, matchedOrder);
  return simulateNetwork(newReq, 160);
}
