import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Gift,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { FashionImage } from '@/src/components/FashionImage';
import { Button } from '@/src/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/src/components/ui/sheet';
import {
  FREE_SHIPPING_THRESHOLD,
  GIFT_WRAP_FEE,
  useCart,
} from '@/src/context/CartContext';
import { useLocale } from '@/src/context/LocaleContext';
import { useUI } from '@/src/context/UIContext';
import { PRODUCTS } from '@/src/data/products';

export function MiniCartDrawer() {
  const { miniCartOpen, setMiniCartOpen } = useUI();
  const { formatMoney } = useLocale();
  const {
    items,
    savedForLater,
    itemCount,
    subtotal,
    discount,
    shippingFee,
    giftWrap,
    giftWrapFee,
    estimatedTax,
    total,
    catalogAlerts,
    syncCartWithCatalog,
    addToCart,
    updateQuantity,
    removeItem,
    saveForLater,
    moveToBag,
    removeSavedItem,
    toggleGiftWrap,
  } = useCart();

  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - (subtotal - discount));
  const progress = Math.min(
    100,
    Math.round(((subtotal - discount) / FREE_SHIPPING_THRESHOLD) * 100)
  );

  // Curated cross-sell items not already in the bag
  const crossSellItems = useMemo(() => {
    const inBagIds = new Set(items.map((i) => i.product.id));
    return PRODUCTS.filter(
      (p) =>
        !inBagIds.has(p.id) &&
        p.stock > 0 &&
        (p.category === 'accessories' || p.category === 'beauty' || p.price <= 65)
    ).slice(0, 2);
  }, [items]);

  return (
    <Sheet open={miniCartOpen} onOpenChange={setMiniCartOpen}>
      <SheetContent side="right" className="w-[94vw] sm:w-[92vw] max-w-md bg-cream flex flex-col p-0">
        <SheetHeader className="px-4 sm:px-6 py-4 sm:py-5 border-b border-line bg-surface pe-14">
          <SheetTitle className="flex items-center gap-2 font-display text-2xl font-medium text-ink">
            <ShoppingBag className="h-5 w-5 text-forest" />
            <span>Your Bag</span>
            <span className="text-sm font-sans font-medium text-muted-text tabular-nums">
              ({itemCount})
            </span>
          </SheetTitle>
        </SheetHeader>

        {items.length > 0 && (
          <div className="px-4 sm:px-6 py-3.5 bg-blush-soft border-b border-line">
            <div className="flex items-center justify-between text-xs font-medium text-ink mb-1.5">
              <span>
                {remaining === 0
                  ? 'Complimentary tracked shipping unlocked.'
                  : `Add ${formatMoney(remaining)} more for free shipping over ${formatMoney(FREE_SHIPPING_THRESHOLD)}`}
              </span>
              <span className="tabular-nums font-semibold text-forest">{progress}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-surface overflow-hidden">
              <div
                className="h-full bg-forest transition-all duration-300 ease-lumora"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {catalogAlerts.length > 0 && (
          <div className="mx-4 sm:mx-6 mt-3 p-3.5 rounded-[14px] bg-warning-soft border border-warning-border text-xs text-ink space-y-1">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
              <p>
                Price or availability changed on {catalogAlerts.length}{' '}
                {catalogAlerts.length === 1 ? 'item' : 'items'} in your bag.
              </p>
            </div>
            <button
              type="button"
              onClick={syncCartWithCatalog}
              className="min-h-[44px] lg:min-h-0 flex items-center text-start text-xs font-semibold text-forest underline cursor-pointer"
            >
              Update bag to current prices &amp; stock
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-surface border border-line flex items-center justify-center text-forest">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-2xl font-medium text-ink">
                  Your bag is empty
                </h3>
                <p className="text-xs text-muted-text max-w-[240px]">
                  Browse new arrivals, linen wardrobe staples, and hand-poured home objects.
                </p>
              </div>
              <Button asChild onClick={() => setMiniCartOpen(false)}>
                <Link to="/shop">Browse the collection</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const maxStock = item.product.stock || 99;
                const lineTotal = item.product.price * item.quantity;
                return (
                  <div
                    key={item.id}
                    className="flex gap-3.5 p-3 rounded-[24px] bg-surface border border-line"
                  >
                    <Link
                      to={`/product/${item.product.slug}`}
                      onClick={() => setMiniCartOpen(false)}
                      className="w-20 h-24 aspect-[4/5] rounded-[14px] overflow-hidden bg-surface-subtle shrink-0"
                    >
                      <FashionImage
                        src={item.product.images[0]?.url}
                        alt={item.product.title}
                        focalPoint={item.product.images[0]?.focalPoint}
                        width={160}
                        height={200}
                      />
                    </Link>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/product/${item.product.slug}`}
                            onClick={() => setMiniCartOpen(false)}
                            className="text-sm font-semibold text-ink hover:text-forest truncate block"
                          >
                            {item.product.title}
                          </Link>
                          <p className="text-[11px] text-muted-text mt-0.5">
                            {item.size}{item.color ? ` · ${item.color.name}` : ''}
                          </p>
                          <p className="text-[11px] text-muted-text tabular-nums">
                            {formatMoney(item.product.price)} each
                          </p>
                          {item.giftNote && (
                            <p className="text-[11px] text-forest mt-1 line-clamp-1">
                              Gift note: {item.giftNote}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.product.title} from bag`}
                          className="min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] -m-2 flex items-center justify-center text-muted-text hover:text-error cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between pt-2 gap-2">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <div className="flex items-center rounded-full border border-line bg-cream">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.product.title}`}
                              className="w-11 h-11 lg:w-8 lg:h-8 flex items-center justify-center hover:bg-surface rounded-s-full cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              disabled={item.quantity >= maxStock}
                              aria-label={`Increase quantity of ${item.product.title}`}
                              className="w-11 h-11 lg:w-8 lg:h-8 flex items-center justify-center hover:bg-surface rounded-e-full cursor-pointer disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => saveForLater(item.id)}
                            className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 px-1.5 text-xs lg:text-[11px] font-medium text-muted-text hover:text-forest cursor-pointer"
                          >
                            <Bookmark className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                            <span>Save</span>
                          </button>
                        </div>

                        <span className="text-sm font-semibold tabular-nums text-ink">
                          {formatMoney(lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Gift wrap upsell inside drawer */}
              <label className="flex items-center justify-between gap-3 p-3 min-h-[44px] rounded-[24px] bg-surface border border-line cursor-pointer hover:border-forest transition-colors">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={giftWrap}
                    onChange={(e) => toggleGiftWrap(e.target.checked)}
                    className="h-4 w-4 rounded accent-[var(--token-forest)] cursor-pointer"
                  />
                  <Gift className="h-4 w-4 text-forest shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      Add linen gift wrap &amp; ribbon
                    </p>
                    <p className="text-[11px] text-muted-text">Signature cotton pouch &amp; card</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-forest tabular-nums shrink-0">
                  +{formatMoney(GIFT_WRAP_FEE)}
                </span>
              </label>
            </div>
          )}

          {/* Cross-sell quick add */}
          {items.length > 0 && crossSellItems.length > 0 && (
            <div className="pt-2 space-y-2">
              <p className="eyebrow">Pairs Well With Your Bag</p>
              <div className="grid grid-cols-2 gap-2.5">
                {crossSellItems.map((prod) => (
                  <div
                    key={prod.id}
                    className="p-2.5 rounded-[24px] bg-surface border border-line flex flex-col justify-between gap-2"
                  >
                    <div className="flex gap-2 items-center">
                      <Link
                        to={`/product/${prod.slug}`}
                        onClick={() => setMiniCartOpen(false)}
                        className="w-11 h-12 rounded-[14px] overflow-hidden bg-surface-subtle shrink-0"
                      >
                        <FashionImage
                          src={prod.images[0]?.url}
                          alt={prod.title}
                          width={80}
                          height={96}
                        />
                      </Link>
                      <div className="min-w-0">
                        <Link
                          to={`/product/${prod.slug}`}
                          onClick={() => setMiniCartOpen(false)}
                          className="text-xs font-semibold text-ink hover:text-forest line-clamp-1"
                        >
                          {prod.title}
                        </Link>
                        <p className="text-[11px] font-medium text-muted-text tabular-nums">
                          {formatMoney(prod.price)}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        addToCart(prod, prod.sizes[0] || 'One Size', prod.colors[0], 1, {
                          openDrawer: false,
                        })
                      }
                      className="w-full min-h-[44px] lg:min-h-0 lg:h-8 px-2 text-xs lg:text-[11px]"
                    >
                      + Quick add
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Saved for later inside drawer */}
          {savedForLater.length > 0 && (
            <div className="pt-2 space-y-2 border-t border-line">
              <p className="eyebrow">Saved for Later ({savedForLater.length})</p>
              <div className="space-y-2">
                {savedForLater.map((saved) => (
                  <div
                    key={saved.id}
                    className="flex items-center gap-2.5 p-2.5 rounded-[24px] bg-surface border border-line"
                  >
                    <div className="w-11 h-12 rounded-[14px] overflow-hidden bg-surface-subtle shrink-0">
                      <FashionImage
                        src={saved.product.images[0]?.url}
                        alt={saved.product.title}
                        width={80}
                        height={96}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-ink truncate">
                        {saved.product.title}
                      </p>
                      <p className="text-[11px] text-muted-text tabular-nums">
                        {saved.size} · {formatMoney(saved.product.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => moveToBag(saved.id)}
                        className="min-h-[44px] lg:min-h-0 lg:h-7 px-3 text-xs lg:text-[11px]"
                      >
                        Move
                      </Button>
                      <button
                        type="button"
                        onClick={() => removeSavedItem(saved.id)}
                        aria-label={`Delete saved item ${saved.product.title}`}
                        className="min-w-[44px] min-h-[44px] lg:min-w-[32px] lg:min-h-[32px] flex items-center justify-center text-muted-text hover:text-error cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-4 sm:p-6 bg-surface border-t border-line space-y-3.5">
            <div className="space-y-1.5 text-xs sm:text-sm tabular-nums">
              <div className="flex justify-between text-muted-text">
                <span>Subtotal</span>
                <span className="font-medium text-ink">{formatMoney(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-forest">
                  <span>Discount</span>
                  <span>-{formatMoney(discount)}</span>
                </div>
              )}
              {giftWrapFee > 0 && (
                <div className="flex justify-between text-muted-text">
                  <span>Linen Gift Wrap</span>
                  <span className="font-medium text-ink">{formatMoney(giftWrapFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-text">
                <span>Estimated Shipping</span>
                <span className="font-medium text-ink">
                  {shippingFee === 0 ? 'Free' : formatMoney(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-muted-text">
                <span>Estimated Tax (8%)</span>
                <span className="font-medium text-ink">{formatMoney(estimatedTax)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-ink pt-2 border-t border-line">
                <span>Estimated Total</span>
                <span className="text-forest">{formatMoney(total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                asChild
                variant="secondary"
                onClick={() => setMiniCartOpen(false)}
              >
                <Link to="/cart">View Bag</Link>
              </Button>
              <Button
                asChild
                onClick={() => setMiniCartOpen(false)}
              >
                <Link to="/checkout">
                  <span>Checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted-text">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3 text-forest" />
                Encrypted
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <RotateCcw className="h-3 w-3 text-forest" />
                30-day returns
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-forest" />
                Buyer protected
              </span>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
