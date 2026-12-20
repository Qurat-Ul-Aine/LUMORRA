import {
  BLOG_IMAGES,
  PRODUCT_IMAGES,
  SITE_IMAGES,
  isLegacyPlaceholderImage,
} from '@/src/data/images';
import { PRODUCTS } from '@/src/data/products';
import {
  BlogPostRecord,
  CmsPageRecord,
  FaqItem,
  FinanceTransaction,
  GiftCardRecord,
  MediaAsset,
  NavMenuItem,
  PaymentGatewaySetting,
  TaxRateRule,
} from '@/src/types/admin';
import { SHARED_STORAGE_KEYS, emitStoreUpdated, recordAuditLog } from '@/src/api/sharedStore';
import { readAdminStorage, simulateAdminNetwork, writeAdminStorage } from './storage';

const CMS_PAGES_KEY = SHARED_STORAGE_KEYS.CMS_PAGES;
const FAQS_KEY = SHARED_STORAGE_KEYS.FAQS;
const BLOG_KEY = 'lumora_admin_blog_v1';
const MENUS_KEY = SHARED_STORAGE_KEYS.MENUS;
const MEDIA_KEY = 'lumora_admin_media_v1';
const TRANSACTIONS_KEY = 'lumora_admin_transactions_v1';
const GATEWAYS_KEY = 'lumora_admin_gateways_v1';
const GIFT_CARDS_KEY = 'lumora_admin_gift_cards_v1';
const TAX_RATES_KEY = 'lumora_admin_tax_rates_v1';

const SEED_CMS_PAGES: CmsPageRecord[] = [
  {
    id: 'pg-about',
    slug: '/about',
    title: 'About Lumora',
    status: 'Published',
    excerpt: 'Our materials, small-batch workshops, and craft transparency standards.',
    contentHtml: '<p>Lumora curates enduring wardrobe pieces, vegetable-tanned leather goods, and tactile home objects crafted by small workshops.</p>',
    seoTitle: 'About Our Studio | Lumora',
    seoDescription: 'Discover our materials, small-batch workshops, and transparency standards.',
    updatedAt: '2026-12-06 14:20',
    versions: [
      {
        id: 'v-1',
        savedAt: '2026-11-18 11:00',
        author: 'Julian Brooks',
        contentHtml: '<p>Lumora curates enduring wardrobe essentials and artisanal homeware.</p>',
      },
    ],
  },
  {
    id: 'pg-shipping',
    slug: '/shipping',
    title: 'Shipping & Delivery',
    status: 'Published',
    excerpt: 'Same-day dispatch cutoffs and complimentary shipping thresholds.',
    contentHtml: '<p>Orders placed before 2:00 PM EST ship the same business day. Complimentary tracked shipping applies on orders over $50.</p>',
    seoTitle: 'Shipping Policy | Lumora',
    seoDescription: 'Delivery timelines, dispatch windows, and complimentary thresholds.',
    updatedAt: '2026-12-04 09:15',
    versions: [],
  },
  {
    id: 'pg-returns',
    slug: '/return-policy',
    title: 'Returns & Refunds',
    status: 'Published',
    excerpt: '30-day complimentary returns and instant store credit exchanges.',
    contentHtml: '<p>Unworn items with original tags may be returned within 30 days for instant store credit or original payment refund.</p>',
    seoTitle: '30-Day Returns | Lumora',
    seoDescription: 'Effortless 30-day returns and complimentary exchanges.',
    updatedAt: '2026-12-01 16:40',
    versions: [],
  },
  {
    id: 'pg-size',
    slug: '/size-guide',
    title: 'Size Guide',
    status: 'Published',
    excerpt: 'Chest, waist, and garment length measurements in cm and inches.',
    contentHtml: '<p>Compare chest, waist, and garment length measurements in centimeters and inches across our tailored and relaxed silhouettes.</p>',
    seoTitle: 'Size & Fit Guide | Lumora',
    seoDescription: 'Detailed garment measurements and fit guidance.',
    updatedAt: '2026-11-28 10:05',
    versions: [],
  },
  {
    id: 'pg-privacy',
    slug: '/privacy',
    title: 'Privacy Policy',
    status: 'Published',
    excerpt: 'Data stewardship, privacy preferences, and GDPR export rights.',
    contentHtml: '<p>We respect your privacy and never sell personal data. You may request export or GDPR anonymization anytime.</p>',
    seoTitle: 'Privacy Policy | Lumora',
    seoDescription: 'How Lumora handles customer data and cookies.',
    updatedAt: '2026-11-20 12:00',
    versions: [],
  },
];

