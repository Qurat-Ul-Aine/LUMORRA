import { getMyOrders, getReturnRequests } from '@/src/api/ordersApi';
import {
  SHARED_STORAGE_KEYS,
  emitStoreUpdated,
  recordAuditLog,
  syncAdminOrderToStorefront,
  syncAdminReturnToStorefront,
} from '@/src/api/sharedStore';
import { getProductImages, isLegacyPlaceholderImage } from '@/src/data/images';
import { PRODUCTS } from '@/src/data/products';
import { Order, ReturnRequest, ShippingAddress } from '@/src/types';
import {
  AbandonedCheckout,
  AdminFulfillmentStatus,
  AdminOrder,
  AdminOrderLineItem,
  AdminOrderStatus,
  AdminPaymentStatus,
  AdminReturnRecord,
} from '@/src/types/admin';
import { readAdminStorage, simulateAdminNetwork, writeAdminStorage } from './storage';

const ADMIN_ORDERS_KEY = SHARED_STORAGE_KEYS.ORDERS_ADMIN;
const ABANDONED_KEY = 'lumora_admin_abandoned_v1';
const ADMIN_RETURNS_FULL_KEY = SHARED_STORAGE_KEYS.RETURNS_ADMIN;

function mapStatus(s: Order['status']): AdminOrderStatus {
  switch (s) {
    case 'placed':
      return 'Pending';
    case 'confirmed':
      return 'Confirmed';
    case 'packed':
      return 'Packed';
    case 'shipped':
      return 'Shipped';
    case 'out-for-delivery':
      return 'Out for delivery';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Confirmed';
  }
}

function mapFulfillment(s: AdminOrderStatus): AdminFulfillmentStatus {
  if (s === 'Delivered') return 'Delivered';
  if (s === 'Shipped' || s === 'Out for delivery') return 'In Transit';
  if (s === 'Packed') return 'Packed';
  if (s === 'Cancelled') return 'Cancelled';
  return 'Unfulfilled';
}

const CUSTOMER_POOL = [
  { name: 'Claire Bennett', email: 'claire.bennett@example.com', city: 'San Francisco', state: 'CA', country: 'United States' },
  { name: 'Daniel Okafor', email: 'd.okafor@example.com', city: 'London', state: 'London', country: 'United Kingdom' },
  { name: 'Sophia Laurent', email: 'sophia.laurent@example.com', city: 'Paris', state: 'Île-de-France', country: 'France' },
  { name: 'Hannah Mitchell', email: 'hannah.m@example.com', city: 'New York', state: 'NY', country: 'United States' },
  { name: 'Mateo Alvarez', email: 'mateo.alvarez@example.com', city: 'Austin', state: 'TX', country: 'United States' },
  { name: 'Amelie Girard', email: 'amelie.g@example.com', city: 'Lyon', state: 'Auvergne', country: 'France' },
  { name: 'Liam Gallagher', email: 'liam.g@example.com', city: 'Toronto', state: 'ON', country: 'Canada' },
  { name: 'Priya Nair', email: 'priya.nair@example.com', city: 'Vancouver', state: 'BC', country: 'Canada' },
  { name: 'Jonas Lindholm', email: 'jonas.l@example.com', city: 'Berlin', state: 'BE', country: 'Germany' },
  { name: 'Sora Takahashi', email: 'sora.t@example.com', city: 'Tokyo', state: 'TYO', country: 'Japan' },
  { name: 'Nora Lindner', email: 'nora.l@example.com', city: 'Amsterdam', state: 'NH', country: 'Netherlands' },
  { name: 'Lucas Rossi', email: 'lucas.r@example.com', city: 'Milan', state: 'MI', country: 'Italy' },
];

const CARRIER_POOL = ['DHL Express', 'DHL Tracked Ground', 'UPS Priority', 'FedEx International'];
const STATUS_POOL: AdminOrderStatus[] = [
  'Delivered',
  'Delivered',
  'Delivered',
  'Delivered',
  'Shipped',
  'Shipped',
  'Out for delivery',
  'Packed',
  'Confirmed',
  'Pending',
  'Cancelled',
];
const PAYMENT_METHODS: Order['paymentMethod'][] = ['card', 'card', 'apple-pay', 'paypal', 'cod'];

