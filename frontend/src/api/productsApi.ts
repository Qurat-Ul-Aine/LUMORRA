import { SELLERS } from '@/src/data/sellers';
import {
  CatalogCategory,
  CategorySlug,
  FilterState,
  Product,
  ProductColor,
  ProductImage,
  ProductSuggestion,
  Review,
} from '@/src/types';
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
import { API_ENDPOINTS, ApiError, getJson, simulateNetwork } from './client';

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
        p.subCategory?.toLowerCase() || '',
        p.brand?.toLowerCase() || '',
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
  const haystack = `${p.title} ${p.brand || ''} ${p.subCategory || ''} ${p.category} ${p.description} ${p.material || ''}`.toLowerCase();
  if (haystack.includes(q)) return true;

  // Typo tolerance per word
  const tokens = q.split(/\s+/).filter((t) => t.length >= 3);
  if (tokens.length === 0) return false;

  const productWords = `${p.title} ${p.subCategory || ''} ${p.brand || ''} ${p.category}`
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

interface ApiCategoryRecord {
  _id?: string;
  id?: string;
  name?: string;
  slug?: string;
  parent?: string | { _id?: string; id?: string };
  image?: string;
  description?: string;
  order?: number;
}

interface ApiProductRecord {
  _id?: string;
  id?: string;
  slug?: string;
  sku?: string;
  title?: string;
  brand?: string;
  description?: string;
  details?: string[];
  images?: Array<{ url?: string; alt?: string }>;
  price?: number;
  compareAtPrice?: number;
  category?: string | { _id?: string; id?: string; slug?: string };
  colors?: Array<string | { name?: string; hex?: string }>;
  sizes?: string[];
  variants?: Array<{
    _id?: string;
    sku?: string;
    size?: string;
    color?: string;
    price?: number;
    stock?: number;
  }>;
  stock?: number;
  totalStock?: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isFlashSale?: boolean;
  ratingAverage?: number;
  ratingCount?: number;
}

interface ApiProductListResponse {
  items?: ApiProductRecord[];
  total?: number;
  page?: number;
  pages?: number;
}

interface ApiProductDetailResponse {
  product?: ApiProductRecord;
  related?: ApiProductRecord[];
}

function normalizeCategorySlug(slug: string): CategorySlug {
  return slug === 'home-and-living' ? 'home-living' : slug;
}

export async function getCategories(): Promise<CatalogCategory[]> {
  const response = await getJson<{ categories?: ApiCategoryRecord[] }>(API_ENDPOINTS.categories);
  return (response.categories || []).map((category) => {
    if (!category.name || !category.slug) {
      throw new ApiError('The catalog returned a category without a name or slug.', 502);
    }
    return {
      id: category.id || category._id || category.slug,
      name: category.name,
      slug: normalizeCategorySlug(category.slug),
      parentId:
        typeof category.parent === 'string'
          ? category.parent
          : category.parent?.id || category.parent?._id,
      image: category.image,
      description: category.description,
      order: category.order,
    };
  });
}

