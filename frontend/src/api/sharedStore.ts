import { useEffect, useState } from 'react';
import {
  CATEGORY_IMAGES,
  SITE_IMAGES,
  getProductImages,
  isLegacyPlaceholderImage,
} from '@/src/data/images';
import { PRODUCTS } from '@/src/data/products';
import { SELLERS } from '@/src/data/sellers';
import {
  CategorySlug,
  Order,
  OrderTimelineStatus,
  Product,
  ProductColor,
  ReturnRequest,
  ReturnStatus,
} from '@/src/types';
import {
  ActivityAuditLogItem,
  AdminCategoryNode,
  AdminCoupon,
  AdminCustomer,
  AdminNotificationItem,
  AdminOrder,
  AdminOrderStatus,
  AdminProduct,
  AdminReturnRecord,
  CmsPageRecord,
  FaqItem,
  FullStoreSettingsConfig,
  HomepageContentConfig,
  NavMenuItem,
  ShippingSettingsConfig,
} from '@/src/types/admin';

export const SHARED_STORAGE_KEYS = {
  PRODUCTS: 'lumora_admin_products_v1',
  CATEGORIES: 'lumora_admin_categories_v1',
  COLLECTIONS: 'lumora_admin_collections_v1',
  ORDERS_ADMIN: 'lumora_admin_orders_v3',
  ORDERS_STORE: 'lumora_orders_v1',
  RETURNS_ADMIN: 'lumora_admin_returns_full_v1',
  RETURNS_STORE: 'lumora_returns_v1',
  CUSTOMERS: 'lumora_admin_customers_v3',
  COUPONS: 'lumora_admin_coupons_v3',
  HOMEPAGE: 'lumora_admin_homepage_content_v1',
  CMS_PAGES: 'lumora_admin_cms_pages_v1',
  FAQS: 'lumora_admin_faqs_v1',
  MENUS: 'lumora_admin_menus_v1',
  FULL_SETTINGS: 'lumora_admin_full_settings_v1',
  SHIPPING_SETTINGS: 'lumora_admin_shipping_settings_v1',
  NOTIFICATIONS: 'lumora_admin_notifications_v1',
  AUDIT_LOG: 'lumora_admin_audit_log_v1',
  TEAM: 'lumora_admin_team_v2',
  REVIEWS_MOD: 'lumora_admin_reviews_mod_v3',
  TICKETS: 'lumora_admin_tickets_v3',
} as const;

export type StoreSyncScope =
  | 'products'
  | 'categories'
  | 'orders'
  | 'returns'
  | 'coupons'
  | 'homepage'
  | 'content'
  | 'settings'
  | 'notifications'
  | 'all';

export function emitStoreUpdated(scope: StoreSyncScope = 'all'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('lumora:store-updated', { detail: { scope } }));
}

export function useStoreSync(scopes?: StoreSyncScope[]): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<{ scope?: StoreSyncScope }>).detail;
      if (!scopes || !detail?.scope || detail.scope === 'all' || scopes.includes(detail.scope)) {
        setTick((t) => t + 1);
      }
    };
    const onStorage = () => {
      setTick((t) => t + 1);
    };
    window.addEventListener('lumora:store-updated', onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('lumora:store-updated', onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, [scopes?.join(',')]);
  return tick;
}

export function readSharedJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeSharedJson<T>(key: string, data: T, scope?: StoreSyncScope): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    if (scope) emitStoreUpdated(scope);
  } catch {
    // ignore storage quota errors
  }
}

