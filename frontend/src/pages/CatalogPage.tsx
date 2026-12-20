import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { List, SearchX, SlidersHorizontal } from 'lucide-react';
import { FacetCounts, getProducts, slugifyTerm } from '@/src/api/productsApi';
import { Breadcrumbs, BreadcrumbItem } from '@/src/components/Breadcrumbs';
import { EmptyState } from '@/src/components/EmptyState';
import { FilterSidebar } from '@/src/components/FilterSidebar';
import { InlineError } from '@/src/components/InlineError';
import { ProductCard } from '@/src/components/ProductCard';
import { ProductSkeletonGrid } from '@/src/components/ProductSkeleton';
import { SearchBar } from '@/src/components/SearchBar';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Chip } from '@/src/components/ui/chip';
import { Pagination } from '@/src/components/ui/pagination';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/src/components/ui/sheet';
import { SELLERS } from '@/src/data/sellers';
import { cn } from '@/src/lib/utils';
import { CategorySlug, FilterState, Product } from '@/src/types';

const PAGE_SIZE = 12;
const SCROLL_KEY_PREFIX = 'lumora_scroll_';

const CATEGORY_META: Record<CategorySlug, { label: string; description: string }> = {
  women: {
    label: 'Women',
    description: 'Washed linen dresses, trench coats, knitwear, and everyday tailoring.',
  },
  men: {
    label: 'Men',
    description: 'European flax shirting, unstructured blazers, trousers, and hand-stitched loafers.',
  },
  'home-living': {
    label: 'Home & Living',
    description: 'Hand-poured soy candles, stoneware vases, linen throws, and reed diffusers.',
  },
  beauty: {
    label: 'Beauty',
    description: 'Cold-pressed botanical serums, mineral hand washes, and small-batch eau de parfum.',
  },
  accessories: {
    label: 'Accessories',
    description: 'Vegetable-tanned leather handbags, woven straw hats, eyewear, and recycled gold hoops.',
  },
};

const COLLECTION_META: Record<NonNullable<FilterState['collection']>, { label: string; description: string }> = {
  'spring-edit': {
    label: 'Spring Edit',
    description: 'Lightweight flax linen, sage neutrals, and structured bags built for warmer days.',
  },
  trending: {
    label: 'Trending Pieces',
    description: 'Most-saved garments, leather goods, and ceramic objects this month.',
  },
  'new-arrivals': {
    label: 'New Arrivals',
    description: 'Recent additions from our vetted independent workshops and ateliers.',
  },
  'best-sellers': {
    label: 'Best Sellers',
    description: 'Returning customer favorites backed by verified buyer reviews.',
  },
  deals: {
    label: 'Spring Sale — Up to 40% Off',
    description: 'Seasonal markdowns on selected linen staples, handbags, and studio pieces.',
  },
};

function parseFiltersFromLocation(
  searchParams: URLSearchParams,
  categoryParam?: string,
  subSlug?: string,
  collectionParam?: string
): { filters: FilterState; page: number } {
  const priceStr = searchParams.get('price');
  let minPrice: number | undefined;
  let maxPrice = 250;
  if (priceStr && priceStr.includes('-')) {
    const [minRaw, maxRaw] = priceStr.split('-').map(Number);
    if (!Number.isNaN(minRaw)) minPrice = minRaw;
    if (!Number.isNaN(maxRaw)) maxPrice = maxRaw;
  }

  const col = (collectionParam || searchParams.get('collection')) as
    | FilterState['collection']
    | undefined;
  const cat = (categoryParam || searchParams.get('category') || 'all') as CategorySlug | 'all';

  const pageNum = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  return {
    page: pageNum,
    filters: {
      search: searchParams.get('q') || '',
      category: cat,
      subCategory: subSlug || searchParams.get('sub') || undefined,
      collection: col,
      minPrice,
      maxPrice,
      sizes: searchParams.get('size')?.split(',').filter(Boolean) || [],
      colors: searchParams.get('color')?.split(',').filter(Boolean) || [],
      sellerIds: searchParams.get('brand')?.split(',').filter(Boolean) || [],
      minRating: Number(searchParams.get('rating') || '0') || 0,
      verifiedOnly: searchParams.get('verified') === '1',
      dealsOnly: searchParams.get('deals') === '1' || col === 'deals',
      newOnly: searchParams.get('new') === '1' || col === 'new-arrivals',
      inStockOnly: searchParams.get('instock') === '1',
      sortBy: (searchParams.get('sort') as FilterState['sortBy']) || 'featured',
    },
  };
}

