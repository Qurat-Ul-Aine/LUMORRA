import { SELLERS } from '@/src/data/sellers';
import { FilterState, Product, Review } from '@/src/types';
import {
  AdminCollection,
  AdminModerationReview,
  NewsletterSubscriber,
} from '@/src/types/admin';
import {
  SHARED_STORAGE_KEYS,
  emitStoreUpdated,
  getLiveStorefrontProducts,
  pushAdminNotification,
  readSharedJson,
  writeSharedJson,
} from './sharedStore';
import { simulateNetwork } from './client';

export function slugifyTerm(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function getSearchVocabulary(catalog: Product[]): string[] {
  return Array.from(
    new Set(
      catalog.flatMap((p) => [
        p.title.toLowerCase(),
        p.subCategory.toLowerCase(),
        p.brand.toLowerCase(),
        ...p.title
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length >= 4),
      ])
    )
  );
}

export function findDidYouMean(rawQuery: string, catalog?: Product[]): string | null {
  const q = rawQuery.toLowerCase().trim();
  if (q.length < 3) return null;
  const vocab = getSearchVocabulary(catalog || getLiveStorefrontProducts());
  if (vocab.some((term) => term.includes(q))) return null;

  let bestTerm: string | null = null;
  let bestDist = Infinity;

  for (const term of vocab) {
    const maxAllowed = q.length <= 4 ? 1 : 2;
    if (Math.abs(term.length - q.length) > maxAllowed) continue;
    const dist = levenshtein(q, term);
    if (dist > 0 && dist <= maxAllowed && dist < bestDist) {
      bestDist = dist;
      bestTerm = term;
    }
  }

  return bestTerm;
}

