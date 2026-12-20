import { CATEGORY_IMAGES, SITE_IMAGES } from '@/src/data/images';
import { PRODUCTS } from '@/src/data/products';
import {
  AdminCategoryNode,
  AdminCollection,
  AdminProduct,
  AdminProductStatus,
  AdminProductVariant,
  CollectionRule,
  StockAdjustmentLog,
} from '@/src/types/admin';
import {
  SHARED_STORAGE_KEYS,
  emitStoreUpdated,
  recordAuditLog,
  sanitizeAdminProductImages,
} from '@/src/api/sharedStore';
import { readAdminStorage, simulateAdminNetwork, writeAdminStorage } from './storage';

const PRODUCTS_KEY = SHARED_STORAGE_KEYS.PRODUCTS;
const CATEGORIES_KEY = SHARED_STORAGE_KEYS.CATEGORIES;
const COLLECTIONS_KEY = SHARED_STORAGE_KEYS.COLLECTIONS;
const STOCK_LOGS_KEY = 'lumora_admin_stock_logs_v1';

function buildSeedProducts(): AdminProduct[] {
  return PRODUCTS.map((p, index) => {
    const brand = p.brand || 'Lumora Studio';
    const subCategory = p.subCategory || 'General';
    const sizes = p.sizes.length ? p.sizes : ['One Size'];
    const colors = p.colors.length ? p.colors : [{ name: 'Default', hex: '#214B40' }];
    const baseSku = (p.sku || `LUM-${100 + index}`).toUpperCase();
    const variants: AdminProductVariant[] = [];

    for (const size of sizes) {
      for (const color of colors) {
        const sCode = size.replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase() || 'OS';
        const cCode = color.name.replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase() || 'STD';
        const isOut = p.stock === 0 || Boolean(p.unavailableSizes?.includes(size));
        variants.push({
          id: `${p.id}-${sCode}-${cCode}`,
          title: `${size} / ${color.name}`,
          options: { Size: size, Color: color.name },
          sku: `${baseSku}-${cCode}-${sCode}`,
          price: p.price,
          stock: isOut ? 0 : Math.max(2, Math.round(p.stock / Math.max(1, sizes.length))),
        });
      }
    }

    const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);

    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      descriptionHtml: `<p>${p.description}</p><p><strong>Material:</strong> ${p.material}<br/><strong>Care:</strong> ${p.care}</p>`,
      brand,
      category: p.category,
      subCategory,
      collections: [
        ...(p.isNewArrival ? ['col-new'] : []),
        ...(p.isDeal ? ['col-deals'] : []),
        ...(p.isTrending ? ['col-spring'] : []),
      ],
      tags: [
        p.category,
        subCategory.toLowerCase(),
        ...(p.isNewArrival ? ['new'] : []),
        ...(p.isTrending ? ['spring'] : []),
        ...(p.isDeal ? ['sale'] : []),
      ],
      price: p.price,
      compareAtPrice: p.originalPrice,
      costPerItem: Math.round(p.price * 0.42),
      sku: baseSku,
      barcode: `89014250${String(1000 + index)}`,
      stock: totalStock,
      lowStockThreshold: 6,
      weightKg: p.category === 'home-living' ? 1.4 : 0.45,
      dimensionsCm: p.dimensions || '32 × 24 × 8 cm',
      images: p.images.map((img, i) => ({
        id: `${p.id}-img-${i}`,
        url: img.url,
        alt: img.alt,
        isCover: i === 0,
      })),
      variantOptions: [
        { name: 'Size', values: sizes },
        { name: 'Color', values: colors.map((c) => c.name) },
      ],
      variants,
      seoTitle: `${p.title} — ${brand} | Lumora`,
      seoDescription: p.description.slice(0, 154),
      status: index === 14 ? 'draft' : 'active',
      flags: {
        featured: Boolean(p.isTrending || p.isBestSeller),
        newArrival: Boolean(p.isNewArrival),
        flashSale: Boolean(p.isDeal),
      },
      updatedAt: '2026-12-08T16:30:00Z',
    };
  });
}

