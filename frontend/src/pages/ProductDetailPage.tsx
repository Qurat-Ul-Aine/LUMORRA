import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Expand,
  Heart,
  Leaf,
  Loader2,
  MessageSquare,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  ThumbsUp,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  addProductQuestion,
  addProductReview,
  getProductBySlug,
  getRelatedProducts,
  getVariantDetails,
  subscribeBackInStock,
  subscribePriceDropAlert,
} from '@/src/api/productsApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { FashionImage } from '@/src/components/FashionImage';
import { InlineError } from '@/src/components/InlineError';
import { ProductCard } from '@/src/components/ProductCard';
import { SeoHead } from '@/src/components/SeoHead';
import { SizeGuideModal } from '@/src/components/SizeGuideModal';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/src/components/ui/accordion';
import { Button } from '@/src/components/ui/button';
import { Chip } from '@/src/components/ui/chip';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { PriceTag } from '@/src/components/ui/price-tag';
import { Rating } from '@/src/components/ui/rating';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Textarea } from '@/src/components/ui/textarea';
import {
  getLiveShippingSettings,
  useStoreSync,
} from '@/src/api/sharedStore';
import { STORE_CONFIG } from '@/src/config/store';
import { useCart } from '@/src/context/CartContext';
import { useLocale } from '@/src/context/LocaleContext';
import { useRecentlyViewed } from '@/src/context/RecentlyViewedContext';
import { useUI } from '@/src/context/UIContext';
import { useWishlist } from '@/src/context/WishlistContext';
import { SELLERS } from '@/src/data/sellers';
import { cn, getDiscountPercentage } from '@/src/lib/utils';
import { Product, ProductColor } from '@/src/types';

function formatFutureDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToCart, subtotal: bagSubtotal, discount: bagDiscount } = useCart();
  const { formatMoney } = useLocale();
  const { recentIds, addRecentlyViewed } = useRecentlyViewed();
  const { setHasStickyBottomBar } = useUI();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [showStudioFilm, setShowStudioFilm] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 50%');
  const touchStartXRef = useRef<number | null>(null);

  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  // Add to bag states
  const [addState, setAddState] = useState<'idle' | 'loading' | 'added'>('idle');

  // Sticky CTA bar observer
  const primaryCtaRef = useRef<HTMLDivElement>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);

  // Back in stock & price-drop alerts
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifySubmitted, setNotifySubmitted] = useState(false);
  const [priceDropOpen, setPriceDropOpen] = useState(false);
  const [priceDropEmail, setPriceDropEmail] = useState('');
  const [priceDropSaved, setPriceDropSaved] = useState(false);

  // Delivery postcode estimator
  const [postcode, setPostcode] = useState('10012');
  const [estimatedWindow, setEstimatedWindow] = useState<{
    range: string;
    cost: string;
    carrier: string;
  } | null>(() => ({
    range: `${formatFutureDate(2)} – ${formatFutureDate(4)}`,
    cost: 'Standard Courier',
    carrier: 'DHL Tracked Ground',
  }));

  // Reviews filtering, sorting, pagination & creation
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');
  const [withPhotosOnly, setWithPhotosOnly] = useState(false);
  const [reviewSort, setReviewSort] = useState<'recent' | 'helpful' | 'highest' | 'lowest'>('recent');
  const [reviewPage, setReviewPage] = useState(1);
  const [helpfulClicked, setHelpfulClicked] = useState<Record<string, boolean>>({});
  const [photoLightboxUrl, setPhotoLightboxUrl] = useState<string | null>(null);

  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewFit, setReviewFit] = useState<'small' | 'true' | 'large'>('true');
  const [reviewPhotoData, setReviewPhotoData] = useState<string | null>(null);
  const [reviewFormError, setReviewFormError] = useState<string | null>(null);

  // Q&A form
  const [questionInput, setQuestionInput] = useState('');
  const [askerName, setAskerName] = useState('');

  const loadProduct = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const found = await getProductBySlug(slug);
      setProduct(found);
      setActiveImageIdx(0);
      setShowStudioFilm(false);
      setZoomed(false);
      setNotifySubmitted(false);
      setPriceDropSaved(false);
      setPriceDropOpen(false);
      setReviewPage(1);
      if (found) {
        addRecentlyViewed(found.id);
        const urlSize = searchParams.get('size');
        const urlColor = searchParams.get('color');
        const initialSize =
          urlSize && found.sizes.includes(urlSize) ? urlSize : found.sizes[0] || 'One Size';
        const initialColor =
          (urlColor &&
            found.colors.find((c) => c.name.toLowerCase() === urlColor.toLowerCase())) ||
          found.colors[0];

        setSelectedSize(initialSize);
        setSelectedColor(initialColor);
        setQuantity(1);
        const rel = await getRelatedProducts(found.id, 4);
        setRelated(rel);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load product details. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [slug, addRecentlyViewed, searchParams]);

  const syncTick = useStoreSync(['products', 'settings']);

  useEffect(() => {
    loadProduct();
  }, [slug, syncTick]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [slug]);

  useEffect(() => {
    const el = primaryCtaRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product]);

  useEffect(() => {
    const isVisible = showStickyBar && Boolean(product) && product!.stock > 0;
    setHasStickyBottomBar(isVisible);
    return () => setHasStickyBottomBar(false);
  }, [showStickyBar, product, setHasStickyBottomBar]);

  const updateVariantUrl = (
    nextSize: string,
    nextColor: ProductColor | null | undefined
  ) => {
    const params = new URLSearchParams(searchParams);
    if (nextColor) params.set('color', nextColor.name);
    else params.delete('color');
    if (nextSize) params.set('size', nextSize);
    setSearchParams(params, { replace: true });
  };

  // Filtered & sorted reviews
  const filteredReviews = useMemo(() => {
    if (!product) return [];
    let list = [...product.reviews];
    if (ratingFilter !== 'all') {
      list = list.filter((r) => r.rating === ratingFilter);
    }
    if (withPhotosOnly) {
      list = list.filter((r) => Boolean(r.photos && r.photos.length > 0));
    }
    list.sort((a, b) => {
      if (reviewSort === 'helpful') return (b.helpfulCount || 0) - (a.helpfulCount || 0);
      if (reviewSort === 'highest') return b.rating - a.rating;
      if (reviewSort === 'lowest') return a.rating - b.rating;
      return b.createdAt.localeCompare(a.createdAt);
    });
    return list;
  }, [product, ratingFilter, withPhotosOnly, reviewSort]);

  if (loading) {
    return (
      <div className="container-lumora py-8 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6">
          <Skeleton className="aspect-[4/5] w-full rounded-[24px]" />
        </div>
        <div className="lg:col-span-6 space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <InlineError message={error} onRetry={loadProduct} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <SeoHead title="Product Unavailable" noindex />
        <h1 className="type-h1 text-ink">This piece is no longer listed</h1>
        <p className="type-small text-muted-text max-w-md mx-auto">
          It may have sold through its seasonal run or moved to a new collection.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/shop">Browse Full Catalog</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/collections/new-arrivals">See New Arrivals</Link>
          </Button>
        </div>
      </div>
    );
  }

  const seller = SELLERS.find((s) => s.id === product.sellerId);
  const colorChoice = selectedColor || product.colors[0];
  const variantInfo = getVariantDetails(
    product,
    colorChoice?.name || '',
    selectedSize || product.sizes[0] || 'One Size'
  );
  const activePrice = variantInfo.price;
  const activeStock = variantInfo.stock;
  const compareAtPrice =
    product.originalPrice && product.originalPrice > activePrice ? product.originalPrice : undefined;
  const savingsAmount = compareAtPrice ? compareAtPrice - activePrice : 0;
  const discount = getDiscountPercentage(activePrice, compareAtPrice);
  const activeImage = product.images[activeImageIdx] || product.images[0];
  const categoryLabel = product.category.replace('-', ' & ').replace(/\b\w/g, (l) => l.toUpperCase());
  const wishlisted = isWishlisted(product.id);

  const threshold =
    getLiveShippingSettings().freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold;
  const projectedSubtotal = Math.max(0, bagSubtotal - bagDiscount) + activePrice * quantity;
  const freeShippingRemaining = Math.max(0, threshold - projectedSubtotal);
  const freeShippingProgress = Math.min(100, Math.round((projectedSubtotal / threshold) * 100));

  const completeTheLook: Product[] = [];

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lumora.store';
  const productJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      image: product.images.map((i) => i.url),
      description: product.description,
      sku: variantInfo.sku,
      ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
      offers: {
        '@type': 'Offer',
        url: `${origin}/product/${product.slug}`,
        priceCurrency: 'USD',
        price: activePrice,
        availability:
          activeStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviewCount,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
        {
          '@type': 'ListItem',
          position: 2,
          name: categoryLabel,
          item: `${origin}/category/${product.category}`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: product.title,
          item: `${origin}/product/${product.slug}`,
        },
      ],
    },
  ];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin(`${x}% ${y}%`);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || product.images.length <= 1) return;
    const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartXRef.current;
    if (Math.abs(delta) > 40) {
      setShowStudioFilm(false);
      setActiveImageIdx((idx) =>
        delta < 0
          ? (idx + 1) % product.images.length
          : (idx - 1 + product.images.length) % product.images.length
      );
    }
    touchStartXRef.current = null;
  };

  const handleAddToCart = () => {
    if (activeStock <= 0 || addState === 'loading') return;
    setAddState('loading');
    window.setTimeout(() => {
      addToCart(product, selectedSize, colorChoice, quantity, { priceOverride: activePrice });
      setAddState('added');
      window.setTimeout(() => setAddState('idle'), 1400);
    }, 200);
  };

  const handleBuyNow = () => {
    if (activeStock <= 0) return;
    addToCart(product, selectedSize, colorChoice, quantity, {
      openDrawer: false,
      priceOverride: activePrice,
    });
    navigate('/checkout');
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${product.title} — Lumora`,
          text: product.description,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed native share
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Product link copied to clipboard');
    } catch {
      toast.info('Copy this link from your address bar to share');
    }
  };

  const handleEstimateDelivery = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = postcode.trim();
    if (cleaned.length < 3) {
      toast.error('Enter a valid postal or ZIP code.');
      return;
    }
    const isRemote = /^[89]/.test(cleaned);
    const minD = isRemote ? 3 : 2;
    const maxD = isRemote ? 5 : 4;
    const qualifiesFree = activePrice * quantity >= threshold;
    setEstimatedWindow({
      range: `${formatFutureDate(minD)} – ${formatFutureDate(maxD)}`,
      cost: qualifiesFree ? 'Free tracked shipping' : `${formatMoney(STORE_CONFIG.standardShippingFee)} standard courier`,
      carrier: isRemote ? 'UPS Ground Express' : 'DHL Tracked Ground',
    });
  };

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notifyEmail.trim())) {
      toast.error('Enter a valid email address for restock alerts.');
      return;
    }
    await subscribeBackInStock(
      product.id,
      `${colorChoice?.name ? `${colorChoice.name} / ` : ''}${selectedSize}`,
      notifyEmail.trim()
    );
    setNotifySubmitted(true);
    toast.success(`We will email ${notifyEmail.trim()} when ${selectedSize} restocks.`);
  };

  const handlePriceDropSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(priceDropEmail.trim())) {
      toast.error('Enter a valid email address for price-drop alerts.');
      return;
    }
    await subscribePriceDropAlert(product.id, priceDropEmail.trim());
    setPriceDropSaved(true);
    setPriceDropOpen(false);
    toast.success(`Price-drop alerts enabled for ${priceDropEmail.trim()}`);
  };

  const handleHelpful = (reviewId: string) => {
    if (helpfulClicked[reviewId]) return;
    setHelpfulClicked((prev) => ({ ...prev, [reviewId]: true }));
    toast.success('Marked review as helpful');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setReviewPhotoData(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewTitle.trim().length < 3) {
      setReviewFormError('Add a short review headline (at least 3 characters).');
      return;
    }
    if (reviewComment.trim().length < 10) {
      setReviewFormError('Write at least 10 characters about the fit, fabric, or finish.');
      return;
    }
    setReviewFormError(null);
    const added = await addProductReview(product.id, {
      authorName: 'Verified Customer',
      city: 'San Francisco',
      rating: reviewRating,
      title: reviewTitle.trim(),
      comment: reviewComment.trim(),
      verifiedBuyer: true,
      sizePurchased: selectedSize,
      fitFeedback: reviewFit,
      photos: reviewPhotoData ? [reviewPhotoData] : undefined,
    });
    setProduct({
      ...product,
      reviews: [added, ...product.reviews],
      reviewCount: product.reviewCount + 1,
    });
    setReviewTitle('');
    setReviewComment('');
    setReviewPhotoData(null);
    setReviewPage(1);
    toast.success('Your review is published.');
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (questionInput.trim().length < 8) {
      toast.error('Enter a question of at least 8 characters.');
      return;
    }
    const created = await addProductQuestion(product.id, questionInput, askerName);
    setProduct({
      ...product,
      qa: [created, ...(product.qa || [])],
    });
    setQuestionInput('');
    setAskerName('');
    toast.success('Question posted and answered by our studio team.');
  };

  const REVIEWS_PER_PAGE = 4;
  const totalReviewPages = Math.max(1, Math.ceil(filteredReviews.length / REVIEWS_PER_PAGE));
  const paginatedReviews = filteredReviews.slice(
    (reviewPage - 1) * REVIEWS_PER_PAGE,
    reviewPage * REVIEWS_PER_PAGE
  );

  const ratingCounts = [5, 4, 3, 2, 1].map((stars) => {
    const count = product.reviews.filter((r) => r.rating === stars).length;
    const pct =
      product.reviews.length > 0 ? Math.round((count / product.reviews.length) * 100) : 0;
    return { stars, count, pct };
  });

  const fitCounts = {
    small: product.reviews.filter((r) => r.fitFeedback === 'small').length,
    true: product.reviews.filter((r) => r.fitFeedback === 'true' || !r.fitFeedback).length,
    large: product.reviews.filter((r) => r.fitFeedback === 'large').length,
  };
  const fitRatio =
    product.reviews.length > 0
      ? Math.round(((fitCounts.true + fitCounts.large * 2) / (product.reviews.length * 2)) * 100)
      : 0;

  return (
    <div className="container-lumora py-6 sm:py-10 pb-36 lg:pb-16">
      <SeoHead
        title={product.brand ? `${product.title} by ${product.brand}` : product.title}
        description={product.description}
        canonicalPath={`/product/${product.slug}`}
        ogType="product"
        ogImage={product.images[0]?.url}
        jsonLd={productJsonLd}
      />

      <Breadcrumbs
        items={[
          { label: categoryLabel, to: `/category/${product.category}` },
          { label: product.title },
        ]}
      />

      <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3 lg:sticky lg:top-20">
          <div
            onClick={() => !showStudioFilm && setZoomed((z) => !z)}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setZoomed(false)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative aspect-[4/5] w-full rounded-[24px] overflow-hidden border border-line bg-surface-subtle cursor-zoom-in select-none shadow-card"
          >
            {showStudioFilm ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-forest text-cream p-8 text-center space-y-4">
                <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-blush animate-pulse">
                  <FashionImage
                    src={activeImage?.url}
                    alt={product.title}
                    width={240}
                    height={240}
                  />
                </div>
                <p className="font-display text-2xl italic">Studio Motion Look</p>
                <p className="text-xs text-cream/80 max-w-xs leading-relaxed">
                  {product.material
                    ? `Natural daylight textile drape test · ${product.material}`
                    : 'Studio motion preview'}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowStudioFilm(false);
                  }}
                >
                  Back to photos
                </Button>
              </div>
            ) : (
              <div
                className="w-full h-full transition-transform duration-200"
                style={{
                  transform: zoomed ? 'scale(1.8)' : 'scale(1)',
                  transformOrigin: zoomOrigin,
                }}
              >
                <FashionImage
                  src={activeImage?.url}
                  alt={activeImage?.alt || product.title}
                  focalPoint={activeImage?.focalPoint}
                  width={900}
                  height={1125}
                  priority
                />
              </div>
            )}

            <div className="absolute bottom-3 end-3 flex items-center gap-2">
              <button
                type="button"
                aria-label="Open fullscreen gallery"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 backdrop-blur-xs px-3 py-1.5 text-xs font-medium text-ink shadow-card cursor-pointer min-h-[44px] lg:min-h-[36px]"
              >
                <Expand className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lightbox</span>
              </button>

              {!showStudioFilm && (
                <button
                  type="button"
                  aria-label={zoomed ? 'Reset image zoom' : 'Zoom product image'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoomed((z) => !z);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 backdrop-blur-xs px-3 py-1.5 text-xs font-medium text-ink shadow-card cursor-pointer min-h-[44px] lg:min-h-[36px]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  <span>{zoomed ? 'Reset' : 'Zoom'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-1">
            {product.images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Show image ${idx + 1} of ${product.images.length}`}
                onClick={() => {
                  setShowStudioFilm(false);
                  setActiveImageIdx(idx);
                }}
                className={cn(
                  'w-20 h-20 aspect-square rounded-[14px] overflow-hidden border-2 shrink-0 cursor-pointer transition-all bg-surface-subtle',
                  !showStudioFilm && activeImageIdx === idx
                    ? 'border-forest'
                    : 'border-transparent opacity-70 hover:opacity-100'
                )}
              >
                <FashionImage
                  src={img.url}
                  alt={img.alt}
                  focalPoint={img.focalPoint}
                  width={160}
                  height={160}
                />
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowStudioFilm(true)}
              aria-label="Preview studio drape video"
              className={cn(
                'w-20 h-20 aspect-square rounded-[14px] border-2 shrink-0 cursor-pointer flex flex-col items-center justify-center gap-1 bg-surface-subtle text-forest transition-all',
                showStudioFilm ? 'border-forest' : 'border-transparent opacity-80 hover:opacity-100'
              )}
            >
              <Play className="h-4 w-4 fill-current" />
              <span className="text-[11px] font-semibold">Look Clip</span>
            </button>
          </div>
        </div>

        {/* Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2 pb-5 border-b border-line">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-text">
              <span className="eyebrow text-forest">
                {[product.brand, product.subCategory].filter(Boolean).join(' · ')}
              </span>
              <a
                href="#reviews"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="hover:opacity-80"
              >
                <Rating value={product.rating} count={product.reviewCount} />
              </a>
            </div>

            <h1 className="type-h1 text-ink">{product.title}</h1>

            <p className="text-xs text-muted-text tabular-nums">SKU: {variantInfo.sku}</p>

            <div className="flex flex-wrap items-baseline gap-3 pt-1">
              <PriceTag price={activePrice} originalPrice={compareAtPrice} size="lg" />
              {compareAtPrice && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blush-soft text-ink tabular-nums">
                  You save {formatMoney(savingsAmount)} (-{discount}%)
                </span>
              )}
            </div>

            <p className="type-small text-muted-text prose-measure pt-1">{product.description}</p>

            {(product.fitNote || product.dimensions) && (
              <p className="text-xs text-ink bg-surface border border-line rounded-[14px] px-3.5 py-2.5 mt-2">
                {product.fitNote || product.dimensions}
              </p>
            )}
          </div>

          {/* Color */}
          <div className="space-y-2.5">
            <span className="text-sm font-medium text-ink">
              Color: <strong>{colorChoice?.name || 'Not specified'}</strong>
            </span>
            {product.colors.length > 0 ? <div className="flex flex-wrap gap-2.5">
              {product.colors.map((color, idx) => {
                const active = colorChoice?.name === color.name;
                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => {
                      setSelectedColor(color);
                      setShowStudioFilm(false);
                      setActiveImageIdx(idx % product.images.length);
                      updateVariantUrl(selectedSize, color);
                    }}
                    className={cn(
                      'flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-medium transition-all cursor-pointer min-h-[44px]',
                      active
                        ? 'border-forest bg-surface ring-1 ring-forest'
                        : 'border-line bg-surface hover:border-ink'
                    )}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-ink/15"
                      style={color.hex ? { backgroundColor: color.hex } : undefined}
                    />
                    <span>{color.name}</span>
                  </button>
                );
              })}
            </div> : <p className="text-xs text-muted-text">No color options provided.</p>}
          </div>

          {/* Size */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-ink">
                Size: <strong>{selectedSize}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline cursor-pointer min-h-[44px] lg:min-h-[36px]"
              >
                <Ruler className="h-3.5 w-3.5" />
                <span>Size Guide</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => {
                const active = selectedSize === size;
                const unavailable =
                  product.stock === 0 || Boolean(product.unavailableSizes?.includes(size));
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setSelectedSize(size);
                      setNotifySubmitted(false);
                      setQuantity(1);
                      updateVariantUrl(size, colorChoice);
                    }}
                    className={cn(
                      'min-w-[48px] min-h-[44px] px-4 rounded-full border text-sm font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-forest text-white border-forest'
                        : 'bg-surface text-ink border-line hover:border-forest',
                      unavailable && !active && 'opacity-50 line-through',
                      unavailable && active && 'line-through'
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Variant Stock Messaging */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-ink">Quantity</span>
              <div className="flex items-center rounded-full border border-line bg-surface">
                <button
                  type="button"
                  disabled={activeStock === 0}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink hover:bg-surface-subtle rounded-s-full cursor-pointer disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-sm font-semibold tabular-nums">
                  {activeStock === 0 ? 0 : quantity}
                </span>
                <button
                  type="button"
                  disabled={activeStock === 0 || quantity >= activeStock}
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
                  aria-label="Increase quantity"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink hover:bg-surface-subtle rounded-e-full cursor-pointer disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="text-xs font-medium">
              {activeStock === 0 ? (
                <span className="text-error">Out of stock in {selectedSize}</span>
              ) : activeStock <= 5 ? (
                <span className="text-warning">Only {activeStock} left in this size</span>
              ) : (
                <span className="text-forest inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  In stock, ships in 1–2 days
                </span>
              )}
            </div>
          </div>

          {/* Notify Me When Back in Stock OR Primary Purchase Actions */}
          {activeStock === 0 ? (
            <div className="rounded-[24px] border border-line bg-surface p-5 space-y-3 shadow-card">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Bell className="h-4 w-4 text-forest" />
                <span>Notify me when {selectedSize} is back in stock</span>
              </div>
              {notifySubmitted ? (
                <p className="text-xs text-forest font-medium">
                  Alert saved for {notifyEmail}. You will receive a single email as soon as {selectedSize} returns.
                </p>
              ) : (
                <form onSubmit={handleNotifySubmit} className="flex gap-2">
                  <div className="flex-1 min-w-0">
                    <Input
                      type="email"
                      value={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="rounded-full"
                    />
                  </div>
                  <Button type="submit" className="shrink-0">Notify me</Button>
                </form>
              )}
            </div>
          ) : (
            <div ref={primaryCtaRef} className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Button
                  size="lg"
                  onClick={handleAddToCart}
                  disabled={addState === 'loading'}
                  className="w-full"
                >
                  {addState === 'loading' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : addState === 'added' ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Added to bag</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      <span>Add to bag · {formatMoney(activePrice * quantity)}</span>
                    </>
                  )}
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={handleBuyNow}
                  className="w-full"
                >
                  Buy now
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleWishlist(product.id, product.title)}
                  className="text-xs gap-1.5"
                >
                  <Heart className={cn('h-4 w-4', wishlisted && 'fill-error text-error')} />
                  <span>{wishlisted ? 'Saved to wishlist' : 'Save to wishlist'}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPriceDropOpen((v) => !v)}
                  className="text-xs gap-1.5"
                >
                  <Bell className={cn('h-4 w-4', priceDropSaved && 'text-forest')} />
                  <span>{priceDropSaved ? 'Price alert active' : 'Price drop alert'}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleShare}
                  className="text-xs gap-1.5"
                >
                  <Share2 className="h-4 w-4" />
                  <span>Share</span>
                </Button>
              </div>

              {priceDropOpen && !priceDropSaved && (
                <form onSubmit={handlePriceDropSubmit} className="flex gap-2 pt-1">
                  <div className="flex-1 min-w-0">
                    <Input
                      type="email"
                      required
                      value={priceDropEmail}
                      onChange={(e) => setPriceDropEmail(e.target.value)}
                      placeholder="Email for price-drop alert"
                      className="rounded-full text-xs"
                    />
                  </div>
                  <Button type="submit" size="sm" className="shrink-0">Notify me</Button>
                </form>
              )}
            </div>
          )}

          {/* Postcode Delivery Estimator + Free Shipping Progress */}
          <div className="rounded-[24px] border border-line bg-surface p-5 space-y-4 shadow-card">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">
                  {freeShippingRemaining === 0
                    ? 'Qualifies for complimentary tracked shipping.'
                    : `Add ${formatMoney(freeShippingRemaining)} to unlock free shipping over ${formatMoney(threshold)}`}
                </span>
                <span className="tabular-nums font-semibold text-forest">{freeShippingProgress}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                <div
                  className="h-full bg-forest transition-all duration-300 ease-lumora"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            </div>

            <form onSubmit={handleEstimateDelivery} className="flex gap-2 items-center pt-1">
              <div className="flex-1 min-w-0">
                <Input
                  value={postcode}
                  onChange={(e) => setPostcode(e.target.value)}
                  aria-label="Postal or ZIP code"
                  placeholder="Enter ZIP / postcode (e.g. 10012)"
                  className="rounded-full text-xs"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm" className="shrink-0">
                Estimate
              </Button>
            </form>

            {estimatedWindow && (
              <div className="flex items-start gap-2.5 text-xs text-ink bg-cream rounded-[14px] p-3">
                <Truck className="h-4 w-4 text-forest mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-ink">
                    Estimated arrival {estimatedWindow.range}
                  </p>
                  <p className="text-muted-text mt-0.5">
                    {estimatedWindow.carrier} · {estimatedWindow.cost}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Studio Card */}
          {seller && (
            <div className="rounded-[24px] border border-line bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-card">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-full bg-forest text-cream font-display text-lg font-bold flex items-center justify-center shrink-0">
                  {seller.logoInitials}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/seller/${seller.slug}`}
                      className="text-sm font-semibold text-ink hover:text-forest truncate"
                    >
                      {seller.name}
                    </Link>
                    {seller.verified && (
                      <ShieldCheck className="h-4 w-4 text-forest shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-muted-text tabular-nums mt-0.5">
                    {seller.city} · {seller.trustScore}% Trust · Ships in {seller.dispatchTime}
                  </p>
                </div>
              </div>
              <Button asChild variant="secondary" size="sm" className="w-full sm:w-auto shrink-0">
                <Link to={`/seller/${seller.slug}`}>Visit Studio</Link>
              </Button>
            </div>
          )}

          {/* 4 Accordions: Details, Materials & Care, Shipping & Returns, Sustainability */}
          <div className="rounded-[24px] border border-line bg-surface px-5 shadow-card">
            <Accordion type="single" collapsible defaultValue="details">
              <AccordionItem value="details">
                <AccordionTrigger>Details &amp; Fit</AccordionTrigger>
                <AccordionContent className="space-y-1.5 text-sm text-ink/85">
                  <p>{product.description}</p>
                  <p className="text-xs text-muted-text pt-1">
                    <strong>SKU:</strong> {variantInfo.sku}
                  </p>
                  {product.dimensions && (
                    <p className="text-xs text-muted-text">
                      <strong>Dimensions:</strong> {product.dimensions}
                    </p>
                  )}
                  {product.fitNote && (
                    <p className="text-xs text-muted-text">
                      <strong>Fit &amp; Sizing:</strong> {product.fitNote}
                    </p>
                  )}
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="materials">
                <AccordionTrigger>Materials &amp; Care</AccordionTrigger>
                <AccordionContent className="space-y-1.5 text-sm text-ink/85">
                  {product.material && <p><strong>Material:</strong> {product.material}</p>}
                  {product.care && <p><strong>Care:</strong> {product.care}</p>}
                  {!product.material && !product.care && (
                    <p>Product-specific material and care details are not available.</p>
                  )}
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="shipping-returns">
                <AccordionTrigger>Shipping &amp; Returns</AccordionTrigger>
                <AccordionContent className="space-y-2 text-xs leading-relaxed text-ink/85">
                  <p className="flex items-start gap-2">
                    <Truck className="h-4 w-4 text-forest shrink-0 mt-0.5" />
                    <span>
                      Dispatched within 1–2 business days. Complimentary tracked ground shipping on orders over {formatMoney(threshold)}.
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <RotateCcw className="h-4 w-4 text-forest shrink-0 mt-0.5" />
                    <span>
                      30-day complimentary returns and exchanges on unworn items with original tags attached.
                    </span>
                  </p>
                </AccordionContent>
              </AccordionItem>

              {product.sustainabilityNote && <AccordionItem value="sustainability">
                <AccordionTrigger>Sustainability</AccordionTrigger>
                <AccordionContent className="flex items-start gap-2.5 text-xs leading-relaxed text-ink/85">
                  <Leaf className="h-4 w-4 text-forest mt-0.5 shrink-0" />
                  <span>{product.sustainabilityNote}</span>
                </AccordionContent>
              </AccordionItem>}
            </Accordion>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section id="reviews" className="mt-14 pt-10 border-t border-line scroll-mt-24">
        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-5">
            <h2 className="type-h2 text-ink">Customer Reviews</h2>
            <div className="flex items-center gap-4">
              <span className="text-4xl font-bold tabular-nums text-forest">
                {product.rating.toFixed(1)}
              </span>
              <div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={cn(
                        'h-4 w-4',
                        n <= Math.round(product.rating)
                          ? 'fill-warning text-warning'
                          : 'text-line'
                      )}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-text mt-1 tabular-nums">
                  Based on {product.reviewCount} verified orders
                </p>
              </div>
            </div>

            {/* Rating Distribution Bars */}
            <div className="rounded-[24px] border border-line bg-surface p-4 space-y-2 shadow-card">
              {ratingCounts.map(({ stars, count, pct }) => (
                <button
                  key={stars}
                  type="button"
                  onClick={() => {
                    setRatingFilter((prev) => (prev === stars ? 'all' : stars));
                    setReviewPage(1);
                  }}
                  className={cn(
                    'w-full flex items-center gap-3 text-xs py-1.5 px-2 min-h-[44px] lg:min-h-0 rounded-[14px] cursor-pointer transition-colors',
                    ratingFilter === stars ? 'bg-surface-subtle' : 'hover:bg-cream'
                  )}
                >
                  <span className="w-10 text-start font-medium tabular-nums">{stars} stars</span>
                  <div className="flex-1 h-2 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full bg-warning rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-end text-muted-text tabular-nums">{count}</span>
                </button>
              ))}
            </div>

            {/* Fit Scale Summary */}
            <div className="rounded-[24px] border border-line bg-surface p-4 space-y-2 shadow-card">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Customer Fit Feedback</span>
                <span className="text-forest font-medium">
                  {fitRatio < 35 ? 'Runs small' : fitRatio > 65 ? 'Runs large' : 'True to size'}
                </span>
              </div>
              <div className="relative h-2 rounded-full bg-surface-subtle">
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-forest border-2 border-surface shadow-card"
                  style={{ left: `calc(${fitRatio}% - 7px)` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted-text">
                <span>Runs small</span>
                <span>True to size</span>
                <span>Runs large</span>
              </div>
            </div>

            {/* Write a Review Form */}
            <form
              onSubmit={handleReviewSubmit}
              className="rounded-[24px] border border-line bg-surface p-5 space-y-3 shadow-card"
            >
              <h3 className="text-sm font-semibold text-ink">Write a Review</h3>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 p-1.5 lg:p-1 flex items-center justify-center cursor-pointer"
                    >
                      <Star
                        className={cn(
                          'h-5 w-5',
                          n <= reviewRating ? 'fill-warning text-warning' : 'text-line'
                        )}
                      />
                    </button>
                  ))}
                </div>
                <select
                  aria-label="How did it fit?"
                  value={reviewFit}
                  onChange={(e) => setReviewFit(e.target.value as 'small' | 'true' | 'large')}
                  className="h-11 lg:h-8 rounded-full border border-line px-3 text-xs text-ink bg-surface"
                >
                  <option value="small">Runs small</option>
                  <option value="true">True to size</option>
                  <option value="large">Runs large</option>
                </select>
              </div>

              <Input
                placeholder="Summary headline"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
              />
              <Textarea
                rows={3}
                placeholder="Note the fabric weight, sizing accuracy, and finish..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-forest cursor-pointer hover:underline min-h-[44px] lg:min-h-0 px-1">
                  <Camera className="h-3.5 w-3.5" />
                  <span>{reviewPhotoData ? 'Photo attached' : 'Add photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>

                <Button type="submit" size="sm" className="px-5">
                  Post Review
                </Button>
              </div>
              {reviewFormError && (
                <p className="text-xs text-error">{reviewFormError}</p>
              )}
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {/* Filter & Sort Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 5, 4, 3] as const).map((r) => (
                  <Chip
                    key={String(r)}
                    selected={ratingFilter === r}
                    onClick={() => {
                      setRatingFilter(r);
                      setReviewPage(1);
                    }}
                  >
                    {r === 'all' ? 'All' : `${r} Stars`}
                  </Chip>
                ))}
                <Chip
                  selected={withPhotosOnly}
                  onClick={() => {
                    setWithPhotosOnly((v) => !v);
                    setReviewPage(1);
                  }}
                >
                  With photos
                </Chip>
              </div>

              <select
                aria-label="Sort reviews"
                value={reviewSort}
                onChange={(e) => {
                  setReviewSort(e.target.value as typeof reviewSort);
                  setReviewPage(1);
                }}
                className="h-11 lg:h-9 w-full sm:w-auto rounded-full border border-line bg-surface px-3 text-xs text-ink"
              >
                <option value="recent">Most recent</option>
                <option value="helpful">Most helpful</option>
                <option value="highest">Highest rated</option>
                <option value="lowest">Lowest rated</option>
              </select>
            </div>

            {paginatedReviews.length === 0 ? (
              <div className="rounded-[24px] border border-line bg-surface p-8 text-center text-sm text-muted-text shadow-card">
                No reviews match this filter.
              </div>
            ) : (
              paginatedReviews.map((rev) => {
                const helpful = (rev.helpfulCount || 0) + (helpfulClicked[rev.id] ? 1 : 0);
                return (
                  <div
                    key={rev.id}
                    className="rounded-[24px] border border-line bg-surface p-5 space-y-3 shadow-card"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        {rev.avatarUrl && (
                          <div className="w-7 h-7 rounded-full overflow-hidden border border-line bg-surface-subtle shrink-0">
                            <FashionImage
                              src={rev.avatarUrl}
                              alt={rev.authorName}
                              focalPoint="center top"
                              width={56}
                              height={56}
                            />
                          </div>
                        )}
                        <span className="font-semibold text-ink">{rev.authorName}</span>
                        <span className="text-xs text-muted-text">· {rev.city}</span>
                        {rev.verifiedBuyer && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-forest">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified purchase
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-text tabular-nums">{rev.createdAt}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={cn(
                              'h-3.5 w-3.5',
                              n <= rev.rating ? 'fill-warning text-warning' : 'text-line'
                            )}
                          />
                        ))}
                      </div>
                      <h4 className="text-sm font-semibold text-ink">{rev.title}</h4>
                    </div>

                    <p className="type-small text-muted-text prose-measure">{rev.comment}</p>

                    {rev.photos && rev.photos.length > 0 && (
                      <div className="flex gap-2 pt-1">
                        {rev.photos.map((photoUrl, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => setPhotoLightboxUrl(photoUrl)}
                            aria-label="Enlarge customer photo"
                            className="w-16 h-16 aspect-square rounded-[14px] overflow-hidden border border-line bg-surface-subtle cursor-pointer hover:border-forest"
                          >
                            <FashionImage src={photoUrl} alt={`${product.title} customer photo`} width={120} height={120} />
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
                      <div className="flex items-center gap-3 text-[11px] text-muted-text">
                        {rev.sizePurchased && <span>Size: {rev.sizePurchased}</span>}
                        {rev.fitFeedback && (
                          <span>
                            Fit:{' '}
                            {rev.fitFeedback === 'small'
                              ? 'Runs small'
                              : rev.fitFeedback === 'large'
                                ? 'Runs large'
                                : 'True to size'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleHelpful(rev.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border transition-colors cursor-pointer tabular-nums min-h-[44px] lg:min-h-[34px]',
                          helpfulClicked[rev.id]
                            ? 'border-forest bg-surface-subtle text-forest'
                            : 'border-line text-muted-text hover:border-forest'
                        )}
                      >
                        <ThumbsUp className="h-3 w-3" />
                        <span>Helpful ({helpful})</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {totalReviewPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-muted-text tabular-nums">
                  Page {reviewPage} of {totalReviewPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="icon"
                    size="icon"
                    disabled={reviewPage === 1}
                    onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="icon"
                    size="icon"
                    disabled={reviewPage === totalReviewPages}
                    onClick={() => setReviewPage((p) => Math.min(totalReviewPages, p + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Store Q&A Section */}
      <section className="mt-14 pt-10 border-t border-line">
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="type-h2 text-ink">Questions &amp; Answers</h2>
            <p className="type-small text-muted-text">
              Ask our ateliers directly about fabric weight, measurements, or garment care.
            </p>
            <form
              onSubmit={handleAskQuestion}
              className="rounded-[24px] border border-line bg-surface p-5 space-y-3 shadow-card"
            >
              <Input
                value={askerName}
                onChange={(e) => setAskerName(e.target.value)}
                placeholder="Your first name (optional)"
              />
              <Input
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Ask a question about this item..."
                required
              />
              <Button type="submit" size="sm" className="px-5">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Ask question</span>
              </Button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {(product.qa || []).map((entry) => (
              <div
                key={entry.id}
                className="rounded-[24px] border border-line bg-surface p-5 space-y-2 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">Q: {entry.question}</p>
                  <span className="text-[11px] text-muted-text tabular-nums shrink-0">
                    {entry.createdAt}
                  </span>
                </div>
                <p className="type-small text-ink/85 prose-measure">
                  <strong className="text-forest">A:</strong> {entry.answer}
                </p>
                <p className="text-[11px] text-muted-text">
                  Asked by {entry.askedBy} · Answered by {entry.answeredBy}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Complete the Look */}
      {completeTheLook.length > 0 && (
        <section className="mt-14 pt-10 border-t border-line">
          <h2 className="type-h2 text-ink mb-6">Complete the Look</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {completeTheLook.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* You May Also Like */}
      {related.length > 0 && (
        <section className="mt-12 pt-10 border-t border-line">
          <h2 className="type-h2 text-ink mb-6">You May Also Like</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {(() => {
        const recentItems = related
          .filter((item) => item.id !== product.id && recentIds.includes(item.id))
          .slice(0, 4);
        if (recentItems.length === 0) return null;
        return (
          <section className="mt-12 pt-10 border-t border-line">
            <h2 className="type-h2 text-ink mb-6">Recently Viewed</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {recentItems.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        );
      })()}

      {/* Sticky Add-to-Bag Bar (Desktop + Mobile when main CTA scrolls out of view) */}
      {showStickyBar && activeStock > 0 && (
        <div
          role="region"
          aria-label="Quick purchase bar"
          className="fixed bottom-[60px] md:bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line px-3 sm:px-8 py-2.5 sm:py-3 shadow-floating"
        >
          <div className="container-lumora px-0 flex items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="hidden sm:block w-11 h-11 rounded-[14px] overflow-hidden bg-surface-subtle shrink-0">
                <FashionImage
                  src={activeImage?.url}
                  alt={product.title}
                  width={88}
                  height={88}
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-ink truncate">{product.title}</p>
                <p className="text-[11px] sm:text-xs text-muted-text truncate">
                  {colorChoice ? `${colorChoice.name} · ` : ''}Size {selectedSize}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="text-sm sm:text-lg font-bold tabular-nums text-forest">
                {formatMoney(activePrice)}
              </span>
              <Button onClick={handleAddToCart} loading={addState === 'loading'} className="px-4 sm:px-6">
                {addState === 'added' ? 'Added to bag' : 'Add to bag'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Gallery Fullscreen Lightbox */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="sm:max-w-3xl bg-cream p-4 sm:p-6">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-xl truncate">{product.title}</DialogTitle>
          </DialogHeader>
          <div className="relative aspect-[4/5] max-h-[72vh] mx-auto w-full max-w-md rounded-[24px] overflow-hidden bg-surface-subtle">
            <FashionImage
              src={activeImage?.url}
              alt={activeImage?.alt || product.title}
              focalPoint={activeImage?.focalPoint}
              width={1000}
              height={1250}
            />
            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() =>
                    setActiveImageIdx((i) => (i - 1 + product.images.length) % product.images.length)
                  }
                  className="absolute start-3 top-1/2 -translate-y-1/2 w-11 h-11 lg:w-10 lg:h-10 rounded-full bg-surface/95 flex items-center justify-center shadow-floating cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => setActiveImageIdx((i) => (i + 1) % product.images.length)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 w-11 h-11 lg:w-10 lg:h-10 rounded-full bg-surface/95 flex items-center justify-center shadow-floating cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Review Photo Lightbox */}
      <Dialog open={Boolean(photoLightboxUrl)} onOpenChange={() => setPhotoLightboxUrl(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-lg">Customer Photo</DialogTitle>
          </DialogHeader>
          {photoLightboxUrl && (
            <div className="aspect-square rounded-[24px] overflow-hidden bg-surface-subtle">
              <FashionImage src={photoLightboxUrl} alt="Customer review photo" width={800} height={800} />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <SizeGuideModal open={sizeGuideOpen} onOpenChange={setSizeGuideOpen} />
    </div>
  );
}
