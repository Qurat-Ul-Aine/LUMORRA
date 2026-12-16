import { format, subDays } from 'date-fns';
import { PRODUCT_IMAGES, isLegacyPlaceholderImage } from '@/src/data/images';
import { PRODUCTS } from '@/src/data/products';
import { SHARED_STORAGE_KEYS, readSharedJson } from '@/src/api/sharedStore';
import {
  ActivityAuditLogItem,
  AdminModerationReview,
  AdminNotificationItem,
  AdminProductQuestion,
  DashboardMetrics,
  DateRangePreset,
  SupportTicket,
} from '@/src/types/admin';
import { getAdminOrders } from './ordersApi';
import { getAdminProducts } from './productsApi';
import { readAdminStorage, simulateAdminNetwork, writeAdminStorage } from './storage';

const REVIEWS_MOD_KEY = SHARED_STORAGE_KEYS.REVIEWS_MOD;
const NOTIFICATIONS_KEY = SHARED_STORAGE_KEYS.NOTIFICATIONS;
const TICKETS_KEY = SHARED_STORAGE_KEYS.TICKETS;
const QA_KEY = 'lumora_admin_qa_v1';

const REVIEW_AUTHORS = [
  { name: 'Camille Moreau', city: 'Paris' },
  { name: 'Lucas Meyer', city: 'Berlin' },
  { name: 'Maya Patel', city: 'Toronto' },
  { name: 'Claire Bennett', city: 'San Francisco' },
  { name: 'Mateo Alvarez', city: 'Austin' },
  { name: 'Sora Takahashi', city: 'Tokyo' },
  { name: 'Amelie Girard', city: 'Lyon' },
  { name: 'Owen Brooks', city: 'London' },
];

function buildSeedModReviews(): AdminModerationReview[] {
  const core: AdminModerationReview[] = [
    {
      id: 'mrev-1',
      productId: 'prod-1',
      productTitle: 'Luxe Handbag',
      authorName: 'Camille Moreau',
      city: 'Paris',
      rating: 5,
      title: 'Hardware clasp feels reassuringly solid',
      comment: 'Carried through rainy mornings all week—the vegetable-tanned leather wiped right clean.',
      photos: [PRODUCT_IMAGES['prod-1'][1].url],
      createdAt: '2026-12-09',
      status: 'Pending',
    },
    {
      id: 'mrev-2',
      productId: 'prod-2',
      productTitle: 'Linen Shirt',
      authorName: 'Lucas Meyer',
      city: 'Berlin',
      rating: 4,
      title: 'Crisp weave, slightly relaxed sleeve',
      comment: 'Very breathable 175 GSM European flax. Took my normal medium and cuffed once.',
      createdAt: '2026-12-08',
      status: 'Pending',
    },
    {
      id: 'mrev-3',
      productId: 'prod-3',
      productTitle: 'Minimal Sneakers',
      authorName: 'Maya Patel',
      city: 'Toronto',
      rating: 5,
      title: 'Zero break-in needed out of the box',
      comment: 'Walked 8km on day one around downtown without a single blister.',
      createdAt: '2026-12-07',
      status: 'Approved',
    },
  ];

  const titles = [
    'Tailoring and finish exceed expectations',
    'True to size and effortless to pair daily',
    'Substantial weight without feeling stiff',
    'Subtle tone matches website photos closely',
    'Thoughtful packaging and crisp stitching',
  ];

  const extra: AdminModerationReview[] = Array.from({ length: 37 }).map((_, i) => {
    const prod = PRODUCTS[(i * 3) % PRODUCTS.length];
    const auth = REVIEW_AUTHORS[i % REVIEW_AUTHORS.length];
    const statuses: AdminModerationReview['status'][] = ['Approved', 'Approved', 'Approved', 'Pending', 'Rejected'];
    const status = statuses[i % statuses.length];
    const day = new Date(new Date('2026-12-07').getTime() - i * 86400000).toISOString().slice(0, 10);
    return {
      id: `mrev-${i + 4}`,
      productId: prod.id,
      productTitle: prod.title,
      authorName: auth.name,
      city: auth.city,
      rating: i % 9 === 0 ? 3 : i % 4 === 0 ? 4 : 5,
      title: titles[i % titles.length],
      comment: `Ordered ${prod.title} in ${prod.colors[0]?.name || 'Warm Cream'}. Arrived neatly pressed in plastic-free wrapping.`,
      photos: i % 3 === 0 && prod.images[0]?.url ? [prod.images[0].url] : undefined,
      createdAt: day,
      status,
      featured: i % 7 === 0 && status === 'Approved',
    };
  });

  return [...core, ...extra];
}

