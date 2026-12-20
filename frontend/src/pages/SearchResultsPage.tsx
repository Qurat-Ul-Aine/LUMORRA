import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { SearchX, SlidersHorizontal } from 'lucide-react';
import { FacetCounts, getProducts } from '@/src/api/productsApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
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
import { FilterState, Product } from '@/src/types';

const SCROLL_KEY_PREFIX = 'lumora_scroll_';
const PAGE_SIZE = 24;

export function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const query = searchParams.get('q') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const filters = useMemo<FilterState>(() => {
    const priceStr = searchParams.get('price');
    let minPrice: number | undefined;
    let maxPrice = 250;
    if (priceStr && priceStr.includes('-')) {
      const [minRaw, maxRaw] = priceStr.split('-').map(Number);
      if (!Number.isNaN(minRaw)) minPrice = minRaw;
      if (!Number.isNaN(maxRaw)) maxPrice = maxRaw;
    }
    return {
      search: query,
      category: (searchParams.get('category') as FilterState['category']) || 'all',
      minPrice,
      maxPrice,
      sizes: searchParams.get('size')?.split(',').filter(Boolean) || [],
      colors: searchParams.get('color')?.split(',').filter(Boolean) || [],
      sellerIds: searchParams.get('brand')?.split(',').filter(Boolean) || [],
      minRating: Number(searchParams.get('rating') || '0') || 0,
      verifiedOnly: searchParams.get('verified') === '1',
      dealsOnly: searchParams.get('deals') === '1',
      inStockOnly: searchParams.get('instock') === '1',
      sortBy: (searchParams.get('sort') as FilterState['sortBy']) || 'featured',
    };
  }, [searchParams, query]);

  const [results, setResults] = useState<Product[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [facets, setFacets] = useState<FacetCounts | undefined>();
  const [didYouMean, setDidYouMean] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const scrollRestoredRef = useRef(false);

  const syncToUrl = (next: FilterState) => {
    const params = new URLSearchParams();
    if (next.search?.trim()) params.set('q', next.search.trim());
    if (next.category && next.category !== 'all') params.set('category', next.category);
    if (
      (typeof next.minPrice === 'number' && next.minPrice > 0) ||
      (typeof next.maxPrice === 'number' && next.maxPrice < 250)
    ) {
      params.set('price', `${next.minPrice ?? 0}-${next.maxPrice ?? 250}`);
    }
    if (next.sizes?.length) params.set('size', next.sizes.join(','));
    if (next.colors?.length) params.set('color', next.colors.join(','));
    if (next.sellerIds?.length) params.set('brand', next.sellerIds.join(','));
    if (next.minRating && next.minRating > 0) params.set('rating', String(next.minRating));
    if (next.verifiedOnly) params.set('verified', '1');
    if (next.dealsOnly) params.set('deals', '1');
    if (next.inStockOnly) params.set('instock', '1');
    if (next.sortBy && next.sortBy !== 'featured') params.set('sort', next.sortBy);
    setSearchParams(params);
  };

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { items, total, didYouMean: suggestion, facets: nextFacets } = await getProducts(
        filters,
        page,
        PAGE_SIZE
      );
      setResults(items);
      setTotalCount(total);
      setFacets(nextFacets);
      setDidYouMean(suggestion ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Search temporarily failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    scrollRestoredRef.current = false;
    runSearch();
  }, [runSearch]);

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

  const popularTags = ['Linen', 'Handbag', 'Candle', 'Serum', 'Sneakers', 'Gold'];
  const suggestedCategories = [
    { label: 'Women', to: '/category/women' },
    { label: 'Men', to: '/category/men' },
    { label: 'Accessories', to: '/category/accessories' },
    { label: 'Home & Living', to: '/category/home-living' },
    { label: 'Beauty', to: '/category/beauty' },
  ];

  const handleReset = () => {
    setSearchParams(query ? { q: query } : {});
  };

  return (
    <div className="container-lumora py-8 sm:py-12 space-y-8">
      <SeoHead
        title={query ? `Search: ${query}` : 'Search Catalog'}
        description={`Browse search results for ${query || 'independent fashion, accessories, beauty, and homeware'}.`}
        canonicalPath="/search"
      />

      <Breadcrumbs items={[{ label: query ? `Search: "${query}"` : 'Search' }]} />

      <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-8 space-y-5 shadow-card">
        <div className="max-w-2xl space-y-2">
          <p className="eyebrow">Search Storefront</p>
          <h1 className="type-h1 text-ink">
            {query ? `Results for "${query}"` : 'Search Collection'}
          </h1>
          <p className="type-small text-muted-text tabular-nums">
            {loading
              ? 'Searching catalog...'
              : error
                ? 'Search results unavailable'
                : `${totalCount} matching pieces found`}
          </p>
        </div>

        <div className="max-w-xl">
          <SearchBar autoFocus={!query} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-text">Trending searches:</span>
          {popularTags.map((tag) => (
            <Chip
              key={tag}
              selected={query.toLowerCase() === tag.toLowerCase()}
              onClick={() => setSearchParams({ q: tag })}
            >
              {tag}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
          <SheetTrigger asChild>
            <Button variant="secondary" className="lg:hidden gap-2">
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[92vw] sm:w-[88vw] max-w-sm bg-cream overflow-y-auto">
            <SheetHeader className="pe-12">
              <SheetTitle>Refine Search</SheetTitle>
            </SheetHeader>
            <FilterSidebar filters={filters} facets={facets} onChange={syncToUrl} onReset={handleReset} />
            <div className="pt-6 sticky bottom-0 bg-cream pb-2">
              <Button className="w-full" onClick={() => setMobileFilterOpen(false)}>
                Show {totalCount} results
              </Button>
            </div>
          </SheetContent>
        </Sheet>

        <div className="flex-1 sm:flex-none sm:ms-auto">
          <Select
            value={filters.sortBy || 'featured'}
            onValueChange={(val) => syncToUrl({ ...filters, sortBy: val as FilterState['sortBy'] })}
          >
            <SelectTrigger aria-label="Sort results" className="w-full sm:w-[180px] min-h-[44px] lg:min-h-[38px] rounded-full">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="featured">Relevance</SelectItem>
              <SelectItem value="newest">Newest Arrivals</SelectItem>
              <SelectItem value="rating">Highest Rated</SelectItem>
              <SelectItem value="price-asc">Price: Low to High</SelectItem>
              <SelectItem value="price-desc">Price: High to Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <aside className="hidden lg:block lg:col-span-3 rounded-[24px] border border-line bg-surface p-5 sticky top-20 shadow-card">
          <FilterSidebar filters={filters} facets={facets} onChange={syncToUrl} onReset={handleReset} />
        </aside>

        <div className="lg:col-span-9">
          {loading ? (
            <ProductSkeletonGrid count={6} />
          ) : error ? (
            <InlineError message={error} onRetry={runSearch} />
          ) : results.length === 0 ? (
            <div className="space-y-6">
              <EmptyState
                icon={SearchX}
                title={`No items matched "${query}"`}
                description={
                  didYouMean
                    ? `Did you mean "${didYouMean}"? Try switching terms or browsing a category below.`
                    : 'Check your spelling or clear active filters to see more pieces.'
                }
                actionLabel={didYouMean ? `Search "${didYouMean}"` : 'Browse Full Catalog'}
                onAction={
                  didYouMean ? () => setSearchParams({ q: didYouMean }) : undefined
                }
                actionTo={didYouMean ? undefined : '/shop'}
              />
              <div className="rounded-[24px] border border-line bg-surface p-6 text-center space-y-3 max-w-lg mx-auto">
                <p className="eyebrow">Suggested Departments</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {suggestedCategories.map((cat) => (
                    <Link
                      key={cat.to}
                      to={cat.to}
                      className="px-4 py-2 min-h-[44px] lg:min-h-0 inline-flex items-center rounded-full border border-line text-xs font-medium text-ink hover:border-forest hover:text-forest transition-colors"
                    >
                      {cat.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-5">
                {results.map((product) => (
                  <ProductCard key={product.id} product={product} showCompare />
                ))}
              </div>
              {totalCount > PAGE_SIZE && (
                <Pagination
                  className="mt-8"
                  currentPage={page}
                  totalPages={Math.ceil(totalCount / PAGE_SIZE)}
                  onPageChange={(nextPage) => {
                    const params = new URLSearchParams(searchParams);
                    params.set('page', String(nextPage));
                    setSearchParams(params);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