const COLOR_HEX_LOOKUP: Record<string, string> = {
  'Warm Cream': '#DFD1BC',
  'Sage Olive': '#5D7466',
  Espresso: '#3D2E25',
  'Chalk White': '#FAF8F4',
  Sandstone: '#D4C2A6',
  'Blush Clay': '#E9B5B8',
  Charcoal: '#2B2B2B',
  Forest: '#214B40',
  Default: '#214B40',
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function adminProductToStoreProduct(ap: AdminProduct): Product {
  const base = PRODUCTS.find((p) => p.id === ap.id);
  const sizeOpt = ap.variantOptions.find((o) => o.name.toLowerCase() === 'size');
  const colorOpt = ap.variantOptions.find((o) => o.name.toLowerCase() === 'color');
  const sizes = sizeOpt?.values.length ? sizeOpt.values : base?.sizes || ['One Size'];
  const colors: ProductColor[] = colorOpt?.values.length
    ? colorOpt.values.map((name) => {
        const existing = base?.colors.find((c) => c.name.toLowerCase() === name.toLowerCase());
        return existing || { name, hex: COLOR_HEX_LOOKUP[name] || '#8FA98A' };
      })
    : base?.colors || [{ name: 'Default', hex: '#214B40' }];

  const unavailableSizes = sizes.filter((s) => {
    const matching = ap.variants.filter((v) => v.options.Size === s);
    return matching.length > 0 && matching.every((v) => v.stock <= 0);
  });

  const sellerMatch = SELLERS.find((s) => s.name.toLowerCase() === ap.brand.toLowerCase());

  const hasLegacyImages =
    ap.images.length === 0 || ap.images.some((img) => isLegacyPlaceholderImage(img.url));
  const resolvedImages = !hasLegacyImages
    ? ap.images.map((img, idx) => ({
        url: img.url,
        alt: img.alt || ap.title,
        focalPoint: base?.images[idx]?.focalPoint,
        colorName: colors[idx % colors.length]?.name,
      }))
    : base?.images || getProductImages(ap.id, ap.title);

  return {
    ...(base || {
      rating: 4.9,
      reviewCount: 12,
      material: '100% Natural Studio Fibers',
      care: 'Handle gently following label instructions.',
      deliveryDaysByRegion: {
        'New York, USA': '2–3 Days',
        'London, UK': '2–3 Days',
        'Toronto, Canada': '3–4 Days',
        'Paris, France': '2–3 Days',
      },
      reviews: [],
      qa: [],
    }),
    id: ap.id,
    slug: ap.slug,
    sku: ap.sku,
    title: ap.title,
    brand: ap.brand,
    sellerId: sellerMatch?.id || base?.sellerId || 'seller-1',
    category: ap.category as CategorySlug,
    subCategory: ap.subCategory,
    price: ap.price,
    originalPrice: ap.compareAtPrice && ap.compareAtPrice > ap.price ? ap.compareAtPrice : undefined,
    stock: ap.stock,
    sizes,
    unavailableSizes,
    colors,
    images: resolvedImages,
    isNewArrival: ap.flags.newArrival,
    isTrending: ap.flags.featured,
    isBestSeller: ap.flags.featured || Boolean(base?.isBestSeller),
    isDeal: ap.flags.flashSale || Boolean(ap.compareAtPrice && ap.compareAtPrice > ap.price),
    dimensions: ap.dimensionsCm || base?.dimensions,
    description: base?.description && ap.descriptionHtml.includes(base.description)
      ? base.description
      : stripHtml(ap.descriptionHtml) || base?.description || ap.seoDescription,
  };
}

export function sanitizeAdminProductImages(ap: AdminProduct): AdminProduct {
  if (ap.images.length > 0 && ap.images.every((img) => !isLegacyPlaceholderImage(img.url))) {
    return ap;
  }
  const fresh = getProductImages(ap.id, ap.title);
  return {
    ...ap,
    images: fresh.map((img, i) => ({
      id: `${ap.id}-img-${i}`,
      url: img.url,
      alt: img.alt,
      isCover: i === 0,
    })),
  };
}

export function sanitizeHomepageImages(cfg: HomepageContentConfig): HomepageContentConfig {
  const heroUrl = isLegacyPlaceholderImage(cfg.hero?.imageUrl)
    ? SITE_IMAGES.heroModel.url
    : cfg.hero.imageUrl;
  const promoUrl = isLegacyPlaceholderImage(cfg.promoBanner?.imageUrl)
    ? SITE_IMAGES.promoBanner.url
    : cfg.promoBanner.imageUrl;

  const tiles = (cfg.categoryTiles || []).map((t) => {
    const catKey = t.id as CategorySlug;
    const mapped = CATEGORY_IMAGES[catKey];
    if (mapped && isLegacyPlaceholderImage(t.imageUrl)) {
      return { ...t, imageUrl: mapped.url };
    }
    return t;
  });

  // Deduplicate if an earlier seed wrote identical URLs across distinct category tiles
  const counts = new Map<string, number>();
  for (const t of tiles) {
    counts.set(t.imageUrl, (counts.get(t.imageUrl) || 0) + 1);
  }
  const dedupedTiles = tiles.map((t) => {
    const mapped = CATEGORY_IMAGES[t.id as CategorySlug];
    if (mapped && (counts.get(t.imageUrl) || 0) > 1) {
      return { ...t, imageUrl: mapped.url };
    }
    return t;
  });

  return {
    ...cfg,
    hero: { ...cfg.hero, imageUrl: heroUrl },
    promoBanner: { ...cfg.promoBanner, imageUrl: promoUrl },
    categoryTiles: dedupedTiles,
  };
}

export function getLiveStorefrontProducts(): Product[] {
  const adminProducts = readSharedJson<AdminProduct[]>(SHARED_STORAGE_KEYS.PRODUCTS);
  if (!adminProducts || adminProducts.length === 0) {
    return PRODUCTS;
  }
  return adminProducts.filter((p) => p.status === 'active').map(adminProductToStoreProduct);
}

export function getLiveAdminCoupons(): AdminCoupon[] {
  return readSharedJson<AdminCoupon[]>(SHARED_STORAGE_KEYS.COUPONS) || [];
}

export function getLiveHomepageConfig(): HomepageContentConfig | null {
  const raw = readSharedJson<HomepageContentConfig>(SHARED_STORAGE_KEYS.HOMEPAGE);
  return raw ? sanitizeHomepageImages(raw) : null;
}

export function getLiveCmsPageBySlug(slug: string): CmsPageRecord | null {
  const pages = readSharedJson<CmsPageRecord[]>(SHARED_STORAGE_KEYS.CMS_PAGES);
  if (!pages) return null;
  const clean = slug.startsWith('/') ? slug : `/${slug}`;
  return pages.find((p) => p.slug === clean) || null;
}

export function getLiveFaqs(): FaqItem[] | null {
  return readSharedJson<FaqItem[]>(SHARED_STORAGE_KEYS.FAQS);
}

export function getLiveMenus(): { header: NavMenuItem[]; footer: NavMenuItem[] } | null {
  return readSharedJson<{ header: NavMenuItem[]; footer: NavMenuItem[] }>(SHARED_STORAGE_KEYS.MENUS);
}

export function getLiveCategories(): AdminCategoryNode[] | null {
  return readSharedJson<AdminCategoryNode[]>(SHARED_STORAGE_KEYS.CATEGORIES);
}

export function getLiveFullSettings(): Partial<FullStoreSettingsConfig> {
  return readSharedJson<FullStoreSettingsConfig>(SHARED_STORAGE_KEYS.FULL_SETTINGS) || {};
}

export function getLiveShippingSettings(): Partial<ShippingSettingsConfig> {
  return readSharedJson<ShippingSettingsConfig>(SHARED_STORAGE_KEYS.SHIPPING_SETTINGS) || {};
}

export function mapAdminStatusToStoreStatus(s: AdminOrderStatus): OrderTimelineStatus {
  switch (s) {
    case 'Pending':
      return 'placed';
    case 'Confirmed':
      return 'confirmed';
    case 'Packed':
      return 'packed';
    case 'Shipped':
      return 'shipped';
    case 'Out for delivery':
      return 'out-for-delivery';
    case 'Delivered':
      return 'delivered';
    case 'Cancelled':
      return 'cancelled';
    default:
      return 'confirmed';
  }
}

export function mapAdminReturnStatusToStore(s: AdminReturnRecord['status']): ReturnStatus {
  if (s === 'approved' || s === 'pickup-scheduled') return 'pickup-scheduled';
  if (s === 'resolved' || s === 'rejected') return 'resolved';
  if (s === 'under-review') return 'under-review';
  return 'submitted';
}

export function syncAdminOrderToStorefront(adminOrder: AdminOrder): void {
  const storeOrders = readSharedJson<Order[]>(SHARED_STORAGE_KEYS.ORDERS_STORE) || [];
  const nextStatus = mapAdminStatusToStoreStatus(adminOrder.status);
  const exists = storeOrders.some((o) => o.id === adminOrder.id);

  if (exists) {
    const updated = storeOrders.map((o) =>
      o.id === adminOrder.id
        ? {
            ...o,
            status: nextStatus,
            courier: adminOrder.carrier || o.courier,
            trackingNumber: adminOrder.trackingNumber || o.trackingNumber,
            estimatedDelivery:
              nextStatus === 'delivered'
                ? `Delivered (${adminOrder.timeline[0]?.createdAt?.slice(0, 10) || 'Completed'})`
                : nextStatus === 'cancelled'
                  ? 'Cancelled — refund issued'
                  : o.estimatedDelivery,
          }
        : o
    );
    writeSharedJson(SHARED_STORAGE_KEYS.ORDERS_STORE, updated, 'orders');
  } else {
    const storefrontProducts = getLiveStorefrontProducts();
    const rebuilt: Order = {
      id: adminOrder.id,
      createdAt: adminOrder.createdAt,
      items: adminOrder.items.map((item) => {
        const prod =
          storefrontProducts.find((p) => p.id === item.productId) ||
          PRODUCTS.find((p) => p.id === item.productId) ||
          PRODUCTS[0];
        const parts = item.variantLabel.split('/').map((s) => s.trim());
        return {
          id: item.id,
          product: prod,
          size: parts[0] || 'One Size',
          color: { name: parts[1] || 'Default', hex: '#214B40' },
          quantity: item.quantity,
          snapshotPrice: item.unitPrice,
        };
      }),
      subtotal: adminOrder.subtotal,
      discount: adminOrder.discount,
      tax: adminOrder.tax,
      shippingFee: adminOrder.shippingFee,
      total: adminOrder.total,
      paymentMethod: adminOrder.paymentMethod,
      shippingAddress: adminOrder.shippingAddress,
      billingAddress: adminOrder.billingAddress,
      status: nextStatus,
      courier: adminOrder.carrier || 'DHL Express',
      trackingNumber: adminOrder.trackingNumber || 'DHL-Pending',
      estimatedDelivery: nextStatus === 'delivered' ? 'Delivered' : '2–4 Business Days',
      email: adminOrder.customerEmail,
    };
    writeSharedJson(SHARED_STORAGE_KEYS.ORDERS_STORE, [rebuilt, ...storeOrders], 'orders');
  }
}

export function pushAdminNotification(item: Omit<AdminNotificationItem, 'id' | 'read'>): void {
  const existing = readSharedJson<AdminNotificationItem[]>(SHARED_STORAGE_KEYS.NOTIFICATIONS) || [];
  const next: AdminNotificationItem = {
    ...item,
    id: `anot-${Date.now()}`,
    read: false,
  };
  writeSharedJson(SHARED_STORAGE_KEYS.NOTIFICATIONS, [next, ...existing].slice(0, 30), 'notifications');
}

export function recordAuditLog(entry: Omit<ActivityAuditLogItem, 'id' | 'timestamp'>): void {
  const existing = readSharedJson<ActivityAuditLogItem[]>(SHARED_STORAGE_KEYS.AUDIT_LOG) || [];
  const next: ActivityAuditLogItem = {
    ...entry,
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
  writeSharedJson(SHARED_STORAGE_KEYS.AUDIT_LOG, [next, ...existing].slice(0, 150));
}

export function syncStorefrontOrderToAdmin(order: Order): void {
  // 1. Add to Admin Orders
  const adminOrders = readSharedJson<AdminOrder[]>(SHARED_STORAGE_KEYS.ORDERS_ADMIN) || [];
  if (!adminOrders.some((o) => o.id === order.id)) {
    const newAdminOrder: AdminOrder = {
      id: order.id,
      orderNumber: `#${order.id}`,
      customerId: `cust-${order.email || order.id}`,
      customerName: order.shippingAddress.fullName,
      customerEmail: order.email || 'guest@lumora.store',
      customerPhone: order.shippingAddress.phone,
      createdAt: order.createdAt,
      items: order.items.map((item, idx) => ({
        id: `${order.id}-li-${idx}`,
        productId: item.product.id,
        title: item.product.title,
        sku: item.product.sku || item.product.id.toUpperCase(),
        variantLabel: item.color ? `${item.size} / ${item.color.name}` : item.size,
        imageUrl: item.product.images[0]?.url || '',
        quantity: item.quantity,
        unitPrice: item.snapshotPrice ?? item.product.price,
      })),
      subtotal: order.subtotal,
      discount: order.discount,
      shippingFee: order.shippingFee,
      tax: order.tax || 0,
      total: order.total,
      refundedAmount: 0,
      status: order.status === 'placed' ? 'Pending' : 'Confirmed',
      paymentStatus: order.paymentMethod === 'cod' ? 'Pending' : 'Paid',
      fulfillmentStatus: 'Unfulfilled',
      paymentMethod: order.paymentMethod,
      shippingAddress: order.shippingAddress,
      billingAddress: order.billingAddress || order.shippingAddress,
      carrier: order.courier,
      trackingNumber: order.trackingNumber,
      riskLevel: order.total > 450 ? 'Medium' : 'Low',
      internalNotes: order.orderNote ? [order.orderNote] : [],
      timeline: [
        {
          id: `ev-${Date.now()}`,
          title: 'Order placed via storefront checkout',
          detail: `${order.items.length} item(s) · Total $${order.total.toFixed(2)}`,
          actor: order.shippingAddress.fullName,
          createdAt: order.createdAt.slice(0, 16).replace('T', ' '),
          type: 'system',
        },
      ],
    };
    writeSharedJson(SHARED_STORAGE_KEYS.ORDERS_ADMIN, [newAdminOrder, ...adminOrders], 'orders');
  }

  // 2. Deduct product & variant stock in Admin Products
  const adminProducts = readSharedJson<AdminProduct[]>(SHARED_STORAGE_KEYS.PRODUCTS);
  if (adminProducts && adminProducts.length > 0) {
    let changed = false;
    const nextProducts = adminProducts.map((ap) => {
      const boughtItems = order.items.filter((i) => i.product.id === ap.id);
      if (boughtItems.length === 0) return ap;
      changed = true;
      const totalBought = boughtItems.reduce((s, i) => s + i.quantity, 0);
      const nextVariants = ap.variants.map((v) => {
        const match = boughtItems.find(
          (bi) =>
            v.options.Size === bi.size &&
            (!v.options.Color || v.options.Color.toLowerCase() === bi.color?.name.toLowerCase())
        );
        return match ? { ...v, stock: Math.max(0, v.stock - match.quantity) } : v;
      });
      return {
        ...ap,
        variants: nextVariants,
        stock: Math.max(0, ap.stock - totalBought),
        updatedAt: new Date().toISOString(),
      };
    });
    if (changed) writeSharedJson(SHARED_STORAGE_KEYS.PRODUCTS, nextProducts, 'products');
  }

  // 3. Increment coupon usage if applied
  if (order.couponCode) {
    const coupons = readSharedJson<AdminCoupon[]>(SHARED_STORAGE_KEYS.COUPONS);
    if (coupons) {
      const updatedCoupons = coupons.map((c) =>
        c.code.toUpperCase() === order.couponCode?.toUpperCase()
          ? { ...c, usageCount: c.usageCount + 1 }
          : c
      );
      writeSharedJson(SHARED_STORAGE_KEYS.COUPONS, updatedCoupons, 'coupons');
    }
  }

  // 4. Update or insert Admin Customer record
  const customers = readSharedJson<AdminCustomer[]>(SHARED_STORAGE_KEYS.CUSTOMERS);
  if (customers) {
    const emailLower = (order.email || 'guest@lumora.store').toLowerCase();
    const existing = customers.find((c) => c.email.toLowerCase() === emailLower);
    const nextCustomers = existing
      ? customers.map((c) =>
          c.email.toLowerCase() === emailLower
            ? {
                ...c,
                ordersCount: c.ordersCount + 1,
                totalSpent: Number((c.totalSpent + order.total).toFixed(2)),
                loyaltyPoints: c.loyaltyPoints + Math.round(order.total * 2),
                lastOrderAt: order.createdAt.slice(0, 10),
                timeline: [
                  {
                    id: `ct-${Date.now()}`,
                    title: `Placed storefront order #${order.id} ($${order.total.toFixed(2)})`,
                    createdAt: order.createdAt.slice(0, 16).replace('T', ' '),
                  },
                  ...c.timeline,
                ],
              }
            : c
        )
      : [
          {
            id: `cust-${Date.now()}`,
            name: order.shippingAddress.fullName,
            email: order.email || 'guest@lumora.store',
            phone: order.shippingAddress.phone,
            city: order.shippingAddress.city,
            country: order.shippingAddress.country,
            ordersCount: 1,
            totalSpent: order.total,
            loyaltyTier: 'Bronze',
            loyaltyPoints: Math.round(order.total * 2),
            storeCredit: 0,
            lastOrderAt: order.createdAt.slice(0, 10),
            acceptsMarketing: false,
            segment: 'New',
            tags: ['storefront-checkout'],
            notes: [],
            blocked: false,
            addresses: [
              {
                id: `addr-${Date.now()}`,
                label: 'Shipping',
                fullAddress: order.shippingAddress.fullAddress,
                city: order.shippingAddress.city,
                state: order.shippingAddress.state,
                postalCode: order.shippingAddress.postalCode,
                country: order.shippingAddress.country,
                isDefault: true,
              },
            ],
            timeline: [
              {
                id: `ct-${Date.now()}`,
                title: `First order placed #${order.id} ($${order.total.toFixed(2)})`,
                createdAt: order.createdAt.slice(0, 16).replace('T', ' '),
              },
            ],
          } as AdminCustomer,
          ...customers,
        ];
    writeSharedJson(SHARED_STORAGE_KEYS.CUSTOMERS, nextCustomers);
  }

  // 5. Push Admin Notification & Audit Log
  pushAdminNotification({
    title: `New storefront order #${order.id}`,
    description: `${order.shippingAddress.fullName} ordered ${order.items.length} item(s) · $${order.total.toFixed(2)}`,
    category: 'order',
    createdAt: 'Just now',
    to: `/admin/orders/${order.id}`,
  });

  recordAuditLog({
    module: 'order',
    action: 'Order placed on Storefront',
    targetLabel: `#${order.id}`,
    actor: order.shippingAddress.fullName,
    changes: [{ field: 'status', before: 'Checkout', after: order.status }],
  });
}

export function syncStorefrontReturnToAdmin(req: ReturnRequest, order?: Order | null): void {
  const adminReturns = readSharedJson<AdminReturnRecord[]>(SHARED_STORAGE_KEYS.RETURNS_ADMIN) || [];
  if (!adminReturns.some((r) => r.id === req.id)) {
    const newRec: AdminReturnRecord = {
      id: req.id,
      orderId: req.orderId,
      customerName: order?.shippingAddress.fullName || 'Storefront Customer',
      customerEmail: order?.email || 'customer@lumora.store',
      productId: order?.items[0]?.product.id || 'prod-1',
      productTitle: req.productTitle,
      sku: order?.items[0]?.product.sku || 'LUM-RET',
      quantity: 1,
      reason: req.reason,
      details: req.details,
      resolution: req.resolution,
      refundMethod: req.refundMethod || 'original',
      estimatedRefund: req.estimatedRefund || 0,
      restockItem: true,
      returnLabelCode: req.returnLabelCode,
      carrier: 'DHL Express',
      photos: req.photos || [],
      status: 'submitted',
      timeline: [
        {
          id: `rt-${Date.now()}`,
          title: 'Return submitted from storefront portal',
          detail: req.reason,
          actor: order?.shippingAddress.fullName || 'Customer',
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        },
      ],
      createdAt: req.createdAt,
    };
    writeSharedJson(SHARED_STORAGE_KEYS.RETURNS_ADMIN, [newRec, ...adminReturns], 'returns');
  }

  pushAdminNotification({
    title: `New return request ${req.id}`,
    description: `${req.productTitle} from order #${req.orderId} (${req.reason})`,
    category: 'return',
    createdAt: 'Just now',
    to: '/admin/returns',
  });
}

export function syncAdminReturnToStorefront(adminReturn: AdminReturnRecord): void {
  const storeReturns = readSharedJson<ReturnRequest[]>(SHARED_STORAGE_KEYS.RETURNS_STORE) || [];
  const nextStatus = mapAdminReturnStatusToStore(adminReturn.status);
  const exists = storeReturns.some((r) => r.id === adminReturn.id);

  if (exists) {
    const next = storeReturns.map((r) =>
      r.id === adminReturn.id
        ? {
            ...r,
            status: nextStatus,
            refundMethod: adminReturn.refundMethod,
            returnLabelCode: adminReturn.returnLabelCode || r.returnLabelCode,
            estimatedRefund: adminReturn.estimatedRefund,
          }
        : r
    );
    writeSharedJson(SHARED_STORAGE_KEYS.RETURNS_STORE, next, 'returns');
  } else {
    const rebuilt: ReturnRequest = {
      id: adminReturn.id,
      orderId: adminReturn.orderId,
      productTitle: adminReturn.productTitle,
      items: [adminReturn.productTitle],
      reason: adminReturn.reason,
      details: adminReturn.details,
      resolution: adminReturn.resolution,
      refundMethod: adminReturn.refundMethod,
      returnLabelCode: adminReturn.returnLabelCode,
      estimatedRefund: adminReturn.estimatedRefund,
      photos: adminReturn.photos,
      status: nextStatus,
      createdAt: adminReturn.createdAt.slice(0, 10),
    };
    writeSharedJson(SHARED_STORAGE_KEYS.RETURNS_STORE, [rebuilt, ...storeReturns], 'returns');
  }
}
