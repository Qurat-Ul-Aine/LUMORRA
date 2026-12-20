import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Heart, Minus, Plus, ShoppingBag } from 'lucide-react';
import { FashionImage } from '@/src/components/FashionImage';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { PriceTag } from '@/src/components/ui/price-tag';
import { Rating } from '@/src/components/ui/rating';
import { useCart } from '@/src/context/CartContext';
import { useUI } from '@/src/context/UIContext';
import { useWishlist } from '@/src/context/WishlistContext';
import { cn, getDiscountPercentage } from '@/src/lib/utils';
import { ProductColor } from '@/src/types';

export function QuickViewModal() {
  const { quickViewProduct, closeQuickView } = useUI();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedSize(quickViewProduct.sizes[0] || 'One Size');
      setSelectedColor(quickViewProduct.colors[0]);
      setQuantity(1);
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const colorChoice = selectedColor || quickViewProduct.colors[0];
  const wishlisted = isWishlisted(quickViewProduct.id);
  const discount = getDiscountPercentage(quickViewProduct.price, quickViewProduct.originalPrice);

  const handleAdd = () => {
    closeQuickView();
    addToCart(quickViewProduct, selectedSize, colorChoice, quantity);
  };

  return (
    <Dialog open={Boolean(quickViewProduct)} onOpenChange={(open) => !open && closeQuickView()}>
      <DialogContent className="sm:max-w-3xl p-0 overflow-y-auto md:overflow-hidden bg-surface rounded-[24px] border border-line">
        <div className="grid md:grid-cols-12">
          <div className="md:col-span-6 bg-surface-subtle relative aspect-[4/5] md:aspect-auto md:min-h-[420px]">
            <FashionImage
              src={quickViewProduct.images[0]?.url}
              alt={quickViewProduct.title}
              focalPoint={quickViewProduct.images[0]?.focalPoint}
              width={640}
              height={800}
            />
            {discount > 0 && (
              <Badge variant="blush" className="absolute top-4 start-4">
                -{discount}%
              </Badge>
            )}
          </div>

          <div className="md:col-span-6 p-5 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <DialogHeader className="text-start space-y-1 pe-8 md:pe-6">
                <div className="flex items-center justify-between text-xs text-muted-text">
                  <span className="eyebrow text-forest">{quickViewProduct.brand || ''}</span>
                  <Rating
                    value={quickViewProduct.rating}
                    count={quickViewProduct.reviewCount}
                  />
                </div>
                <DialogTitle className="font-display text-2xl sm:text-3xl font-medium text-ink">
                  {quickViewProduct.title}
                </DialogTitle>
              </DialogHeader>

              <PriceTag
                price={quickViewProduct.price}
                originalPrice={quickViewProduct.originalPrice}
                size="lg"
              />

              <p className="text-xs sm:text-sm text-muted-text leading-relaxed">
                {quickViewProduct.description}
              </p>

              {(quickViewProduct.fitNote || quickViewProduct.dimensions) && (
                <p className="text-xs text-ink bg-cream rounded-[14px] px-3 py-2">
                  {quickViewProduct.fitNote || quickViewProduct.dimensions}
                </p>
              )}

              {/* Color selector */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-ink">
                  Color{colorChoice ? `: ${colorChoice.name}` : ''}
                </span>
                {quickViewProduct.colors.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {quickViewProduct.colors.map((c) => {
                      const active = colorChoice?.name === c.name;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => setSelectedColor(c)}
                          title={c.name}
                          aria-label={`Select color ${c.name}`}
                          className={cn(
                            'w-11 h-11 lg:w-8 lg:h-8 rounded-full border transition-all cursor-pointer',
                            active ? 'ring-2 ring-offset-2 ring-forest' : 'border-ink/15'
                          )}
                          style={c.hex ? { backgroundColor: c.hex } : undefined}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-text">No color options provided.</p>
                )}
              </div>

              {/* Size selector */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-ink">Size: {selectedSize}</span>
                <div className="flex flex-wrap gap-1.5">
                  {quickViewProduct.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={cn(
                        'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer min-w-[44px] min-h-[44px] lg:min-w-[40px] lg:min-h-[36px]',
                        selectedSize === size
                          ? 'bg-forest text-white border-forest'
                          : 'bg-surface text-ink border-line hover:border-forest'
                      )}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                <div className="flex items-center rounded-full border border-line bg-cream shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-11 h-11 flex items-center justify-center hover:bg-surface rounded-s-full cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-xs font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(Math.max(1, quickViewProduct.stock), q + 1))
                    }
                    aria-label="Increase quantity"
                    className="w-11 h-11 flex items-center justify-center hover:bg-surface rounded-e-full cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <Button
                  onClick={handleAdd}
                  disabled={quickViewProduct.stock === 0}
                  className="flex-1 min-w-[140px]"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>{quickViewProduct.stock === 0 ? 'Out of stock' : 'Add to bag'}</span>
                </Button>

                <Button
                  type="button"
                  variant="icon"
                  size="icon"
                  onClick={() => toggleWishlist(quickViewProduct.id, quickViewProduct.title)}
                  aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  className="h-11 w-11 shrink-0"
                >
                  <Heart
                    className={cn(
                      'h-4 w-4',
                      wishlisted ? 'fill-error text-error' : 'text-ink'
                    )}
                  />
                </Button>
              </div>

              <Link
                to={`/product/${quickViewProduct.slug}`}
                onClick={closeQuickView}
                className="inline-flex items-center justify-center w-full gap-1.5 text-xs font-semibold text-forest hover:underline pt-1 min-h-[44px] lg:min-h-[36px]"
              >
                <span>See product details</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