const SEED_NOTIFICATIONS: AdminNotificationItem[] = [
  {
    id: 'anot-1',
    title: 'High-risk order flagged',
    description: 'Order #LUM-2026-8477 has billing/shipping country mismatch.',
    category: 'order',
    createdAt: '18 mins ago',
    read: false,
    to: '/admin/orders/LUM-2026-8477',
  },
  {
    id: 'anot-2',
    title: 'Low stock threshold alert',
    description: '4 product variants have 5 or fewer units left.',
    category: 'stock',
    createdAt: '1 hr ago',
    read: false,
    to: '/admin/inventory',
  },
  {
    id: 'anot-3',
    title: '8 reviews awaiting moderation',
    description: 'Verified buyer reviews ready for publishing.',
    category: 'review',
    createdAt: '3 hrs ago',
    read: false,
    to: '/admin/reviews',
  },
  {
    id: 'anot-4',
    title: 'Return pickup scheduled',
    description: 'RET-4092 awaiting courier scan inspection.',
    category: 'return',
    createdAt: 'Yesterday',
    read: true,
    to: '/admin/returns',
  },
];

export async function getDashboardMetrics(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): Promise<DashboardMetrics> {
  const [products, orders] = await Promise.all([getAdminProducts(), getAdminOrders()]);

  const daysMap: Record<DateRangePreset, number> = {
    today: 1,
    '7d': 7,
    '30d': 30,
    '90d': 90,
    custom: 14,
  };
  let pointsCount = daysMap[preset] || 30;
  if (preset === 'custom' && customStart && customEnd) {
    const diff = Math.max(
      1,
      Math.round((new Date(customEnd).getTime() - new Date(customStart).getTime()) / 86400000) + 1
    );
    pointsCount = Math.min(90, diff);
  }

  const cutoff = new Date('2026-12-09T23:59:59Z').getTime() - pointsCount * 86400000;
  const scopedOrders = orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return Number.isNaN(t) ? true : t >= cutoff;
  });

  const nonCancelled = scopedOrders.filter((o) => o.status !== 'Cancelled');
  const revenueValue = Number(nonCancelled.reduce((s, o) => s + o.total, 0).toFixed(2));
  const ordersValue = scopedOrders.length;
  const aovValue = ordersValue > 0 ? Number((revenueValue / Math.max(1, nonCancelled.length)).toFixed(2)) : 0;
  const refundsValue = Number(scopedOrders.reduce((s, o) => s + o.refundedAmount, 0).toFixed(2));
  const scaleFactor = pointsCount / 30;
  const newCustomersValue = Math.max(3, Math.round(64 * scaleFactor));
  const conversionValue = Number((3.42 + (preset === '7d' ? 0.24 : 0)).toFixed(2));

  const seriesCount = Math.min(14, Math.max(6, pointsCount));
  const today = new Date('2026-12-09T12:00:00Z');
  const salesOverTime = Array.from({ length: seriesCount }).map((_, idx) => {
    const day = subDays(today, seriesCount - 1 - idx);
    const slice = nonCancelled.filter((_, oi) => oi % seriesCount === idx);
    const liveSum = slice.reduce((s, o) => s + o.total, 0);
    const current = Math.round(liveSum + 380 * Math.max(0.5, scaleFactor));
    const previous = Math.round(current * (0.86 + (idx % 3) * 0.04));
    return {
      label: format(day, 'MMM d'),
      current: Math.max(120, current),
      previous: Math.max(100, previous),
    };
  });

  const statusBuckets = ['Confirmed', 'Pending', 'Packed', 'Shipped', 'Delivered', 'Cancelled'].map(
    (statusName, idx) => {
      const realCount = scopedOrders.filter((o) =>
        statusName === 'Shipped'
          ? o.status === 'Shipped' || o.status === 'Out for delivery'
          : o.status === statusName
      ).length;
      const palette = ['#214B40', '#C8A96A', '#8FA98A', '#4A6B60', '#EBC3C3', '#B42318'];
      return {
        name: statusName,
        value: realCount,
        color: palette[idx],
      };
    }
  );

  const revenueByCategory = [
    { category: 'Women', revenue: Math.round(revenueValue * 0.32) },
    { category: 'Accessories', revenue: Math.round(revenueValue * 0.26) },
    { category: 'Men', revenue: Math.round(revenueValue * 0.19) },
    { category: 'Home & Living', revenue: Math.round(revenueValue * 0.14) },
    { category: 'Beauty', revenue: Math.round(revenueValue * 0.09) },
  ];

  const trafficSources = [
    { source: 'Organic Search', sessions: Math.round(8420 * scaleFactor), conversionPct: 4.1, sharePct: 38 },
    { source: 'Direct', sessions: Math.round(5310 * scaleFactor), conversionPct: 4.8, sharePct: 24 },
    { source: 'Instagram & Social', sessions: Math.round(4420 * scaleFactor), conversionPct: 2.6, sharePct: 20 },
    { source: 'Lumora Circle Email', sessions: Math.round(2650 * scaleFactor), conversionPct: 6.2, sharePct: 12 },
    { source: 'Referrals', sessions: Math.round(1330 * scaleFactor), conversionPct: 5.4, sharePct: 6 },
  ];

  const prodUnits = new Map<string, number>();
  nonCancelled.forEach((o) =>
    o.items.forEach((it) => prodUnits.set(it.productId, (prodUnits.get(it.productId) || 0) + it.quantity))
  );
  const topProducts = [...products]
    .sort((a, b) => (prodUnits.get(b.id) || 0) - (prodUnits.get(a.id) || 0))
    .slice(0, 5)
    .map((p) => {
      const u = prodUnits.get(p.id) || 6;
      return {
        id: p.id,
        title: p.title,
        imageUrl: p.images[0]?.url || '',
        units: u,
        revenue: Math.round(p.price * u),
        stock: p.stock,
      };
    });

  const liveAudit = readSharedJson<ActivityAuditLogItem[]>(SHARED_STORAGE_KEYS.AUDIT_LOG);
  const activityFeed =
    liveAudit && liveAudit.length > 0
      ? liveAudit.slice(0, 6).map((a) => ({
          id: a.id,
          message: `${a.action}: ${a.targetLabel}`,
          actor: a.actor,
          time: a.timestamp,
        }))
      : [
          {
            id: 'act-1',
            message: 'New order #LUM-2026-8490 confirmed ($116.64)',
            actor: 'Claire Bennett',
            time: '12m ago',
          },
          {
            id: 'act-2',
            message: 'Stock restocked +6 units for Luxe Handbag (Warm Cream)',
            actor: 'Marcus Reid',
            time: '48m ago',
          },
          {
            id: 'act-3',
            message: 'Fraud Shield flagged #LUM-2026-8477 for review',
            actor: 'System',
            time: '2h ago',
          },
          {
            id: 'act-4',
            message: 'Coupon WELCOME10 redeemed 14 times today',
            actor: 'Marketing',
            time: '3h ago',
          },
        ];

  return simulateAdminNetwork(
    {
      kpis: {
        revenue: {
          value: revenueValue,
          changePct: 14.2,
          sparkline: salesOverTime.map((d) => d.current),
        },
        orders: {
          value: ordersValue,
          changePct: 9.8,
          sparkline: [12, 14, 13, 18, 17, 22, Math.max(8, Math.round(ordersValue / 5))],
        },
        aov: {
          value: aovValue,
          changePct: 4.1,
          sparkline: [98, 102, 101, 106, 109, 108, aovValue],
        },
        conversionRate: {
          value: conversionValue,
          changePct: 0.6,
          sparkline: [2.9, 3.0, 3.1, 3.2, 3.3, 3.35, conversionValue],
        },
        newCustomers: {
          value: newCustomersValue,
          changePct: 11.4,
          sparkline: [6, 8, 9, 7, 11, 12, 13],
        },
        refunds: {
          value: refundsValue,
          changePct: -3.2,
          sparkline: [95, 82, 74, 80, 62, 54, 48],
        },
      },
      salesOverTime,
      ordersByStatus: statusBuckets,
      revenueByCategory,
      trafficSources,
      topProducts,
      activityFeed,
    },
    110
  );
}