function buildSeedAdminOrders(): AdminOrder[] {
  const featured: AdminOrder[] = [
    {
      id: 'LUM-2026-8490',
      orderNumber: '#LUM-2026-8490',
      customerId: 'cust-1',
      customerName: 'Claire Bennett',
      customerEmail: 'claire.bennett@example.com',
      customerPhone: '+1 (415) 555-0194',
      createdAt: '2026-12-09T07:40:00Z',
      items: [
        {
          id: 'li-1',
          productId: PRODUCTS[1]?.id || 'prod-2',
          title: PRODUCTS[1]?.title || 'Linen Shirt',
          sku: 'LUM-101-SAG-M',
          variantLabel: 'M / Sage Olive',
          imageUrl: PRODUCTS[1]?.images[0]?.url || PRODUCTS[0].images[0].url,
          quantity: 1,
          unitPrice: 49,
        },
        {
          id: 'li-2',
          productId: PRODUCTS[4]?.id || 'prod-5',
          title: PRODUCTS[4]?.title || 'Gold Hoops',
          sku: 'LUM-104-GLD-OS',
          variantLabel: 'One Size / 18k Vermeil',
          imageUrl: PRODUCTS[4]?.images[0]?.url || PRODUCTS[0].images[0].url,
          quantity: 1,
          unitPrice: 59,
        },
      ],
      subtotal: 108,
      discount: 0,
      shippingFee: 0,
      tax: 8.64,
      total: 116.64,
      refundedAmount: 0,
      status: 'Confirmed',
      paymentStatus: 'Paid',
      fulfillmentStatus: 'Unfulfilled',
      paymentMethod: 'card',
      cardLast4: '4242',
      shippingAddress: {
        fullName: 'Claire Bennett',
        phone: '+1 (415) 555-0194',
        country: 'United States',
        state: 'CA',
        city: 'San Francisco',
        postalCode: '94107',
        fullAddress: '480 Rhode Island St, Apt 4B',
      },
      billingAddress: {
        fullName: 'Claire Bennett',
        phone: '+1 (415) 555-0194',
        country: 'United States',
        state: 'CA',
        city: 'San Francisco',
        postalCode: '94107',
        fullAddress: '480 Rhode Island St, Apt 4B',
      },
      carrier: 'DHL Tracked Ground',
      trackingNumber: '',
      riskLevel: 'Low',
      internalNotes: ['Customer requested recyclable gift tissue wrap.'],
      timeline: [
        {
          id: 'ev-1',
          title: 'Order confirmed & payment authorized',
          detail: 'Visa •••• 4242 ($116.64)',
          actor: 'Stripe Gateway',
          createdAt: '2026-12-09 07:40',
          type: 'payment',
        },
      ],
    },
    {
      id: 'LUM-2026-8477',
      orderNumber: '#LUM-2026-8477',
      customerId: 'cust-2',
      customerName: 'Daniel Okafor',
      customerEmail: 'd.okafor@example.com',
      customerPhone: '+44 20 7946 0812',
      createdAt: '2026-12-08T15:12:00Z',
      items: [
        {
          id: 'li-3',
          productId: PRODUCTS[0].id,
          title: PRODUCTS[0].title,
          sku: 'LUM-100-WAR-OS',
          variantLabel: 'One Size / Warm Cream',
          imageUrl: PRODUCTS[0].images[0].url,
          quantity: 2,
          unitPrice: 129,
        },
      ],
      subtotal: 258,
      discount: 25.8,
      shippingFee: 0,
      tax: 18.58,
      total: 250.78,
      refundedAmount: 0,
      status: 'Pending',
      paymentStatus: 'Paid',
      fulfillmentStatus: 'Unfulfilled',
      paymentMethod: 'card',
      cardLast4: '9011',
      shippingAddress: {
        fullName: 'Daniel Okafor',
        phone: '+44 20 7946 0812',
        country: 'United Kingdom',
        state: 'London',
        city: 'London',
        postalCode: 'E2 7DP',
        fullAddress: '19 Redchurch St',
      },
      billingAddress: {
        fullName: 'Daniel Okafor',
        phone: '+44 20 7946 0812',
        country: 'Canada',
        state: 'ON',
        city: 'Toronto',
        postalCode: 'M5V 2T6',
        fullAddress: '210 King St West',
      },
      riskLevel: 'High',
      riskReason: 'Billing country (CA) differs from shipping country (UK) on multi-unit order.',
      internalNotes: ['Hold for address verification call before DHL handover.'],
      timeline: [
        {
          id: 'ev-2',
          title: 'High risk check flagged automatically',
          detail: 'Billing/Shipping country mismatch',
          actor: 'Fraud Shield',
          createdAt: '2026-12-08 15:13',
          type: 'system',
        },
      ],
    },
    {
      id: 'LUM-2026-8412',
      orderNumber: '#LUM-2026-8412',
      customerId: 'cust-1',
      customerName: 'Claire Bennett',
      customerEmail: 'claire.bennett@example.com',
      customerPhone: '+1 (415) 555-0194',
      createdAt: '2026-12-03T11:20:00Z',
      items: [
        {
          id: 'li-4',
          productId: PRODUCTS[0].id,
          title: PRODUCTS[0].title,
          sku: 'LUM-100-WAR-OS',
          variantLabel: 'One Size / Warm Cream',
          imageUrl: PRODUCTS[0].images[0].url,
          quantity: 1,
          unitPrice: 129,
        },
      ],
      subtotal: 129,
      discount: 0,
      shippingFee: 0,
      tax: 10.32,
      total: 139.32,
      refundedAmount: 0,
      status: 'Out for delivery',
      paymentStatus: 'Paid',
      fulfillmentStatus: 'In Transit',
      paymentMethod: 'card',
      cardLast4: '4242',
      shippingAddress: {
        fullName: 'Claire Bennett',
        phone: '+1 (415) 555-0194',
        country: 'United States',
        state: 'CA',
        city: 'San Francisco',
        postalCode: '94107',
        fullAddress: '480 Rhode Island St, Apt 4B',
      },
      billingAddress: {
        fullName: 'Claire Bennett',
        phone: '+1 (415) 555-0194',
        country: 'United States',
        state: 'CA',
        city: 'San Francisco',
        postalCode: '94107',
        fullAddress: '480 Rhode Island St, Apt 4B',
      },
      carrier: 'DHL Express',
      trackingNumber: 'DHL-884920194',
      riskLevel: 'Low',
      internalNotes: [],
      timeline: [
        {
          id: 'ev-3',
          title: 'Out for delivery',
          detail: 'Courier DHL Express · DHL-884920194',
          actor: 'Carrier Webhook',
          createdAt: '2026-12-09 06:15',
          type: 'shipping',
        },
      ],
    },
    {
      id: 'LUM-2026-7904',
      orderNumber: '#LUM-2026-7904',
      customerId: 'cust-3',
      customerName: 'Sophia Laurent',
      customerEmail: 'sophia.laurent@example.com',
      customerPhone: '+33 1 42 68 55 19',
      createdAt: '2026-11-24T15:45:00Z',
      items: [
        {
          id: 'li-5',
          productId: PRODUCTS[2]?.id || 'prod-3',
          title: PRODUCTS[2]?.title || 'Minimal Sneakers',
          sku: 'LUM-102-CHK-40',
          variantLabel: '40 / Chalk White',
          imageUrl: PRODUCTS[2]?.images[0]?.url || PRODUCTS[0].images[0].url,
          quantity: 1,
          unitPrice: 79,
        },
      ],
      subtotal: 79,
      discount: 0,
      shippingFee: 0,
      tax: 6.32,
      total: 85.32,
      refundedAmount: 0,
      status: 'Delivered',
      paymentStatus: 'Paid',
      fulfillmentStatus: 'Delivered',
      paymentMethod: 'apple-pay',
      shippingAddress: {
        fullName: 'Sophia Laurent',
        phone: '+33 1 42 68 55 19',
        country: 'France',
        state: 'Paris',
        city: 'Paris',
        postalCode: '75003',
        fullAddress: '18 Rue de Saintonge',
      },
      billingAddress: {
        fullName: 'Sophia Laurent',
        phone: '+33 1 42 68 55 19',
        country: 'France',
        state: 'Paris',
        city: 'Paris',
        postalCode: '75003',
        fullAddress: '18 Rue de Saintonge',
      },
      carrier: 'UPS Priority',
      trackingNumber: '1Z999AA101234',
      riskLevel: 'Low',
      internalNotes: [],
      timeline: [
        {
          id: 'ev-4',
          title: 'Delivered',
          detail: 'Signed by reception desk',
          actor: 'UPS Priority',
          createdAt: '2026-11-27 13:42',
          type: 'shipping',
        },
      ],
    },
    {
      id: 'LUM-2026-7850',
      orderNumber: '#LUM-2026-7850',
      customerId: 'cust-4',
      customerName: 'Hannah Mitchell',
      customerEmail: 'hannah.m@example.com',
      customerPhone: '+1 (212) 555-0133',
      createdAt: '2026-11-20T09:10:00Z',
      items: [
        {
          id: 'li-6',
          productId: PRODUCTS[3]?.id || 'prod-4',
          title: PRODUCTS[3]?.title || 'Scented Candle',
          sku: 'LUM-103-VAN-OS',
          variantLabel: 'One Size / Cedarwood',
          imageUrl: PRODUCTS[3]?.images[0]?.url || PRODUCTS[0].images[0].url,
          quantity: 2,
          unitPrice: 36,
        },
      ],
      subtotal: 72,
      discount: 0,
      shippingFee: 0,
      tax: 5.76,
      total: 77.76,
      refundedAmount: 77.76,
      status: 'Cancelled',
      paymentStatus: 'Refunded',
      fulfillmentStatus: 'Cancelled',
      paymentMethod: 'paypal',
      shippingAddress: {
        fullName: 'Hannah Mitchell',
        phone: '+1 (212) 555-0133',
        country: 'United States',
        state: 'NY',
        city: 'New York',
        postalCode: '10013',
        fullAddress: '92 Mercer St',
      },
      billingAddress: {
        fullName: 'Hannah Mitchell',
        phone: '+1 (212) 555-0133',
        country: 'United States',
        state: 'NY',
        city: 'New York',
        postalCode: '10013',
        fullAddress: '92 Mercer St',
      },
      riskLevel: 'Low',
      internalNotes: ['Cancelled by customer prior to fulfillment.'],
      timeline: [
        {
          id: 'ev-5',
          title: 'Full refund issued ($77.76)',
          detail: 'PayPal transaction reversed',
          actor: 'Nadia Chen',
          createdAt: '2026-11-20 11:02',
          type: 'payment',
        },
      ],
    },
  ];

  const baseAnchorMs = new Date('2026-12-08T18:00:00Z').getTime();
  const generated: AdminOrder[] = Array.from({ length: 115 }).map((_, i) => {
    const seq = 7849 - i;
    const id = `LUM-2026-${seq}`;
    const cust = CUSTOMER_POOL[i % CUSTOMER_POOL.length];
    const p1 = PRODUCTS[(i * 7) % PRODUCTS.length];
    const p2 = i % 3 === 0 ? PRODUCTS[(i * 11 + 3) % PRODUCTS.length] : null;
    const q1 = (i % 2) + 1;
    const items: AdminOrderLineItem[] = [
      {
        id: `${id}-li-1`,
        productId: p1.id,
        title: p1.title,
        sku: (p1.sku || p1.id).toUpperCase(),
        variantLabel: `${p1.sizes[0] || 'One Size'} / ${p1.colors[0]?.name || 'Default'}`,
        imageUrl: p1.images[0]?.url || PRODUCTS[0].images[0].url,
        quantity: q1,
        unitPrice: p1.price,
      },
    ];
    if (p2) {
      items.push({
        id: `${id}-li-2`,
        productId: p2.id,
        title: p2.title,
        sku: (p2.sku || p2.id).toUpperCase(),
        variantLabel: `${p2.sizes[0] || 'One Size'} / ${p2.colors[0]?.name || 'Default'}`,
        imageUrl: p2.images[0]?.url || PRODUCTS[0].images[0].url,
        quantity: 1,
        unitPrice: p2.price,
      });
    }

    const subtotal = Number(items.reduce((s, it) => s + it.unitPrice * it.quantity, 0).toFixed(2));
    const discount = i % 5 === 0 ? Number((subtotal * 0.1).toFixed(2)) : 0;
    const shippingFee = subtotal - discount >= 50 ? 0 : 7;
    const taxRate = cust.country === 'United Kingdom' || cust.country === 'France' ? 0.16 : 0.08;
    const tax = Number(((subtotal - discount) * taxRate).toFixed(2));
    const total = Number((subtotal - discount + shippingFee + tax).toFixed(2));
    const status = STATUS_POOL[i % STATUS_POOL.length];
    const paymentMethod = PAYMENT_METHODS[i % PAYMENT_METHODS.length];
    const createdIso = new Date(baseAnchorMs - Math.floor(i * 0.72) * 86400000 - (i % 9) * 3600000).toISOString();
    const refundedAmount = status === 'Cancelled' ? total : i % 29 === 0 ? Number((total * 0.4).toFixed(2)) : 0;
    const paymentStatus: AdminPaymentStatus =
      status === 'Cancelled'
        ? 'Refunded'
        : refundedAmount > 0
          ? 'Partially Refunded'
          : paymentMethod === 'cod' && status !== 'Delivered'
            ? 'Pending'
            : 'Paid';

    const address: ShippingAddress = {
      fullName: cust.name,
      phone: `+1 (555) 01${String((i % 89) + 10)}`,
      country: cust.country,
      state: cust.state,
      city: cust.city,
      postalCode: String(10000 + i * 17),
      fullAddress: `${110 + i * 3} Atelier Way`,
    };

    const carrier = CARRIER_POOL[i % CARRIER_POOL.length];
    const trackingNumber =
      status === 'Shipped' || status === 'Out for delivery' || status === 'Delivered'
        ? `${carrier.split(' ')[0].toUpperCase()}-${910200 + i}`
        : '';

    return {
      id,
      orderNumber: `#${id}`,
      customerId: `cust-${(i % 80) + 1}`,
      customerName: cust.name,
      customerEmail: cust.email,
      customerPhone: address.phone,
      createdAt: createdIso,
      items,
      subtotal,
      discount,
      shippingFee,
      tax,
      total,
      refundedAmount,
      status,
      paymentStatus,
      fulfillmentStatus: mapFulfillment(status),
      paymentMethod,
      cardLast4: paymentMethod === 'card' ? String(4100 + (i % 899)) : undefined,
      shippingAddress: address,
      billingAddress: address,
      carrier,
      trackingNumber,
      riskLevel: i % 37 === 0 ? 'Medium' : 'Low',
      internalNotes: [],
      timeline: [
        {
          id: `ev-${id}`,
          title: `Order ${status.toLowerCase()}`,
          detail: trackingNumber ? `Carrier ${carrier} · ${trackingNumber}` : 'Payment settled',
          actor: 'Storefront Engine',
          createdAt: createdIso.slice(0, 16).replace('T', ' '),
          type: status === 'Cancelled' ? 'payment' : 'status',
        },
      ],
    };
  });

  return [...featured, ...generated];
}

