import { Link } from 'react-router-dom';
import { GitCompareArrows, ShoppingBag, Star, Trash2, X } from 'lucide-react';
import { FashionImage } from '@/src/components/FashionImage';
import { Button } from '@/src/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/src/components/ui/sheet';
import { useCart } from '@/src/context/CartContext';
import { useLocale } from '@/src/context/LocaleContext';
import { useUI } from '@/src/context/UIContext';
import { PRODUCTS } from '@/src/data/products';
import { cn } from '@/src/lib/utils';
import { Product } from '@/src/types';

export function CompareDrawer() {
  const {
    compareIds,
    removeFromCompare,
    clearCompare,
    compareDrawerOpen,
    setCompareDrawerOpen,
    hasStickyBottomBar,
  } = useUI();
  const { addToCart } = useCart();
  const { formatMoney } = useLocale();

  const compareProducts = compareIds
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  if (compareIds.length === 0 && !compareDrawerOpen) return null;

  return (
    <>
      {compareProducts.length > 0 && (
        <div
          role="region"
          aria-label="Product comparison bar"
          className={cn(
            'fixed start-3 end-[76px] md:start-1/2 md:end-auto md:-translate-x-1/2 md:w-auto md:max-w-xl z-40 rounded-full border border-line bg-surface/95 backdrop-blur-md shadow-floating ps-3.5 pe-2 py-2 flex items-center justify-between gap-2 sm:gap-3',
            hasStickyBottomBar ? 'bottom-[136px] md:bottom-5' : 'bottom-[72px] md:bottom-5'
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            <GitCompareArrows className="h-4 w-4 text-forest shrink-0" />
            <div className="hidden xs:flex items-center -space-x-2 shrink-0">
              {compareProducts.slice(0, 3).map((p) => (
                <div
                  key={p.id}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden border-2 border-surface bg-surface-tint"
                >
                  <FashionImage
                    src={p.images[0]?.url}
                    alt={p.title}
                    width={64}
                    height={64}
                  />
                </div>
              ))}
            </div>
            <span className="text-xs font-medium text-ink truncate tabular-nums">
              {compareProducts.length}/4 <span className="hidden sm:inline">selected to compare</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={clearCompare}
              className="text-xs text-muted-text hover:text-ink px-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
            >
              Clear
            </button>
            <Button
              type="button"
              size="sm"
              onClick={() => setCompareDrawerOpen(true)}
            >
              Compare ({compareProducts.length})
            </Button>
          </div>
        </div>
      )}

      <Sheet open={compareDrawerOpen} onOpenChange={setCompareDrawerOpen}>
        <SheetContent
          side="bottom"
          className="bg-cream max-h-[88vh] overflow-y-auto rounded-t-[24px] p-4 sm:p-6"
        >
          <SheetHeader className="pb-4 border-b border-line flex flex-row flex-wrap items-center justify-between gap-2 pe-12">
            <SheetTitle className="flex items-center gap-2">
              <GitCompareArrows className="h-5 w-5 text-forest" />
              <span>Compare Selected Pieces ({compareProducts.length})</span>
            </SheetTitle>
            <Button type="button" variant="ghost" size="sm" onClick={clearCompare}>
              Clear all
            </Button>
          </SheetHeader>

          {compareProducts.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-text">
              Select up to 4 products using the Compare checkbox on any product card.
            </div>
          ) : (
            <div className="overflow-x-auto pt-5">
              <table className="w-full min-w-[640px] text-start border-collapse bg-surface rounded-[24px] overflow-hidden border border-line">
                <thead>
                  <tr className="border-b border-line">
                    <th className="w-40 p-4 text-start eyebrow text-muted-text align-top">
                      Specification
                    </th>
                    {compareProducts.map((p) => (
                      <th key={p.id} className="p-4 text-start align-top min-w-[180px]">
                        <div className="space-y-2.5">
                          <div className="relative aspect-[4/5] w-full rounded-[14px] overflow-hidden bg-surface-tint">
                            <FashionImage
                              src={p.images[0]?.url}
                              alt={p.title}
                              width={320}
                              height={400}
                            />
                            <button
                              type="button"
                              onClick={() => removeFromCompare(p.id)}
                              aria-label={`Remove ${p.title} from comparison`}
                              className="absolute top-2 end-2 w-11 h-11 lg:w-8 lg:h-8 rounded-full bg-surface/95 text-ink hover:text-error flex items-center justify-center shadow-card cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-text">
                              {p.brand}
                            </p>
                            <Link
                              to={`/product/${p.slug}`}
                              onClick={() => setCompareDrawerOpen(false)}
                              className="text-sm font-semibold text-ink hover:text-forest line-clamp-1"
                            >
                              {p.title}
                            </Link>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-xs text-ink">
                  <tr>
                    <td className="p-4 font-semibold text-muted-text">Price</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 tabular-nums">
                        <span className="text-sm font-bold text-forest">
                          {formatMoney(p.price)}
                        </span>
                        {p.originalPrice && p.originalPrice > p.price && (
                          <span className="ms-2 text-muted-text line-through">
                            {formatMoney(p.originalPrice)}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-muted-text">Rating</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                          <strong>{p.rating.toFixed(1)}</strong> ({p.reviewCount})
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-muted-text">Availability</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4">
                        {p.stock === 0 ? (
                          <span className="text-error font-medium">Out of stock</span>
                        ) : p.stock <= 7 ? (
                          <span className="text-warning font-medium">Only {p.stock} left</span>
                        ) : (
                          <span className="text-success font-medium">In stock</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-muted-text">Material</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 leading-relaxed text-muted-text">
                        {p.material}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-muted-text">Fit / Dimensions</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 leading-relaxed text-muted-text">
                        {p.fitNote || p.dimensions || 'Standard sizing'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-muted-text">Care</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4 leading-relaxed text-muted-text">
                        {p.care}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-muted-text">Sizes</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4">
                        {p.sizes.join(', ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-muted-text">Action</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="p-4">
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            disabled={p.stock === 0}
                            onClick={() => {
                              addToCart(p, p.sizes[0] || 'One Size', p.colors[0], 1);
                              setCompareDrawerOpen(false);
                            }}
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            <span>{p.stock === 0 ? 'Sold out' : 'Add to bag'}</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() => removeFromCompare(p.id)}
                            aria-label={`Remove ${p.title}`}
                            className="min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] inline-flex items-center justify-center text-muted-text hover:text-error cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
