import { STORE_CONFIG } from '@/src/config/store';
import { CATEGORY_IMAGES, SITE_IMAGES } from '@/src/data/images';
import { PRODUCTS } from '@/src/data/products';
import {
  SHARED_STORAGE_KEYS,
  emitStoreUpdated,
  recordAuditLog,
  sanitizeHomepageImages,
} from '@/src/api/sharedStore';
import {
  AdminBanner,
  AdminCoupon,
  AdminCustomer,
  CustomerSegment,
  AdminPopupRule,
  CustomerGroup,
  EmailCampaign,
  FlashSaleConfig,
  HomepageContentConfig,
  LoyaltySettingsConfig,
  NewsletterSubscriber,
  SeoDefaultsConfig,
  SeoRedirectRule,
} from '@/src/types/admin';
import { readAdminStorage, simulateAdminNetwork, writeAdminStorage } from './storage';

const CUSTOMERS_KEY = SHARED_STORAGE_KEYS.CUSTOMERS;
const LOYALTY_SETTINGS_KEY = 'lumora_admin_loyalty_settings_v1';
const CUSTOMER_GROUPS_KEY = 'lumora_admin_customer_groups_v1';
const COUPONS_KEY = SHARED_STORAGE_KEYS.COUPONS;
const FLASH_SALES_KEY = 'lumora_admin_flash_sales_v1';
const HOMEPAGE_KEY = SHARED_STORAGE_KEYS.HOMEPAGE;
const SUBSCRIBERS_KEY = 'lumora_admin_subscribers_v1';
const CAMPAIGNS_KEY = 'lumora_admin_campaigns_v1';
const POPUPS_KEY = 'lumora_admin_popups_v1';
const SEO_REDIRECTS_KEY = 'lumora_admin_seo_redirects_v1';
const SEO_DEFAULTS_KEY = 'lumora_admin_seo_defaults_v1';
const BANNERS_KEY = 'lumora_admin_banners_v1';
const STORE_SETTINGS_KEY = 'lumora_admin_store_settings_v1';

const FIRST_NAMES = [
  'Claire', 'Daniel', 'Sophia', 'Hannah', 'Mateo', 'Amelie', 'Liam', 'Priya', 'Jonas', 'Sora',
  'Nora', 'Lucas', 'Miriam', 'Zoe', 'Owen', 'Maya', 'Felix', 'Iris', 'Caleb', 'Sienna',
];
const LAST_NAMES = [
  'Bennett', 'Okafor', 'Laurent', 'Mitchell', 'Alvarez', 'Girard', 'Gallagher', 'Nair', 'Lindholm', 'Takahashi',
  'Lindner', 'Rossi', 'Keller', 'Vargas', 'Morgan', 'Patel', 'Sato', 'Mercier', 'Brooks', 'Nolan',
];
const CITIES = [
  { city: 'San Francisco', state: 'CA', country: 'United States' },
  { city: 'New York', state: 'NY', country: 'United States' },
  { city: 'London', state: 'London', country: 'United Kingdom' },
  { city: 'Paris', state: 'Paris', country: 'France' },
  { city: 'Toronto', state: 'ON', country: 'Canada' },
  { city: 'Berlin', state: 'BE', country: 'Germany' },
  { city: 'Tokyo', state: 'TYO', country: 'Japan' },
  { city: 'Amsterdam', state: 'NH', country: 'Netherlands' },
];
const SEGMENTS: CustomerSegment[] = ['Returning', 'VIP', 'New', 'Subscribed', 'At-risk'];