const SEED_ABANDONED: AbandonedCheckout[] = [
  {
    id: 'AB-902',
    customerName: 'Amelie Girard',
    customerEmail: 'amelie.g@example.com',
    itemsSummary: 'Luxe Handbag (Warm Cream) × 1, Straw Hat × 1',
    itemCount: 2,
    cartValue: 164,
    abandonedAt: '2026-12-09 06:45',
    status: 'Not Sent',
  },
  {
    id: 'AB-894',
    customerName: 'Liam Gallagher',
    customerEmail: 'liam.g@example.com',
    itemsSummary: 'Linen Shirt (Sage Olive / L) × 2',
    itemCount: 2,
    cartValue: 98,
    abandonedAt: '2026-12-08 19:15',
    recoveryEmailSentAt: '2026-12-08 21:00',
    status: 'Sent',
  },
  {
    id: 'AB-881',
    customerName: 'Priya Nair',
    customerEmail: 'priya.nair@example.com',
    itemsSummary: 'Minimal Sneakers (Chalk White / 39) × 1',
    itemCount: 1,
    cartValue: 79,
    abandonedAt: '2026-12-07 14:30',
    status: 'Not Sent',
  },
];

export async function getAdminOrders(): Promise<AdminOrder[]> {
  const adminOrders = readAdminStorage<AdminOrder[]>(ADMIN_ORDERS_KEY, buildSeedAdminOrders()).map(
    (ao) => ({
      ...ao,
      items: ao.items.map((it) =>
        isLegacyPlaceholderImage(it.imageUrl)
          ? { ...it, imageUrl: getProductImages(it.productId, it.title)[0]?.url || '' }
          : it
      ),
    })
  );
  const storefrontOrders = await getMyOrders();
  const existingIds = new Set(adminOrders.map((o) => o.id));
  const merged = [...adminOrders];

  for (const so of storefrontOrders) {
    if (!existingIds.has(so.id)) {
      const mappedStatus = mapStatus(so.status);
      merged.unshift({
        id: so.id,
        orderNumber: `#${so.id}`,
        customerId: `cust-${so.id}`,
        customerName: so.shippingAddress.fullName,
        customerEmail: so.email || 'guest@lumora.store',
        customerPhone: so.shippingAddress.phone,
        createdAt: so.createdAt,
        items: so.items.map((item, idx) => ({
          id: `${so.id}-item-${idx}`,
          productId: item.product.id,
          title: item.product.title,
          sku: item.product.sku || item.product.id.toUpperCase(),
          variantLabel: item.color ? `${item.size} / ${item.color.name}` : item.size,
          imageUrl: item.product.images[0]?.url || '',
          quantity: item.quantity,
          unitPrice: item.snapshotPrice ?? item.product.price,
        })),
        subtotal: so.subtotal,
        discount: so.discount,
        shippingFee: so.shippingFee,
        tax: so.tax || 0,
        total: so.total,
        refundedAmount: mappedStatus === 'Cancelled' ? so.total : 0,
        status: mappedStatus,
        paymentStatus:
          so.paymentMethod === 'cod' && mappedStatus !== 'Delivered'
            ? 'Pending'
            : mappedStatus === 'Cancelled'
              ? 'Refunded'
              : 'Paid',
        fulfillmentStatus: mapFulfillment(mappedStatus),
        paymentMethod: so.paymentMethod,
        shippingAddress: so.shippingAddress,
        billingAddress: so.billingAddress || so.shippingAddress,
        carrier: so.courier,
        trackingNumber: so.trackingNumber === 'DHL-Pending' ? '' : so.trackingNumber,
        riskLevel: 'Low',
        internalNotes: so.orderNote ? [so.orderNote] : [],
        timeline: [
          {
            id: `ev-so-${so.id}`,
            title: 'Order synced from Storefront',
            actor: 'Checkout',
            createdAt: so.createdAt.slice(0, 16).replace('T', ' '),
            type: 'system',
          },
        ],
      });
    }
  }

  writeAdminStorage(ADMIN_ORDERS_KEY, merged);
  return simulateAdminNetwork(merged, 90);
}