function mapApiProduct(
  product: ApiProductRecord,
  categoryIds: Map<string, string> = new Map()
): Product {
  const id = product.id || product._id;
  if (!id || !product.slug || !product.title || typeof product.price !== 'number') {
    throw new ApiError('The catalog returned a product with missing required fields.', 502);
  }

  const rawCategory = product.category;
  const categoryRaw =
    typeof rawCategory === 'object' && rawCategory !== null
      ? rawCategory.slug || categoryIds.get(rawCategory.id || rawCategory._id || '')
      : typeof rawCategory === 'string'
        ? categoryIds.get(rawCategory) || rawCategory
        : undefined;
  const category = categoryRaw ? normalizeCategorySlug(categoryRaw) : undefined;
  if (!category) {
    throw new ApiError(`The catalog product "${product.title}" has no resolvable category.`, 502);
  }

  const colorsFromProduct: ProductColor[] = (product.colors || []).flatMap((color) => {
    if (typeof color === 'string') return color ? [{ name: color }] : [];
    return color?.name ? [{ name: color.name, hex: color.hex }] : [];
  });
  const colors =
    colorsFromProduct.length > 0
      ? colorsFromProduct
      : Array.from(
          new Set(
            (product.variants || [])
              .map((variant) => variant.color)
              .filter((name): name is string => Boolean(name))
          )
        ).map((name) => ({ name }));
  const images: ProductImage[] = (product.images || [])
    .filter((image): image is { url: string; alt?: string } => Boolean(image?.url))
    .map((image) => ({ url: image.url, alt: image.alt || product.title! }));
  const variants = (product.variants || []).map((variant) => ({
    colorName: variant.color,
    size: variant.size,
    sku: variant.sku || '',
    price: variant.price,
    stock: variant.stock ?? 0,
  }));
  const stock =
    product.totalStock ??
    (variants.length
      ? variants.reduce((total, variant) => total + variant.stock, 0)
      : product.stock ?? 0);

  return {
    id,
    slug: product.slug,
    sku: product.sku,
    title: product.title,
    brand: product.brand,
    category,
    price: product.price,
    originalPrice:
      typeof product.compareAtPrice === 'number' && product.compareAtPrice > product.price
        ? product.compareAtPrice
        : undefined,
    rating: product.ratingAverage ?? 0,
    reviewCount: product.ratingCount ?? 0,
    stock,
    sizes:
      product.sizes?.length
        ? product.sizes
        : Array.from(
            new Set(
              (product.variants || [])
                .map((variant) => variant.size)
                .filter((size): size is string => Boolean(size))
            )
          ),
    colors,
    images,
    variants,
    isFeatured: product.isFeatured,
    isNewArrival: product.isNewArrival,
    isDeal: Boolean(
      product.isFlashSale ||
        (typeof product.compareAtPrice === 'number' && product.compareAtPrice > product.price)
    ),
    description: product.description || '',
    material: product.details?.find((detail) => /^material:/i.test(detail))?.replace(/^material:\s*/i, ''),
    care: product.details?.find((detail) => /^care:/i.test(detail))?.replace(/^care:\s*/i, ''),
    reviews: [],
    reviewsLoaded: false,
    dataSource: 'api',
  };
}

function mapProductSuggestion(product: ApiProductRecord): ProductSuggestion {
  const id = product.id || product._id;
  if (!id || !product.slug || !product.title || typeof product.price !== 'number') {
    throw new ApiError('The catalog returned an incomplete product suggestion.', 502);
  }
  return {
    id,
    slug: product.slug,
    title: product.title,
    price: product.price,
    images: (product.images || [])
      .filter((image): image is { url: string; alt?: string } => Boolean(image?.url))
      .map((image) => ({ url: image.url, alt: image.alt || product.title! })),
  };
}

function buildProductQuery(filters: FilterState, page: number, limit: number): URLSearchParams {
  if (filters.subCategory) {
    throw new ApiError('Subcategory filtering is not supported by the catalog API yet.', 501);
  }
  if (filters.sellerIds?.length) {
    throw new ApiError('Seller filtering is not supported by the catalog API yet.', 501);
  }
  if (filters.verifiedOnly) {
    throw new ApiError('Verified-studio filtering is not supported by the catalog API yet.', 501);
  }
  if (filters.collection === 'trending' || filters.collection === 'spring-edit') {
    throw new ApiError('This collection is not available from the catalog API yet.', 501);
  }

  const params = new URLSearchParams();
  const search = filters.search?.trim();
  if (search) params.set('q', search);
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (typeof filters.minPrice === 'number' && filters.minPrice > 0) {
    params.set('minPrice', String(filters.minPrice));
  }
  if (typeof filters.maxPrice === 'number' && filters.maxPrice < 250) {
    params.set('maxPrice', String(filters.maxPrice));
  }
  if (filters.colors?.length) params.set('color', filters.colors.join(','));
  if (filters.sizes?.length) params.set('size', filters.sizes.join(','));
  if (typeof filters.minRating === 'number' && filters.minRating > 0) {
    params.set('minRating', String(filters.minRating));
  }
  if (filters.inStockOnly) params.set('inStock', 'true');
  if (filters.dealsOnly || filters.collection === 'deals') params.set('sale', 'true');
  if (filters.newOnly || filters.collection === 'new-arrivals') params.set('isNew', 'true');

  const sortBy =
    filters.sortBy === 'best-sellers' || filters.collection === 'best-sellers'
      ? 'bestsellers'
      : filters.sortBy === 'price-asc'
        ? 'price_asc'
        : filters.sortBy === 'price-desc'
          ? 'price_desc'
          : filters.sortBy;
  if (sortBy && sortBy !== 'featured') params.set('sort', sortBy);
  params.set('page', String(Math.max(1, Math.floor(page))));
  params.set('limit', String(Math.min(100, Math.max(1, Math.floor(limit)))));
  return params;
}

