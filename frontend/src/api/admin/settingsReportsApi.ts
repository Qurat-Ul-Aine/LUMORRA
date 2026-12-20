import { SELLERS } from '@/src/data/sellers';
import { STORE_CONFIG } from '@/src/config/store';
import {
  ActivityAuditLogItem,
  AdminApiKeyRecord,
  AdminCustomer,
  AdminOrder,
  AdminProduct,
  AdminRole,
  DateRangePreset,
  DetailedReportData,
  EmailTemplateConfig,
  FullStoreSettingsConfig,
  MarketplaceSellerRecord,
  RolePermissionMatrix,
  SellerApplication,
  SellerPayoutRequest,
  ShippingSettingsConfig,
  StaffLoginHistoryItem,
} from '@/src/types/admin';
import {
  SHARED_STORAGE_KEYS,
  emitStoreUpdated,
  readSharedJson,
  recordAuditLog,
  writeSharedJson,
} from '@/src/api/sharedStore';
import { getAdminOrders } from './ordersApi';
import { getAdminProducts } from './productsApi';
import { readAdminStorage, simulateAdminNetwork, writeAdminStorage } from './storage';

const FULL_SETTINGS_KEY = SHARED_STORAGE_KEYS.FULL_SETTINGS;
const SHIPPING_SETTINGS_KEY = SHARED_STORAGE_KEYS.SHIPPING_SETTINGS;
const EMAIL_TEMPLATES_KEY = 'lumora_admin_email_templates_v1';
const PERMISSIONS_MATRIX_KEY = 'lumora_admin_permissions_matrix_v1';
const LOGIN_HISTORY_KEY = 'lumora_admin_login_history_v1';
const API_KEYS_KEY = 'lumora_admin_api_keys_v1';
const SELLER_APPS_KEY = 'lumora_admin_seller_apps_v1';
const MARKETPLACE_SELLERS_KEY = 'lumora_admin_marketplace_sellers_v1';
const SELLER_PAYOUTS_KEY = 'lumora_admin_seller_payouts_v1';

const SEED_FULL_SETTINGS: FullStoreSettingsConfig = {
  brandName: STORE_CONFIG.brandName,
  logoUrl: '',
  faviconUrl: '',
  supportEmail: STORE_CONFIG.contact.email,
  supportPhone: STORE_CONFIG.contact.phone,
  storeAddress: '112 Mercer Street, Suite 4F, New York, NY 10012',
  defaultCurrency: 'USD',
  locale: 'en-US',
  orderIdFormat: 'LUM-{YYYY}-{NNNN}',
  timezone: 'America/New_York (EST)',
  weightUnit: 'kg',
  dimensionUnit: 'cm',
  guestCheckoutEnabled: true,
  requiredCheckoutFields: {
    phone: true,
    company: false,
    billingAddress: true,
  },
  taxRatePercent: Math.round(STORE_CONFIG.taxRate * 100),
  enableCod: true,
  enableGiftWrap: true,
  giftWrapFee: STORE_CONFIG.giftWrapFee,
  maintenanceMode: false,
  maintenanceMessage:
    'We are refreshing our seasonal archive and will be right back online shortly.',
  marketplaceEnabled: true,
  defaultCommissionPct: 14,
  notifications: {
    newOrderEmail: true,
    lowStockAlert: true,
    highRiskOrderAlert: true,
    dailySummaryDigest: false,
  },
  legalLinks: {
    privacyUrl: '/privacy',
    termsUrl: '/terms',
    returnsUrl: '/return-policy',
    cookiesUrl: '/cookies',
  },
};