function buildSeedCustomers(): AdminCustomer[] {
  const featured: AdminCustomer[] = [
    {
      id: 'cust-1',
      name: 'Claire Bennett',
      email: 'claire.bennett@example.com',
      phone: '+1 (415) 555-0194',
      city: 'San Francisco',
      country: 'United States',
      ordersCount: 4,
      totalSpent: 486.2,
      loyaltyTier: 'Silver',
      loyaltyPoints: 940,
      storeCredit: 25,
      lastOrderAt: '2026-12-09',
      acceptsMarketing: true,
      segment: 'Returning',
      tags: ['linen-lover', 'san-francisco'],
      notes: ['Prefers recyclable paper gift wrap when available.'],
      blocked: false,
      addresses: [
        {
          id: 'addr-1',
          label: 'Home',
          fullAddress: '480 Rhode Island St, Apt 4B',
          city: 'San Francisco',
          state: 'CA',
          postalCode: '94107',
          country: 'United States',
          isDefault: true,
        },
      ],
      timeline: [
        { id: 'ct-1', title: 'Placed order #LUM-2026-8490 ($116.64)', createdAt: '2026-12-09 07:40' },
        { id: 'ct-2', title: 'Opened return RET-4092', createdAt: '2026-12-08 16:40' },
      ],
    },
    {
      id: 'cust-2',
      name: 'Daniel Okafor',
      email: 'd.okafor@example.com',
      phone: '+44 20 7946 0812',
      city: 'London',
      country: 'United Kingdom',
      ordersCount: 2,
      totalSpent: 312.5,
      loyaltyTier: 'Bronze',
      loyaltyPoints: 310,
      storeCredit: 0,
      lastOrderAt: '2026-12-08',
      acceptsMarketing: false,
      segment: 'New',
      tags: ['uk-shipping'],
      notes: [],
      blocked: false,
      addresses: [
        {
          id: 'addr-2',
          label: 'Office',
          fullAddress: '19 Redchurch St',
          city: 'London',
          state: 'London',
          postalCode: 'E2 7DP',
          country: 'United Kingdom',
          isDefault: true,
        },
      ],
      timeline: [
        { id: 'ct-3', title: 'Placed order #LUM-2026-8477 ($250.78)', createdAt: '2026-12-08 15:12' },
      ],
    },
    {
      id: 'cust-3',
      name: 'Sophia Laurent',
      email: 'sophia.laurent@example.com',
      phone: '+33 1 42 68 55 19',
      city: 'Paris',
      country: 'France',
      ordersCount: 7,
      totalSpent: 1142.8,
      loyaltyTier: 'Gold',
      loyaltyPoints: 2480,
      storeCredit: 65,
      lastOrderAt: '2026-11-24',
      acceptsMarketing: true,
      segment: 'VIP',
      tags: ['vip', 'early-access', 'paris'],
      notes: ['Gold tier member since 2025. Priority complimentary express shipping.'],
      blocked: false,
      addresses: [
        {
          id: 'addr-3',
          label: 'Primary',
          fullAddress: '18 Rue de Saintonge',
          city: 'Paris',
          state: 'Paris',
          postalCode: '75003',
          country: 'France',
          isDefault: true,
        },
      ],
      timeline: [
        { id: 'ct-4', title: 'Placed order #LUM-2026-7904 ($85.32)', createdAt: '2026-11-24 15:45' },
        { id: 'ct-5', title: 'Redeemed 500 loyalty points', createdAt: '2026-11-10 12:15' },
      ],
    },
    {
      id: 'cust-4',
      name: 'Hannah Mitchell',
      email: 'hannah.m@example.com',
      phone: '+1 (212) 555-0133',
      city: 'New York',
      country: 'United States',
      ordersCount: 3,
      totalSpent: 289.0,
      loyaltyTier: 'Bronze',
      loyaltyPoints: 180,
      storeCredit: 0,
      lastOrderAt: '2026-09-12',
      acceptsMarketing: true,
      segment: 'At-risk',
      tags: ['winback-eligible'],
      notes: [],
      blocked: false,
      addresses: [
        {
          id: 'addr-4',
          label: 'Apartment',
          fullAddress: '92 Mercer St',
          city: 'New York',
          state: 'NY',
          postalCode: '10013',
          country: 'United States',
          isDefault: true,
        },
      ],
      timeline: [
        { id: 'ct-6', title: 'Cancelled order #LUM-2026-7850', createdAt: '2026-11-20 11:02' },
      ],
    },
  ];

  const baseAnchor = new Date('2026-12-08T12:00:00Z').getTime();
  const generated: AdminCustomer[] = Array.from({ length: 76 }).map((_, idx) => {
    const num = idx + 5;
    const first = FIRST_NAMES[(idx + 4) % FIRST_NAMES.length];
    const last = LAST_NAMES[(idx * 3 + 5) % LAST_NAMES.length];
    const loc = CITIES[idx % CITIES.length];
    const ordersCount = 1 + (idx % 8);
    const totalSpent = Number((ordersCount * (62 + (idx % 7) * 19.5)).toFixed(2));
    const loyaltyPoints = Math.round(totalSpent * 1.8);
    const loyaltyTier: AdminCustomer['loyaltyTier'] =
      loyaltyPoints >= 1500 ? 'Gold' : loyaltyPoints >= 500 ? 'Silver' : 'Bronze';
    const segment = SEGMENTS[idx % SEGMENTS.length];
    const lastOrderAt = new Date(baseAnchor - (idx % 68) * 86400000).toISOString().slice(0, 10);
    return {
      id: `cust-${num}`,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${num}@example.com`,
      phone: `+1 (555) ${String(200 + idx)}-${String(1000 + num).slice(-4)}`,
      city: loc.city,
      country: loc.country,
      ordersCount,
      totalSpent,
      loyaltyTier,
      loyaltyPoints,
      storeCredit: idx % 6 === 0 ? 20 : 0,
      lastOrderAt,
      acceptsMarketing: idx % 3 !== 0,
      segment,
      tags: [segment.toLowerCase(), loc.city.toLowerCase().replace(/\s+/g, '-')],
      notes: [],
      blocked: false,
      addresses: [
        {
          id: `addr-${num}`,
          label: 'Home',
          fullAddress: `${120 + idx * 4} Oakwood Ave`,
          city: loc.city,
          state: loc.state,
          postalCode: String(10000 + idx * 31),
          country: loc.country,
          isDefault: true,
        },
      ],
      timeline: [
        {
          id: `ct-${num}`,
          title: `Recent order completed ($${(totalSpent / ordersCount).toFixed(2)})`,
          createdAt: `${lastOrderAt} 14:20`,
        },
      ],
    };
  });

  return [...featured, ...generated];
}

const SEED_LOYALTY: LoyaltySettingsConfig = {
  pointsPerDollar: 2,
  pointsPerDollarRedeem: 20,
  silverThreshold: 500,
  goldThreshold: 1500,
  birthdayBonusPoints: 150,
};

const SEED_GROUPS: CustomerGroup[] = [
  {
    id: 'grp-vip',
    name: 'VIP Gold Collectors',
    description: 'Customers with 5+ orders or $1,000+ lifetime spend.',
    criteria: 'Total Spent >= $1,000 OR Tier = Gold',
    memberCount: 28,
  },
  {
    id: 'grp-returning',
    name: 'Repeat Seasonal Buyers',
    description: 'Customers who placed 2–4 orders in the past 6 months.',
    criteria: 'Orders >= 2 AND Last Order < 180 days',
    memberCount: 94,
  },
  {
    id: 'grp-at-risk',
    name: 'Win-Back / At-Risk',
    description: 'Subscribed customers with no purchase in 75+ days.',
    criteria: 'Days Since Last Order >= 75',
    memberCount: 41,
  },
];

const SEED_COUPONS: AdminCoupon[] = [
  {
    id: 'cp-1',
    code: 'WELCOME10',
    type: 'percent',
    value: 10,
    minSpend: 0,
    usageCount: 184,
    usageLimit: 1000,
    perCustomerLimit: 1,
    appliesTo: 'all',
    startDate: '2026-01-01',
    expiresAt: '2027-06-30',
    active: true,
  },
  {
    id: 'cp-2',
    code: 'SPRING40',
    type: 'percent',
    value: 20,
    minSpend: 80,
    usageCount: 92,
    usageLimit: 500,
    perCustomerLimit: 2,
    appliesTo: 'collections',
    appliesTarget: 'Spring Edit',
    startDate: '2026-03-01',
    expiresAt: '2027-12-31',
    active: true,
  },
  {
    id: 'cp-3',
    code: 'BUY2GET1',
    type: 'bxgy',
    value: 100,
    buyQty: 2,
    getQty: 1,
    minSpend: 40,
    usageCount: 31,
    usageLimit: 300,
    perCustomerLimit: 1,
    appliesTo: 'collections',
    appliesTarget: 'Accessories',
    startDate: '2026-11-15',
    expiresAt: '2027-06-30',
    active: true,
  },
  {
    id: 'cp-4',
    code: 'AUTO-TIER-150',
    type: 'flat',
    value: 20,
    minSpend: 150,
    usageCount: 210,
    appliesTo: 'all',
    startDate: '2026-10-01',
    expiresAt: '2027-12-31',
    active: true,
    isAutomatic: true,
  },
  {
    id: 'cp-5',
    code: 'FREESHIP',
    type: 'freeship',
    value: 0,
    minSpend: 0,
    usageCount: 147,
    usageLimit: 2000,
    perCustomerLimit: 3,
    appliesTo: 'all',
    startDate: '2026-01-01',
    expiresAt: '2027-12-31',
    active: true,
  },
  {
    id: 'cp-6',
    code: 'WELCOME15',
    type: 'percent',
    value: 15,
    minSpend: 60,
    usageCount: 74,
    usageLimit: 500,
    perCustomerLimit: 1,
    appliesTo: 'all',
    startDate: '2026-06-01',
    expiresAt: '2027-12-31',
    active: true,
  },
  {
    id: 'cp-7',
    code: 'SAVE10',
    type: 'flat',
    value: 10,
    minSpend: 40,
    usageCount: 118,
    usageLimit: 800,
    perCustomerLimit: 2,
    appliesTo: 'all',
    startDate: '2026-05-01',
    expiresAt: '2027-12-31',
    active: true,
  },
  {
    id: 'cp-8',
    code: 'LINEN25',
    type: 'percent',
    value: 25,
    minSpend: 120,
    usageCount: 44,
    usageLimit: 250,
    perCustomerLimit: 1,
    appliesTo: 'collections',
    appliesTarget: 'women',
    startDate: '2026-09-01',
    expiresAt: '2027-08-31',
    active: true,
  },
  {
    id: 'cp-9',
    code: 'STUDIO20',
    type: 'flat',
    value: 20,
    minSpend: 100,
    usageCount: 53,
    usageLimit: 400,
    perCustomerLimit: 1,
    appliesTo: 'collections',
    appliesTarget: 'home-living',
    startDate: '2026-08-15',
    expiresAt: '2027-08-31',
    active: true,
  },
  {
    id: 'cp-10',
    code: 'VIP30',
    type: 'flat',
    value: 30,
    minSpend: 180,
    usageCount: 19,
    usageLimit: 150,
    perCustomerLimit: 1,
    appliesTo: 'all',
    startDate: '2026-11-01',
    expiresAt: '2027-04-30',
    active: true,
  },
];

const SEED_FLASH_SALES: FlashSaleConfig[] = [
  {
    id: 'fs-1',
    title: 'Weekend Linen & Leather Flash Edit',
    discountPercent: 25,
    startAt: '2026-12-09T00:00',
    endAt: '2026-12-13T23:59',
    productIds: [PRODUCTS[0]?.id || 'prod-1', PRODUCTS[1]?.id || 'prod-2', PRODUCTS[4]?.id || 'prod-5'],
    active: true,
  },
];

const SEED_HOMEPAGE: HomepageContentConfig = {
  announcementMessages: [
    'Complimentary shipping on orders over $50 · 30-day effortless returns',
    'New Season Linen & Leather arrivals — curated weekly',
  ],
  hero: {
    eyebrow: 'NEW SEASON COLLECTION',
    headlineLine1: 'Live Beautifully.',
    headlineLine2Italic: 'Shop Effortlessly.',
    subtitle: 'Curated styles, quality you love, delivered to your door.',
    ctaLabel: 'Shop Now',
    ctaUrl: '/shop',
    imageUrl: SITE_IMAGES.heroModel.url,
    showFloatingCards: true,
    floatingProductIds: PRODUCTS.slice(0, 3).map((p) => p.id),
  },
  categoryTiles: [
    { id: 'women', title: 'Women', subtitle: '120+ items', imageUrl: CATEGORY_IMAGES['women'].url },
    { id: 'men', title: 'Men', subtitle: '98+ items', imageUrl: CATEGORY_IMAGES['men'].url },
    { id: 'home-living', title: 'Home & Living', subtitle: '150+ items', imageUrl: CATEGORY_IMAGES['home-living'].url },
    { id: 'beauty', title: 'Beauty', subtitle: '80+ items', imageUrl: CATEGORY_IMAGES['beauty'].url },
    { id: 'accessories', title: 'Accessories', subtitle: '70+ items', imageUrl: CATEGORY_IMAGES['accessories'].url },
  ],
  promoBanner: {
    eyebrow: 'LIMITED TIME OFFER',
    title: 'Spring Sale is Live!',
    text: 'Enjoy up to 40% off on selected collections.',
    buttonLabel: 'Explore Deals',
    buttonUrl: '/collections/deals',
    imageUrl: SITE_IMAGES.promoBanner.url,
    countdownEnd: '2026-12-20T23:59',
  },
  featuredProductIds: PRODUCTS.slice(0, 4).map((p) => p.id),
  newArrivalsRule: 'latest',
  newsletter: {
    title: 'Join the Lumora Circle',
    subtitle: 'Be the first to know about new arrivals, exclusive offers, and style inspiration.',
    buttonLabel: 'Subscribe',
  },
  trustRow: [
    { id: 'tr-1', title: 'Quality You Can Trust', subtitle: 'Premium products handpicked for you.' },
    { id: 'tr-2', title: 'Customer Support', subtitle: "We're here to help, 24/7." },
    { id: 'tr-3', title: 'Loved by Thousands', subtitle: 'Join our happy customer community.' },
    { id: 'tr-4', title: 'Sustainable Choice', subtitle: 'Thoughtful shopping for a better tomorrow.' },
  ],
  sectionsOrder: [
    { id: 'announcement', label: 'Announcement Bar', visible: true },
    { id: 'hero', label: 'Hero Showcase & Floating Product Cards', visible: true },
    { id: 'categories', label: 'Shop by Category Tiles', visible: true },
    { id: 'promo-banner', label: 'Spring Sale Promo Banner & Countdown', visible: true },
    { id: 'featured', label: 'Featured Collection Grid', visible: true },
    { id: 'new-arrivals', label: 'New Arrivals Strip', visible: true },
    { id: 'newsletter', label: 'Newsletter Circle Banner', visible: true },
    { id: 'trust-row', label: 'Trust & Craft Guarantees Row', visible: true },
  ],
  status: 'published',
  updatedAt: '2026-12-09 09:00',
};

const SEED_SUBSCRIBERS: NewsletterSubscriber[] = [
  { id: 'sub-1', email: 'claire.bennett@example.com', name: 'Claire Bennett', source: 'Footer', subscribedAt: '2026-10-12', status: 'Subscribed' },
  { id: 'sub-2', email: 'sophia.laurent@example.com', name: 'Sophia Laurent', source: 'Checkout', subscribedAt: '2026-09-02', status: 'Subscribed' },
  { id: 'sub-3', email: 'hannah.m@example.com', name: 'Hannah Mitchell', source: 'Popup', subscribedAt: '2026-11-04', status: 'Subscribed' },
  { id: 'sub-4', email: 'noah.lin@example.com', name: 'Noah Lin', source: 'Footer', subscribedAt: '2026-08-19', status: 'Unsubscribed' },
];

const SEED_CAMPAIGNS: EmailCampaign[] = [
  {
    id: 'cmp-1',
    name: 'December Linen & Leather Edit',
    template: 'Editorial Lookbook',
    subject: 'Quiet luxury staples for winter weekends',
    previewText: 'New vegetable-tanned leather bags and heavyweight flax shirts.',
    bodyHtml: '<p>Explore the latest studio arrivals crafted in small runs with complimentary express shipping over $50.</p>',
    segment: 'All Subscribers',
    status: 'Sent',
    scheduledAt: '2026-12-04 10:00',
    sentCount: 1420,
  },
];

const SEED_POPUPS: AdminPopupRule[] = [
  {
    id: 'pop-1',
    name: 'Exit Intent Save-Your-Bag',
    type: 'Exit Intent',
    headline: 'Before you go — take 10% off your first order',
    offerText: 'Applies automatically at checkout for new guests.',
    couponCode: 'WELCOME10',
    trigger: 'Mouse exits viewport top',
    audience: 'First-time visitors with items in cart',
    active: true,
  },
  {
    id: 'pop-2',
    name: 'Welcome Newsletter Modal',
    type: 'Welcome Offer',
    headline: 'Join the Lumora Circle',
    offerText: 'Receive $10 off orders over $40 plus seasonal lookbooks.',
    couponCode: 'SAVE10',
    trigger: 'After 10 seconds on site',
    audience: 'Non-subscribed visitors',
    active: false,
  },
];

const SEED_REDIRECTS: SeoRedirectRule[] = [
  { id: 'red-1', fromPath: '/bags-sale', toPath: '/collections/deals', hits: 412, createdAt: '2026-10-14' },
  { id: 'red-2', fromPath: '/linen-collection', toPath: '/category/women', hits: 189, createdAt: '2026-11-03' },
];

const SEED_SEO_DEFAULTS: SeoDefaultsConfig = {
  titleSuffix: ' | Lumora',
  defaultMetaDescription: 'Curated timeless apparel, leather goods, stoneware, and clean beauty essentials.',
  sitemapUrlCount: 148,
  sitemapLastGenerated: '2026-12-09 04:00 UTC',
};

const SEED_BANNERS: AdminBanner[] = [
  {
    id: 'ban-1',
    title: 'Live Beautifully. Shop Effortlessly.',
    subtitle: 'Curated styles, quality you love, delivered to your door.',
    placement: 'Hero',
    ctaLabel: 'Shop Now',
    ctaUrl: '/shop',
    active: true,
    updatedAt: '2026-12-08',
  },
  {
    id: 'ban-2',
    title: 'Spring Sale is Live!',
    subtitle: 'Enjoy up to 40% off on selected collections.',
    placement: 'Promo Strip',
    ctaLabel: 'Explore Deals',
    ctaUrl: '/collections/deals',
    active: true,
    updatedAt: '2026-12-06',
  },
];

export interface AdminStoreSettings {
  brandName: string;
  supportEmail: string;
  supportPhone: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  expressShippingFee: number;
  taxRatePercent: number;
  enableCod: boolean;
  enableGiftWrap: boolean;
  giftWrapFee: number;
}

const SEED_SETTINGS: AdminStoreSettings = {
  brandName: STORE_CONFIG.brandName,
  supportEmail: STORE_CONFIG.contact.email,
  supportPhone: STORE_CONFIG.contact.phone,
  freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
  standardShippingFee: STORE_CONFIG.standardShippingFee,
  expressShippingFee: STORE_CONFIG.expressShippingFee,
  taxRatePercent: Math.round(STORE_CONFIG.taxRate * 100),
  enableCod: true,
  enableGiftWrap: true,
  giftWrapFee: STORE_CONFIG.giftWrapFee,
};

// Customers & Loyalty
export async function getAdminCustomers(): Promise<AdminCustomer[]> {
  return simulateAdminNetwork(readAdminStorage<AdminCustomer[]>(CUSTOMERS_KEY, buildSeedCustomers()), 80);
}

export async function getAdminCustomerById(id: string): Promise<AdminCustomer | null> {
  const list = readAdminStorage<AdminCustomer[]>(CUSTOMERS_KEY, buildSeedCustomers());
  return simulateAdminNetwork(list.find((c) => c.id === id) || null, 70);
}

export async function saveAdminCustomer(customer: AdminCustomer): Promise<AdminCustomer> {
  const list = readAdminStorage<AdminCustomer[]>(CUSTOMERS_KEY, buildSeedCustomers());
  const next = list.map((c) => (c.id === customer.id ? customer : c));
  writeAdminStorage(CUSTOMERS_KEY, next);
  return simulateAdminNetwork(customer, 90);
}

export async function anonymizeAdminCustomer(id: string): Promise<AdminCustomer> {
  const list = readAdminStorage<AdminCustomer[]>(CUSTOMERS_KEY, buildSeedCustomers());
  const found = list.find((c) => c.id === id);
  if (!found) throw new Error('Customer not found');
  const anon: AdminCustomer = {
    ...found,
    name: `Anonymized User (${id})`,
    email: `gdpr-deleted-${id}@anonymized.local`,
    phone: 'REDACTED',
    city: 'Redacted',
    addresses: [],
    notes: ['GDPR erasure executed. Order accounting figures retained anonymously.'],
    tags: ['gdpr-erased'],
    acceptsMarketing: false,
    anonymized: true,
    timeline: [
      { id: `ct-${Date.now()}`, title: 'GDPR personal data anonymized', createdAt: new Date().toISOString().slice(0, 16).replace('T', ' ') },
      ...found.timeline,
    ],
  };
  writeAdminStorage(
    CUSTOMERS_KEY,
    list.map((c) => (c.id === id ? anon : c))
  );
  recordAuditLog({
    module: 'settings',
    action: 'Executed GDPR customer anonymization',
    targetLabel: found.name,
    actor: 'Elena Vance',
    changes: [{ field: 'anonymized', before: 'false', after: 'true' }],
  });
  return simulateAdminNetwork(anon, 100);
}

export async function getLoyaltySettings(): Promise<LoyaltySettingsConfig> {
  return simulateAdminNetwork(readAdminStorage<LoyaltySettingsConfig>(LOYALTY_SETTINGS_KEY, SEED_LOYALTY), 70);
}

export async function saveLoyaltySettings(cfg: LoyaltySettingsConfig): Promise<LoyaltySettingsConfig> {
  writeAdminStorage(LOYALTY_SETTINGS_KEY, cfg);
  return simulateAdminNetwork(cfg, 80);
}

export async function getCustomerGroups(): Promise<CustomerGroup[]> {
  return simulateAdminNetwork(readAdminStorage<CustomerGroup[]>(CUSTOMER_GROUPS_KEY, SEED_GROUPS), 70);
}

// Coupons & Flash Sales
export async function getAdminCoupons(): Promise<AdminCoupon[]> {
  return simulateAdminNetwork(readAdminStorage<AdminCoupon[]>(COUPONS_KEY, SEED_COUPONS), 70);
}

export async function getAdminCouponById(id: string): Promise<AdminCoupon | null> {
  const list = await getAdminCoupons();
  return list.find((c) => c.id === id) || null;
}

export async function saveAdminCoupon(coupon: AdminCoupon, actor = 'Marcus Reid'): Promise<AdminCoupon[]> {
  const list = readAdminStorage<AdminCoupon[]>(COUPONS_KEY, SEED_COUPONS);
  const exists = list.some((c) => c.id === coupon.id);
  const next = exists ? list.map((c) => (c.id === coupon.id ? coupon : c)) : [coupon, ...list];
  writeAdminStorage(COUPONS_KEY, next);
  emitStoreUpdated('coupons');
  recordAuditLog({
    module: 'coupon',
    action: exists ? 'Updated discount coupon' : 'Created discount coupon',
    targetLabel: coupon.code,
    actor,
    changes: [{ field: 'active', before: exists ? 'saved' : 'new', after: String(coupon.active) }],
  });
  return simulateAdminNetwork(next, 90);
}

export async function deleteAdminCoupon(id: string, actor = 'Marcus Reid'): Promise<AdminCoupon[]> {
  const prev = readAdminStorage<AdminCoupon[]>(COUPONS_KEY, SEED_COUPONS);
  const target = prev.find((c) => c.id === id);
  const next = prev.filter((c) => c.id !== id);
  writeAdminStorage(COUPONS_KEY, next);
  emitStoreUpdated('coupons');
  if (target) {
    recordAuditLog({
      module: 'coupon',
      action: 'Deleted coupon',
      targetLabel: target.code,
      actor,
      changes: [{ field: 'deleted', before: target.code, after: 'removed' }],
    });
  }
  return simulateAdminNetwork(next, 80);
}

export async function getFlashSales(): Promise<FlashSaleConfig[]> {
  return simulateAdminNetwork(readAdminStorage<FlashSaleConfig[]>(FLASH_SALES_KEY, SEED_FLASH_SALES), 70);
}

export async function saveFlashSale(sale: FlashSaleConfig): Promise<FlashSaleConfig[]> {
  const list = readAdminStorage<FlashSaleConfig[]>(FLASH_SALES_KEY, SEED_FLASH_SALES);
  const exists = list.some((s) => s.id === sale.id);
  const next = exists ? list.map((s) => (s.id === sale.id ? sale : s)) : [sale, ...list];
  writeAdminStorage(FLASH_SALES_KEY, next);
  emitStoreUpdated('products');
  return simulateAdminNetwork(next, 90);
}

// Homepage Builder
export async function getHomepageContentConfig(): Promise<HomepageContentConfig> {
  const raw = readAdminStorage<HomepageContentConfig>(HOMEPAGE_KEY, SEED_HOMEPAGE);
  const hasAnnouncement = raw.sectionsOrder?.some((s) => s.id === 'announcement');
  const upgraded: HomepageContentConfig = hasAnnouncement
    ? raw
    : {
        ...raw,
        sectionsOrder: [
          { id: 'announcement', label: 'Announcement Bar', visible: true },
          ...(raw.sectionsOrder || []),
        ],
      };
  return simulateAdminNetwork(sanitizeHomepageImages(upgraded), 70);
}

export async function saveHomepageContentConfig(
  cfg: HomepageContentConfig,
  actor = 'Julian Brooks'
): Promise<HomepageContentConfig> {
  writeAdminStorage(HOMEPAGE_KEY, cfg);
  emitStoreUpdated('homepage');
  recordAuditLog({
    module: 'settings',
    action: cfg.status === 'published' ? 'Published storefront homepage layout' : 'Saved homepage draft',
    targetLabel: 'Homepage Builder',
    actor,
    changes: [{ field: 'status', before: 'prior', after: cfg.status }],
  });
  return simulateAdminNetwork(cfg, 90);
}

// Newsletter & Campaigns
export async function getNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  return simulateAdminNetwork(readAdminStorage<NewsletterSubscriber[]>(SUBSCRIBERS_KEY, SEED_SUBSCRIBERS), 70);
}

export async function updateSubscriberStatus(id: string, status: NewsletterSubscriber['status']): Promise<NewsletterSubscriber[]> {
  const list = readAdminStorage<NewsletterSubscriber[]>(SUBSCRIBERS_KEY, SEED_SUBSCRIBERS);
  const next = list.map((s) => (s.id === id ? { ...s, status } : s));
  writeAdminStorage(SUBSCRIBERS_KEY, next);
  return simulateAdminNetwork(next, 80);
}

export async function getEmailCampaigns(): Promise<EmailCampaign[]> {
  return simulateAdminNetwork(readAdminStorage<EmailCampaign[]>(CAMPAIGNS_KEY, SEED_CAMPAIGNS), 70);
}

export async function saveEmailCampaign(campaign: EmailCampaign): Promise<EmailCampaign[]> {
  const list = readAdminStorage<EmailCampaign[]>(CAMPAIGNS_KEY, SEED_CAMPAIGNS);
  const exists = list.some((c) => c.id === campaign.id);
  const next = exists ? list.map((c) => (c.id === campaign.id ? campaign : c)) : [campaign, ...list];
  writeAdminStorage(CAMPAIGNS_KEY, next);
  return simulateAdminNetwork(next, 90);
}

// Popups & SEO
export async function getAdminPopups(): Promise<AdminPopupRule[]> {
  return simulateAdminNetwork(readAdminStorage<AdminPopupRule[]>(POPUPS_KEY, SEED_POPUPS), 70);
}

export async function saveAdminPopup(popup: AdminPopupRule): Promise<AdminPopupRule[]> {
  const list = readAdminStorage<AdminPopupRule[]>(POPUPS_KEY, SEED_POPUPS);
  const exists = list.some((p) => p.id === popup.id);
  const next = exists ? list.map((p) => (p.id === popup.id ? popup : p)) : [popup, ...list];
  writeAdminStorage(POPUPS_KEY, next);
  return simulateAdminNetwork(next, 80);
}

export async function getSeoRedirects(): Promise<SeoRedirectRule[]> {
  return simulateAdminNetwork(readAdminStorage<SeoRedirectRule[]>(SEO_REDIRECTS_KEY, SEED_REDIRECTS), 70);
}

export async function saveSeoRedirects(rules: SeoRedirectRule[]): Promise<SeoRedirectRule[]> {
  writeAdminStorage(SEO_REDIRECTS_KEY, rules);
  return simulateAdminNetwork(rules, 80);
}

export async function getSeoDefaults(): Promise<SeoDefaultsConfig> {
  return simulateAdminNetwork(readAdminStorage<SeoDefaultsConfig>(SEO_DEFAULTS_KEY, SEED_SEO_DEFAULTS), 70);
}

export async function saveSeoDefaults(cfg: SeoDefaultsConfig): Promise<SeoDefaultsConfig> {
  writeAdminStorage(SEO_DEFAULTS_KEY, cfg);
  return simulateAdminNetwork(cfg, 80);
}

// Legacy banners & Store Settings
export async function getAdminBanners(): Promise<AdminBanner[]> {
  return simulateAdminNetwork(readAdminStorage<AdminBanner[]>(BANNERS_KEY, SEED_BANNERS), 70);
}

export async function saveAdminBanner(banner: AdminBanner): Promise<AdminBanner[]> {
  const list = readAdminStorage<AdminBanner[]>(BANNERS_KEY, SEED_BANNERS);
  const exists = list.some((b) => b.id === banner.id);
  const next = exists ? list.map((b) => (b.id === banner.id ? banner : b)) : [banner, ...list];
  writeAdminStorage(BANNERS_KEY, next);
  emitStoreUpdated('homepage');
  return simulateAdminNetwork(next, 90);
}

export async function getAdminStoreSettings(): Promise<AdminStoreSettings> {
  return simulateAdminNetwork(readAdminStorage<AdminStoreSettings>(STORE_SETTINGS_KEY, SEED_SETTINGS), 70);
}

export async function saveAdminStoreSettings(settings: AdminStoreSettings): Promise<AdminStoreSettings> {
  writeAdminStorage(STORE_SETTINGS_KEY, settings);
  emitStoreUpdated('settings');
  return simulateAdminNetwork(settings, 90);
}