function readSanitizedReviews(): AdminModerationReview[] {
  return readAdminStorage<AdminModerationReview[]>(REVIEWS_MOD_KEY, buildSeedModReviews()).map(
    (rev) => {
      if (!rev.photos || rev.photos.length === 0) return rev;
      const hasLegacy = rev.photos.some((p) => isLegacyPlaceholderImage(p));
      if (!hasLegacy) return rev;
      const prod = PRODUCTS.find((p) => p.id === rev.productId);
      const cleanUrl = prod?.images[1]?.url || prod?.images[0]?.url;
      return {
        ...rev,
        photos: cleanUrl ? [cleanUrl] : undefined,
      };
    }
  );
}

export async function getModerationReviews(): Promise<AdminModerationReview[]> {
  return simulateAdminNetwork(readSanitizedReviews(), 80);
}

export async function updateReviewModeration(
  reviewId: string,
  status: AdminModerationReview['status']
): Promise<AdminModerationReview[]> {
  const list = readSanitizedReviews();
  const next = list.map((r) => (r.id === reviewId ? { ...r, status } : r));
  writeAdminStorage(REVIEWS_MOD_KEY, next);
  return simulateAdminNetwork(next, 90);
}

export async function saveReviewModerationPatch(
  reviewId: string,
  patch: Partial<AdminModerationReview>
): Promise<AdminModerationReview[]> {
  const list = readSanitizedReviews();
  const next = list.map((r) => (r.id === reviewId ? { ...r, ...patch } : r));
  writeAdminStorage(REVIEWS_MOD_KEY, next);
  return simulateAdminNetwork(next, 90);
}