const SEED_SHIPPING_SETTINGS: ShippingSettingsConfig = {
  freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
  standardShippingFee: STORE_CONFIG.standardShippingFee,
  expressShippingFee: STORE_CONFIG.expressShippingFee,
  zones: [
    {
      id: 'zn-na',
      name: 'North America',
      countries: ['United States', 'Canada'],
      rates: [
        {
          id: 'sr-1',
          name: 'Standard Tracked Ground',
          basis: 'price',
          minVal: 0,
          maxVal: 49.99,
          fee: 7,
          estimatedDays: '2–4 business days',
          carrier: 'DHL Tracked Ground',
        },
        {
          id: 'sr-2',
          name: 'Express Priority Air',
          basis: 'price',
          minVal: 0,
          maxVal: 9999,
          fee: 18,
          estimatedDays: '1–2 business days',
          carrier: 'DHL Express',
        },
      ],
    },
    {
      id: 'zn-eu',
      name: 'United Kingdom & Europe',
      countries: ['United Kingdom', 'France', 'Germany', 'Italy', 'Netherlands'],
      rates: [
        {
          id: 'sr-3',
          name: 'EU Tracked Courier (0–2 kg)',
          basis: 'weight',
          minVal: 0,
          maxVal: 2,
          fee: 9,
          estimatedDays: '2–4 business days',
          carrier: 'UPS Priority',
        },
        {
          id: 'sr-4',
          name: 'EU Heavy Parcel (2–10 kg)',
          basis: 'weight',
          minVal: 2.01,
          maxVal: 10,
          fee: 19,
          estimatedDays: '3–5 business days',
          carrier: 'UPS Priority',
        },
      ],
    },
    {
      id: 'zn-apac',
      name: 'Asia-Pacific & Middle East',
      countries: ['Australia', 'Singapore', 'UAE', 'Japan'],
      rates: [
        {
          id: 'sr-5',
          name: 'International Priority Air',
          basis: 'weight',
          minVal: 0,
          maxVal: 5,
          fee: 22,
          estimatedDays: '3–5 business days',
          carrier: 'FedEx International',
        },
      ],
    },
  ],
  carriers: [
    {
      id: 'car-dhl',
      name: 'DHL Express & Ground',
      code: 'DHL',
      trackingUrlTemplate: 'https://www.dhl.com/global-en/home/tracking.html?tracking-id={tracking}',
      estimatedWindow: '2–4 business days',
      enabled: true,
    },
    {
      id: 'car-ups',
      name: 'UPS Priority International',
      code: 'UPS',
      trackingUrlTemplate: 'https://www.ups.com/track?tracknum={tracking}',
      estimatedWindow: '2–5 business days',
      enabled: true,
    },
    {
      id: 'car-fedex',
      name: 'FedEx International Connect',
      code: 'FDX',
      trackingUrlTemplate: 'https://www.fedex.com/fedextrack/?trknbr={tracking}',
      estimatedWindow: '3–5 business days',
      enabled: true,
    },
    {
      id: 'car-courier',
      name: 'Same-Day Metro Courier',
      code: 'METRO',
      trackingUrlTemplate: '/track-order?id={tracking}',
      estimatedWindow: 'Same day (NYC & London)',
      enabled: false,
    },
  ],
  pickupLocations: [
    {
      id: 'pk-soho',
      name: 'Lumora SoHo Atelier',
      address: '112 Mercer St, New York, NY 10012',
      hours: 'Mon–Sun 10:00 AM – 7:00 PM',
      prepTime: 'Ready in 2 hours',
      enabled: true,
    },
    {
      id: 'pk-shoreditch',
      name: 'Lumora Shoreditch Studio',
      address: '48 Redchurch St, London E2 7DP',
      hours: 'Tue–Sun 10:30 AM – 6:30 PM',
      prepTime: 'Ready in 3 hours',
      enabled: true,
    },
    {
      id: 'pk-marais',
      name: 'Lumora Le Marais Showroom',
      address: '18 Rue de Saintonge, 75003 Paris',
      hours: 'Tue–Sat 11:00 AM – 7:00 PM',
      prepTime: 'Ready next business morning',
      enabled: false,
    },
  ],
  packingSlip: {
    headerNote: 'Thank you for choosing Lumora. Every piece is packed in plastic-free recycled kraft paper.',
    footerNote: 'Need a size swap or return? Visit /returns/new within 30 days with your order number.',
    showSku: true,
    showBarcode: true,
    showPrices: false,
  },
};