const SEED_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Orders & Shipping',
    question: 'How fast do orders ship?',
    answer: 'In-stock orders placed before 2 PM EST dispatch the same business day with tracked courier delivery.',
    order: 0,
  },
  {
    id: 'faq-2',
    category: 'Returns',
    question: 'Do you cover return shipping labels?',
    answer: 'Yes, prepaid carrier labels are generated automatically once a return request is approved.',
    order: 1,
  },
  {
    id: 'faq-3',
    category: 'Sizing & Care',
    question: 'How should I care for European flax linen?',
    answer: 'Machine wash cold on gentle cycle with mild detergent and line dry in shade to preserve fiber luster.',
    order: 2,
  },
  {
    id: 'faq-4',
    category: 'Loyalty',
    question: 'How do Lumora Circle points work?',
    answer: 'Earn 2 points for every $1 spent and redeem 20 points per $1 toward future orders.',
    order: 3,
  },
];

const SEED_BLOG: BlogPostRecord[] = [
  {
    id: 'blog-1',
    title: 'Caring for Vegetable-Tanned Leather Through Rainy Seasons',
    slug: 'caring-for-vegetable-tanned-leather',
    category: 'Craft & Care',
    coverImage: BLOG_IMAGES['blog-1'].url,
    excerpt: 'Simple conditioning habits that build a rich, weather-resilient patina over decades.',
    contentHtml: '<p>Full-grain vegetable-tanned hides age alongside your daily routine. Blot moisture gently with a dry cotton cloth and nourish twice a year with neutral beeswax balm.</p>',
    seoTitle: 'Leather Care Guide | Lumora Journal',
    seoDescription: 'How to clean and condition vegetable-tanned handbags.',
    status: 'Published',
    publishDate: '2026-12-02',
  },
  {
    id: 'blog-2',
    title: 'Inside Our Winter Capsule: Heavyweight Flax & Stoneware',
    slug: 'winter-capsule-heavyweight-flax',
    category: 'Lookbook',
    coverImage: BLOG_IMAGES['blog-2'].url,
    excerpt: 'Meet the Portuguese mills and ceramicists shaping our coldest-weather pieces.',
    contentHtml: '<p>Our seasonal capsule pairs 210 GSM brushed flax shirts with wood-fired matte stoneware designed for unhurried mornings.</p>',
    seoTitle: 'Winter Capsule Lookbook | Lumora',
    seoDescription: 'Behind the scenes of our winter linen and stoneware edit.',
    status: 'Scheduled',
    publishDate: '2026-12-18',
  },
];

const SEED_MENUS: { header: NavMenuItem[]; footer: NavMenuItem[] } = {
  header: [
    { id: 'nh-1', label: 'Shop', url: '/shop', parentId: null },
    { id: 'nh-1a', label: 'Women', url: '/category/women', parentId: 'nh-1' },
    { id: 'nh-1b', label: 'Men', url: '/category/men', parentId: 'nh-1' },
    { id: 'nh-1c', label: 'Accessories', url: '/category/accessories', parentId: 'nh-1' },
    { id: 'nh-2', label: 'Collections', url: '/collections/spring-edit', parentId: null },
    { id: 'nh-3', label: 'New Arrivals', url: '/collections/new-arrivals', parentId: null },
    { id: 'nh-4', label: 'Deals', url: '/collections/deals', parentId: null },
    { id: 'nh-5', label: 'About', url: '/about', parentId: null },
  ],
  footer: [
    { id: 'nf-1', label: 'Shipping Policy', url: '/shipping', parentId: null },
    { id: 'nf-2', label: '30-Day Returns', url: '/return-policy', parentId: null },
    { id: 'nf-3', label: 'Size Guide', url: '/size-guide', parentId: null },
    { id: 'nf-4', label: 'Track Order', url: '/track-order', parentId: null },
    { id: 'nf-5', label: 'Privacy Policy', url: '/privacy', parentId: null },
  ],
};