// Q&A Moderation
const SEED_QA: AdminProductQuestion[] = [
  {
    id: 'qa-1',
    productId: 'prod-1',
    productTitle: 'Luxe Handbag',
    askedBy: 'Miriam K.',
    question: 'Does a 13-inch iPad Air fit comfortably inside without straining the clasp?',
    answer: 'Yes—an iPad Air (11-inch) fits horizontally; a 13-inch sits slightly snug.',
    status: 'Pending',
    createdAt: '2026-12-09',
  },
  {
    id: 'qa-2',
    productId: 'prod-2',
    productTitle: 'Linen Shirt',
    askedBy: 'Jonas B.',
    question: 'Does the garment-washed flax shrink after cold machine washing?',
    answer: 'Pre-washed at the mill, so shrinkage is under 1% when line dried.',
    status: 'Published',
    createdAt: '2026-12-07',
  },
];

export async function getAdminProductQuestions(): Promise<AdminProductQuestion[]> {
  return simulateAdminNetwork(readAdminStorage<AdminProductQuestion[]>(QA_KEY, SEED_QA), 70);
}

export async function saveAdminProductQuestion(
  updated: AdminProductQuestion
): Promise<AdminProductQuestion[]> {
  const list = readAdminStorage<AdminProductQuestion[]>(QA_KEY, SEED_QA);
  const next = list.map((q) => (q.id === updated.id ? updated : q));
  writeAdminStorage(QA_KEY, next);
  return simulateAdminNetwork(next, 80);
}

export async function deleteAdminProductQuestion(id: string): Promise<AdminProductQuestion[]> {
  const next = readAdminStorage<AdminProductQuestion[]>(QA_KEY, SEED_QA).filter((q) => q.id !== id);
  writeAdminStorage(QA_KEY, next);
  return simulateAdminNetwork(next, 80);
}