const SEED_EMAIL_TEMPLATES: EmailTemplateConfig[] = [
  {
    key: 'order-confirmation',
    label: 'Order Confirmation',
    subject: 'Your Lumora order {{order_number}} is confirmed',
    heading: 'Thank you for your order, {{customer_name}}',
    bodyHtml:
      '<p>We have received your order <strong>{{order_number}}</strong> and our studio team is preparing your items for dispatch.</p><p>Estimated delivery: <strong>{{estimated_delivery}}</strong>.</p>',
    footerText: 'Questions? Reply to support@lumora.store or track your parcel anytime.',
    enabled: true,
    updatedAt: '2026-12-08',
  },
  {
    key: 'order-shipped',
    label: 'Order Shipped',
    subject: 'Good news — order {{order_number}} is on its way',
    heading: 'Your parcel has left the studio',
    bodyHtml:
      '<p>Hi {{customer_name}}, your order <strong>{{order_number}}</strong> has been handed to <strong>{{carrier}}</strong>.</p><p>Tracking reference: <code>{{tracking_number}}</code></p>',
    footerText: 'Insured door-to-door courier delivery with 30-day complimentary returns.',
    enabled: true,
    updatedAt: '2026-12-07',
  },
  {
    key: 'refund-issued',
    label: 'Refund Confirmation',
    subject: 'Refund processed for {{order_number}}',
    heading: 'Your refund of {{refund_amount}} is on the way',
    bodyHtml:
      '<p>We have processed your refund for <strong>{{order_number}}</strong> back to your original payment method. Please allow 3–5 business days for your bank statement to update.</p>',
    footerText: 'Thank you for shopping thoughtfully with Lumora.',
    enabled: true,
    updatedAt: '2026-12-04',
  },
  {
    key: 'welcome',
    label: 'Welcome to Lumora Circle',
    subject: 'Welcome to Lumora — take 10% off with WELCOME10',
    heading: 'Welcome to quiet, enduring craft',
    bodyHtml:
      '<p>Hi {{customer_name}}, thank you for creating your account. Enjoy <strong>10% off</strong> your first order with code <code>WELCOME10</code>.</p>',
    footerText: 'Manage email preferences anytime inside your Account dashboard.',
    enabled: true,
    updatedAt: '2026-12-01',
  },
  {
    key: 'abandoned-cart',
    label: 'Abandoned Cart Recovery',
    subject: 'Still deciding? Your Lumora bag is waiting',
    heading: 'We saved your selection for you',
    bodyHtml:
      '<p>Hi {{customer_name}}, the pieces in your bag are still in stock—including {{top_item}}. Complete checkout anytime before inventory runs low.</p>',
    footerText: 'Complimentary tracked shipping applies automatically on orders over $50.',
    enabled: true,
    updatedAt: '2026-12-02',
  },
];

const ALL_MODULES = [
  'overview',
  'catalog',
  'sales',
  'customers',
  'marketing',
  'content',
  'finance',
  'settings',
] as const;

function buildDefaultPermissionsMatrix(): RolePermissionMatrix {
  const buildRole = (
    allowedView: readonly string[],
    canCreate: boolean,
    canEdit: boolean,
    canDelete: boolean
  ) => {
    const rec = {} as Record<
      (typeof ALL_MODULES)[number],
      { view: boolean; create: boolean; edit: boolean; delete: boolean }
    >;
    for (const mod of ALL_MODULES) {
      const has = allowedView.includes(mod);
      rec[mod] = {
        view: has,
        create: has && canCreate,
        edit: has && canEdit,
        delete: has && canDelete,
      };
    }
    return rec;
  };
  return {
    'Super Admin': buildRole(ALL_MODULES, true, true, true),
    Manager: buildRole(['overview', 'catalog', 'sales', 'customers', 'marketing', 'content', 'finance'], true, true, false),
    Support: buildRole(['overview', 'sales', 'customers', 'content'], false, true, false),
    'Content Editor': buildRole(['overview', 'catalog', 'content'], true, true, false),
  };
}

const SEED_LOGIN_HISTORY: StaffLoginHistoryItem[] = [
  {
    id: 'lh-1',
    userId: 'adm-1',
    userName: 'Elena Vance',
    email: 'elena@lumora.store',
    role: 'Super Admin',
    ipAddress: '192.0.2.14',
    device: 'MacBook Pro · Chrome 131',
    location: 'New York, US',
    timestamp: '2026-12-09 09:15',
    status: '2FA Verified',
  },
  {
    id: 'lh-2',
    userId: 'adm-2',
    userName: 'Marcus Reid',
    email: 'marcus@lumora.store',
    role: 'Manager',
    ipAddress: '198.51.100.42',
    device: 'Windows Desktop · Edge',
    location: 'London, UK',
    timestamp: '2026-12-09 08:40',
    status: '2FA Verified',
  },
  {
    id: 'lh-3',
    userId: 'adm-3',
    userName: 'Nadia Chen',
    email: 'nadia@lumora.store',
    role: 'Support',
    ipAddress: '203.0.113.88',
    device: 'iPad Pro · Safari',
    location: 'Toronto, CA',
    timestamp: '2026-12-08 18:22',
    status: 'Success',
  },
  {
    id: 'lh-4',
    userId: 'adm-4',
    userName: 'Julian Brooks',
    email: 'julian@lumora.store',
    role: 'Content Editor',
    ipAddress: '192.0.2.99',
    device: 'MacBook Air · Safari',
    location: 'Paris, FR',
    timestamp: '2026-12-08 16:05',
    status: 'Success',
  },
  {
    id: 'lh-5',
    userId: 'adm-5',
    userName: 'Priya Sharma',
    email: 'priya@lumora.store',
    role: 'Support',
    ipAddress: '203.0.113.19',
    device: 'ThinkPad X1 · Firefox',
    location: 'Berlin, DE',
    timestamp: '2026-12-08 11:32',
    status: '2FA Verified',
  },
  {
    id: 'lh-6',
    userId: 'adm-6',
    userName: 'Theo Lindqvist',
    email: 'theo@lumora.store',
    role: 'Manager',
    ipAddress: '198.51.100.7',
    device: 'Unknown Browser',
    location: 'Stockholm, SE',
    timestamp: '2026-12-07 22:14',
    status: 'Blocked',
  },
];