export async function getAdminOrderById(orderId: string): Promise<AdminOrder | null> {
  const orders = await getAdminOrders();
  return orders.find((o) => o.id === orderId) || null;
}

export async function updateAdminOrderStatus(
  orderId: string,
  status: AdminOrderStatus,
  actor: string
): Promise<AdminOrder> {
  const orders = await getAdminOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) throw new Error('Order not found');
  const updated: AdminOrder = {
    ...target,
    status,
    fulfillmentStatus: mapFulfillment(status),
    timeline: [
      {
        id: `ev-${Date.now()}`,
        title: `Order status changed to ${status}`,
        actor,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'status',
      },
      ...target.timeline,
    ],
  };
  writeAdminStorage(
    ADMIN_ORDERS_KEY,
    orders.map((o) => (o.id === orderId ? updated : o))
  );
  syncAdminOrderToStorefront(updated);
  emitStoreUpdated('orders');
  recordAuditLog({
    module: 'order',
    action: 'Changed order status',
    targetLabel: updated.orderNumber,
    actor,
    changes: [{ field: 'status', before: target.status, after: status }],
  });
  return simulateAdminNetwork(updated, 100);
}

export async function bulkUpdateOrderStatus(
  orderIds: string[],
  status: AdminOrderStatus,
  actor: string
): Promise<AdminOrder[]> {
  const orders = await getAdminOrders();
  const idSet = new Set(orderIds);
  const next = orders.map((o) => {
    if (!idSet.has(o.id)) return o;
    const upd: AdminOrder = {
      ...o,
      status,
      fulfillmentStatus: mapFulfillment(status),
      timeline: [
        {
          id: `ev-${Date.now()}-${o.id}`,
          title: `Bulk status update to ${status}`,
          actor,
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          type: 'status' as const,
        },
        ...o.timeline,
      ],
    };
    syncAdminOrderToStorefront(upd);
    return upd;
  });
  writeAdminStorage(ADMIN_ORDERS_KEY, next);
  emitStoreUpdated('orders');
  recordAuditLog({
    module: 'order',
    action: `Bulk updated ${orderIds.length} orders to ${status}`,
    targetLabel: `${orderIds.length} orders`,
    actor,
    changes: [{ field: 'status', before: 'mixed', after: status }],
  });
  return simulateAdminNetwork(next, 120);
}