const SEED_CATEGORIES: AdminCategoryNode[] = [
  {
    id: 'cat-women',
    name: 'Women',
    slug: 'women',
    parentId: null,
    imageUrl: CATEGORY_IMAGES['women']?.url,
    description: 'Garment-washed European linen dresses, relaxed shirts, and everyday essentials.',
    active: true,
    seoTitle: 'Women Apparel & Tailoring | Lumora',
    seoDescription: 'Garment-washed European linen dresses, relaxed shirts, and everyday essentials.',
    productCount: 16,
    order: 0,
  },
  {
    id: 'cat-women-dresses',
    name: 'Dresses',
    slug: 'dresses',
    parentId: 'cat-women',
    imageUrl: CATEGORY_IMAGES['women']?.url,
    description: 'Midi linen dresses and sunlit seasonal silhouettes.',
    active: true,
    seoTitle: 'Women Linen Dresses | Lumora',
    seoDescription: 'Midi linen dresses and sunlit seasonal silhouettes.',
    productCount: 5,
    order: 1,
  },
  {
    id: 'cat-men',
    name: 'Men',
    slug: 'men',
    parentId: null,
    imageUrl: CATEGORY_IMAGES['men']?.url,
    description: 'Organic cotton shirting, washed linen shirts, and relaxed tailoring.',
    active: true,
    seoTitle: 'Menswear | Lumora',
    seoDescription: 'Organic cotton shirting, washed linen shirts, and relaxed tailoring.',
    productCount: 11,
    order: 2,
  },
  {
    id: 'cat-accessories',
    name: 'Accessories',
    slug: 'accessories',
    parentId: null,
    imageUrl: CATEGORY_IMAGES['accessories']?.url,
    description: 'Vegetable-tanned handbags, recycled gold vermeil hoops, and headwear.',
    active: true,
    seoTitle: 'Leather Handbags & Accessories | Lumora',
    seoDescription: 'Vegetable-tanned handbags, recycled gold vermeil hoops, and headwear.',
    productCount: 14,
    order: 3,
  },
  {
    id: 'cat-home',
    name: 'Home & Living',
    slug: 'home-living',
    parentId: null,
    imageUrl: CATEGORY_IMAGES['home-living']?.url,
    description: 'Hand-poured soy candles, fluted stoneware, and organic home linens.',
    active: true,
    seoTitle: 'Homeware & Stoneware | Lumora',
    seoDescription: 'Hand-poured soy candles, fluted stoneware, and organic home linens.',
    productCount: 11,
    order: 4,
  },
  {
    id: 'cat-beauty',
    name: 'Beauty',
    slug: 'beauty',
    parentId: null,
    imageUrl: CATEGORY_IMAGES['beauty']?.url,
    description: 'Fragrance-free barrier serums, botanical oils, and parfum.',
    active: true,
    seoTitle: 'Clean Botanical Skincare | Lumora',
    seoDescription: 'Fragrance-free barrier serums, botanical oils, and parfum.',
    productCount: 8,
    order: 5,
  },
];

const SEED_COLLECTIONS: AdminCollection[] = [
  {
    id: 'col-spring',
    title: 'Spring Edit',
    slug: 'spring-edit',
    description: 'Seasonal pieces tagged spring under $100 plus core sunlit neutrals.',
    mode: 'automated',
    productIds: [],
    matchAllRules: true,
    rules: [
      { id: 'r-1', field: 'tag', operator: 'equals', value: 'spring' },
      { id: 'r-2', field: 'price', operator: 'lt', value: '100' },
    ],
    updatedAt: '2026-12-08',
  },
  {
    id: 'col-new',
    title: 'New Arrivals',
    slug: 'new-arrivals',
    description: 'Latest studio additions curated weekly.',
    mode: 'automated',
    productIds: [],
    matchAllRules: true,
    rules: [{ id: 'r-3', field: 'tag', operator: 'equals', value: 'new' }],
    updatedAt: '2026-12-08',
  },
  {
    id: 'col-deals',
    title: 'Spring Sale (Up to 40% Off)',
    slug: 'deals',
    description: 'Hand-picked markdowns and seasonal bundles.',
    mode: 'manual',
    productIds: ['prod-1', 'prod-2', 'prod-4'],
    matchAllRules: true,
    rules: [],
    updatedAt: '2026-12-07',
  },
];

const SEED_STOCK_LOGS: StockAdjustmentLog[] = [
  {
    id: 'stk-1',
    productId: 'prod-1',
    productTitle: 'Luxe Handbag',
    variantId: 'prod-1-ONE-WAR',
    variantLabel: 'One Size / Warm Cream',
    sku: 'LUM-100-WAR-OS',
    previousStock: 12,
    delta: 6,
    newStock: 18,
    reason: 'Restock received',
    note: 'PO-2026-114 London leather hub delivery',
    actor: 'Marcus Reid',
    createdAt: '2026-12-08 14:20',
  },
  {
    id: 'stk-2',
    productId: 'prod-2',
    productTitle: 'Linen Shirt',
    variantId: 'prod-2-M-SAG',
    variantLabel: 'M / Sage Olive',
    sku: 'LUM-101-SAG-M',
    previousStock: 10,
    delta: -2,
    newStock: 8,
    reason: 'Order fulfillment',
    note: 'Order #LUM-2026-8490',
    actor: 'System',
    createdAt: '2026-12-08 11:05',
  },
];