const SEED_AUDIT_LOG: ActivityAuditLogItem[] = [
  {
    id: 'aud-1',
    module: 'order',
    action: 'Updated tracking & fulfillment status',
    targetLabel: '#LUM-2026-8412',
    actor: 'Nadia Chen',
    timestamp: '2026-12-09 06:15',
    changes: [
      { field: 'status', before: 'Shipped', after: 'Out for delivery' },
      { field: 'trackingNumber', before: 'Pending', after: 'DHL-884920194' },
    ],
  },
  {
    id: 'aud-2',
    module: 'product',
    action: 'Updated product price & variant inventory',
    targetLabel: 'Luxe Handbag',
    actor: 'Marcus Reid',
    timestamp: '2026-12-08 14:20',
    changes: [
      { field: 'stock', before: '12', after: '18' },
      { field: 'compareAtPrice', before: '$155.00', after: '$165.00' },
    ],
  },
  {
    id: 'aud-3',
    module: 'settings',
    action: 'Adjusted free-shipping threshold',
    targetLabel: 'Shipping Configuration',
    actor: 'Elena Vance',
    timestamp: '2026-12-07 17:45',
    changes: [{ field: 'freeShippingThreshold', before: '$65.00', after: '$50.00' }],
  },
  {
    id: 'aud-4',
    module: 'staff',
    action: 'Enabled mandatory 2FA requirement',
    targetLabel: 'Marcus Reid (Manager)',
    actor: 'Elena Vance',
    timestamp: '2026-12-06 11:10',
    changes: [{ field: 'twoFactorEnabled', before: 'false', after: 'true' }],
  },
  {
    id: 'aud-5',
    module: 'coupon',
    action: 'Published holiday Buy 2 Get 1 promotion',
    targetLabel: 'BUY2GET1',
    actor: 'Julian Brooks',
    timestamp: '2026-12-05 09:30',
    changes: [{ field: 'active', before: 'false', after: 'true' }],
  },
];

const SEED_API_KEYS: AdminApiKeyRecord[] = [
  {
    id: 'key-1',
    name: 'Storefront Production Read Key',
    prefix: 'pk_live_lum_',
    secretPreview: 'pk_live_lum_••••••••••••••••8a4f',
    scopes: ['catalog:read', 'checkout:create', 'orders:read'],
    createdAt: '2026-09-14',
    lastUsed: '2 mins ago',
    active: true,
  },
  {
    id: 'key-2',
    name: 'Warehouse ERP Webhook Secret',
    prefix: 'sk_live_erp_',
    secretPreview: 'sk_live_erp_••••••••••••••••31c9',
    scopes: ['inventory:write', 'fulfillment:write'],
    createdAt: '2026-10-22',
    lastUsed: '41 mins ago',
    active: true,
  },
];

const SEED_SELLER_APPS: SellerApplication[] = [
  {
    id: 'app-1',
    studioName: 'Kōbe Indigo Textile Mill',
    applicantName: 'Kenji Takahashi',
    email: 'kenji@kobeindigo.jp',
    category: 'Women & Men Apparel',
    city: 'Kobe, Japan',
    taxId: 'JP-9041-8821-T',
    portfolioUrl: 'https://kobeindigo.example.com',
    documentStatus: 'Verified',
    notes: 'Submitted OEKO-TEX certificate, studio lookbook, and wholesale margin schedule.',
    status: 'Pending',
    submittedAt: '2026-12-08',
  },
  {
    id: 'app-2',
    studioName: 'Vespera Terracotta Studio',
    applicantName: 'Beatriz Alves',
    email: 'hello@vesperaceramics.pt',
    category: 'Home & Living',
    city: 'Lisbon, Portugal',
    taxId: 'PT-514209871',
    portfolioUrl: 'https://vesperaceramics.example.com',
    documentStatus: 'Pending Review',
    notes: 'Wood-fired stoneware bowls & tea vessels; awaiting packaging drop-test sheet.',
    status: 'Pending',
    submittedAt: '2026-12-06',
  },
];

const SEED_MARKETPLACE_SELLERS: MarketplaceSellerRecord[] = SELLERS.map((s, idx) => ({
  id: s.id,
  name: s.name,
  slug: s.slug,
  city: s.city,
  commissionPct: 12 + (idx % 4) * 2,
  totalOrders: 48 + idx * 19,
  grossRevenue: Number((4200 + idx * 1850.5).toFixed(2)),
  rating: s.rating,
  status: 'Active',
}));

