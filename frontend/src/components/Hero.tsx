import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AlertCircle,
  Check,
  Eye,
  Heart,
  Loader2,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import {
  getLiveHomepageConfig,
  getLiveShippingSettings,
  useStoreSync,
} from '@/src/api/sharedStore';
import { getFeaturedProducts } from '@/src/api/productsApi';
import { Button } from '@/src/components/ui/button';
import { useLocale } from '@/src/context/LocaleContext';
import { useUI } from '@/src/context/UIContext';
import { useWishlist } from '@/src/context/WishlistContext';
import { SITE_IMAGES } from '@/src/data/images';
import { cn } from '@/src/lib/utils';
import { Product } from '@/src/types';

export interface HeroShowcaseItem {
  id: number;
  productId: string;
  slug: string;
  name: string;
  subCategory?: string;
  price: number;
  originalPrice?: number;
  img: string;
  product: Product;
}

function Leaf({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 220" className={className} fill="none" aria-hidden="true">
      <path
        d="M60 215 C58 150 62 90 70 10"
        stroke="#6B8F5E"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {[
        [66, 30, 22, -35],
        [72, 55, 24, 40],
        [64, 80, 26, -40],
        [68, 105, 26, 42],
        [62, 130, 28, -42],
        [64, 158, 28, 44],
      ].map(([x, y, r, rot], i) => (
        <ellipse
          key={i}
          cx={x}
          cy={y}
          rx={r}
          ry={9}
          fill={i % 2 ? '#8FA98A' : '#6B8F5E'}
          transform={`rotate(${rot} ${x} ${y}) translate(${rot > 0 ? 14 : -14} 0)`}
        />
      ))}
    </svg>
  );
}

function LineLeaf({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 160"
      className={className}
      fill="none"
      stroke="#CFC4B5"
      strokeWidth="1"
      aria-hidden="true"
    >
      <path d="M12 158 C14 110 22 60 40 8" />
      <ellipse cx="46" cy="30" rx="16" ry="6" transform="rotate(-50 46 30)" />
      <ellipse cx="22" cy="58" rx="16" ry="6" transform="rotate(-30 22 58)" />
      <ellipse cx="50" cy="76" rx="16" ry="6" transform="rotate(-50 50 76)" />
    </svg>
  );
}