export function evaluateCollectionRule(product: AdminProduct, rule: CollectionRule): boolean {
  const val = rule.value.trim().toLowerCase();
  if (!val) return true;
  if (rule.field === 'tag') {
    const tags = product.tags.map((t) => t.toLowerCase());
    return rule.operator === 'contains'
      ? tags.some((t) => t.includes(val))
      : tags.includes(val);
  }
  if (rule.field === 'category') {
    return product.category.toLowerCase() === val;
  }
  if (rule.field === 'brand') {
    return rule.operator === 'contains'
      ? product.brand.toLowerCase().includes(val)
      : product.brand.toLowerCase() === val;
  }
  if (rule.field === 'price') {
    const num = Number(val);
    if (Number.isNaN(num)) return false;
    if (rule.operator === 'lt') return product.price < num;
    if (rule.operator === 'gt') return product.price > num;
    return product.price === num;
  }
  return false;
}

export function countMatchingProducts(collection: AdminCollection, products: AdminProduct[]): AdminProduct[] {
  if (collection.mode === 'manual') {
    const ids = new Set(collection.productIds);
    return products.filter((p) => ids.has(p.id));
  }
  if (collection.rules.length === 0) return [];
  return products.filter((p) =>
    collection.matchAllRules
      ? collection.rules.every((r) => evaluateCollectionRule(p, r))
      : collection.rules.some((r) => evaluateCollectionRule(p, r))
  );
}

function readSanitizedProducts(): AdminProduct[] {
  return readAdminStorage<AdminProduct[]>(PRODUCTS_KEY, buildSeedProducts()).map(
    sanitizeAdminProductImages
  );
}

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const items = readSanitizedProducts();
  return simulateAdminNetwork(items, 100);
}

export async function getAdminProductById(id: string): Promise<AdminProduct | null> {
  const items = readSanitizedProducts();
  const found = items.find((p) => p.id === id) || null;
  return simulateAdminNetwork(found, 80);
}

export async function saveAdminProduct(product: AdminProduct, actor = 'Elena Vance'): Promise<AdminProduct> {
  const items = readAdminStorage<AdminProduct[]>(PRODUCTS_KEY, buildSeedProducts());
  const prev = items.find((p) => p.id === product.id);
  const totalVariantStock =
    product.variants.length > 0
      ? product.variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0)
      : Math.max(0, Number(product.stock) || 0);

  const normalized: AdminProduct = {
    ...product,
    stock: totalVariantStock,
    updatedAt: new Date().toISOString(),
  };

  const exists = Boolean(prev);
  const next = exists
    ? items.map((p) => (p.id === normalized.id ? normalized : p))
    : [normalized, ...items];
  writeAdminStorage(PRODUCTS_KEY, next);
  emitStoreUpdated('products');

  const changes: { field: string; before: string; after: string }[] = [];
  if (!prev) {
    changes.push({ field: 'status', before: 'new', after: normalized.status });
  } else {
    if (prev.price !== normalized.price)
      changes.push({ field: 'price', before: `$${prev.price}`, after: `$${normalized.price}` });
    if (prev.status !== normalized.status)
      changes.push({ field: 'status', before: prev.status, after: normalized.status });
    if (prev.stock !== normalized.stock)
      changes.push({ field: 'stock', before: String(prev.stock), after: String(normalized.stock) });
  }
  recordAuditLog({
    module: 'product',
    action: exists ? 'Updated product details' : 'Created new product',
    targetLabel: normalized.title,
    actor,
    changes: changes.length ? changes : [{ field: 'title', before: prev?.title || '', after: normalized.title }],
  });

  return simulateAdminNetwork(normalized, 120);
}

export async function duplicateAdminProduct(id: string): Promise<AdminProduct> {
  const items = readAdminStorage<AdminProduct[]>(PRODUCTS_KEY, buildSeedProducts());
  const source = items.find((p) => p.id === id);
  if (!source) throw new Error('Source product not found.');
  const copyId = `prod-${Date.now()}`;
  const clone: AdminProduct = {
    ...source,
    id: copyId,
    title: `${source.title} (Copy)`,
    slug: `${source.slug}-copy-${String(Date.now()).slice(-4)}`,
    sku: `${source.sku}-COPY`,
    status: 'draft',
    variants: source.variants.map((v, i) => ({
      ...v,
      id: `${copyId}-v-${i}`,
      sku: `${v.sku}-COPY`,
    })),
    updatedAt: new Date().toISOString(),
  };
  writeAdminStorage(PRODUCTS_KEY, [clone, ...items]);
  emitStoreUpdated('products');
  return simulateAdminNetwork(clone, 120);
}