const SEED_MEDIA: MediaAsset[] = [
  {
    id: 'med-1',
    name: 'hero-linen-model.webp',
    url: SITE_IMAGES.heroModel.url,
    alt: 'Editorial portrait in relaxed neutral European flax linen suiting',
    folder: 'Hero & Editorial',
    dimensions: '1200 × 1500',
    sizeKb: 184,
    format: 'WebP',
    optimizedSavingsPct: 44,
    usedIn: ['Homepage Hero', 'Spring Lookbook'],
    uploadedAt: '2026-12-01',
  },
  {
    id: 'med-2',
    name: 'luxe-handbag-cream.webp',
    url: PRODUCT_IMAGES['prod-1'][0].url,
    alt: 'Vegetable-tanned warm cream leather structured handbag',
    folder: 'Products',
    dimensions: '1000 × 1250',
    sizeKb: 122,
    format: 'WebP',
    optimizedSavingsPct: 38,
    usedIn: ['Product: Luxe Handbag', 'Homepage Floating Card', 'Blog: Leather Care'],
    uploadedAt: '2026-12-03',
  },
  {
    id: 'med-3',
    name: 'linen-shirt-sage.webp',
    url: PRODUCT_IMAGES['prod-2'][0].url,
    alt: 'Washed sage olive breathable linen button-up shirt',
    folder: 'Products',
    dimensions: '1000 × 1250',
    sizeKb: 110,
    format: 'WebP',
    optimizedSavingsPct: 41,
    usedIn: ['Product: Linen Shirt', 'Category Tile: Men'],
    uploadedAt: '2026-12-04',
  },
  {
    id: 'med-4',
    name: 'spring-sale-rack.webp',
    url: SITE_IMAGES.promoBanner.url,
    alt: 'Curated seasonal garments arranged on minimalist studio rack',
    folder: 'Banners',
    dimensions: '1600 × 700',
    sizeKb: 146,
    format: 'WebP',
    optimizedSavingsPct: 36,
    usedIn: ['Promo Banner: Spring Sale'],
    uploadedAt: '2026-12-06',
  },
];

const SEED_TRANSACTIONS: FinanceTransaction[] = [
  {
    id: 'TXN-9014',
    orderNumber: '#LUM-2026-8490',
    customerName: 'Claire Bennett',
    type: 'Charge',
    method: 'Card',
    amount: 116.64,
    fee: 3.68,
    net: 112.96,
    status: 'Succeeded',
    createdAt: '2026-12-09 07:40',
  },
  {
    id: 'TXN-9009',
    orderNumber: '#LUM-2026-8477',
    customerName: 'Daniel Okafor',
    type: 'Charge',
    method: 'Card',
    amount: 250.78,
    fee: 7.57,
    net: 243.21,
    status: 'Pending',
    createdAt: '2026-12-08 15:12',
  },
  {
    id: 'TXN-8994',
    orderNumber: '#LUM-2026-7904',
    customerName: 'Sophia Laurent',
    type: 'Charge',
    method: 'Apple Pay',
    amount: 85.32,
    fee: 2.77,
    net: 82.55,
    status: 'Succeeded',
    createdAt: '2026-11-24 15:45',
  },
  {
    id: 'TXN-8981',
    orderNumber: '#LUM-2026-7850',
    customerName: 'Hannah Mitchell',
    type: 'Refund',
    method: 'PayPal',
    amount: -77.76,
    fee: 0,
    net: -77.76,
    status: 'Refunded',
    createdAt: '2026-11-20 11:02',
  },
];