// Support Inbox Tickets (15 seeded tickets)
function buildSeedTickets(): SupportTicket[] {
  const core: SupportTicket[] = [
    {
      id: 'tkt-1',
      ticketNumber: 'TKT-2104',
      subject: 'Address change before dispatch for #LUM-2026-8490',
      customerName: 'Claire Bennett',
      customerEmail: 'claire.bennett@example.com',
      orderId: 'LUM-2026-8490',
      status: 'Open',
      priority: 'High',
      assignee: 'Nadia Chen',
      createdAt: '2026-12-09 08:10',
      updatedAt: '2026-12-09 08:45',
      messages: [
        {
          id: 'tm-1',
          senderName: 'Claire Bennett',
          senderType: 'customer',
          body: 'Hi team, could you add buzzer code #14B to my delivery instructions before the courier picks up?',
          createdAt: '2026-12-09 08:10',
        },
        {
          id: 'tm-2',
          senderName: 'Nadia Chen',
          senderType: 'staff',
          isInternal: true,
          body: 'Checked DHL manifest — parcel not yet scanned. Safe to update shipping notes.',
          createdAt: '2026-12-09 08:45',
        },
      ],
    },
    {
      id: 'tkt-2',
      ticketNumber: 'TKT-2099',
      subject: 'Gift receipt request for holiday order',
      customerName: 'Sophia Laurent',
      customerEmail: 'sophia.laurent@example.com',
      orderId: 'LUM-2026-7904',
      status: 'Pending',
      priority: 'Normal',
      assignee: 'Elena Vance',
      createdAt: '2026-12-08 14:20',
      updatedAt: '2026-12-08 17:05',
      messages: [
        {
          id: 'tm-3',
          senderName: 'Sophia Laurent',
          senderType: 'customer',
          body: 'Bonjour! Could you email a price-hidden gift receipt PDF for order #LUM-2026-7904?',
          createdAt: '2026-12-08 14:20',
        },
      ],
    },
  ];

  const subjects = [
    'Question about European linen garment measurements',
    'Exchange sneakers from size 40 to 39',
    'VAT invoice PDF needed for business expense',
    'Tracking link has not updated for 24 hours',
    'Wholesale inquiry for ceramic tableware',
    'Store credit balance not appearing at checkout',
    'Damaged gift box corner upon courier drop-off',
    'Pickup readiness confirmation at SoHo Atelier',
  ];
  const staff = ['Nadia Chen', 'Priya Sharma', 'Elena Vance', 'Marcus Reid'];
  const priorities: SupportTicket['priority'][] = ['Normal', 'High', 'Low', 'Urgent'];
  const statuses: SupportTicket['status'][] = ['Open', 'Pending', 'Resolved', 'Closed'];

  const extra: SupportTicket[] = Array.from({ length: 13 }).map((_, idx) => {
    const num = 2098 - idx;
    const cust = REVIEW_AUTHORS[(idx + 2) % REVIEW_AUTHORS.length];
    const orderNum = `LUM-2026-${8480 - idx * 12}`;
    const day = new Date(new Date('2026-12-08T12:00:00Z').getTime() - idx * 86400000)
      .toISOString()
      .slice(0, 16)
      .replace('T', ' ');
    return {
      id: `tkt-${idx + 3}`,
      ticketNumber: `TKT-${num}`,
      subject: subjects[idx % subjects.length],
      customerName: cust.name,
      customerEmail: `${cust.name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
      orderId: orderNum,
      status: statuses[idx % statuses.length],
      priority: priorities[idx % priorities.length],
      assignee: staff[idx % staff.length],
      createdAt: day,
      updatedAt: day,
      messages: [
        {
          id: `tm-${idx + 10}`,
          senderName: cust.name,
          senderType: 'customer',
          body: `Hello Lumora support, reaching out regarding #${orderNum} — could you assist with ${subjects[idx % subjects.length].toLowerCase()}?`,
          createdAt: day,
        },
      ],
    };
  });

  return [...core, ...extra];
}

export async function getSupportTickets(): Promise<SupportTicket[]> {
  return simulateAdminNetwork(readAdminStorage<SupportTicket[]>(TICKETS_KEY, buildSeedTickets()), 70);
}

export async function saveSupportTickets(tickets: SupportTicket[]): Promise<SupportTicket[]> {
  writeAdminStorage(TICKETS_KEY, tickets);
  return simulateAdminNetwork(tickets, 80);
}

export async function getAdminNotifications(): Promise<AdminNotificationItem[]> {
  return simulateAdminNetwork(
    readAdminStorage<AdminNotificationItem[]>(NOTIFICATIONS_KEY, SEED_NOTIFICATIONS),
    60
  );
}

export async function markAdminNotificationRead(id: string): Promise<AdminNotificationItem[]> {
  const list = readAdminStorage<AdminNotificationItem[]>(NOTIFICATIONS_KEY, SEED_NOTIFICATIONS);
  const next = list.map((n) => (n.id === id ? { ...n, read: true } : n));
  writeAdminStorage(NOTIFICATIONS_KEY, next);
  return simulateAdminNetwork(next, 50);
}

export async function markAllAdminNotificationsRead(): Promise<AdminNotificationItem[]> {
  const list = readAdminStorage<AdminNotificationItem[]>(NOTIFICATIONS_KEY, SEED_NOTIFICATIONS);
  const next = list.map((n) => ({ ...n, read: true }));
  writeAdminStorage(NOTIFICATIONS_KEY, next);
  return simulateAdminNetwork(next, 50);
}