export async function bulkUpdateAdminProducts(
  ids: string[],
  patch: {
    status?: AdminProductStatus;
    category?: AdminProduct['category'];
    addTag?: string;
    delete?: boolean;
  },
  actor = 'Elena Vance'
): Promise<AdminProduct[]> {
  const items = readAdminStorage<AdminProduct[]>(PRODUCTS_KEY, buildSeedProducts());
  const idSet = new Set(ids);
  let next: AdminProduct[];
  if (patch.delete) {
    next = items.filter((p) => !idSet.has(p.id));
  } else {
    next = items.map((p) => {
      if (!idSet.has(p.id)) return p;
      const nextTags =
        patch.addTag && !p.tags.includes(patch.addTag.toLowerCase())
          ? [...p.tags, patch.addTag.toLowerCase()]
          : p.tags;
      return {
        ...p,
        status: patch.status ?? p.status,
        category: patch.category ?? p.category,
        tags: nextTags,
        updatedAt: new Date().toISOString(),
      };
    });
  }
  writeAdminStorage(PRODUCTS_KEY, next);
  emitStoreUpdated('products');
  recordAuditLog({
    module: 'product',
    action: patch.delete ? `Bulk deleted ${ids.length} products` : `Bulk updated ${ids.length} products`,
    targetLabel: `${ids.length} SKUs`,
    actor,
    changes: [
      {
        field: patch.delete ? 'deleted' : patch.status ? 'status' : patch.category ? 'category' : 'tag',
        before: 'multiple',
        after: String(patch.status || patch.category || patch.addTag || 'removed'),
      },
    ],
  });
  return simulateAdminNetwork(next, 110);
}

export async function restoreAdminProductsSnapshot(snapshot: AdminProduct[]): Promise<void> {
  writeAdminStorage(PRODUCTS_KEY, snapshot);
  emitStoreUpdated('products');
}

export async function importProductsFromCsvRows(
  rows: Partial<AdminProduct>[]
): Promise<{ imported: number; items: AdminProduct[] }> {
  const existing = readAdminStorage<AdminProduct[]>(PRODUCTS_KEY, buildSeedProducts());
  const created: AdminProduct[] = rows.map((r, idx) => {
    const id = `prod-imp-${Date.now()}-${idx}`;
    const title = r.title || `Imported Item ${idx + 1}`;
    const price = Number(r.price) || 49;
    const stock = Number(r.stock) || 10;
    const sku = r.sku || `IMP-${1000 + idx}`;
    return {
      id,
      title,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      descriptionHtml: `<p>${r.seoDescription || 'Imported via CSV catalog upload.'}</p>`,
      brand: r.brand || 'Lumora Studio',
      category: r.category || 'accessories',
      subCategory: r.subCategory || 'General',
      collections: [],
      tags: ['imported'],
      price,
      sku,
      stock,
      lowStockThreshold: 5,
      images: [
        {
          id: `${id}-img-0`,
          url: SITE_IMAGES.ogDefault.url,
          alt: title,
          isCover: true,
        },
      ],
      variantOptions: [{ name: 'Size', values: ['One Size'] }],
      variants: [
        {
          id: `${id}-v-0`,
          title: 'One Size',
          options: { Size: 'One Size' },
          sku,
          price,
          stock,
        },
      ],
      seoTitle: `${title} | Lumora`,
      seoDescription: `${title} available at Lumora.`,
      status: r.status || 'draft',
      flags: { featured: false, newArrival: false, flashSale: false },
      updatedAt: new Date().toISOString(),
    };
  });

  const next = [...created, ...existing];
  writeAdminStorage(PRODUCTS_KEY, next);
  emitStoreUpdated('products');
  return simulateAdminNetwork({ imported: created.length, items: next }, 140);
}

// Categories
export async function getAdminCategories(): Promise<AdminCategoryNode[]> {
  const categoryImgMap = CATEGORY_IMAGES as Record<string, { url: string } | undefined>;
  const rows = readAdminStorage<AdminCategoryNode[]>(CATEGORIES_KEY, SEED_CATEGORIES).map((c) => ({
    ...c,
    active: c.active ?? true,
    description: c.description ?? c.seoDescription ?? '',
    imageUrl:
      c.imageUrl ||
      categoryImgMap[c.slug]?.url ||
      (c.parentId === 'cat-women' ? categoryImgMap['women']?.url : undefined),
  }));
  return simulateAdminNetwork(rows, 80);
}