const SEED_GATEWAYS: PaymentGatewaySetting[] = [
  {
    id: 'card',
    name: 'Credit & Debit Cards (Stripe)',
    enabled: true,
    feeLabel: '2.9% + $0.30',
    captureMode: 'Automatic',
    instructions: 'Visa, Mastercard, and Amex processed via 3D Secure 2.',
  },
  {
    id: 'paypal',
    name: 'PayPal Express Checkout',
    enabled: true,
    feeLabel: '3.49% + $0.49',
    captureMode: 'Automatic',
    instructions: 'Supports PayPal Wallet and Pay in 4 installments.',
  },
  {
    id: 'apple-pay',
    name: 'Apple Pay',
    enabled: true,
    feeLabel: '2.9% + $0.30',
    captureMode: 'Automatic',
    instructions: 'One-tap Safari and iOS sheet checkout.',
  },
  {
    id: 'cod',
    name: 'Cash on Delivery (COD)',
    enabled: true,
    feeLabel: '0% gateway fee',
    captureMode: 'Manual',
    instructions: 'Courier verifies recipient phone and collects cash/card on doorstep.',
    maxOrderAmount: 350,
  },
];

const SEED_GIFT_CARDS: GiftCardRecord[] = [
  {
    id: 'gc-1',
    code: 'LUM-GIFT-8841',
    recipientEmail: 'claire.bennett@example.com',
    initialBalance: 100,
    remainingBalance: 64,
    expiresAt: '2027-12-31',
    active: true,
    issuedAt: '2026-11-12',
  },
  {
    id: 'gc-2',
    code: 'LUM-GIFT-9204',
    recipientEmail: 'sophia.laurent@example.com',
    initialBalance: 150,
    remainingBalance: 150,
    expiresAt: '2028-01-15',
    active: true,
    issuedAt: '2026-12-01',
  },
];

const SEED_TAX_RATES: TaxRateRule[] = [
  { id: 'tx-1', country: 'United States', region: 'California (CA)', ratePct: 8.25, enabled: true },
  { id: 'tx-2', country: 'United States', region: 'New York (NY)', ratePct: 8.875, enabled: true },
  { id: 'tx-3', country: 'United Kingdom', region: 'Standard VAT', ratePct: 20, enabled: true },
  { id: 'tx-4', country: 'France', region: 'TVA Standard', ratePct: 20, enabled: true },
];

export async function getCmsPages(): Promise<CmsPageRecord[]> {
  const pages = readAdminStorage<CmsPageRecord[]>(CMS_PAGES_KEY, SEED_CMS_PAGES).map((p) => ({
    ...p,
    status: p.status || 'Published',
  }));
  return simulateAdminNetwork(pages, 70);
}
export async function saveCmsPage(page: CmsPageRecord, actor = 'Julian Brooks'): Promise<CmsPageRecord[]> {
  const list = readAdminStorage<CmsPageRecord[]>(CMS_PAGES_KEY, SEED_CMS_PAGES);
  const exists = list.some((p) => p.id === page.id);
  const next = exists ? list.map((p) => (p.id === page.id ? page : p)) : [page, ...list];
  writeAdminStorage(CMS_PAGES_KEY, next);
  emitStoreUpdated('content');
  recordAuditLog({
    module: 'settings',
    action: exists ? 'Published CMS page update' : 'Created CMS page',
    targetLabel: `${page.title} (${page.slug})`,
    actor,
    changes: [{ field: 'updatedAt', before: 'prior', after: page.updatedAt }],
  });
  return simulateAdminNetwork(next, 90);
}

export async function getFaqs(): Promise<FaqItem[]> {
  return simulateAdminNetwork(readAdminStorage<FaqItem[]>(FAQS_KEY, SEED_FAQS), 70);
}
export async function saveFaqs(items: FaqItem[]): Promise<FaqItem[]> {
  const ordered = items.map((item, idx) => ({ ...item, order: idx }));
  writeAdminStorage(FAQS_KEY, ordered);
  emitStoreUpdated('content');
  return simulateAdminNetwork(ordered, 80);
}

