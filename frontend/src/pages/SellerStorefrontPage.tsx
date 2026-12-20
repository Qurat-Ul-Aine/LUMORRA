import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, MapPin, ShieldCheck, Star } from 'lucide-react';
import { getSellerBySlug, getSellerProducts } from '@/src/api/sellersApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { FashionImage } from '@/src/components/FashionImage';
import { InlineError } from '@/src/components/InlineError';
import { ProductCard } from '@/src/components/ProductCard';
import { ProductSkeletonGrid } from '@/src/components/ProductSkeleton';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Product, Seller } from '@/src/types';

export function SellerStorefrontPage() {
  const { slug } = useParams<{ slug: string }>();
  const [seller, setSeller] = useState<Seller | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStudio = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const found = await getSellerBySlug(slug);
      setSeller(found);
      if (found) {
        const items = await getSellerProducts(found.id);
        setProducts(items);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load this partner studio.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <InlineError message={error} onRetry={loadStudio} />
      </div>
    );
  }

  if (!loading && !seller) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
        <SeoHead title="Studio Not Found" noindex />
        <h1 className="type-h2 text-ink">Studio storefront not found</h1>
        <p className="type-small text-muted-text">
          This studio profile may have moved or retired its seasonal catalog.
        </p>
        <Button asChild className="mt-4">
          <Link to="/shop">Return to Storefront</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container-lumora py-6 sm:py-10 space-y-10">
      {seller && (
        <SeoHead
          title={`${seller.name} — Partner Studio`}
          description={seller.bio}
          canonicalPath={`/seller/${seller.slug}`}
          ogImage={seller.bannerUrl}
        />
      )}

      <Breadcrumbs
        items={[
          { label: 'Shop', to: '/shop' },
          { label: seller?.name || 'Partner Studio' },
        ]}
      />

      {seller && (
        <section className="rounded-[24px] border border-line bg-surface overflow-hidden shadow-card">
          <div className="h-44 sm:h-64 w-full bg-surface-subtle relative">
            <FashionImage src={seller.bannerUrl} alt={`${seller.name} studio`} width={1200} height={480} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
          </div>

          <div className="p-4 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6 -mt-10 sm:-mt-12 relative">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="w-20 h-20 rounded-full bg-forest text-cream border-4 border-surface font-display text-2xl font-bold flex items-center justify-center shadow-floating shrink-0">
                {seller.logoInitials}
              </div>
              <div className="space-y-1.5 pt-1 sm:pt-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="type-h1 text-ink">{seller.name}</h1>
                  {seller.verified && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest">
                      <ShieldCheck className="h-4 w-4" />
                      Verified Studio
                    </span>
                  )}
                </div>
                <p className="type-small text-muted-text">{seller.tagline}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-text pt-1">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-forest" />
                    {seller.city}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-forest" />
                    Dispatches in {seller.dispatchTime}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Response: {seller.responseRate}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-4 rounded-[24px] bg-cream border border-line p-3.5 sm:p-4 shrink-0 tabular-nums">
              <div>
                <p className="text-[11px] sm:text-xs text-muted-text">Trust Score</p>
                <p className="text-base sm:text-xl font-bold text-forest">{seller.trustScore}/100</p>
              </div>
              <div>
                <p className="text-[11px] sm:text-xs text-muted-text">Rating</p>
                <p className="text-base sm:text-xl font-bold text-ink inline-flex items-center gap-1">
                  {seller.rating} <Star className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-warning text-warning" />
                </p>
              </div>
              <div>
                <p className="text-[11px] sm:text-xs text-muted-text">Reviews</p>
                <p className="text-base sm:text-xl font-bold text-ink">{seller.reviewCount}</p>
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-8 pb-5 sm:pb-6 pt-2 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="type-small text-muted-text prose-measure">{seller.bio}</p>
            <div className="flex flex-wrap gap-3 shrink-0">
              {seller.verificationBadges.map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-forest"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {badge}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      <section>
        <h2 className="type-h2 text-ink mb-6">
          Studio Collection ({products.length})
        </h2>
        {loading ? (
          <ProductSkeletonGrid count={4} />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