const SEED_SELLER_PAYOUTS: SellerPayoutRequest[] = [
  {
    id: 'spay-1',
    sellerId: 'seller-2',
    sellerName: 'Meridian Leather',
    amount: 2840.5,
    ordersCount: 24,
    requestedAt: '2026-12-08',
    status: 'Pending',
  },
  {
    id: 'spay-2',
    sellerId: 'seller-1',
    sellerName: 'Atelier Verve',
    amount: 1965.0,
    ordersCount: 18,
    requestedAt: '2026-12-05',
    status: 'Approved',
  },
  {
    id: 'spay-3',
    sellerId: 'seller-3',
    sellerName: 'Kanso Home Studio',
    amount: 1420.75,
    ordersCount: 15,
    requestedAt: '2026-11-30',
    status: 'Paid',
  },
];

// Full Settings
export async function getFullStoreSettings(): Promise<FullStoreSettingsConfig> {
  return simulateAdminNetwork(readAdminStorage(FULL_SETTINGS_KEY, SEED_FULL_SETTINGS), 70);
}

export async function saveFullStoreSettings(
  next: FullStoreSettingsConfig,
  actor = 'Elena Vance'
): Promise<FullStoreSettingsConfig> {
  const prev = readAdminStorage(FULL_SETTINGS_KEY, SEED_FULL_SETTINGS);
  writeSharedJson(FULL_SETTINGS_KEY, next, 'settings');
  // Keep legacy storefront settings key in sync too
  writeAdminStorage('lumora_admin_store_settings_v1', {
    brandName: next.brandName,
    supportEmail: next.supportEmail,
    supportPhone: next.supportPhone,
    freeShippingThreshold:
      readAdminStorage(SHIPPING_SETTINGS_KEY, SEED_SHIPPING_SETTINGS).freeShippingThreshold,
    standardShippingFee:
      readAdminStorage(SHIPPING_SETTINGS_KEY, SEED_SHIPPING_SETTINGS).standardShippingFee,
    expressShippingFee:
      readAdminStorage(SHIPPING_SETTINGS_KEY, SEED_SHIPPING_SETTINGS).expressShippingFee,
    taxRatePercent: next.taxRatePercent,
    enableCod: next.enableCod,
    enableGiftWrap: next.enableGiftWrap,
    giftWrapFee: next.giftWrapFee,
  });

  const changes: { field: string; before: string; after: string }[] = [];
  if (prev.brandName !== next.brandName)
    changes.push({ field: 'brandName', before: prev.brandName, after: next.brandName });
  if (prev.maintenanceMode !== next.maintenanceMode)
    changes.push({
      field: 'maintenanceMode',
      before: String(prev.maintenanceMode),
      after: String(next.maintenanceMode),
    });
  if (prev.marketplaceEnabled !== next.marketplaceEnabled)
    changes.push({
      field: 'marketplaceEnabled',
      before: String(prev.marketplaceEnabled),
      after: String(next.marketplaceEnabled),
    });
  if (changes.length === 0) {
    changes.push({ field: 'storeSettings', before: 'saved', after: 'updated' });
  }
  recordAuditLog({
    module: 'settings',
    action: 'Updated store configuration',
    targetLabel: next.brandName,
    actor,
    changes,
  });
  return simulateAdminNetwork(next, 90);
}

// Shipping Settings
export async function getShippingSettings(): Promise<ShippingSettingsConfig> {
  return simulateAdminNetwork(readAdminStorage(SHIPPING_SETTINGS_KEY, SEED_SHIPPING_SETTINGS), 70);
}

export async function saveShippingSettings(
  next: ShippingSettingsConfig,
  actor = 'Elena Vance'
): Promise<ShippingSettingsConfig> {
  const prev = readAdminStorage(SHIPPING_SETTINGS_KEY, SEED_SHIPPING_SETTINGS);
  writeSharedJson(SHIPPING_SETTINGS_KEY, next, 'settings');
  recordAuditLog({
    module: 'settings',
    action: 'Updated shipping zones & rates',
    targetLabel: 'Shipping & Delivery',
    actor,
    changes: [
      {
        field: 'freeShippingThreshold',
        before: `$${prev.freeShippingThreshold}`,
        after: `$${next.freeShippingThreshold}`,
      },
      {
        field: 'standardShippingFee',
        before: `$${prev.standardShippingFee}`,
        after: `$${next.standardShippingFee}`,
      },
    ],
  });
  return simulateAdminNetwork(next, 90);
}

// Email Templates
export async function getEmailTemplates(): Promise<EmailTemplateConfig[]> {
  return simulateAdminNetwork(readAdminStorage(EMAIL_TEMPLATES_KEY, SEED_EMAIL_TEMPLATES), 70);
}