export async function getBlogPosts(): Promise<BlogPostRecord[]> {
  const posts = readAdminStorage<BlogPostRecord[]>(BLOG_KEY, SEED_BLOG).map((b, idx) =>
    isLegacyPlaceholderImage(b.coverImage)
      ? { ...b, coverImage: SEED_BLOG[idx % SEED_BLOG.length].coverImage }
      : b
  );
  return simulateAdminNetwork(posts, 70);
}
export async function saveBlogPost(post: BlogPostRecord): Promise<BlogPostRecord[]> {
  const list = readAdminStorage<BlogPostRecord[]>(BLOG_KEY, SEED_BLOG);
  const exists = list.some((b) => b.id === post.id);
  const next = exists ? list.map((b) => (b.id === post.id ? post : b)) : [post, ...list];
  writeAdminStorage(BLOG_KEY, next);
  emitStoreUpdated('content');
  return simulateAdminNetwork(next, 90);
}

export async function getNavMenus(): Promise<{ header: NavMenuItem[]; footer: NavMenuItem[] }> {
  return simulateAdminNetwork(readAdminStorage(MENUS_KEY, SEED_MENUS), 70);
}
export async function saveNavMenus(menus: { header: NavMenuItem[]; footer: NavMenuItem[] }) {
  writeAdminStorage(MENUS_KEY, menus);
  emitStoreUpdated('content');
  return simulateAdminNetwork(menus, 80);
}

export async function getMediaLibrary(): Promise<MediaAsset[]> {
  const assets = readAdminStorage<MediaAsset[]>(MEDIA_KEY, SEED_MEDIA).map((m, idx) =>
    isLegacyPlaceholderImage(m.url)
      ? { ...m, url: SEED_MEDIA[idx % SEED_MEDIA.length].url }
      : m
  );
  return simulateAdminNetwork(assets, 70);
}
export async function saveMediaLibrary(assets: MediaAsset[]): Promise<MediaAsset[]> {
  writeAdminStorage(MEDIA_KEY, assets);
  return simulateAdminNetwork(assets, 90);
}

export async function getFinanceTransactions(): Promise<FinanceTransaction[]> {
  return simulateAdminNetwork(readAdminStorage<FinanceTransaction[]>(TRANSACTIONS_KEY, SEED_TRANSACTIONS), 70);
}
export async function getPaymentGateways(): Promise<PaymentGatewaySetting[]> {
  return simulateAdminNetwork(readAdminStorage<PaymentGatewaySetting[]>(GATEWAYS_KEY, SEED_GATEWAYS), 70);
}
export async function savePaymentGateways(list: PaymentGatewaySetting[]): Promise<PaymentGatewaySetting[]> {
  writeAdminStorage(GATEWAYS_KEY, list);
  emitStoreUpdated('settings');
  return simulateAdminNetwork(list, 80);
}
export async function getGiftCards(): Promise<GiftCardRecord[]> {
  return simulateAdminNetwork(readAdminStorage<GiftCardRecord[]>(GIFT_CARDS_KEY, SEED_GIFT_CARDS), 70);
}
export async function saveGiftCards(list: GiftCardRecord[]): Promise<GiftCardRecord[]> {
  writeAdminStorage(GIFT_CARDS_KEY, list);
  return simulateAdminNetwork(list, 80);
}
export async function getTaxRates(): Promise<TaxRateRule[]> {
  return simulateAdminNetwork(readAdminStorage<TaxRateRule[]>(TAX_RATES_KEY, SEED_TAX_RATES), 70);
}
export async function saveTaxRates(list: TaxRateRule[]): Promise<TaxRateRule[]> {
  writeAdminStorage(TAX_RATES_KEY, list);
  emitStoreUpdated('settings');
  return simulateAdminNetwork(list, 80);
}