export async function addOrderTracking(
  orderId: string,
  carrier: string,
  trackingNumber: string,
  actor: string
): Promise<AdminOrder> {
  const orders = await getAdminOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) throw new Error('Order not found');
  const updated: AdminOrder = {
    ...target,
    carrier,
    trackingNumber,
    status: 'Shipped',
    fulfillmentStatus: 'In Transit',
    timeline: [
      {
        id: `ev-${Date.now()}`,
        title: `Tracking added & shipped via ${carrier}`,
        detail: `Tracking #${trackingNumber} — shipment confirmation email queued to ${target.customerEmail}`,
        actor,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'shipping',
      },
      ...target.timeline,
    ],
  };
  writeAdminStorage(
    ADMIN_ORDERS_KEY,
    orders.map((o) => (o.id === orderId ? updated : o))
  );
  syncAdminOrderToStorefront(updated);
  emitStoreUpdated('orders');
  recordAuditLog({
    module: 'order',
    action: 'Added carrier tracking & marked shipped',
    targetLabel: updated.orderNumber,
    actor,
    changes: [
      { field: 'carrier', before: target.carrier || 'none', after: carrier },
      { field: 'trackingNumber', before: target.trackingNumber || 'none', after: trackingNumber },
    ],
  });
  return simulateAdminNetwork(updated, 110);
}

export async function issueOrderRefund(
  orderId: string,
  amount: number,
  reason: string,
  actor: string
): Promise<AdminOrder> {
  const orders = await getAdminOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) throw new Error('Order not found');
  const maxRefundable = Math.max(0, target.total - target.refundedAmount);
  const clamped = Math.min(maxRefundable, Math.max(0, amount));
  const nextRefunded = Number((target.refundedAmount + clamped).toFixed(2));
  const paymentStatus: AdminPaymentStatus =
    nextRefunded >= target.total - 0.01 ? 'Refunded' : 'Partially Refunded';

  const updated: AdminOrder = {
    ...target,
    refundedAmount: nextRefunded,
    paymentStatus,
    timeline: [
      {
        id: `ev-${Date.now()}`,
        title: `Refund issued ($${clamped.toFixed(2)})`,
        detail: `Reason: ${reason}`,
        actor,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'payment',
      },
      ...target.timeline,
    ],
  };
  writeAdminStorage(
    ADMIN_ORDERS_KEY,
    orders.map((o) => (o.id === orderId ? updated : o))
  );
  syncAdminOrderToStorefront(updated);
  emitStoreUpdated('orders');
  recordAuditLog({
    module: 'order',
    action: `Issued refund ($${clamped.toFixed(2)})`,
    targetLabel: updated.orderNumber,
    actor,
    changes: [{ field: 'refundedAmount', before: `$${target.refundedAmount.toFixed(2)}`, after: `$${nextRefunded.toFixed(2)}` }],
  });
  return simulateAdminNetwork(updated, 120);
}

export async function addOrderInternalNote(
  orderId: string,
  note: string,
  actor: string
): Promise<AdminOrder> {
  const orders = await getAdminOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) throw new Error('Order not found');
  const updated: AdminOrder = {
    ...target,
    internalNotes: [note, ...target.internalNotes],
    timeline: [
      {
        id: `ev-${Date.now()}`,
        title: 'Internal note added',
        detail: note,
        actor,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'note',
      },
      ...target.timeline,
    ],
  };
  writeAdminStorage(
    ADMIN_ORDERS_KEY,
    orders.map((o) => (o.id === orderId ? updated : o))
  );
  return simulateAdminNetwork(updated, 90);
}

export async function updateOrderShippingAddress(
  orderId: string,
  address: ShippingAddress,
  actor: string
): Promise<AdminOrder> {
  const orders = await getAdminOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) throw new Error('Order not found');
  const updated: AdminOrder = {
    ...target,
    shippingAddress: address,
    timeline: [
      {
        id: `ev-${Date.now()}`,
        title: 'Shipping address updated',
        detail: `${address.fullAddress}, ${address.city}, ${address.country}`,
        actor,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'shipping',
      },
      ...target.timeline,
    ],
  };
  writeAdminStorage(
    ADMIN_ORDERS_KEY,
    orders.map((o) => (o.id === orderId ? updated : o))
  );
  syncAdminOrderToStorefront(updated);
  emitStoreUpdated('orders');
  return simulateAdminNetwork(updated, 100);
}

