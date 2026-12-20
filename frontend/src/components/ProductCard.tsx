import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, Heart, ShoppingBag } from 'lucide-react';
import { Badge, BadgeProps } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { PriceTag } from '@/src/components/ui/price-tag';
import { Rating } from '@/src/components/ui/rating';
import { useCart } from '@/src/context/CartContext';
import { useUI } from '@/src/context/UIContext';
import { useWishlist } from '@/src/context/WishlistContext';
import { cn, getDiscountPercentage } from '@/src/lib/utils';
import { Product } from '@/src/types';
import { FashionImage } from './FashionImage';

interface ProductCardProps {
  product: Product;
  viewMode?: 'grid' | 'list';
  tintBg?: string;
  compact?: boolean;
  showCompare?: boolean;
}

export function ProductCard({
  product,
  viewMode = 'grid',
  tintBg,
  compact = false,
  showCompare = false,
}: ProductCardProps) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { openQuickView, compareIds, toggleCompare } = useUI();

  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [sizePopoverOpen, setSizePopoverOpen] = useState(false);

  const discount = getDiscountPercentage(product.price, product.originalPrice);
  const wishlisted = isWishlisted(product.id);
  const isCompared = compareIds.includes(product.id);

  const activeColor = product.colors[selectedColorIdx] || product.colors[0];
  const primaryImage =
    product.images[selectedColorIdx % product.images.length] || product.images[0];
  const secondaryImage =
    product.images.length > 1
      ? product.images[(selectedColorIdx + 1) % product.images.length]
      : null;

  const badge: { label: string; variant: BadgeProps['variant'] } | null =
    product.stock === 0
      ? { label: 'Sold out', variant: 'neutral' }
      : product.stock <= 5
        ? { label: 'Low stock', variant: 'warning' }
        : discount > 0
          ? { label: `Sale -${discount}%`, variant: 'blush' }
          : product.isNewArrival
            ? { label: 'New', variant: 'primary' }
            : null;

  const handleQuickAddClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock === 0) return;
    if (product.sizes.length > 1) {
      setSizePopoverOpen((open) => !open);
      return;
    }
    addToCart(product, product.sizes[0] || 'One Size', activeColor, 1);
  };

  const handlePickSize = (e: React.MouseEvent, size: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.unavailableSizes?.includes(size)) return;
    addToCart(product, size, activeColor, 1);
    setSizePopoverOpen(false);
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(product);
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id, product.title);
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare(product.id, product.title);
  };

  const productHref = activeColor
    ? `/product/${product.slug}?color=${encodeURIComponent(activeColor.name)}`
    : `/product/${product.slug}`;

  if (viewMode === 'list') {
    return (
      <Link
        to={productHref}
        className="group flex flex-col sm:flex-row gap-5 rounded-[24px] border border-line bg-surface p-4 hover-lift hover:shadow-card"
      >
        <div className="relative w-full sm:w-44 aspect-[4/5] rounded-[14px] overflow-hidden bg-surface-tint shrink-0">
          <FashionImage
            src={primaryImage?.url}
            alt={product.title}
            focalPoint={primaryImage?.focalPoint}
            width={400}
            height={500}
            className="transition-transform duration-300 ease-lumora group-hover:scale-105"
          />
          {badge && (
            <Badge variant={badge.variant} className="absolute top-2.5 start-2.5">
              {badge.label}
            </Badge>
          )}
        </div>

        <div className="flex-1 flex flex-col justify-between py-1 min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-text truncate">
                {product.brand && <span className="font-medium text-ink truncate">{product.brand}</span>}
                {product.brand && product.subCategory && <span aria-hidden="true">·</span>}
                {product.subCategory && <span>{product.subCategory}</span>}
              </div>
              <button
                type="button"
                onClick={handleWishlist}
                aria-label={wishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
                className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center text-muted-text hover:text-error transition-colors cursor-pointer"
              >
                <Heart className={cn('h-5 w-5', wishlisted && 'fill-error text-error')} />
              </button>
            </div>

            <h3 className="font-sans text-base font-medium text-ink line-clamp-1 group-hover:text-forest transition-colors">
              {product.title}
            </h3>

            <p className="text-sm text-muted-text mt-1.5 line-clamp-2 prose-measure">
              {product.description}
            </p>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 mt-4 pt-3 border-t border-line">
            <div>
              <PriceTag price={product.price} originalPrice={product.originalPrice} size="md" />
              <div className="flex items-center gap-2 mt-1.5">
                <Rating value={product.rating} count={product.reviewCount} />
                {showCompare && (
                  <button
                    type="button"
                    onClick={handleCompare}
                    className={cn(
                      'inline-flex items-center gap-1 text-xs px-3 lg:px-2.5 min-h-[44px] lg:min-h-[28px] rounded-full border cursor-pointer transition-colors',
                      isCompared
                        ? 'border-forest bg-forest-soft text-forest font-medium'
                        : 'border-line text-muted-text hover:border-forest'
                    )}
                  >
                    {isCompared && <Check className="h-3 w-3" />}
                    <span>Compare</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 relative">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleQuickView}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Quick View</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleQuickAddClick}
                disabled={product.stock === 0}
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{product.stock === 0 ? 'Sold out' : 'Add to bag'}</span>
              </Button>
              {sizePopoverOpen && product.sizes.length > 1 && (
                <div
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  className="absolute bottom-full end-0 mb-2 z-20 rounded-[24px] border border-line bg-surface p-3 shadow-floating flex flex-wrap gap-1.5 min-w-[200px] max-w-[calc(100vw-48px)]"
                >
                  <span className="w-full text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-text px-1">
                    Select size
                  </span>
                  {product.sizes.map((sz) => {
                    const out = Boolean(product.unavailableSizes?.includes(sz));
                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={out}
                        onClick={(e) => handlePickSize(e, sz)}
                        className={cn(
                          'px-3 py-1.5 lg:px-2.5 lg:py-1 min-h-[44px] lg:min-h-0 rounded-full text-xs font-medium border cursor-pointer transition-colors',
                          out
                            ? 'opacity-40 line-through cursor-not-allowed border-line'
                            : 'border-line hover:border-forest hover:bg-forest hover:text-white'
                        )}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={productHref}
      onMouseLeave={() => setSizePopoverOpen(false)}
      className={cn(
        'group flex flex-col overflow-hidden rounded-[24px] bg-surface border border-line hover-lift hover:shadow-card',
        compact ? 'p-2' : 'p-2.5'
      )}
    >
      <div
        style={tintBg ? { backgroundColor: tintBg } : undefined}
        className={cn(
          'relative w-full overflow-hidden rounded-[14px] bg-surface-tint',
          compact ? 'aspect-[4/3.6]' : 'aspect-[4/5]'
        )}
      >
        <div className="w-full h-full transition-transform duration-300 ease-lumora group-hover:scale-[1.03]">
          <FashionImage
            src={primaryImage?.url}
            alt={product.title}
            focalPoint={primaryImage?.focalPoint}
            width={640}
            height={800}
          />
        </div>

        {/* Second image reveal on hover */}
        {!compact && secondaryImage && (
          <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 ease-lumora pointer-events-none">
            <FashionImage
              src={secondaryImage.url}
              alt={secondaryImage.alt}
              focalPoint={secondaryImage.focalPoint}
              width={640}
              height={800}
            />
          </div>
        )}

        {!compact && badge && (
          <Badge variant={badge.variant} className="absolute top-2.5 start-2.5 z-10">
            {badge.label}
          </Badge>
        )}

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          className={cn(
            'absolute top-2 end-2 z-10 flex items-center justify-center rounded-full bg-surface/95 text-ink hover:text-error transition-colors duration-200 cursor-pointer shadow-card',
            compact ? 'h-11 w-11 lg:h-8 lg:w-8' : 'min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px]'
          )}
        >
          <Heart className={cn(compact ? 'h-4 w-4 lg:h-3.5 lg:w-3.5' : 'h-4 w-4', wishlisted && 'fill-error text-error')} />
        </button>

        {/* Quick View & Quick-Add with Size Picker Popover */}
        {sizePopoverOpen && product.sizes.length > 1 ? (
          <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="absolute bottom-2 inset-x-2 z-20 rounded-[14px] bg-surface/95 backdrop-blur-md border border-line p-2.5 shadow-floating space-y-1.5"
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-text">
                Choose size
              </span>
              <button
                type="button"
                onClick={() => setSizePopoverOpen(false)}
                className="text-[10px] text-muted-text hover:text-ink cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {product.sizes.map((sz) => {
                const out = Boolean(product.unavailableSizes?.includes(sz));
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={out}
                    onClick={(e) => handlePickSize(e, sz)}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors',
                      out
                        ? 'opacity-40 line-through cursor-not-allowed border-line'
                        : 'bg-surface border-line hover:border-forest hover:bg-forest hover:text-white'
                    )}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="hidden sm:flex absolute bottom-2 inset-x-2 z-10 items-center gap-1.5 opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 ease-lumora">
            <button
              type="button"
              onClick={handleQuickView}
              aria-label={`Quick view ${product.title}`}
              className="w-8 h-8 rounded-full bg-surface/95 text-ink hover:text-forest flex items-center justify-center shadow-card cursor-pointer shrink-0 transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleQuickAddClick}
              disabled={product.stock === 0}
              className="flex-1 h-8 rounded-full bg-forest/95 backdrop-blur-xs text-[11px] font-medium text-white hover:bg-forest transition-colors cursor-pointer flex items-center justify-center gap-1 disabled:opacity-55"
            >
              <ShoppingBag className="h-3 w-3" />
              <span>{product.stock === 0 ? 'Sold out' : 'Add to bag'}</span>
            </button>
          </div>
        )}
      </div>

      <div
        className={cn(
          'flex-1 flex flex-col justify-between',
          compact ? 'pt-2.5 pb-1 px-1.5 gap-1' : 'pt-3 pb-1 px-1 gap-1.5'
        )}
      >
        <div className="space-y-0.5">
          <h3
            className={cn(
              'font-sans font-medium text-ink leading-snug truncate group-hover:text-forest transition-colors',
              compact ? 'text-[13px]' : 'text-sm'
            )}
          >
            {product.title}
          </h3>
          {!compact && <Rating value={product.rating} count={product.reviewCount} />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 pt-0.5">
          <PriceTag
            price={product.price}
            originalPrice={compact ? undefined : product.originalPrice}
            size="sm"
          />

          <div className="flex items-center gap-0.5 shrink-0" aria-label="Color options">
            {product.colors.slice(0, 3).map((color, idx) => (
              <button
                key={color.name}
                type="button"
                title={color.name}
                aria-label={`Select color ${color.name}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSelectedColorIdx(idx);
                }}
                className="min-w-[36px] min-h-[44px] lg:min-w-[26px] lg:min-h-[26px] -my-2 lg:my-0 flex items-center justify-center rounded-full cursor-pointer"
              >
                <span
                  className={cn(
                    'rounded-full border transition-transform duration-200 block',
                    compact ? 'w-2.5 h-2.5' : 'w-3 h-3',
                    selectedColorIdx === idx
                      ? 'border-forest ring-1 ring-forest scale-110'
                      : 'border-ink/20'
                  )}
                  style={color.hex ? { backgroundColor: color.hex } : undefined}
                />
              </button>
            ))}
          </div>
        </div>

        {showCompare && !compact && (
          <div className="pt-1.5 mt-0.5 border-t border-line flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleCompare}
              className="inline-flex items-center gap-1.5 text-[11px] text-muted-text hover:text-forest cursor-pointer transition-colors min-h-[44px] lg:min-h-0"
            >
              <span
                className={cn(
                  'w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center transition-colors shrink-0',
                  isCompared ? 'bg-forest border-forest text-white' : 'border-line bg-surface'
                )}
              >
                {isCompared && <Check className="h-2.5 w-2.5" />}
              </span>
              <span>{isCompared ? 'Comparing' : 'Compare'}</span>
            </button>
            {product.brand && (
              <span className="text-[11px] text-muted-text truncate">{product.brand}</span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