export function CatalogPage() {
  const { categorySlug, subSlug, collectionSlug } = useParams<{
    categorySlug?: string;
    subSlug?: string;
    collectionSlug?: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const parsed = useMemo(
    () => parseFiltersFromLocation(searchParams, categorySlug, subSlug, collectionSlug),
    [searchParams, categorySlug, subSlug, collectionSlug]
  );

  const [filters, setFilters] = useState<FilterState>(parsed.filters);
  const [currentPage, setCurrentPage] = useState<number>(parsed.page);
  const [loadedExtraPages, setLoadedExtraPages] = useState<number>(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [facets, setFacets] = useState<FacetCounts | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [gridColumns, setGridColumns] = useState<2 | 3 | 4>(3);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const scrollRestoredRef = useRef(false);

  useEffect(() => {
    setFilters(parsed.filters);
    setCurrentPage(parsed.page);
    setLoadedExtraPages(0);
    scrollRestoredRef.current = false;
  }, [parsed]);

  const syncFiltersToUrl = useCallback(
    (nextFilters: FilterState, nextPage = 1) => {
      const params = new URLSearchParams();
      if (nextFilters.search?.trim()) params.set('q', nextFilters.search.trim());
      if (nextFilters.category && nextFilters.category !== 'all' && !categorySlug) {
        params.set('category', nextFilters.category);
      }
      if (nextFilters.subCategory && !subSlug) {
        params.set('sub', slugifyTerm(nextFilters.subCategory));
      }
      if (nextFilters.collection && !collectionSlug) {
        params.set('collection', nextFilters.collection);
      }
      if (
        (typeof nextFilters.minPrice === 'number' && nextFilters.minPrice > 0) ||
        (typeof nextFilters.maxPrice === 'number' && nextFilters.maxPrice < 250)
      ) {
        params.set('price', `${nextFilters.minPrice ?? 0}-${nextFilters.maxPrice ?? 250}`);
      }
      if (nextFilters.sizes && nextFilters.sizes.length > 0) {
        params.set('size', nextFilters.sizes.join(','));
      }
      if (nextFilters.colors && nextFilters.colors.length > 0) {
        params.set('color', nextFilters.colors.join(','));
      }
      if (nextFilters.sellerIds && nextFilters.sellerIds.length > 0) {
        params.set('brand', nextFilters.sellerIds.join(','));
      }
      if (nextFilters.minRating && nextFilters.minRating > 0) {
        params.set('rating', String(nextFilters.minRating));
      }
      if (nextFilters.verifiedOnly) params.set('verified', '1');
      if (nextFilters.dealsOnly && collectionSlug !== 'deals') params.set('deals', '1');
      if (nextFilters.newOnly && collectionSlug !== 'new-arrivals') params.set('new', '1');
      if (nextFilters.inStockOnly) params.set('instock', '1');
      if (nextFilters.sortBy && nextFilters.sortBy !== 'featured') {
        params.set('sort', nextFilters.sortBy);
      }
      if (nextPage > 1) {
        params.set('page', String(nextPage));
      }

      if (categorySlug && nextFilters.category !== categorySlug) {
        const qs = params.toString();
        const target =
          nextFilters.category && nextFilters.category !== 'all'
            ? `/category/${nextFilters.category}`
            : '/shop';
        navigate(qs ? `${target}?${qs}` : target);
        return;
      }

      setSearchParams(params, { replace: false });
    },
    [categorySlug, subSlug, collectionSlug, navigate, setSearchParams]
  );

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { items, total, facets: nextFacets } = await getProducts(filters, currentPage, PAGE_SIZE);
      setProducts(items);
      setTotalCount(total);
      setFacets(nextFacets);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load this collection right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [filters, currentPage]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    const key = `${SCROLL_KEY_PREFIX}${location.pathname}${location.search}`;
    const handleScroll = () => {
      try {
        sessionStorage.setItem(key, String(window.scrollY));
      } catch {
        // ignore
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname, location.search]);

  useLayoutEffect(() => {
    if (loading || scrollRestoredRef.current) return;
    scrollRestoredRef.current = true;
    const key = `${SCROLL_KEY_PREFIX}${location.pathname}${location.search}`;
    try {
      const saved = sessionStorage.getItem(key);
      if (saved && Number(saved) > 80) {
        requestAnimationFrame(() => {
          window.scrollTo({ top: Number(saved), behavior: 'instant' as ScrollBehavior });
        });
      }
    } catch {
      // ignore
    }
  }, [loading, location.pathname, location.search]);

  const handleFilterChange = (next: FilterState) => {
    setFilters(next);
    setCurrentPage(1);
    setLoadedExtraPages(0);
    syncFiltersToUrl(next, 1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    setLoadedExtraPages(0);
    syncFiltersToUrl(filters, page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    const empty: FilterState = {
      search: '',
      category: categorySlug ? (categorySlug as CategorySlug) : 'all',
      subCategory: subSlug,
      collection: collectionSlug as FilterState['collection'],
      maxPrice: 250,
      sizes: [],
      colors: [],
      sellerIds: [],
      minRating: 0,
      verifiedOnly: false,
      dealsOnly: collectionSlug === 'deals',
      newOnly: collectionSlug === 'new-arrivals',
      inStockOnly: false,
      sortBy: 'featured',
    };
    setFilters(empty);
    setCurrentPage(1);
    setLoadedExtraPages(0);
    setSearchParams({});
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const endIdx = Math.min(totalCount, startIdx + products.length);
  const paginatedProducts = products;
  const hasMoreToLoad = endIdx < totalCount;
  const loadMoreProducts = async () => {
    if (loadingMore || !hasMoreToLoad) return;
    setLoadingMore(true);
    setError(null);
    try {
      const nextPage = safePage + loadedExtraPages + 1;
      const response = await getProducts(filters, nextPage, PAGE_SIZE);
      setProducts((current) => [...current, ...response.items]);
      setTotalCount(response.total);
      setLoadedExtraPages((count) => count + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load more pieces. Please try again.'
      );
    } finally {
      setLoadingMore(false);
    }
  };
  const focusSearch = searchParams.get('focusSearch') === '1';

  const activeCategoryMeta =
    filters.category && filters.category !== 'all' ? CATEGORY_META[filters.category] : undefined;
  const activeCollectionMeta = filters.collection ? COLLECTION_META[filters.collection] : undefined;

  const pageHeading = activeCollectionMeta
    ? activeCollectionMeta.label
    : filters.subCategory
      ? `${activeCategoryMeta?.label || ''} — ${filters.subCategory.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}`
      : activeCategoryMeta
        ? activeCategoryMeta.label
        : 'Shop All';

  const pageDesc =
    activeCollectionMeta?.description ||
    activeCategoryMeta?.description ||
    'Browse independent fashion, vegetable-tanned handbags, botanical skincare, and ceramic home objects.';

  const breadcrumbItems: BreadcrumbItem[] = [];
  if (activeCollectionMeta) {
    breadcrumbItems.push({ label: 'Shop', to: '/shop' });
    breadcrumbItems.push({ label: activeCollectionMeta.label });
  } else if (activeCategoryMeta) {
    breadcrumbItems.push({ label: 'Shop', to: '/shop' });
    if (filters.subCategory) {
      breadcrumbItems.push({ label: activeCategoryMeta.label, to: `/category/${filters.category}` });
      breadcrumbItems.push({
        label: filters.subCategory.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
      });
    } else {
      breadcrumbItems.push({ label: activeCategoryMeta.label });
    }
  } else {
    breadcrumbItems.push({ label: 'Shop All' });
  }

  const activeFilterChips: { label: string; onClear: () => void }[] = [];
  if (filters.inStockOnly) {
    activeFilterChips.push({
      label: 'In stock',
      onClear: () => handleFilterChange({ ...filters, inStockOnly: false }),
    });
  }
  if (filters.dealsOnly && collectionSlug !== 'deals') {
    activeFilterChips.push({
      label: 'On sale',
      onClear: () => handleFilterChange({ ...filters, dealsOnly: false }),
    });
  }
  if (filters.newOnly && collectionSlug !== 'new-arrivals') {
    activeFilterChips.push({
      label: 'New arrivals',
      onClear: () => handleFilterChange({ ...filters, newOnly: false }),
    });
  }
  if (filters.verifiedOnly) {
    activeFilterChips.push({
      label: 'Verified studios',
      onClear: () => handleFilterChange({ ...filters, verifiedOnly: false }),
    });
  }
  if (filters.subCategory && !subSlug) {
    activeFilterChips.push({
      label: filters.subCategory.replace(/-/g, ' '),
      onClear: () => handleFilterChange({ ...filters, subCategory: undefined }),
    });
  }
  if ((filters.minPrice && filters.minPrice > 0) || (filters.maxPrice && filters.maxPrice < 250)) {
    activeFilterChips.push({
      label: `$${filters.minPrice ?? 0}–$${filters.maxPrice ?? 250}`,
      onClear: () => handleFilterChange({ ...filters, minPrice: undefined, maxPrice: 250 }),
    });
  }
  if (filters.minRating && filters.minRating > 0) {
    activeFilterChips.push({
      label: `${filters.minRating}+ Stars`,
      onClear: () => handleFilterChange({ ...filters, minRating: 0 }),
    });
  }
  filters.sizes?.forEach((sz) =>
    activeFilterChips.push({
      label: `Size ${sz}`,
      onClear: () =>
        handleFilterChange({ ...filters, sizes: filters.sizes?.filter((s) => s !== sz) }),
    })
  );
  filters.colors?.forEach((clr) =>
    activeFilterChips.push({
      label: clr,
      onClear: () =>
        handleFilterChange({ ...filters, colors: filters.colors?.filter((c) => c !== clr) }),
    })
  );
  filters.sellerIds?.forEach((sid) => {
    const sellerName = SELLERS.find((s) => s.id === sid)?.name || sid;
    activeFilterChips.push({
      label: sellerName,
      onClear: () =>
        handleFilterChange({
          ...filters,
          sellerIds: filters.sellerIds?.filter((id) => id !== sid),
        }),
    });
  });

  const gridClass =
    viewMode === 'list'
      ? 'flex flex-col gap-4'
      : gridColumns === 2
        ? 'grid grid-cols-2 gap-3 sm:gap-6'
        : gridColumns === 4
          ? 'grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4'
          : 'grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-5';

  return (
    <div className="container-lumora py-6 sm:py-10">
      <SeoHead
        title={pageHeading}
        description={pageDesc}
        canonicalPath={location.pathname}
      />

      <Breadcrumbs items={breadcrumbItems} />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-line">
        <div className="max-w-2xl">
          <h1 className="type-h1 text-ink">{pageHeading}</h1>
          <p className="type-small text-muted-text mt-1 prose-measure">{pageDesc}</p>
          <p className="type-caption text-muted-text mt-2 tabular-nums">
            {loading
              ? 'Loading pieces...'
              : error
                ? 'Catalog unavailable'
                : `Showing ${paginatedProducts.length} of ${totalCount} pieces`}
          </p>
        </div>

        <div className="w-full md:w-80">
          <SearchBar autoFocus={focusSearch} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
            <SheetTrigger asChild>
              <Button variant="secondary" className="lg:hidden gap-2">
                <SlidersHorizontal className="h-4 w-4" />
                <span>Filters</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[92vw] sm:w-[88vw] max-w-sm bg-cream overflow-y-auto">
              <SheetHeader className="pe-12">
                <SheetTitle>Filter Collection</SheetTitle>
              </SheetHeader>
              <FilterSidebar
                filters={filters}
                facets={facets}
                onChange={handleFilterChange}
                onReset={handleReset}
              />
              <div className="pt-6 sticky bottom-0 bg-cream pb-2">
                <Button
                  className="w-full"
                  onClick={() => setMobileFilterOpen(false)}
                >
                  Show {totalCount} results
                </Button>
              </div>
            </SheetContent>
          </Sheet>

          {activeFilterChips.map((chip) => (
            <Chip
              key={chip.label}
              removable
              onRemove={chip.onClear}
            >
              {chip.label}
            </Chip>
          ))}

          {activeFilterChips.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-semibold text-forest underline hover:text-forest-hover px-2 min-h-[44px] lg:min-h-0 inline-flex items-center cursor-pointer"
            >
              Clear all
            </button>
          )}

          {filters.search && (
            <span className="text-xs text-muted-text">
              Filtered by <strong className="text-ink">&ldquo;{filters.search}&rdquo;</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto sm:ms-auto justify-between sm:justify-end">
          <Select
            value={filters.sortBy || 'featured'}
            onValueChange={(val) =>
              handleFilterChange({ ...filters, sortBy: val as FilterState['sortBy'] })
            }
          >
            <SelectTrigger aria-label="Sort products" className="flex-1 sm:flex-none sm:w-[185px] min-h-[44px] lg:min-h-[38px] rounded-full">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="featured">Featured</SelectItem>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="best-sellers">Best sellers</SelectItem>
              <SelectItem value="price-asc">Price: Low to High</SelectItem>
              <SelectItem value="price-desc">Price: High to Low</SelectItem>
              <SelectItem value="rating">Top rated</SelectItem>
            </SelectContent>
          </Select>

          {/* 2 / 3 / 4 Column Grid & List Toggle */}
          <div className="flex items-center rounded-full border border-line bg-surface p-0.5 shrink-0">
            {([2, 3, 4] as const).map((cols) => (
              <button
                key={cols}
                type="button"
                onClick={() => {
                  setViewMode('grid');
                  setGridColumns(cols);
                }}
                aria-label={`${cols}-column grid`}
                className={cn(
                  'min-w-[44px] min-h-[44px] lg:min-w-[34px] lg:min-h-[38px] text-xs font-semibold rounded-full cursor-pointer transition-colors tabular-nums',
                  cols === 2
                    ? 'flex items-center justify-center'
                    : cols === 4
                      ? 'hidden xl:flex items-center justify-center'
                      : 'hidden sm:flex items-center justify-center',
                  viewMode === 'grid' && gridColumns === cols
                    ? 'bg-forest text-white'
                    : 'text-muted-text hover:text-ink'
                )}
              >
                {cols}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={cn(
                'min-w-[44px] min-h-[44px] lg:min-w-[38px] lg:min-h-[38px] flex items-center justify-center rounded-full cursor-pointer',
                viewMode === 'list' ? 'bg-forest text-white' : 'text-muted-text hover:text-ink'
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start pt-2">
        <aside className="hidden lg:block lg:col-span-3 rounded-[24px] border border-line bg-surface p-5 sticky top-20 shadow-card">
          <FilterSidebar
            filters={filters}
            facets={facets}
            onChange={handleFilterChange}
            onReset={handleReset}
          />
        </aside>

        <div className="lg:col-span-9">
          {loading ? (
            <ProductSkeletonGrid count={6} />
          ) : error ? (
            <InlineError message={error} onRetry={loadProducts} />
          ) : products.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No matching pieces found"
              description="Try widening your price cap, removing a size filter, or browsing another department."
              actionLabel="Clear filters"
              onAction={handleReset}
            />
          ) : (
            <>
              <div className={gridClass}>
                {paginatedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    viewMode={viewMode}
                    showCompare
                  />
                ))}
              </div>

              {(hasMoreToLoad || totalPages > 1) && (
                <div className="mt-10 pt-4 border-t border-line space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-text tabular-nums pt-2">
                    <span>
                      Showing {startIdx + 1}–{endIdx} of {totalCount} pieces
                    </span>
                    <span>
                      Page {safePage} of {totalPages}
                    </span>
                  </div>
                  <Pagination
                    currentPage={safePage}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                    hasMore={hasMoreToLoad}
                    onLoadMore={loadMoreProducts}
                    loadMoreLabel={loadingMore ? 'Loading more…' : `Load more (${totalCount - endIdx} remaining)`}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