export async function toggleOrderRiskFlag(
  orderId: string,
  riskLevel: 'Low' | 'Medium' | 'High',
  reason: string,
  actor: string
): Promise<AdminOrder> {
  const orders = await getAdminOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) throw new Error('Order not found');
  const updated: AdminOrder = {
    ...target,
    riskLevel,
    riskReason: reason,
    timeline: [
      {
        id: `ev-${Date.now()}`,
        title: `Risk level set to ${riskLevel}`,
        detail: reason,
        actor,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'system',
      },
      ...target.timeline,
    ],
  };
  writeAdminStorage(
    ADMIN_ORDERS_KEY,
    orders.map((o) => (o.id === orderId ? updated : o))
  );
  return simulateAdminNetwork(updated, 90);
}

export async function createDraftAdminOrder(payload: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: ShippingAddress;
  items: AdminOrderLineItem[];
  discount: number;
  shippingFee: number;
  tax: number;
  markAsPaid: boolean;
  note?: string;
  actor: string;
}): Promise<AdminOrder> {
  const subtotal = payload.items.reduce((s, item) => s + item.unitPrice * item.quantity, 0);
  const total = Math.max(0, subtotal - payload.discount + payload.shippingFee + payload.tax);
  const id = `LUM-2026-${Math.floor(8500 + Math.random() * 1400)}`;
  const order: AdminOrder = {
    id,
    orderNumber: `#${id}`,
    customerId: `cust-draft-${Date.now()}`,
    customerName: payload.customerName,
    customerEmail: payload.customerEmail,
    customerPhone: payload.customerPhone,
    createdAt: new Date().toISOString(),
    items: payload.items,
    subtotal,
    discount: payload.discount,
    shippingFee: payload.shippingFee,
    tax: payload.tax,
    total,
    refundedAmount: 0,
    status: payload.markAsPaid ? 'Confirmed' : 'Pending',
    paymentStatus: payload.markAsPaid ? 'Paid' : 'Pending',
    fulfillmentStatus: 'Unfulfilled',
    paymentMethod: 'card',
    shippingAddress: payload.shippingAddress,
    billingAddress: payload.shippingAddress,
    riskLevel: 'Low',
    internalNotes: payload.note ? [payload.note] : [],
    timeline: [
      {
        id: `ev-${Date.now()}`,
        title: `Draft order created (${payload.markAsPaid ? 'Marked Paid' : 'Invoice Pending'})`,
        actor: payload.actor,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'system',
      },
    ],
  };
  const existing = await getAdminOrders();
  writeAdminStorage(ADMIN_ORDERS_KEY, [order, ...existing]);
  syncAdminOrderToStorefront(order);
  emitStoreUpdated('orders');
  recordAuditLog({
    module: 'order',
    action: 'Created manual draft order',
    targetLabel: order.orderNumber,
    actor: payload.actor,
    changes: [{ field: 'total', before: '$0', after: `$${order.total.toFixed(2)}` }],
  });
  return simulateAdminNetwork(order, 130);
}

const DRAFT_ORDERS_KEY = 'lumora_admin_draft_orders_v1';

function buildSeedDraftOrders(): import('@/src/types/admin').AdminDraftOrder[] {
  return [
    {
      id: 'dft-1042',
      draftNumber: '#DFT-1042',
      customerName: 'Rachel Kim',
      customerEmail: 'rachel.kim@atelier-sf.com',
      customerPhone: '+1 (415) 555-0144',
      shippingAddress: {
        fullName: 'Rachel Kim',
        phone: '+1 (415) 555-0144',
        country: 'United States',
        state: 'CA',
        city: 'San Francisco',
        postalCode: '94102',
        fullAddress: '742 Hayes St, Suite 3',
      },
      items: [
        {
          id: 'dli-s1',
          productId: PRODUCTS[0]?.id || 'prod-1',
          title: PRODUCTS[0]?.title || 'Luxe Handbag',
          sku: 'LUM-100-WAR-OS',
          variantLabel: 'One Size / Warm Cream',
          imageUrl: PRODUCTS[0]?.images[0]?.url || '',
          quantity: 2,
          unitPrice: PRODUCTS[0]?.price || 129,
        },
        {
          id: 'dli-s2',
          productId: PRODUCTS[1]?.id || 'prod-2',
          title: PRODUCTS[1]?.title || 'Linen Shirt',
          sku: 'LUM-101-SAG-M',
          variantLabel: 'M / Sage Olive',
          imageUrl: PRODUCTS[1]?.images[0]?.url || '',
          quantity: 3,
          unitPrice: PRODUCTS[1]?.price || 49,
        },
      ],
      subtotal: 405,
      discount: 40,
      shippingFee: 0,
      tax: 29.2,
      total: 394.2,
      status: 'Open',
      note: 'VIP showroom styling pull — awaiting approval on two handbags.',
      createdAt: '2026-12-14T16:15:00Z',
    },
    {
      id: 'dft-1041',
      draftNumber: '#DFT-1041',
      customerName: 'Julien Mercier',
      customerEmail: 'j.mercier@studio-nord.fr',
      customerPhone: '+33 1 42 68 55 10',
      shippingAddress: {
        fullName: 'Julien Mercier',
        phone: '+33 1 42 68 55 10',
        country: 'France',
        state: 'Île-de-France',
        city: 'Paris',
        postalCode: '75003',
        fullAddress: '18 Rue de Turenne',
      },
      items: [
        {
          id: 'dli-s3',
          productId: PRODUCTS[3]?.id || 'prod-4',
          title: PRODUCTS[3]?.title || 'Scented Candle',
          sku: 'LUM-103-AMB-OS',
          variantLabel: 'One Size / Amber Botanical',
          imageUrl: PRODUCTS[3]?.images[0]?.url || '',
          quantity: 12,
          unitPrice: PRODUCTS[3]?.price || 38,
        },
      ],
      subtotal: 456,
      discount: 68.4,
      shippingFee: 24,
      tax: 31.01,
      total: 442.61,
      status: 'Invoice Sent',
      note: 'Boutique hospitality gifting order (15% trade discount applied).',
      createdAt: '2026-12-13T11:30:00Z',
    },
    {
      id: 'dft-1040',
      draftNumber: '#DFT-1040',
      customerName: 'Amara Osei',
      customerEmail: 'amara.osei@example.com',
      customerPhone: '+44 20 7946 0821',
      shippingAddress: {
        fullName: 'Amara Osei',
        phone: '+44 20 7946 0821',
        country: 'United Kingdom',
        state: 'London',
        city: 'London',
        postalCode: 'E2 8AA',
        fullAddress: '94 Columbia Road',
      },
      items: [
        {
          id: 'dli-s4',
          productId: PRODUCTS[2]?.id || 'prod-3',
          title: PRODUCTS[2]?.title || 'Minimal Sneakers',
          sku: 'LUM-102-CHK-39',
          variantLabel: '39 / Chalk',
          imageUrl: PRODUCTS[2]?.images[0]?.url || '',
          quantity: 1,
          unitPrice: PRODUCTS[2]?.price || 79,
        },
      ],
      subtotal: 79,
      discount: 0,
      shippingFee: 12,
      tax: 6.32,
      total: 97.32,
      status: 'Completed',
      note: 'Converted after phone sizing confirmation.',
      createdAt: '2026-12-11T09:45:00Z',
      convertedOrderId: 'LUM-2026-8490',
    },
    {
      id: 'dft-1039',
      draftNumber: '#DFT-1039',
      customerName: 'Lucas Meyer',
      customerEmail: 'lucas.meyer@example.com',
      customerPhone: '+49 30 5550 1830',
      shippingAddress: {
        fullName: 'Lucas Meyer',
        phone: '+49 30 5550 1830',
        country: 'Germany',
        state: 'Berlin',
        city: 'Berlin',
        postalCode: '10119',
        fullAddress: 'Torstraße 112',
      },
      items: [
        {
          id: 'dli-s5',
          productId: PRODUCTS[4]?.id || 'prod-5',
          title: PRODUCTS[4]?.title || 'Gold Hoops',
          sku: 'LUM-104-GLD-OS',
          variantLabel: 'One Size / 18k Vermeil',
          imageUrl: PRODUCTS[4]?.images[0]?.url || '',
          quantity: 1,
          unitPrice: PRODUCTS[4]?.price || 59,
        },
      ],
      subtotal: 59,
      discount: 0,
      shippingFee: 0,
      tax: 4.72,
      total: 63.72,
      status: 'Cancelled',
      note: 'Customer placed standard web checkout instead.',
      createdAt: '2026-12-09T14:10:00Z',
    },
  ];
}