function matchesQuery(p: Product, q: string): boolean {
  const haystack = `${p.title} ${p.brand} ${p.subCategory} ${p.category} ${p.description} ${p.material}`.toLowerCase();
  if (haystack.includes(q)) return true;

  // Typo tolerance per word
  const tokens = q.split(/\s+/).filter((t) => t.length >= 3);
  if (tokens.length === 0) return false;

  const productWords = `${p.title} ${p.subCategory} ${p.brand} ${p.category}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  return tokens.every((tok) => {
    if (haystack.includes(tok)) return true;
    const maxDist = tok.length <= 4 ? 1 : 2;
    return productWords.some(
      (pw) => Math.abs(pw.length - tok.length) <= maxDist && levenshtein(tok, pw) <= maxDist
    );
  });
}

export interface FacetCounts {
  categories: Record<string, number>;
  subCategories: Record<string, number>;
  sizes: Record<string, number>;
  colors: Record<string, number>;
  sellers: Record<string, number>;
  inStock: number;
  onSale: number;
  newOnly: number;
  verified: number;
}

export async function getProducts(filters: FilterState = {}): Promise<{
  items: Product[];
  total: number;
  didYouMean?: string | null;
  facets: FacetCounts;
}> {
  let scope = [...getLiveStorefrontProducts()];

  if (filters.collection === 'trending') {
    scope = scope.filter((p) => p.isTrending);
  } else if (filters.collection === 'new-arrivals') {
    scope = scope.filter((p) => p.isNewArrival);
  } else if (filters.collection === 'best-sellers') {
    scope = scope.filter((p) => p.isBestSeller);
  } else if (filters.collection === 'deals') {
    scope = scope.filter((p) => p.isDeal || (p.originalPrice && p.originalPrice > p.price));
  } else if (filters.collection === 'spring-edit') {
    scope = scope.filter(
      (p) =>
        p.isNewArrival ||
        p.isTrending ||
        p.colors.some((c) => /sage|cream|sand|blush|olive/i.test(c.name))
    );
  } else if (filters.collection) {
    const collections = readSharedJson<AdminCollection[]>(SHARED_STORAGE_KEYS.COLLECTIONS) || [];
    const customCol = collections.find((c) => c.slug === filters.collection);
    if (customCol) {
      if (customCol.mode === 'manual') {
        const ids = new Set(customCol.productIds);
        scope = scope.filter((p) => ids.has(p.id));
      } else if (customCol.rules.length > 0) {
        scope = scope.filter((p) => {
          const check = (r: AdminCollection['rules'][number]) => {
            const val = r.value.trim().toLowerCase();
            if (!val) return true;
            if (r.field === 'category') return p.category.toLowerCase() === val;
            if (r.field === 'brand') {
              return r.operator === 'contains'
                ? p.brand.toLowerCase().includes(val)
                : p.brand.toLowerCase() === val;
            }
            if (r.field === 'price') {
              const num = Number(val);
              if (Number.isNaN(num)) return false;
              if (r.operator === 'lt') return p.price < num;
              if (r.operator === 'gt') return p.price > num;
              return p.price === num;
            }
            const haystack = `${p.subCategory} ${p.title} ${p.isNewArrival ? 'new' : ''} ${p.isTrending ? 'spring' : ''} ${p.isDeal ? 'sale' : ''}`.toLowerCase();
            return haystack.includes(val);
          };
          return customCol.matchAllRules ? customCol.rules.every(check) : customCol.rules.some(check);
        });
      }
    }
  }

  let didYouMean: string | null = null;
  if (filters.search && filters.search.trim().length > 0) {
    const q = filters.search.toLowerCase().trim();
    scope = scope.filter((p) => matchesQuery(p, q));
    if (scope.length === 0) {
      didYouMean = findDidYouMean(q, getLiveStorefrontProducts());
    }
  }

  // Build facet counts over current search/collection scope before sidebar facet narrowing
  const facetPool =
    filters.category && filters.category !== 'all'
      ? scope.filter((p) => p.category === filters.category)
      : scope;

  const facets: FacetCounts = {
    categories: { all: scope.length },
    subCategories: {},
    sizes: {},
    colors: {},
    sellers: {},
    inStock: 0,
    onSale: 0,
    newOnly: 0,
    verified: 0,
  };

  const verifiedIds = new Set(SELLERS.filter((s) => s.verified).map((s) => s.id));
  for (const p of scope) {
    facets.categories[p.category] = (facets.categories[p.category] || 0) + 1;
  }
  for (const p of facetPool) {
    facets.subCategories[p.subCategory] = (facets.subCategories[p.subCategory] || 0) + 1;
    facets.sellers[p.sellerId] = (facets.sellers[p.sellerId] || 0) + 1;
    if (p.stock > 0) facets.inStock += 1;
    if (p.isDeal || (p.originalPrice && p.originalPrice > p.price)) facets.onSale += 1;
    if (p.isNewArrival) facets.newOnly += 1;
    if (verifiedIds.has(p.sellerId)) facets.verified += 1;
    for (const s of p.sizes) {
      facets.sizes[s] = (facets.sizes[s] || 0) + 1;
    }
    for (const c of p.colors) {
      facets.colors[c.name] = (facets.colors[c.name] || 0) + 1;
    }
  }

  let result = [...facetPool];

  if (filters.subCategory) {
    const targetSub = slugifyTerm(filters.subCategory);
    result = result.filter((p) => slugifyTerm(p.subCategory) === targetSub);
  }

  if (typeof filters.minPrice === 'number') {
    result = result.filter((p) => p.price >= filters.minPrice!);
  }
  if (typeof filters.maxPrice === 'number') {
    result = result.filter((p) => p.price <= filters.maxPrice!);
  }

  if (filters.sizes && filters.sizes.length > 0) {
    result = result.filter((p) => p.sizes.some((s) => filters.sizes!.includes(s)));
  }

  if (filters.colors && filters.colors.length > 0) {
    result = result.filter((p) =>
      p.colors.some((c) => filters.colors!.includes(c.name))
    );
  }

  if (filters.sellerIds && filters.sellerIds.length > 0) {
    result = result.filter((p) => filters.sellerIds!.includes(p.sellerId));
  }

  if (typeof filters.minRating === 'number' && filters.minRating > 0) {
    result = result.filter((p) => p.rating >= filters.minRating!);
  }

  if (filters.verifiedOnly) {
    result = result.filter((p) => verifiedIds.has(p.sellerId));
  }

  if (filters.dealsOnly) {
    result = result.filter((p) => p.isDeal || (p.originalPrice && p.originalPrice > p.price));
  }

  if (filters.newOnly) {
    result = result.filter((p) => Boolean(p.isNewArrival));
  }

  if (filters.inStockOnly) {
    result = result.filter((p) => p.stock > 0);
  }

  switch (filters.sortBy) {
    case 'price-asc':
      result.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      result.sort((a, b) => b.price - a.price);
      break;
    case 'rating':
      result.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case 'newest':
      result.sort((a, b) => Number(Boolean(b.isNewArrival)) - Number(Boolean(a.isNewArrival)));
      break;
    case 'best-sellers':
      result.sort(
        (a, b) =>
          Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller)) ||
          b.reviewCount - a.reviewCount
      );
      break;
    default:
      result.sort((a, b) => Number(Boolean(b.isTrending)) - Number(Boolean(a.isTrending)));
      break;
  }

  return simulateNetwork({ items: result, total: result.length, didYouMean, facets });
}

export function getVariantDetails(
  product: Product,
  colorName: string,
  size: string
): { sku: string; price: number; stock: number; imageIndex: number } {
  const baseSku = product.sku || product.id.toUpperCase();
  const colorCode = colorName.replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase() || 'STD';
  const sizeCode = size.replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase() || 'OS';
  const colorIndex = Math.max(
    0,
    product.colors.findIndex((c) => c.name.toLowerCase() === colorName.toLowerCase())
  );
  const sizeIndex = Math.max(0, product.sizes.indexOf(size));

  const isUnavailable =
    product.stock === 0 || Boolean(product.unavailableSizes?.includes(size));
  const variantStock = isUnavailable
    ? 0
    : sizeIndex === product.sizes.length - 1 && product.sizes.length >= 3
      ? Math.min(product.stock, 3)
      : Math.max(1, product.stock - colorIndex * 2);

  const imageIndex = Math.min(
    Math.max(0, product.images.length - 1),
    colorIndex % Math.max(1, product.images.length)
  );

  // Subtle variant price offset only on multi-size volume/edition sets (e.g., 50ml vs 100ml)
  const isLargerVolume =
    size.includes('100ml') ||
    size.includes('50ml') && product.sizes[0]?.includes('30ml') ||
    size.includes('Set of 4') ||
    size.includes('Tall');
  const price = isLargerVolume ? product.price + 18 : product.price;

  return {
    sku: `${baseSku}-${colorCode}-${sizeCode}`,
    price,
    stock: variantStock,
    imageIndex,
  };
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const catalog = getLiveStorefrontProducts();
  const found = catalog.find((p) => p.slug === slug || p.id === slug) || null;
  return simulateNetwork(found, 340);
}

export async function getRelatedProducts(productId: string, limit = 4): Promise<Product[]> {
  const catalog = getLiveStorefrontProducts();
  const current = catalog.find((p) => p.id === productId);
  if (!current) return simulateNetwork(catalog.slice(0, limit), 300);
  const related = catalog
    .filter(
      (p) => p.id !== productId && (p.category === current.category || p.sellerId === current.sellerId)
    )
    .slice(0, limit);
  return simulateNetwork(related, 300);
}

export async function getTrendingProducts(limit = 8): Promise<Product[]> {
  return simulateNetwork(
    getLiveStorefrontProducts().filter((p) => p.isTrending).slice(0, limit),
    300
  );
}

export async function getNewArrivals(limit = 5): Promise<Product[]> {
  return simulateNetwork(
    getLiveStorefrontProducts().filter((p) => p.isNewArrival).slice(0, limit),
    260
  );
}

export async function getBestSellers(limit = 8): Promise<Product[]> {
  return simulateNetwork(
    getLiveStorefrontProducts().filter((p) => p.isBestSeller).slice(0, limit),
    300
  );
}

const CATEGORY_LABELS: Record<string, string> = {
  women: 'Women',
  men: 'Men',
  'home-living': 'Home & Living',
  beauty: 'Beauty',
  accessories: 'Accessories',
};

export async function searchSuggestions(query: string): Promise<{
  products: Product[];
  sellers: typeof SELLERS;
  categories: { slug: string; label: string; count: number }[];
  didYouMean: string | null;
}> {
  const q = query.toLowerCase().trim();
  if (!q) return { products: [], sellers: [], categories: [], didYouMean: null };

  const catalog = getLiveStorefrontProducts();
  const products = catalog.filter((p) => matchesQuery(p, q)).slice(0, 5);
  const sellers = SELLERS.filter(
    (s) => s.name.toLowerCase().includes(q) || s.city.toLowerCase().includes(q)
  ).slice(0, 3);

  const categories = Object.entries(CATEGORY_LABELS)
    .filter(([slug, label]) => slug.includes(q) || label.toLowerCase().includes(q))
    .map(([slug, label]) => ({
      slug,
      label,
      count: catalog.filter((p) => p.category === slug).length,
    }));

  const didYouMean = products.length === 0 ? findDidYouMean(q, catalog) : null;
  return simulateNetwork({ products, sellers, categories, didYouMean }, 180);
}

export async function addProductReview(
  productId: string,
  review: Omit<Review, 'id' | 'createdAt' | 'productId'>
): Promise<Review> {
  const newReview: Review = {
    ...review,
    id: `rev-${Date.now()}`,
    productId,
    createdAt: new Date().toISOString().split('T')[0],
    helpfulCount: 0,
  };
  const catalog = getLiveStorefrontProducts();
  const product = catalog.find((p) => p.id === productId);
  if (product) {
    product.reviews.unshift(newReview);
    product.reviewCount += 1;
  }

  const existingMod = readSharedJson<AdminModerationReview[]>(SHARED_STORAGE_KEYS.REVIEWS_MOD) || [];
  const modItem: AdminModerationReview = {
    id: newReview.id,
    productId,
    productTitle: product?.title || 'Storefront Product',
    authorName: newReview.authorName,
    city: newReview.city || 'Verified Buyer',
    rating: newReview.rating,
    title: newReview.title || 'Customer Review',
    comment: newReview.comment,
    photos: newReview.photos || [],
    status: 'Pending',
    featured: false,
    reported: false,
    createdAt: newReview.createdAt,
  };
  writeSharedJson(SHARED_STORAGE_KEYS.REVIEWS_MOD, [modItem, ...existingMod]);
  pushAdminNotification({
    title: `New ${newReview.rating}-star review submitted`,
    description: `${newReview.authorName} reviewed ${product?.title || productId}`,
    category: 'review',
    createdAt: 'Just now',
    to: '/admin/reviews',
  });

  return simulateNetwork(newReview, 360);
}

export async function addProductQuestion(
  productId: string,
  questionText: string,
  askedBy: string
) {
  const entry = {
    id: `qa-${Date.now()}`,
    question: questionText.trim(),
    answer:
      'Thank you for asking. Our atelier team reviews sizing and material questions within one business day—in the meantime, all measurements follow our standard size guide.',
    askedBy: askedBy.trim() || 'Shopper',
    answeredBy: 'Lumora Studio Support',
    createdAt: new Date().toISOString().split('T')[0],
  };
  const product = getLiveStorefrontProducts().find((p) => p.id === productId);
  if (product) {
    product.qa = [entry, ...(product.qa || [])];
  }
  return simulateNetwork(entry, 320);
}

import { STORE_CONFIG } from '@/src/config/store';
import { Coupon } from '@/src/types';

export const COUPON_CATALOG: Record<string, Coupon> = {
  WELCOME10: { code: 'WELCOME10', type: 'percent', value: 10, description: '10% off your first order' },
  FREESHIP: { code: 'FREESHIP', type: 'freeship', value: 0, description: 'Complimentary standard shipping' },
  SPRING40: { code: 'SPRING40', type: 'percent', value: 20, description: '20% off seasonal selection' },
  WELCOME15: { code: 'WELCOME15', type: 'percent', value: 15, description: '15% off sitewide' },
  SAVE10: { code: 'SAVE10', type: 'flat', value: 10, minSpend: 40, description: '$10 off orders over $40' },
  EXPIRED20: {
    code: 'EXPIRED20',
    type: 'percent',
    value: 20,
    expired: true,
    expiredAt: 'November 30, 2026',
    description: 'Expired seasonal offer',
  },
  SUMMER25: {
    code: 'SUMMER25',
    type: 'percent',
    value: 25,
    expired: true,
    expiredAt: 'October 15, 2026',
    description: 'Expired summer offer',
  },
};

export async function subscribeBackInStock(productId: string, variantLabel: string, email: string) {
  try {
    const key = 'lumora_restock_alerts_v1';
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    list.push({ productId, variantLabel, email, createdAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore
  }
  return simulateNetwork({ ok: true }, 240);
}

export async function subscribePriceDropAlert(productId: string, email: string) {
  try {
    const key = 'lumora_pricedrop_alerts_v1';
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    list.push({ productId, email, createdAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore
  }
  return simulateNetwork({ ok: true }, 220);
}

export async function subscribeNewsletter(email: string): Promise<{
  ok: true;
  welcomeCode: string;
}> {
  const normalized = email.trim().toLowerCase();
  try {
    const key = 'lumora_newsletter_subs_v1';
    const raw = localStorage.getItem(key);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(normalized)) {
      list.push(normalized);
      localStorage.setItem(key, JSON.stringify(list));
    }

    const adminSubs = readSharedJson<NewsletterSubscriber[]>('lumora_admin_subscribers_v1') || [];
    if (!adminSubs.some((s) => s.email.toLowerCase() === normalized)) {
      const nextSub: NewsletterSubscriber = {
        id: `sub-${Date.now()}`,
        email: normalized,
        name: normalized.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        source: 'Footer',
        subscribedAt: new Date().toISOString().split('T')[0],
        status: 'Subscribed',
      };
      writeSharedJson('lumora_admin_subscribers_v1', [nextSub, ...adminSubs]);
      emitStoreUpdated('content');
    }
  } catch {
    // ignore
  }
  return simulateNetwork(
    { ok: true as const, welcomeCode: STORE_CONFIG.referral.welcomeCouponCode },
    220
  );
}

export async function sendReferralInvite(friendEmail: string, referralCode: string) {
  try {
    const key = 'lumora_referrals_sent_v1';
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift({ friendEmail, referralCode, sentAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore
  }
  return simulateNetwork({ ok: true }, 200);
}