export async function saveEmailTemplate(
  tpl: EmailTemplateConfig,
  actor = 'Elena Vance'
): Promise<EmailTemplateConfig[]> {
  const list = readAdminStorage(EMAIL_TEMPLATES_KEY, SEED_EMAIL_TEMPLATES);
  const next = list.map((t) =>
    t.key === tpl.key ? { ...tpl, updatedAt: new Date().toISOString().slice(0, 10) } : t
  );
  writeAdminStorage(EMAIL_TEMPLATES_KEY, next);
  recordAuditLog({
    module: 'settings',
    action: 'Edited email template',
    targetLabel: tpl.label,
    actor,
    changes: [{ field: 'subject', before: 'previous', after: tpl.subject }],
  });
  return simulateAdminNetwork(next, 90);
}

// Permissions Matrix & Login History
export async function getPermissionsMatrix(): Promise<RolePermissionMatrix> {
  return simulateAdminNetwork(
    readAdminStorage(PERMISSIONS_MATRIX_KEY, buildDefaultPermissionsMatrix()),
    60
  );
}

export async function savePermissionsMatrix(
  matrix: RolePermissionMatrix,
  actor = 'Elena Vance'
): Promise<RolePermissionMatrix> {
  writeAdminStorage(PERMISSIONS_MATRIX_KEY, matrix);
  recordAuditLog({
    module: 'staff',
    action: 'Updated role permissions matrix',
    targetLabel: 'RBAC Matrix',
    actor,
    changes: [{ field: 'matrix', before: 'prior permissions', after: 'updated grid' }],
  });
  return simulateAdminNetwork(matrix, 80);
}

export async function getStaffLoginHistory(): Promise<StaffLoginHistoryItem[]> {
  return simulateAdminNetwork(readAdminStorage(LOGIN_HISTORY_KEY, SEED_LOGIN_HISTORY), 70);
}

// Activity Audit Log
export async function getActivityAuditLog(): Promise<ActivityAuditLogItem[]> {
  return simulateAdminNetwork(
    readAdminStorage(SHARED_STORAGE_KEYS.AUDIT_LOG, SEED_AUDIT_LOG),
    70
  );
}

// API Keys
export async function getAdminApiKeys(): Promise<AdminApiKeyRecord[]> {
  return simulateAdminNetwork(readAdminStorage(API_KEYS_KEY, SEED_API_KEYS), 60);
}

export async function saveAdminApiKeys(keys: AdminApiKeyRecord[]): Promise<AdminApiKeyRecord[]> {
  writeAdminStorage(API_KEYS_KEY, keys);
  return simulateAdminNetwork(keys, 80);
}

// Marketplace
export async function getMarketplaceData(): Promise<{
  applications: SellerApplication[];
  sellers: MarketplaceSellerRecord[];
  payouts: SellerPayoutRequest[];
}> {
  return simulateAdminNetwork(
    {
      applications: readAdminStorage(SELLER_APPS_KEY, SEED_SELLER_APPS),
      sellers: readAdminStorage(MARKETPLACE_SELLERS_KEY, SEED_MARKETPLACE_SELLERS),
      payouts: readAdminStorage(SELLER_PAYOUTS_KEY, SEED_SELLER_PAYOUTS),
    },
    80
  );
}

export async function saveMarketplaceApplications(
  apps: SellerApplication[]
): Promise<SellerApplication[]> {
  writeAdminStorage(SELLER_APPS_KEY, apps);
  return simulateAdminNetwork(apps, 90);
}

export async function saveMarketplaceSellers(
  sellers: MarketplaceSellerRecord[]
): Promise<MarketplaceSellerRecord[]> {
  writeAdminStorage(MARKETPLACE_SELLERS_KEY, sellers);
  return simulateAdminNetwork(sellers, 90);
}

export async function saveMarketplacePayouts(
  payouts: SellerPayoutRequest[]
): Promise<SellerPayoutRequest[]> {
  writeAdminStorage(SELLER_PAYOUTS_KEY, payouts);
  return simulateAdminNetwork(payouts, 90);
}

// Backup Export / Restore / Reset
export function exportFullWorkspaceBackupJson(): string {
  const payload: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('lumora_')) {
      try {
        payload[k] = JSON.parse(localStorage.getItem(k) || 'null');
      } catch {
        payload[k] = localStorage.getItem(k);
      }
    }
  }
  return JSON.stringify(
    { exportedAt: new Date().toISOString(), version: 'lumora-v3', storage: payload },
    null,
    2
  );
}