export async function getAdminDraftOrders(): Promise<import('@/src/types/admin').AdminDraftOrder[]> {
  return simulateAdminNetwork(
    readAdminStorage<import('@/src/types/admin').AdminDraftOrder[]>(
      DRAFT_ORDERS_KEY,
      buildSeedDraftOrders()
    ),
    80
  );
}

export async function getAdminDraftOrderById(
  id: string
): Promise<import('@/src/types/admin').AdminDraftOrder | null> {
  const list = await getAdminDraftOrders();
  return list.find((d) => d.id === id) || null;
}

export async function saveAdminDraftOrder(
  draft: import('@/src/types/admin').AdminDraftOrder
): Promise<import('@/src/types/admin').AdminDraftOrder[]> {
  const list = readAdminStorage<import('@/src/types/admin').AdminDraftOrder[]>(
    DRAFT_ORDERS_KEY,
    buildSeedDraftOrders()
  );
  const exists = list.some((d) => d.id === draft.id);
  const next = exists ? list.map((d) => (d.id === draft.id ? draft : d)) : [draft, ...list];
  writeAdminStorage(DRAFT_ORDERS_KEY, next);
  return simulateAdminNetwork(next, 90);
}

export async function deleteAdminDraftOrder(id: string): Promise<import('@/src/types/admin').AdminDraftOrder[]> {
  const list = readAdminStorage<import('@/src/types/admin').AdminDraftOrder[]>(
    DRAFT_ORDERS_KEY,
    buildSeedDraftOrders()
  );
  const next = list.filter((d) => d.id !== id);
  writeAdminStorage(DRAFT_ORDERS_KEY, next);
  return simulateAdminNetwork(next, 80);
}

export async function convertDraftToLiveOrder(
  draftId: string,
  markAsPaid: boolean,
  actor = 'Elena Vance'
): Promise<{ drafts: import('@/src/types/admin').AdminDraftOrder[]; order: AdminOrder }> {
  const drafts = readAdminStorage<import('@/src/types/admin').AdminDraftOrder[]>(
    DRAFT_ORDERS_KEY,
    buildSeedDraftOrders()
  );
  const draft = drafts.find((d) => d.id === draftId);
  if (!draft) throw new Error('Draft order not found');

  const order = await createDraftAdminOrder({
    customerName: draft.customerName,
    customerEmail: draft.customerEmail,
    customerPhone: draft.customerPhone,
    shippingAddress: draft.shippingAddress,
    items: draft.items,
    discount: draft.discount,
    shippingFee: draft.shippingFee,
    tax: draft.tax,
    markAsPaid,
    note: draft.note,
    actor,
  });

  const nextDrafts = drafts.map((d) =>
    d.id === draftId ? { ...d, status: 'Completed' as const, convertedOrderId: order.id } : d
  );
  writeAdminStorage(DRAFT_ORDERS_KEY, nextDrafts);
  return simulateAdminNetwork({ drafts: nextDrafts, order }, 100);
}

// Abandoned Checkouts
export async function getAbandonedCheckouts(): Promise<AbandonedCheckout[]> {
  return simulateAdminNetwork(readAdminStorage<AbandonedCheckout[]>(ABANDONED_KEY, SEED_ABANDONED), 80);
}