export async function getProducts(
  filters: FilterState = {},
  page = 1,
  limit = 100
): Promise<{
  items: Product[];
  total: number;
  didYouMean?: string | null;
  facets?: FacetCounts;
}> {
  const params = buildProductQuery(filters, page, limit);
  const response = await getJson<ApiProductListResponse>(
    `${API_ENDPOINTS.products}?${params.toString()}`
  );
  return {
    items: (response.items || []).map((item) => mapApiProduct(item)),
    total: response.total ?? 0,
    didYouMean: null,
  };
}

export function getVariantDetails(
  product: Product,
  colorName: string,
  size: string
): { sku: string; price: number; stock: number; imageIndex: number } {
  if (product.dataSource === 'api') {
    const colorIndex = Math.max(
      0,
      product.colors.findIndex((color) => color.name.toLowerCase() === colorName.toLowerCase())
    );
    const variant = product.variants?.find(
      (item) =>
        (!item.colorName || item.colorName.toLowerCase() === colorName.toLowerCase()) &&
        (!item.size || item.size.toLowerCase() === size.toLowerCase())
    );
    return {
      sku: variant?.sku || product.sku || '',
      price: variant?.price ?? product.price,
      stock: product.variants?.length ? variant?.stock ?? 0 : product.stock,
      imageIndex: Math.min(
        Math.max(0, product.images.length - 1),
        colorIndex % Math.max(1, product.images.length)
      ),
    };
  }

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
  const [response, categories] = await Promise.all([
    getJson<ApiProductDetailResponse>(
      `${API_ENDPOINTS.productBySlug(encodeURIComponent(slug))}`
    ),
    getCategories(),
  ]);
  if (!response.product) return null;

  const categoryIds = new Map(
    categories.flatMap((category) => [
      [category.id, category.slug] as const,
      [category.slug, category.slug] as const,
    ])
  );
  const product = mapApiProduct(response.product, categoryIds);
  const related = (response.related || []).map((item) => mapApiProduct(item, categoryIds));
  relatedProductsById.set(product.id, related);
  return product;
}

const relatedProductsById = new Map<string, Product[]>();

export async function getRelatedProducts(productId: string, limit = 4): Promise<Product[]> {
  return (relatedProductsById.get(productId) || []).slice(0, limit);
}

export async function getTrendingProducts(limit = 8): Promise<Product[]> {
  throw new ApiError('Trending products are not exposed by the catalog API yet.', 501);
}

export async function getNewArrivals(limit = 5): Promise<Product[]> {
  return (await getProducts({ newOnly: true }, 1, limit)).items;
}

export async function getBestSellers(limit = 8): Promise<Product[]> {
  return (await getProducts({ sortBy: 'best-sellers' }, 1, limit)).items;
}

export async function getFeaturedProducts(limit = 8): Promise<Product[]> {
  const response = await getJson<ApiProductListResponse>(
    `${API_ENDPOINTS.products}?featured=true&limit=${Math.min(100, Math.max(1, limit))}`
  );
  return (response.items || []).map((item) => mapApiProduct(item));
}

export async function getFlashSaleProducts(limit = 8): Promise<Product[]> {
  const response = await getJson<ApiProductListResponse>(
    `${API_ENDPOINTS.products}?flash=true&limit=${Math.min(100, Math.max(1, limit))}`
  );
  return (response.items || []).map((item) => mapApiProduct(item));
}

export async function searchSuggestions(query: string): Promise<{
  products: ProductSuggestion[];
  sellers: typeof SELLERS;
  categories: { slug: string; label: string; count?: number }[];
  didYouMean: string | null;
}> {
  const q = query.toLowerCase().trim();
  if (!q) return { products: [], sellers: [], categories: [], didYouMean: null };

  const [suggestions, categories] = await Promise.all([
    getJson<{ items?: ApiProductRecord[] }>(
      `${API_ENDPOINTS.productSuggestions}?q=${encodeURIComponent(q)}`
    ),
    getCategories(),
  ]);
  return {
    products: (suggestions.items || []).map(mapProductSuggestion),
    sellers: [],
    categories: categories
      .filter(
        (category) =>
          category.slug.toLowerCase().includes(q) || category.name.toLowerCase().includes(q)
      )
      .map((category) => ({ slug: category.slug, label: category.name })),
    didYouMean: null,
  };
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