export function restoreWorkspaceBackupJson(jsonText: string): number {
  const parsed = JSON.parse(jsonText) as { storage?: Record<string, unknown> };
  const entries = parsed.storage || parsed;
  let count = 0;
  for (const [k, v] of Object.entries(entries)) {
    if (k.startsWith('lumora_')) {
      localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      count++;
    }
  }
  emitStoreUpdated('all');
  return count;
}

export function resetAllDemoSeedData(): void {
  const toRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('lumora_') && k !== 'lumora_admin_session_v1') {
      toRemove.push(k);
    }
  }
  toRemove.forEach((k) => localStorage.removeItem(k));
  emitStoreUpdated('all');
}

// Comprehensive Reports Engine
export async function getDetailedReports(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): Promise<DetailedReportData> {
  const [orders, products] = await Promise.all([getAdminOrders(), getAdminProducts()]);
  const customers = readSharedJson<AdminCustomer[]>(SHARED_STORAGE_KEYS.CUSTOMERS) || [];
  const coupons = readSharedJson(SHARED_STORAGE_KEYS.COUPONS) || [];

  const daysMap: Record<DateRangePreset, number> = {
    today: 1,
    '7d': 7,
    '30d': 30,
    '90d': 90,
    custom: 30,
  };
  let days = daysMap[preset] || 30;
  if (preset === 'custom' && customStart && customEnd) {
    days = Math.max(
      1,
      Math.min(
        90,
        Math.round((new Date(customEnd).getTime() - new Date(customStart).getTime()) / 86400000) + 1
      )
    );
  }

  const cutoff = new Date('2026-12-09T23:59:59Z').getTime() - days * 86400000;
  const scopedOrders = orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return Number.isNaN(t) ? true : t >= cutoff;
  });

  const nonCancelled = scopedOrders.filter((o) => o.status !== 'Cancelled');
  const grossSales = Number(nonCancelled.reduce((s, o) => s + o.subtotal, 0).toFixed(2));
  const discounts = Number(nonCancelled.reduce((s, o) => s + o.discount, 0).toFixed(2));
  const netSales = Number((grossSales - discounts).toFixed(2));
  const shippingCollected = Number(nonCancelled.reduce((s, o) => s + o.shippingFee, 0).toFixed(2));
  const taxesCollected = Number(nonCancelled.reduce((s, o) => s + o.tax, 0).toFixed(2));
  const refundsTotal = Number(scopedOrders.reduce((s, o) => s + o.refundedAmount, 0).toFixed(2));
  const ordersCount = scopedOrders.length;
  const aov = ordersCount > 0 ? Number((netSales / Math.max(1, nonCancelled.length)).toFixed(2)) : 0;

  // Timeline buckets
  const bucketCount = Math.min(12, Math.max(5, Math.round(days / (days > 30 ? 7 : 2))));
  const salesTimeline = Array.from({ length: bucketCount }).map((_, idx) => {
    const slice = scopedOrders.filter((_, i) => i % bucketCount === idx);
    const g = slice.reduce((s, o) => s + o.total, 0);
    return {
      label: days > 30 ? `Wk ${idx + 1}` : `Day ${idx + 1}`,
      gross: Number((g + 420).toFixed(2)),
      net: Number((g * 0.91 + 380).toFixed(2)),
      orders: slice.length,
    };
  });

  // Product performance + Inventory Valuation across all 60 products
  const unitMap = new Map<string, { units: number; rev: number }>();
  for (const ord of nonCancelled) {
    for (const item of ord.items) {
      const prev = unitMap.get(item.productId) || { units: 0, rev: 0 };
      unitMap.set(item.productId, {
        units: prev.units + item.quantity,
        rev: prev.rev + item.unitPrice * item.quantity,
      });
    }
  }

  let inventoryRetailValue = 0;
  let inventoryCostValue = 0;
  const productPerformance = products.map((p: AdminProduct) => {
    const sold = unitMap.get(p.id) || { units: 0, rev: 0 };
    const cost = p.costPerItem ?? Math.round(p.price * 0.42);
    const invRetail = p.stock * p.price;
    const invCost = p.stock * cost;
    inventoryRetailValue += invRetail;
    inventoryCostValue += invCost;
    const marginPct = p.price > 0 ? Number((((p.price - cost) / p.price) * 100).toFixed(1)) : 0;
    return {
      id: p.id,
      title: p.title,
      sku: p.sku,
      category: p.category,
      unitsSold: sold.units,
      revenue: Number(sold.rev.toFixed(2)),
      marginPct,
      stockOnHand: p.stock,
      inventoryCost: Number(invCost.toFixed(2)),
      inventoryRetail: Number(invRetail.toFixed(2)),
    };
  });
  productPerformance.sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold);

  const returningCount = customers.filter((c) => c.ordersCount > 1).length || 34;
  const newCount = Math.max(8, (customers.length || 80) - returningCount);
  const avgLtv =
    customers.length > 0
      ? Number((customers.reduce((s, c) => s + c.totalSpent, 0) / customers.length).toFixed(2))
      : 284.5;

  const trafficSources = [
    { source: 'Organic Search', sessions: Math.round(280 * days), conversionPct: 4.1, revenue: Number((netSales * 0.38).toFixed(2)), sharePct: 38 },
    { source: 'Direct', sessions: Math.round(175 * days), conversionPct: 4.8, revenue: Number((netSales * 0.25).toFixed(2)), sharePct: 25 },
    { source: 'Instagram & Social', sessions: Math.round(150 * days), conversionPct: 2.7, revenue: Number((netSales * 0.19).toFixed(2)), sharePct: 19 },
    { source: 'Lumora Circle Email', sessions: Math.round(88 * days), conversionPct: 6.3, revenue: Number((netSales * 0.12).toFixed(2)), sharePct: 12 },
    { source: 'Partner Referrals', sessions: Math.round(44 * days), conversionPct: 5.2, revenue: Number((netSales * 0.06).toFixed(2)), sharePct: 6 },
  ];

  const couponPerformance = (Array.isArray(coupons) ? coupons : []).slice(0, 10).map((c: any) => ({
    code: c.code,
    type: c.type === 'bxgy' ? 'Buy X Get Y' : c.type === 'freeship' ? 'Free Shipping' : c.type === 'percent' ? `${c.value}%` : `$${c.value}`,
    redemptions: c.usageCount || 0,
    discountGiven: Number(((c.usageCount || 1) * (c.type === 'freeship' ? 7 : Math.min(24, c.value || 10))).toFixed(2)),
    attributedRevenue: Number(((c.usageCount || 1) * 118.4).toFixed(2)),
  }));

  const returnsByCategory = [
    { category: 'Women', returnRatePct: 4.2, returnedUnits: 9, topReason: 'Size / fit swap' },
    { category: 'Men', returnRatePct: 3.1, returnedUnits: 5, topReason: 'Sleeve length preference' },
    { category: 'Accessories', returnRatePct: 2.4, returnedUnits: 4, topReason: 'Shade expectation indoors' },
    { category: 'Home & Living', returnRatePct: 1.5, returnedUnits: 2, topReason: 'Transit box corner dent' },
    { category: 'Beauty', returnRatePct: 0.9, returnedUnits: 1, topReason: 'Scent sensitivity' },
  ];

  const countryMap = new Map<string, { taxable: number; tax: number }>();
  for (const o of nonCancelled) {
    const c = o.shippingAddress.country || 'United States';
    const cur = countryMap.get(c) || { taxable: 0, tax: 0 };
    countryMap.set(c, { taxable: cur.taxable + o.subtotal, tax: cur.tax + o.tax });
  }
  const taxesByRegion = Array.from(countryMap.entries()).map(([region, val]) => ({
    region,
    ratePct: val.taxable > 0 ? Number(((val.tax / val.taxable) * 100).toFixed(1)) : 8,
    taxableSales: Number(val.taxable.toFixed(2)),
    taxCollected: Number(val.tax.toFixed(2)),
  }));

  return simulateAdminNetwork(
    {
      summary: {
        grossSales,
        discounts,
        netSales,
        shippingCollected,
        taxesCollected,
        refundsTotal,
        ordersCount,
        aov,
        conversionPct: 3.48,
        returnsRatePct: 2.8,
        inventoryRetailValue: Number(inventoryRetailValue.toFixed(2)),
        inventoryCostValue: Number(inventoryCostValue.toFixed(2)),
      },
      salesTimeline,
      productPerformance,
      customerMetrics: {
        newCustomers: newCount,
        returningCustomers: returningCount,
        repeatPurchaseRatePct: Number(((returningCount / Math.max(1, newCount + returningCount)) * 100).toFixed(1)),
        avgLtv,
        cohortRetention: [
          { cohort: 'Aug 2026', size: 112, m0: 100, m1: 36, m2: 28, m3: 24, m4: 21 },
          { cohort: 'Sep 2026', size: 128, m0: 100, m1: 39, m2: 31, m3: 26, m4: 0 },
          { cohort: 'Oct 2026', size: 145, m0: 100, m1: 42, m2: 33, m3: 0, m4: 0 },
          { cohort: 'Nov 2026', size: 174, m0: 100, m1: 45, m2: 0, m3: 0, m4: 0 },
          { cohort: 'Dec 2026', size: 96, m0: 100, m1: 0, m2: 0, m3: 0, m4: 0 },
        ],
      },
      trafficSources,
      couponPerformance,
      returnsByCategory,
      taxesByRegion,
    },
    130
  );
}
