import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { getBestSellers, getNewArrivals, subscribeNewsletter } from '@/src/api/productsApi';
import {
  getLiveFullSettings,
  getLiveHomepageConfig,
  getLiveShippingSettings,
  getLiveStorefrontProducts,
  useStoreSync,
} from '@/src/api/sharedStore';
import { FashionImage } from '@/src/components/FashionImage';
import Hero from '@/src/components/Hero';
import { ProductCard } from '@/src/components/ProductCard';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Skeleton } from '@/src/components/ui/skeleton';
import { STORE_CONFIG } from '@/src/config/store';
import { useCart } from '@/src/context/CartContext';
import { useLocale } from '@/src/context/LocaleContext';
import { useUI } from '@/src/context/UIContext';
import { CATEGORY_IMAGES, SITE_IMAGES } from '@/src/data/images';
import { cn } from '@/src/lib/utils';
import { CategorySlug, Product } from '@/src/types';

const CATEGORY_TILES: {
  slug: CategorySlug;
  title: string;
  count: string;
  image: string;
  focalPoint?: string;
}[] = [
  {
    slug: 'women',
    title: 'Women',
    count: '120+ pieces',
    image: CATEGORY_IMAGES['women'].url,
    focalPoint: CATEGORY_IMAGES['women'].focalPoint,
  },
  {
    slug: 'men',
    title: 'Men',
    count: '95+ pieces',
    image: CATEGORY_IMAGES['men'].url,
    focalPoint: CATEGORY_IMAGES['men'].focalPoint,
  },
  {
    slug: 'home-living',
    title: 'Home & Living',
    count: '150+ pieces',
    image: CATEGORY_IMAGES['home-living'].url,
    focalPoint: CATEGORY_IMAGES['home-living'].focalPoint,
  },
  {
    slug: 'beauty',
    title: 'Beauty',
    count: '80+ pieces',
    image: CATEGORY_IMAGES['beauty'].url,
    focalPoint: CATEGORY_IMAGES['beauty'].focalPoint,
  },
  {
    slug: 'accessories',
    title: 'Accessories',
    count: '70+ pieces',
    image: CATEGORY_IMAGES['accessories'].url,
    focalPoint: CATEGORY_IMAGES['accessories'].focalPoint,
  },
];

const CURATED_TINTS = [
  'var(--token-surface-tint)',
  'var(--token-surface-subtle)',
  'var(--token-cream)',
  'var(--token-surface-tint)',
];

const DEPARTMENT_FILTERS: { id: 'all' | CategorySlug; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'women', label: 'Women' },
  { id: 'men', label: 'Men' },
  { id: 'home-living', label: 'Home' },
  { id: 'beauty', label: 'Beauty' },
  { id: 'accessories', label: 'Accessories' },
];

function HomeCollectionSkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
      {Array.from({ length: 8 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[24px] border border-line bg-surface overflow-hidden p-2.5"
        >
          <Skeleton className="aspect-[4/5] w-full rounded-[14px]" />
          <div className="pt-3 pb-1 px-1 space-y-2">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-24" />
            <div className="flex items-center justify-between pt-1">
              <Skeleton className="h-4 w-16" />
              <div className="flex gap-1">
                <Skeleton className="h-3 w-3 rounded-full" />
                <Skeleton className="h-3 w-3 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function HomePage() {
  const { addToCart, itemCount, subtotal } = useCart();
  const { formatMoney } = useLocale();
  const { openMiniCart, setHasStickyBottomBar } = useUI();

  const syncTick = useStoreSync(['homepage', 'products', 'settings']);
  const homepage = getLiveHomepageConfig();
  const fullSettings = getLiveFullSettings();
  const shippingCfg = getLiveShippingSettings();
  const freeThreshold = shippingCfg.freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold;
  const brandName = fullSettings.brandName || STORE_CONFIG.brandName;

  const sectionVisible = (id: string) => {
    const match = homepage?.sectionsOrder?.find((s) => s.id === id);
    return match ? match.visible : true;
  };

  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [collectionTab, setCollectionTab] = useState<'new-arrivals' | 'best-sellers'>('new-arrivals');
  const [deptFilter, setDeptFilter] = useState<'all' | CategorySlug>('all');

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState(false);
  const [subscribedCode, setSubscribedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [timeLeftMs, setTimeLeftMs] = useState<number>(STORE_CONFIG.saleDurationMs);
  const [showStickyMobileBar, setShowStickyMobileBar] = useState(false);
  const [stickyAdding, setStickyAdding] = useState(false);
  const [stickyAdded, setStickyAdded] = useState(false);

  const loadCollections = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [arrivals, sellers] = await Promise.all([getNewArrivals(16), getBestSellers(16)]);
      setNewArrivals(arrivals);
      setBestSellers(sellers);
    } catch {
      setLoadError('Unable to load the latest collection right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCollections();
  }, [loadCollections, syncTick]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeftMs((prev) => (prev > 1000 ? prev - 1000 : STORE_CONFIG.saleDurationMs));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Show contextual mobile sticky action bar only after scrolling past the hero
  useEffect(() => {
    const onScroll = () => {
      const passedHero = window.scrollY > 460;
      setShowStickyMobileBar(passedHero);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const syncBar = () => {
      setHasStickyBottomBar(mq.matches && showStickyMobileBar);
    };
    syncBar();
    mq.addEventListener('change', syncBar);
    return () => {
      mq.removeEventListener('change', syncBar);
      setHasStickyBottomBar(false);
    };
  }, [showStickyMobileBar, setHasStickyBottomBar]);

  const countdown = useMemo(() => {
    const totalSec = Math.floor(timeLeftMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      days: pad(days),
      hours: pad(hours),
      minutes: pad(minutes),
      seconds: pad(seconds),
    };
  }, [timeLeftMs]);

  const activePool = collectionTab === 'new-arrivals' ? newArrivals : bestSellers;
  const visibleProducts = useMemo(() => {
    const scoped =
      deptFilter === 'all'
        ? activePool
        : activePool.filter((product) => product.category === deptFilter);
    return scoped.slice(0, 8);
  }, [activePool, deptFilter]);

  const quickBarProduct = visibleProducts[0] || newArrivals[0] || bestSellers[0];

  const handleHeroAddToCart = (heroItem: {
    id: number;
    name: string;
    price: number;
    img: string;
    product?: Product;
  }) => {
    if (heroItem.product) {
      addToCart(
        heroItem.product,
        heroItem.product.sizes[0] || 'One Size',
        heroItem.product.colors[0],
        1
      );
      return;
    }

    const existing = getLiveStorefrontProducts().find(
      (prod) => prod.title.toLowerCase() === heroItem.name.toLowerCase()
    );

    if (existing) {
      addToCart(existing, existing.sizes[0] || 'One Size', existing.colors[0], 1);
      return;
    }

    const fallbackProduct: Product = {
      id: `hero-${heroItem.id}`,
      slug: heroItem.name.toLowerCase().replace(/\s+/g, '-'),
      title: heroItem.name,
      brand: 'Meridian Leather',
      sellerId: 'seller-2',
      category: 'accessories',
      subCategory: 'Handbags',
      price: heroItem.price,
      rating: 4.9,
      reviewCount: 140,
      stock: 15,
      sizes: ['One Size'],
      colors: [{ name: 'Warm Cream', hex: '#DFD1BC' }],
      images: [{ url: heroItem.img, alt: heroItem.name }],
      material: '100% Full-Grain Calfskin Leather',
      care: 'Wipe gently with a soft dry cloth.',
      description: `${heroItem.name} from the Lumora New Season Collection.`,
      deliveryDaysByRegion: { 'New York, USA': '2–3 Days' },
      reviews: [],
    };

    addToCart(fallbackProduct, 'One Size', fallbackProduct.colors[0], 1);
  };

  const handleStickyQuickAdd = () => {
    if (!quickBarProduct || stickyAdding) return;
    setStickyAdding(true);
    window.setTimeout(() => {
      addToCart(
        quickBarProduct,
        quickBarProduct.sizes[0] || 'One Size',
        quickBarProduct.colors[0],
        1
      );
      setStickyAdding(false);
      setStickyAdded(true);
      window.setTimeout(() => setStickyAdded(false), 1400);
    }, 200);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError('Enter a valid email address (for example, you@domain.com).');
      return;
    }

    setNewsletterError(null);
    setSubscribing(true);
    try {
      const res = await subscribeNewsletter(trimmed);
      setSubscribedCode(res.welcomeCode);
      setNewsletterEmail('');
      toast.success(`Welcome to the ${brandName} Circle`, {
        description: `Code ${res.welcomeCode} is ready for 10% off your first order.`,
      });
    } catch {
      setNewsletterError('Could not complete your subscription right now. Please try again.');
    } finally {
      setSubscribing(false);
    }
  };

  const handleCopyWelcomeCode = async () => {
    if (!subscribedCode) return;
    try {
      await navigator.clipboard.writeText(subscribedCode);
    } catch {
      // Clipboard API fallback ignored
    }
    setCopiedCode(true);
    toast.success(`Copied ${subscribedCode} to clipboard`);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const remainingForFreeShipping = Math.max(0, freeThreshold - subtotal);

  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: brandName,
    url: typeof window !== 'undefined' ? window.location.origin : 'https://lumora.store',
    email: fullSettings.supportEmail || STORE_CONFIG.supportEmail,
    telephone: fullSettings.supportPhone || STORE_CONFIG.supportPhone,
  };

  return (
    <div
      className={cn(
        'bg-cream overflow-x-clip',
        showStickyMobileBar ? 'pb-24 md:pb-14' : 'pb-12 md:pb-14'
      )}
    >
      <SeoHead
        title="Live Beautifully. Shop Effortlessly."
        description="Curated linen apparel, vegetable-tanned handbags, botanical skincare, and homeware shipped worldwide with 30-day tracked returns."
        canonicalPath="/"
        jsonLd={orgSchema}
      />

      {/* 1. HERO SHOWCASE */}
      {sectionVisible('hero') && <Hero onAddToCart={handleHeroAddToCart} />}

      <div className="space-y-14 sm:space-y-16 lg:space-y-20">
        {/* 2. SHOP BY CATEGORY (Architectural overlap with Hero) */}
        {sectionVisible('categories') && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.26 }}
            className="container-lumora -mt-8 sm:-mt-10 relative z-20"
          >
            <div className="rounded-[24px] bg-surface p-5 sm:p-8 lg:p-10 shadow-card border border-line/60">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-6 sm:mb-8">
                <div>
                  <p className="eyebrow text-forest">Curated Departments</p>
                  <h2 className="type-h2 mt-1.5">Shop by Category</h2>
                </div>
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-forest transition-colors whitespace-nowrap min-h-[44px] lg:min-h-0"
                >
                  <span>Browse all departments</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 sm:grid sm:grid-cols-3 lg:grid-cols-5 sm:gap-6 sm:overflow-visible">
                {CATEGORY_TILES.map((cat) => {
                  const tileOverride = homepage?.categoryTiles?.find((t) => t.id === cat.slug);
                  const displayTitle = tileOverride?.title || cat.title;
                  const displayCount = tileOverride?.subtitle || cat.count;
                  const displayImage = tileOverride?.imageUrl || cat.image;
                  return (
                    <Link
                      key={cat.slug}
                      to={`/category/${cat.slug}`}
                      className="group flex flex-col shrink-0 w-[148px] sm:w-auto snap-start min-h-[44px]"
                    >
                      <div className="relative aspect-square w-full rounded-[20px] overflow-hidden bg-surface-tint mb-3">
                        <FashionImage
                          src={displayImage}
                          alt={displayTitle}
                          focalPoint={cat.focalPoint || 'center center'}
                          width={400}
                          height={400}
                          className="transition-transform duration-300 ease-lumora group-hover:scale-[1.04]"
                        />
                      </div>
                      <h3 className="font-sans text-[15px] font-medium text-ink group-hover:text-forest transition-colors truncate">
                        {displayTitle}
                      </h3>
                      <p className="type-caption text-muted-text mt-0.5 tabular-nums">
                        {displayCount}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>
          </motion.section>
        )}

        {/* 3. CURATED COLLECTION GRID (New Arrivals / Best Sellers + Department Filter) */}
        {sectionVisible('new-arrivals') && (
          <section className="container-lumora">
            <div className="flex flex-col gap-5 mb-7 sm:mb-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="eyebrow text-forest">This Week in the Studio</p>
                  <h2 className="type-h2 mt-1.5">
                    {collectionTab === 'new-arrivals' ? 'New Arrivals' : 'Best Sellers'}
                  </h2>
                </div>

                {/* Primary Collection Switcher */}
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    role="tablist"
                    aria-label="Collection view"
                    className="inline-flex items-center rounded-full bg-surface-subtle p-1 border border-line"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={collectionTab === 'new-arrivals'}
                      onClick={() => setCollectionTab('new-arrivals')}
                      className={cn(
                        'min-h-[44px] lg:min-h-[36px] px-4 rounded-full text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer whitespace-nowrap',
                        collectionTab === 'new-arrivals'
                          ? 'bg-surface text-ink shadow-card'
                          : 'text-muted-text hover:text-ink'
                      )}
                    >
                      New Arrivals
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={collectionTab === 'best-sellers'}
                      onClick={() => setCollectionTab('best-sellers')}
                      className={cn(
                        'min-h-[44px] lg:min-h-[36px] px-4 rounded-full text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer whitespace-nowrap',
                        collectionTab === 'best-sellers'
                          ? 'bg-surface text-ink shadow-card'
                          : 'text-muted-text hover:text-ink'
                      )}
                    >
                      Best Sellers
                    </button>
                  </div>

                  <Link
                    to={
                      collectionTab === 'new-arrivals'
                        ? '/collections/new-arrivals'
                        : '/collections/best-sellers'
                    }
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-forest transition-colors whitespace-nowrap min-h-[44px] lg:min-h-0 px-1"
                  >
                    <span>View all</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Department Filter Strip */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-line">
                {DEPARTMENT_FILTERS.map((dept) => {
                  const active = deptFilter === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => setDeptFilter(dept.id)}
                      aria-pressed={active}
                      className={cn(
                        'min-h-[44px] px-3.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer',
                        active
                          ? 'border-forest text-forest'
                          : 'border-transparent text-muted-text hover:text-ink'
                      )}
                    >
                      {dept.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {loading ? (
              <HomeCollectionSkeleton />
            ) : loadError ? (
              <div
                role="alert"
                className="rounded-[24px] border border-line bg-surface p-8 sm:p-10 text-center max-w-lg mx-auto shadow-card"
              >
                <div className="w-11 h-11 rounded-full bg-error-soft text-error mx-auto flex items-center justify-center mb-3">
                  <AlertCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="type-h4 text-ink">Collection temporarily unavailable</h3>
                <p className="type-small text-muted-text mt-1.5">{loadError}</p>
                <Button type="button" onClick={loadCollections} className="mt-5">
                  Try again
                </Button>
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="rounded-[24px] border border-line bg-surface p-8 sm:p-10 text-center max-w-lg mx-auto shadow-card">
                <h3 className="type-h4 text-ink">No matching studio pieces</h3>
                <p className="type-small text-muted-text mt-1.5">
                  There are currently no items in this filter within{' '}
                  {collectionTab === 'new-arrivals' ? 'New Arrivals' : 'Best Sellers'}.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setDeptFilter('all')}
                  className="mt-5"
                >
                  Show all departments
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
                {visibleProducts.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    tintBg={CURATED_TINTS[idx % CURATED_TINTS.length]}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* 4. SEASONAL EDITORIAL CAMPAIGN BANNER */}
        {sectionVisible('promo-banner') && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.26 }}
            className="container-lumora"
          >
            <div className="rounded-[24px] overflow-hidden bg-forest text-white shadow-card grid grid-cols-1 lg:grid-cols-[46%_54%] items-stretch">
              <div className="p-7 sm:p-10 lg:p-12 flex flex-col justify-center gap-4">
                <p className="text-[11px] font-semibold tracking-[0.2em] text-blush uppercase">
                  {homepage?.promoBanner?.eyebrow || 'Limited Time Offer'}
                </p>

                <h2 className="type-h1 text-white max-w-md">
                  {homepage?.promoBanner?.title || 'Spring Sale is Live!'}
                </h2>

                <p className="type-body text-white/85 max-w-[38ch]">
                  {homepage?.promoBanner?.text ||
                    'Enjoy up to 40% off on selected small-batch linen, ceramics, and leather essentials.'}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blush/95 tabular-nums pt-0.5">
                  <span>
                    Ends in {countdown.days}d : {countdown.hours}h : {countdown.minutes}m :{' '}
                    {countdown.seconds}s
                  </span>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span className="text-white/80">Up to 40% off selected styles</span>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
                  <Button
                    asChild
                    variant="blush"
                    size="lg"
                    className="group w-full sm:w-auto hover-lift"
                  >
                    <Link to={homepage?.promoBanner?.buttonUrl || '/collections/deals'}>
                      <span>{homepage?.promoBanner?.buttonLabel || 'Explore Deals'}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </Button>

                  <span className="inline-flex items-center gap-1.5 text-xs text-white/75">
                    <RotateCcw className="h-3.5 w-3.5 text-blush shrink-0" aria-hidden="true" />
                    <span>30-day complimentary returns</span>
                  </span>
                </div>
              </div>

              <div className="relative min-h-[240px] sm:min-h-[300px] lg:min-h-[360px] bg-surface-subtle group overflow-hidden">
                <FashionImage
                  src={homepage?.promoBanner?.imageUrl || SITE_IMAGES.promoBanner.url}
                  alt={SITE_IMAGES.promoBanner.alt}
                  width={900}
                  height={600}
                  className="w-full h-full object-cover transition-transform duration-500 ease-lumora group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent"
                />
                <div className="absolute bottom-5 start-5 end-5 flex items-end justify-between gap-4 text-white">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-blush">
                      Seasonal Capsule
                    </p>
                    <p className="font-display text-2xl sm:text-3xl leading-tight">
                      Up to 40% Off Selected Pieces
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>
        )}

        {/* 5. COMMUNITY NEWSLETTER & FIRST-ORDER WELCOME */}
        {sectionVisible('newsletter') && (
          <section className="container-lumora">
            <div className="rounded-[24px] bg-blush/85 border border-blush px-6 py-7 sm:px-9 sm:py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-card">
              <div className="flex items-start sm:items-center gap-4 max-w-xl">
                <div className="w-12 h-12 rounded-[14px] bg-forest text-white flex items-center justify-center shrink-0">
                  <Mail className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="type-h4 text-ink">
                    {homepage?.newsletter?.title || `Join the ${brandName} Circle`}
                  </h2>
                  <p className="type-small text-ink/80 mt-1">
                    {homepage?.newsletter?.subtitle ||
                      'Early previews of seasonal linen drops, restock alerts, and 10% off your first order.'}
                  </p>
                </div>
              </div>

              {subscribedCode ? (
                <div
                  role="status"
                  className="animate-fade-up rounded-[20px] bg-surface border border-success-border px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 w-full lg:w-auto lg:min-w-[400px] shadow-card"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-success shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-ink">You&apos;re on the list</p>
                      <p className="text-xs text-muted-text">
                        Welcome code:{' '}
                        <span className="font-mono font-semibold text-forest">{subscribedCode}</span>
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyWelcomeCode}
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy code</span>
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <div className="w-full lg:w-[420px]">
                  <form
                    onSubmit={handleSubscribe}
                    noValidate
                    className={cn(
                      'bg-surface rounded-full p-1.5 flex items-center shadow-card border transition-colors',
                      newsletterError ? 'border-error' : 'border-transparent focus-within:border-forest'
                    )}
                  >
                    <input
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => {
                        setNewsletterEmail(e.target.value);
                        if (newsletterError) setNewsletterError(null);
                      }}
                      placeholder="Enter your email address"
                      aria-label="Email address for newsletter"
                      aria-invalid={Boolean(newsletterError)}
                      className="flex-1 min-w-0 bg-transparent px-4 py-2 text-sm text-ink placeholder:text-muted-text focus:outline-none min-h-[44px]"
                    />
                    <Button
                      type="submit"
                      loading={subscribing}
                      size="sm"
                      className="h-11 lg:h-10 px-5 shrink-0"
                    >
                      {homepage?.newsletter?.buttonLabel || 'Subscribe'}
                    </Button>
                  </form>
                  {newsletterError ? (
                    <p
                      role="alert"
                      className="mt-2 px-3 text-xs font-medium text-error flex items-center gap-1.5"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{newsletterError}</span>
                    </p>
                  ) : (
                    <p className="mt-2 px-3 text-[11px] text-ink/70">
                      Free tracked shipping over {formatMoney(freeThreshold)} · Unsubscribe anytime
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* MOBILE STICKY CONVERSION BAR (clears MobileBottomNav cleanly) */}
      {showStickyMobileBar && (
        <div
          role="region"
          aria-label="Quick shopping bar"
          className="md:hidden fixed bottom-[60px] inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line px-4 py-2 shadow-floating animate-fade-up"
        >
          {itemCount > 0 ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink truncate tabular-nums">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'} in bag · {formatMoney(subtotal)}
                </p>
                <p className="text-[11px] text-forest truncate tabular-nums">
                  {remainingForFreeShipping === 0
                    ? 'Free tracked shipping unlocked'
                    : `Add ${formatMoney(remainingForFreeShipping)} for free shipping`}
                </p>
              </div>
              <Button type="button" size="sm" onClick={openMiniCart} className="shrink-0">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>View Bag</span>
              </Button>
            </div>
          ) : quickBarProduct ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink truncate">
                  {quickBarProduct.title}
                </p>
                <p className="text-[11px] text-muted-text truncate tabular-nums">
                  {formatMoney(quickBarProduct.price)} · Free shipping {formatMoney(freeThreshold)}+
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleStickyQuickAdd}
                disabled={stickyAdding}
                className={cn('shrink-0', stickyAdded && 'bg-success hover:bg-success')}
              >
                {stickyAdding ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Adding…</span>
                  </>
                ) : stickyAdded ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Quick Add</span>
                  </>
                )}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