export default function Hero({
  onAddToCart,
}: {
  onAddToCart?: (p: { id: number; name: string; price: number; img: string; product: Product }) => void;
}) {
  const syncTick = useStoreSync(['homepage', 'settings', 'products']);
  const { formatMoney } = useLocale();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { openQuickView } = useUI();

  const homepage = getLiveHomepageConfig();
  const shippingCfg = getLiveShippingSettings();
  const freeThreshold = shippingCfg.freeShippingThreshold ?? 50;
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [featuredError, setFeaturedError] = useState<string | null>(null);

  const loadFeatured = useCallback(async () => {
    setFeaturedLoading(true);
    setFeaturedError(null);
    try {
      setFeaturedProducts(await getFeaturedProducts(3));
    } catch (error) {
      setFeaturedError(
        error instanceof Error ? error.message : 'Featured products could not be loaded.'
      );
    } finally {
      setFeaturedLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeatured();
  }, [loadFeatured, syncTick]);

  const activeProducts: HeroShowcaseItem[] = useMemo(() => {
    const configuredIds = homepage?.hero?.floatingProductIds || [];
    const orderedProducts = [
      ...configuredIds.flatMap((id) => {
        const match = featuredProducts.find((product) => product.id === id);
        return match ? [match] : [];
      }),
      ...featuredProducts.filter((product) => !configuredIds.includes(product.id)),
    ].slice(0, 3);

    return orderedProducts.map((product, index) => ({
      id: index + 1,
      productId: product.id,
      slug: product.slug,
      name: product.title,
      subCategory: product.subCategory,
      price: product.price,
      originalPrice: product.originalPrice,
      img: product.images[0]?.url || '',
      product,
    }));
  }, [featuredProducts, homepage?.hero?.floatingProductIds]);

  const heroCfg = homepage?.hero;
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [modelFailed, setModelFailed] = useState(false);
  const [cardImgFailed, setCardImgFailed] = useState(false);

  useEffect(() => {
    if (paused || activeProducts.length <= 1) return;
    const t = setInterval(() => {
      setActiveIdx((v) => (v + 1) % activeProducts.length);
    }, 4500);
    return () => clearInterval(t);
  }, [activeProducts.length, paused]);

  const currentItem = activeProducts.length
    ? activeProducts[activeIdx % activeProducts.length]
    : undefined;

  useEffect(() => {
    setCardImgFailed(false);
  }, [currentItem?.img]);

  const modelImgSrc = heroCfg?.imageUrl || SITE_IMAGES.heroModel.url;
  const showFloatingCards = heroCfg?.showFloatingCards !== false;
  const wishlisted = currentItem ? isWishlisted(currentItem.productId) : false;

  const handleCardAddToCart = () => {
    if (!currentItem || addingId || currentItem.product.stock <= 0) return;
    setAddingId(currentItem.productId);
    window.setTimeout(() => {
      onAddToCart?.({
        id: currentItem.id,
        name: currentItem.name,
        price: currentItem.price,
        img: currentItem.img,
        product: currentItem.product,
      });
      setAddingId(null);
      setAddedId(currentItem.productId);
      window.setTimeout(() => {
        setAddedId((prev) => (prev === currentItem.productId ? null : prev));
      }, 1500);
    }, 220);
  };

  const handleCardQuickView = () => {
    if (!currentItem) return;
    openQuickView(currentItem.product);
  };

  const trustHighlights = [
    {
      icon: Truck,
      title: `Free shipping ${formatMoney(freeThreshold)}+`,
      sub: 'Tracked worldwide dispatch',
    },
    {
      icon: RotateCcw,
      title: '30-day easy returns',
      sub: 'Prepaid return labels',
    },
    {
      icon: ShieldCheck,
      title: 'Protected checkout',
      sub: 'Verified artisan studios',
    },
  ];

  return (
    <section className="relative overflow-x-clip bg-cream pt-5 pb-16 sm:pt-8 sm:pb-24 lg:pt-10 lg:pb-28">
      <div className="container-lumora grid items-center gap-10 lg:gap-12 lg:grid-cols-[46%_54%]">
        {/* LEFT COLUMN — Editorial Story, Single Clear Primary CTA & Trust */}
        <div className="relative pt-2 sm:pt-6 lg:pt-8">
          <LineLeaf className="pointer-events-none absolute -top-4 -start-2 h-24 w-12 opacity-80" />

          <p className="relative mt-6 sm:mt-8 eyebrow text-forest">
            {heroCfg?.eyebrow || 'New Season Collection'}
          </p>

          <h1 className="mt-3.5 type-display text-ink max-w-xl">
            {heroCfg?.headlineLine1 || 'Live Beautifully.'}
            <br />
            <em className="italic font-normal text-forest">
              {heroCfg?.headlineLine2Italic || 'Shop Effortlessly.'}
            </em>
          </h1>

          <p className="mt-4 sm:mt-5 max-w-[42ch] text-base leading-relaxed text-muted-text">
            {heroCfg?.subtitle ||
              'Small-batch linen tailoring, vegetable-tanned leather goods, and clean botanical essentials crafted to live with you.'}
          </p>

          {/* Primary CTA + Quiet Secondary Link */}
          <div className="mt-7 sm:mt-8 flex flex-wrap items-center gap-4 sm:gap-6">
            <Button asChild size="lg" className="group h-12 ps-7 pe-3.5 shadow-card hover-lift hover:shadow-floating">
              <Link to={heroCfg?.ctaUrl || '/shop'}>
                <span>{heroCfg?.ctaLabel || 'Shop Collection'}</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/35 transition-transform duration-200 ease-lumora group-hover:translate-x-0.5">
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            </Button>

            <Link
              to="/collections/new-arrivals"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-forest transition-colors min-h-[44px] px-1 underline underline-offset-4 decoration-line hover:decoration-forest"
            >
              <span>View New Arrivals</span>
            </Link>
          </div>

          {/* Clean Trust Row Right Below Action (zero heavy pill boxes) */}
          <div className="mt-8 sm:mt-10 pt-6 border-t border-line grid grid-cols-1 xs:grid-cols-3 sm:grid-cols-3 gap-4 sm:gap-5">
            {trustHighlights.map(({ icon: Icon, title, sub }) => (
              <div key={title} className="flex items-start gap-2.5 min-w-0">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-forest">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink leading-snug">{title}</p>
                  <p className="text-[11px] text-muted-text leading-snug mt-0.5">{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN — Botanical Arch Stage + Interactive Featured Piece */}
        <div
          className="relative mx-auto h-[410px] sm:h-[520px] lg:h-[580px] w-full max-w-[620px]"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          {/* Back stone arch */}
          <div className="absolute end-0 sm:-end-6 lg:-end-12 top-10 sm:top-14 h-[330px] sm:h-[450px] w-[195px] sm:w-[290px] rounded-t-full bg-surface-subtle" />

          {/* Botanical leaf accent */}
          <Leaf className="pointer-events-none absolute end-1 sm:end-3 top-0 z-10 h-[180px] w-[90px] sm:h-[280px] sm:w-[140px]" />

          {/* Main Blush Editorial Arch */}
          <div className="absolute bottom-0 start-1/2 h-[375px] w-[248px] sm:h-[490px] sm:w-[370px] lg:h-[540px] lg:w-[400px] -translate-x-[58%] overflow-hidden rounded-t-full bg-blush shadow-card">
            {modelFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-blush-soft text-forest">
                <span className="font-display text-2xl">{heroCfg?.headlineLine1 || 'Lumora'}</span>
                <span className="text-xs text-muted-text mt-1">New Season Lookbook</span>
              </div>
            ) : (
              <img
                src={modelImgSrc}
                alt={SITE_IMAGES.heroModel.alt}
                referrerPolicy="no-referrer"
                onError={() => setModelFailed(true)}
                className="h-full w-full object-cover object-top"
              />
            )}
          </div>

          {/* Floating Featured Product Card */}
          {showFloatingCards && currentItem && (
            <div className="absolute bottom-2 sm:bottom-5 end-0 z-30 w-[196px] sm:w-[238px] animate-lumora-float rounded-[24px] bg-surface p-2.5 sm:p-3 shadow-floating border border-line/70">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-surface-subtle group">
                <Link
                  to={`/product/${currentItem.slug}`}
                  className="block w-full h-full"
                  aria-label={`View ${currentItem.name}`}
                >
                  {cardImgFailed ? (
                    <div className="w-full h-full flex items-center justify-center p-3 text-center text-xs text-muted-text">
                      {currentItem.name}
                    </div>
                  ) : (
                    <img
                      key={currentItem.productId}
                      src={currentItem.img}
                      alt={currentItem.name}
                      referrerPolicy="no-referrer"
                      onError={() => setCardImgFailed(true)}
                      className="h-full w-full object-cover transition-transform duration-300 ease-lumora group-hover:scale-105"
                    />
                  )}
                </Link>

                <button
                  type="button"
                  onClick={() => toggleWishlist(currentItem.productId, currentItem.name)}
                  aria-label={
                    wishlisted
                      ? `Remove ${currentItem.name} from wishlist`
                      : `Save ${currentItem.name} to wishlist`
                  }
                  className="absolute end-1.5 top-1.5 flex h-11 w-11 lg:h-8 lg:w-8 items-center justify-center rounded-full bg-surface/95 text-ink shadow-card transition-transform duration-200 hover:scale-105 cursor-pointer"
                >
                  <Heart
                    className={cn(
                      'h-4 w-4 transition-colors',
                      wishlisted ? 'fill-error text-error scale-110' : 'text-ink'
                    )}
                  />
                </button>
              </div>

              <div className="mt-2.5 px-0.5">
                {currentItem.subCategory && (
                  <p className="text-[11px] text-muted-text truncate">{currentItem.subCategory}</p>
                )}
                <Link
                  to={`/product/${currentItem.slug}`}
                  className="block text-[13px] sm:text-sm font-medium text-ink hover:text-forest transition-colors truncate mt-0.5"
                >
                  {currentItem.name}
                </Link>
                <div className="mt-0.5 flex items-baseline gap-2 tabular-nums">
                  <span className="text-sm font-semibold text-ink">
                    {formatMoney(currentItem.price)}
                  </span>
                  {currentItem.originalPrice && currentItem.originalPrice > currentItem.price && (
                    <span className="text-[11px] text-muted-text line-through">
                      {formatMoney(currentItem.originalPrice)}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCardAddToCart}
                  disabled={addingId === currentItem.productId || currentItem.product.stock <= 0}
                  className={cn(
                    'h-11 lg:h-9 flex-1 rounded-full text-xs font-medium text-white transition-all duration-200 cursor-pointer px-3 inline-flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed',
                    addedId === currentItem.productId
                      ? 'bg-success'
                      : 'bg-forest hover:bg-forest-hover'
                  )}
                >
                  {addingId === currentItem.productId ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Adding…</span>
                    </>
                  ) : addedId === currentItem.productId ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Added</span>
                    </>
                  ) : currentItem.product.stock <= 0 ? (
                    <span>Sold out</span>
                  ) : (
                    <>
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add to bag</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCardQuickView}
                  aria-label={`Quick view ${currentItem.name}`}
                  className="flex h-11 w-11 lg:h-9 lg:w-9 items-center justify-center rounded-full border border-line text-ink hover:border-forest hover:text-forest transition-colors cursor-pointer shrink-0"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {activeProducts.length > 1 && (
                <div
                  className="mt-2 flex items-center justify-center gap-1"
                  role="tablist"
                  aria-label="Featured seasonal pieces"
                >
                  {activeProducts.map((item, k) => {
                    const active = k === activeIdx % activeProducts.length;
                    return (
                      <button
                        key={item.productId}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`Show ${item.name}`}
                        onClick={() => setActiveIdx(k)}
                        className="p-1.5 cursor-pointer flex items-center justify-center"
                      >
                        <span
                          className={cn(
                            'h-1.5 rounded-full transition-all duration-200',
                            active ? 'w-5 bg-forest' : 'w-1.5 bg-line hover:bg-muted-text'
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
              {showFloatingCards && !currentItem && featuredLoading && (
                <div
                  role="status"
                  className="absolute bottom-2 sm:bottom-5 end-0 z-30 w-[196px] sm:w-[238px] rounded-[24px] bg-surface p-4 shadow-floating border border-line/70 text-xs text-muted-text"
                >
                  <Loader2 className="h-4 w-4 animate-spin text-forest mb-2" aria-hidden="true" />
                  Loading featured products…
                </div>
              )}
              {showFloatingCards && !currentItem && featuredError && !featuredLoading && (
                <div
                  role="alert"
                  className="absolute bottom-2 sm:bottom-5 end-0 z-30 w-[196px] sm:w-[238px] rounded-[24px] bg-surface p-4 shadow-floating border border-line/70"
                >
                  <AlertCircle className="h-4 w-4 text-error mb-2" aria-hidden="true" />
                  <p className="text-xs text-muted-text">{featuredError}</p>
                  <button
                    type="button"
                    onClick={() => void loadFeatured()}
                    className="mt-2 text-xs font-semibold text-forest underline cursor-pointer"
                  >
                    Try again
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