export async function saveAdminCategories(categories: AdminCategoryNode[], actor = 'Elena Vance'): Promise<AdminCategoryNode[]> {
  const ordered = categories.map((c, index) => ({ ...c, order: index }));
  writeAdminStorage(CATEGORIES_KEY, ordered);
  emitStoreUpdated('categories');
  recordAuditLog({
    module: 'product',
    action: 'Updated category tree',
    targetLabel: `${ordered.length} categories`,
    actor,
    changes: [{ field: 'categories', before: 'saved', after: `${ordered.length} active nodes` }],
  });
  return simulateAdminNetwork(ordered, 90);
}

// Collections
export async function getAdminCollections(): Promise<AdminCollection[]> {
  return simulateAdminNetwork(readAdminStorage<AdminCollection[]>(COLLECTIONS_KEY, SEED_COLLECTIONS), 80);
}

export async function saveAdminCollection(collection: AdminCollection, actor = 'Elena Vance'): Promise<AdminCollection[]> {
  const cols = readAdminStorage<AdminCollection[]>(COLLECTIONS_KEY, SEED_COLLECTIONS);
  const exists = cols.some((c) => c.id === collection.id);
  const next = exists
    ? cols.map((c) => (c.id === collection.id ? collection : c))
    : [collection, ...cols];
  writeAdminStorage(COLLECTIONS_KEY, next);
  emitStoreUpdated('categories');
  recordAuditLog({
    module: 'product',
    action: exists ? 'Updated collection' : 'Created collection',
    targetLabel: collection.title,
    actor,
    changes: [{ field: 'mode', before: 'rule', after: collection.mode }],
  });
  return simulateAdminNetwork(next, 100);
}

// Inventory & Stock Logs
export async function getStockHistoryLogs(): Promise<StockAdjustmentLog[]> {
  return simulateAdminNetwork(readAdminStorage<StockAdjustmentLog[]>(STOCK_LOGS_KEY, SEED_STOCK_LOGS), 80);
}

export async function adjustVariantStock(payload: {
  productId: string;
  variantId: string;
  delta: number;
  reason: string;
  note?: string;
  actor: string;
}): Promise<{ products: AdminProduct[]; logs: StockAdjustmentLog[] }> {
  const products = readAdminStorage<AdminProduct[]>(PRODUCTS_KEY, buildSeedProducts());
  let logEntry: StockAdjustmentLog | null = null;

  const nextProducts = products.map((p) => {
    if (p.id !== payload.productId) return p;
    const updatedVariants = p.variants.map((v) => {
      if (v.id !== payload.variantId) return v;
      const prevStock = v.stock;
      const newStock = Math.max(0, prevStock + payload.delta);
      logEntry = {
        id: `stk-${Date.now()}`,
        productId: p.id,
        productTitle: p.title,
        variantId: v.id,
        variantLabel: v.title,
        sku: v.sku,
        previousStock: prevStock,
        delta: newStock - prevStock,
        newStock,
        reason: payload.reason,
        note: payload.note,
        actor: payload.actor,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      return { ...v, stock: newStock };
    });
    return {
      ...p,
      variants: updatedVariants,
      stock: updatedVariants.reduce((sum, v) => sum + v.stock, 0),
      updatedAt: new Date().toISOString(),
    };
  });

  writeAdminStorage(PRODUCTS_KEY, nextProducts);
  emitStoreUpdated('products');
  const logs = readAdminStorage<StockAdjustmentLog[]>(STOCK_LOGS_KEY, SEED_STOCK_LOGS);
  const nextLogs = logEntry ? [logEntry, ...logs] : logs;
  writeAdminStorage(STOCK_LOGS_KEY, nextLogs);
  if (logEntry) {
    const entry = logEntry as StockAdjustmentLog;
    recordAuditLog({
      module: 'product',
      action: `Adjusted inventory (${entry.delta >= 0 ? '+' : ''}${entry.delta})`,
      targetLabel: `${entry.productTitle} — ${entry.variantLabel}`,
      actor: payload.actor,
      changes: [{ field: 'stock', before: String(entry.previousStock), after: String(entry.newStock) }],
    });
  }
  return simulateAdminNetwork({ products: nextProducts, logs: nextLogs }, 110);
}