export async function sendAbandonedRecoveryEmail(checkoutId: string): Promise<AbandonedCheckout[]> {
  const list = readAdminStorage<AbandonedCheckout[]>(ABANDONED_KEY, SEED_ABANDONED);
  const updated = list.map((c) =>
    c.id === checkoutId
      ? {
          ...c,
          status: 'Sent' as const,
          recoveryEmailSentAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        }
      : c
  );
  writeAdminStorage(ABANDONED_KEY, updated);
  return simulateAdminNetwork(updated, 120);
}

// Legacy Return helpers
export async function getAdminReturns(): Promise<ReturnRequest[]> {
  return getReturnRequests();
}

export async function updateAdminReturnStatus(
  returnId: string,
  status: ReturnRequest['status']
): Promise<ReturnRequest[]> {
  const list = await getReturnRequests();
  const next = list.map((r) => (r.id === returnId ? { ...r, status } : r));
  writeAdminStorage(SHARED_STORAGE_KEYS.RETURNS_STORE, next);
  emitStoreUpdated('returns');
  return simulateAdminNetwork(next, 100);
}

const SEED_ADMIN_RETURNS: AdminReturnRecord[] = [
  {
    id: 'RET-4092',
    orderId: 'LUM-2026-8412',
    customerName: 'Claire Bennett',
    customerEmail: 'claire.bennett@example.com',
    productId: PRODUCTS[0]?.id || 'prod-1',
    productTitle: PRODUCTS[0]?.title || 'Luxe Handbag',
    sku: 'LUM-100-WAR-OS',
    quantity: 1,
    reason: 'Color looked warmer indoors',
    details: 'Leather craftsmanship is lovely, but I prefer the taupe shade for autumn coats.',
    resolution: 'refund',
    refundMethod: 'store-credit',
    estimatedRefund: 129,
    restockItem: true,
    returnLabelCode: 'LBL-DHL-4092',
    carrier: 'DHL Express',
    photos: [PRODUCTS[0]?.images[0]?.url || ''],
    status: 'under-review',
    timeline: [
      {
        id: 'rt-1',
        title: 'Return requested by customer',
        detail: '1 photo attached · Requested store credit',
        actor: 'Claire Bennett',
        createdAt: '2026-12-08 16:40',
      },
      {
        id: 'rt-2',
        title: 'Moved to Under Review',
        actor: 'Nadia Chen',
        createdAt: '2026-12-09 08:15',
      },
    ],
    createdAt: '2026-12-08 16:40',
  },
  {
    id: 'RET-4088',
    orderId: 'LUM-2026-7904',
    customerName: 'Sophia Laurent',
    customerEmail: 'sophia.laurent@example.com',
    productId: PRODUCTS[2]?.id || 'prod-3',
    productTitle: PRODUCTS[2]?.title || 'Minimal Sneakers',
    sku: 'LUM-102-CHK-40',
    quantity: 1,
    reason: 'Size runs slightly roomy',
    details: 'Unworn indoors on carpet, box & dust bag intact. Looking to swap for size 39 or refund.',
    resolution: 'exchange',
    refundMethod: 'original',
    estimatedRefund: 79,
    restockItem: true,
    photos: [PRODUCTS[2]?.images[0]?.url || PRODUCTS[0].images[0].url],
    status: 'submitted',
    timeline: [
      {
        id: 'rt-3',
        title: 'Return submitted via portal',
        detail: 'Unworn condition confirmed',
        actor: 'Sophia Laurent',
        createdAt: '2026-12-09 05:20',
      },
    ],
    createdAt: '2026-12-09 05:20',
  },
];

export async function getAdminReturnRecords(): Promise<AdminReturnRecord[]> {
  const adminRets = readAdminStorage<AdminReturnRecord[]>(ADMIN_RETURNS_FULL_KEY, SEED_ADMIN_RETURNS);
  const storeRets = await getReturnRequests();
  const existingIds = new Set(adminRets.map((r) => r.id));
  const merged = [...adminRets];

  for (const sr of storeRets) {
    if (!existingIds.has(sr.id)) {
      merged.unshift({
        id: sr.id,
        orderId: sr.orderId,
        customerName: 'Storefront Customer',
        customerEmail: 'customer@lumora.store',
        productId: PRODUCTS[0].id,
        productTitle: sr.productTitle,
        sku: 'LUM-RET',
        quantity: 1,
        reason: sr.reason,
        details: sr.details,
        resolution: sr.resolution,
        refundMethod: sr.refundMethod || 'original',
        estimatedRefund: sr.estimatedRefund || 0,
        restockItem: true,
        returnLabelCode: sr.returnLabelCode,
        carrier: 'DHL Express',
        photos: sr.photos || [],
        status: sr.status,
        timeline: [
          {
            id: `rt-${sr.id}`,
            title: 'Return synced from storefront portal',
            actor: 'Customer',
            createdAt: sr.createdAt,
          },
        ],
        createdAt: sr.createdAt,
      });
    }
  }
  writeAdminStorage(ADMIN_RETURNS_FULL_KEY, merged);
  return simulateAdminNetwork(merged, 90);
}

export async function getAdminReturnRecordById(id: string): Promise<AdminReturnRecord | null> {
  const list = await getAdminReturnRecords();
  return list.find((r) => r.id === id) || null;
}

export async function saveAdminReturnRecord(
  updated: AdminReturnRecord,
  actor = 'Nadia Chen'
): Promise<AdminReturnRecord[]> {
  const list = await getAdminReturnRecords();
  const prev = list.find((r) => r.id === updated.id);
  const next = list.map((r) => (r.id === updated.id ? updated : r));
  writeAdminStorage(ADMIN_RETURNS_FULL_KEY, next);
  syncAdminReturnToStorefront(updated);
  emitStoreUpdated('returns');
  recordAuditLog({
    module: 'order',
    action: `Updated return ${updated.id}`,
    targetLabel: `${updated.id} (${updated.orderId})`,
    actor,
    changes: [
      {
        field: 'status',
        before: prev?.status || 'submitted',
        after: updated.status,
      },
    ],
  });
  return simulateAdminNetwork(next, 100);
}
