import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Gift,
  Lock,
  MessageSquarePlus,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { EmptyState } from '@/src/components/EmptyState';
import { FashionImage } from '@/src/components/FashionImage';
import { ProductCard } from '@/src/components/ProductCard';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { SectionHeader } from '@/src/components/ui/section-header';
import { Textarea } from '@/src/components/ui/textarea';
import {
  FREE_SHIPPING_THRESHOLD,
  GIFT_WRAP_FEE,
  useCart,
} from '@/src/context/CartContext';
import { useLocale } from '@/src/context/LocaleContext';
import { PRODUCTS } from '@/src/data/products';

export function CartPage() {
  const { formatMoney } = useLocale();
  const {
    items,
    savedForLater,
    subtotal,
    discount,
    shippingFee,
    giftWrap,
    giftWrapFee,
    estimatedTax,
    orderNote,
    total,
    couponCode,
    catalogAlerts,
    syncCartWithCatalog,
    updateQuantity,
    updateGiftNote,
    removeItem,
    saveForLater,
    moveToBag,
    removeSavedItem,
    toggleGiftWrap,
    setOrderNote,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [openGiftNoteIds, setOpenGiftNoteIds] = useState<Record<string, boolean>>({});

  const crossSellProducts = useMemo(() => {
    const bagIds = new Set(items.map((i) => i.product.id));
    const bagCategories = new Set(items.map((i) => i.product.category));
    return PRODUCTS.filter(
      (p) =>
        !bagIds.has(p.id) &&
        p.stock > 0 &&
        (!bagCategories.has(p.category) || p.category === 'accessories' || p.category === 'beauty')
    ).slice(0, 4);
  }, [items]);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) {
      setPromoError('Enter a promo code to apply it.');
      return;
    }
    const res = applyCoupon(promoInput);
    if (res.ok) {
      setPromoError(null);
      toast.success(res.message);
      setPromoInput('');
    } else {
      setPromoError(res.message);
      toast.error(res.message);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-12">
        <SeoHead title="Shopping Bag" canonicalPath="/cart" noindex />
        <Breadcrumbs items={[{ label: 'Shopping Bag' }]} />
        <EmptyState
          icon={ShoppingBag}
          title="Your shopping bag is empty"
          description="Browse linen wardrobe staples, vegetable-tanned leather handbags, and studio homeware."
          actionLabel="Browse collection"
          actionTo="/shop"
        />

        {savedForLater.length > 0 && (
          <section className="space-y-4">
            <h2 className="type-h3 text-ink">
              Saved for Later ({savedForLater.length})
            </h2>
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {savedForLater.map((saved) => (
                <div
                  key={saved.id}
                  className="rounded-[24px] border border-line bg-surface p-4 flex flex-col justify-between gap-3 shadow-card"
                >
                  <div className="flex gap-3">
                    <Link
                      to={`/product/${saved.product.slug}`}
                      className="w-20 aspect-[4/5] rounded-[14px] overflow-hidden bg-surface-subtle shrink-0"
                    >
                      <FashionImage
                        src={saved.product.images[0]?.url}
                        alt={saved.product.title}
                        width={160}
                        height={200}
                      />
                    </Link>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-text">{saved.product.brand}</p>
                      <Link
                        to={`/product/${saved.product.slug}`}
                        className="text-sm font-semibold text-ink hover:text-forest line-clamp-2"
                      >
                        {saved.product.title}
                      </Link>
                      <p className="text-xs text-muted-text mt-1">
                        {saved.size}{saved.color ? ` · ${saved.color.name}` : ''}
                      </p>
                      <p className="text-sm font-semibold text-forest mt-1 tabular-nums">
                        {formatMoney(saved.product.price)}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => moveToBag(saved.id)}
                      className="flex-1"
                    >
                      Move to bag
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => removeSavedItem(saved.id)}
                      className="text-muted-text hover:text-error"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - (subtotal - discount));
  const shippingProgress = Math.min(
    100,
    Math.round(((subtotal - discount) / FREE_SHIPPING_THRESHOLD) * 100)
  );

  return (
    <div className="container-lumora py-6 sm:py-10 space-y-12">
      <SeoHead title="Shopping Bag" canonicalPath="/cart" noindex />
      <div>
        <Breadcrumbs items={[{ label: 'Shopping Bag' }]} />

        <h1 className="type-h1 text-ink mb-2">Your Shopping Bag</h1>
        <p className="type-small text-muted-text mb-6 tabular-nums">
          {items.reduce((sum, i) => sum + i.quantity, 0)} items · 30-day tracked returns included
        </p>

        {catalogAlerts.length > 0 && (
          <div
            role="status"
            className="mb-6 rounded-[24px] bg-warning-soft border border-warning-border p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <AlertCircle className="h-4 w-4 text-warning shrink-0" />
              <span>
                Pricing or availability changed on {catalogAlerts.length}{' '}
                {catalogAlerts.length === 1 ? 'item' : 'items'} in your bag since you added them.
              </span>
            </div>
            <Button size="sm" onClick={syncCartWithCatalog}>
              Update bag
            </Button>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left column: Bag Items, Order Note, Saved for Later */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-[24px] border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
                <span className="font-medium text-ink">
                  {remainingForFreeShipping === 0
                    ? 'Complimentary tracked shipping unlocked.'
                    : `Add ${formatMoney(remainingForFreeShipping)} more for free shipping over ${formatMoney(FREE_SHIPPING_THRESHOLD)}.`}
                </span>
                <span className="font-semibold text-forest tabular-nums">
                  {shippingProgress}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                <div
                  className="h-full bg-forest transition-all duration-300 ease-lumora"
                  style={{ width: `${shippingProgress}%` }}
                />
              </div>
            </div>

            <div className="divide-y divide-line rounded-[24px] border border-line bg-surface overflow-hidden shadow-card">
              {items.map((item) => {
                const maxStock = item.product.stock || 99;
                const noteOpen = Boolean(openGiftNoteIds[item.id] || item.giftNote);
                return (
                  <div key={item.id} className="p-4 sm:p-6 space-y-3">
                    <div className="flex gap-4">
                      <Link
                        to={`/product/${item.product.slug}`}
                        className="w-24 sm:w-28 aspect-[4/5] rounded-[14px] overflow-hidden bg-surface-subtle shrink-0"
                      >
                        <FashionImage
                          src={item.product.images[0]?.url}
                          alt={item.product.title}
                          focalPoint={item.product.images[0]?.focalPoint}
                          width={240}
                          height={300}
                        />
                      </Link>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs text-muted-text font-medium">
                                {item.product.brand}
                              </p>
                              <Link
                                to={`/product/${item.product.slug}`}
                                className="text-sm sm:text-base font-semibold text-ink hover:text-forest line-clamp-2"
                              >
                                {item.product.title}
                              </Link>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label={`Remove ${item.product.title} from bag`}
                              className="min-w-[44px] min-h-[44px] lg:min-w-[40px] lg:min-h-[40px] -m-1.5 flex items-center justify-center text-muted-text hover:text-error cursor-pointer shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-text mt-1">
                            <span>Size: {item.size}</span>
                            <span aria-hidden="true">·</span>
                            {item.color && (
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-ink/15"
                                  style={item.color.hex ? { backgroundColor: item.color.hex } : undefined}
                                />
                                {item.color.name}
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatMoney(item.product.price)} each
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
                          <div className="flex items-center gap-3 flex-wrap">
                            <div className="flex items-center rounded-full border border-line bg-cream">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                aria-label={`Decrease quantity for ${item.product.title}`}
                                className="min-h-[44px] min-w-[44px] lg:min-h-[38px] lg:min-w-[38px] flex items-center justify-center hover:bg-surface-subtle rounded-s-full cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                disabled={item.quantity >= maxStock}
                                aria-label={`Increase quantity for ${item.product.title}`}
                                className="min-h-[44px] min-w-[44px] lg:min-h-[38px] lg:min-w-[38px] flex items-center justify-center hover:bg-surface-subtle rounded-e-full cursor-pointer disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => saveForLater(item.id)}
                              className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-0 px-1 text-xs font-medium text-muted-text hover:text-forest cursor-pointer"
                            >
                              <Bookmark className="h-3.5 w-3.5" />
                              <span>Save for later</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setOpenGiftNoteIds((prev) => ({
                                  ...prev,
                                  [item.id]: !noteOpen,
                                }))
                              }
                              className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-0 px-1 text-xs font-medium text-muted-text hover:text-forest cursor-pointer"
                            >
                              <MessageSquarePlus className="h-3.5 w-3.5" />
                              <span>{item.giftNote ? 'Edit gift note' : 'Add gift note'}</span>
                            </button>
                          </div>

                          <div className="text-end">
                            <span className="text-base font-semibold tabular-nums text-ink block">
                              {formatMoney(item.product.price * item.quantity)}
                            </span>
                            {item.quantity > 1 && (
                              <span className="text-[11px] text-muted-text tabular-nums">
                                {item.quantity} × {formatMoney(item.product.price)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {noteOpen && (
                      <div className="ps-0 sm:ps-32">
                        <label className="sr-only" htmlFor={`gift-note-${item.id}`}>
                          Gift note for {item.product.title}
                        </label>
                        <Input
                          id={`gift-note-${item.id}`}
                          value={item.giftNote || ''}
                          onChange={(e) => updateGiftNote(item.id, e.target.value)}
                          placeholder="Optional handwritten note for this piece (max 140 chars)"
                          maxLength={140}
                          className="text-xs bg-cream/70"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Order-level notes */}
            <div className="rounded-[24px] border border-line bg-surface p-5 space-y-2.5 shadow-card">
              <Textarea
                id="cart-order-note"
                label="Order or Delivery Instructions"
                rows={2}
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Gate access code, concierge instructions, or requested ribbon color..."
                maxLength={240}
              />
            </div>

            {/* Saved for later items */}
            {savedForLater.length > 0 && (
              <section className="space-y-4 pt-2">
                <h2 className="type-h3 text-ink">
                  Saved for Later ({savedForLater.length})
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  {savedForLater.map((saved) => (
                    <div
                      key={saved.id}
                      className="rounded-[24px] border border-line bg-surface p-4 flex gap-3.5 items-center shadow-card"
                    >
                      <Link
                        to={`/product/${saved.product.slug}`}
                        className="w-16 aspect-[4/5] rounded-[14px] overflow-hidden bg-surface-subtle shrink-0"
                      >
                        <FashionImage
                          src={saved.product.images[0]?.url}
                          alt={saved.product.title}
                          width={120}
                          height={150}
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link
                          to={`/product/${saved.product.slug}`}
                          className="text-sm font-semibold text-ink hover:text-forest truncate block"
                        >
                          {saved.product.title}
                        </Link>
                        <p className="text-xs text-muted-text">
                          {saved.size}{saved.color ? ` · ${saved.color.name}` : ''}
                        </p>
                        <p className="text-sm font-semibold text-forest mt-0.5 tabular-nums">
                          {formatMoney(saved.product.price)}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => moveToBag(saved.id)}
                          className="text-xs min-h-[44px] lg:min-h-0 lg:h-8"
                        >
                          Move to bag
                        </Button>
                        <button
                          type="button"
                          onClick={() => removeSavedItem(saved.id)}
                          className="min-h-[44px] lg:min-h-0 px-2 text-xs lg:text-[11px] text-muted-text hover:text-error cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right column: Sticky Order Summary */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <div className="rounded-[24px] border border-line bg-surface p-5 sm:p-6 space-y-5 shadow-card">
              <h2 className="type-h3 text-ink">Order Summary</h2>

              {/* Gift wrap upsell */}
              <label className="flex items-start gap-3 p-3.5 min-h-[44px] rounded-[14px] border border-line bg-cream/65 cursor-pointer hover:border-forest transition-colors">
                <input
                  type="checkbox"
                  checked={giftWrap}
                  onChange={(e) => toggleGiftWrap(e.target.checked)}
                  className="mt-0.5 h-5 w-5 rounded accent-[var(--token-forest)] cursor-pointer shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink inline-flex items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5 text-forest" />
                      Add a gift wrap for {formatMoney(GIFT_WRAP_FEE)}
                    </span>
                    <span className="text-xs font-semibold text-forest tabular-nums">
                      +{formatMoney(GIFT_WRAP_FEE)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-text mt-0.5">
                    Includes reusable cotton dust bag, dried botanical tag, and printed card.
                  </p>
                </div>
              </label>

              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <div className="flex gap-2">
                  <div className="flex-1 min-w-0">
                    <Input
                      aria-label="Promo code"
                      placeholder="Promo code (e.g. WELCOME10)"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value);
                        if (promoError) setPromoError(null);
                      }}
                      error={promoError || undefined}
                    />
                  </div>
                  <Button type="submit" variant="secondary" className="shrink-0 h-11 lg:h-10">
                    Apply
                  </Button>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-text">
                  <Tag className="h-3.5 w-3.5 text-forest shrink-0" />
                  <span>Try: WELCOME10 (10% off) · FREESHIP · SPRING40 (20% off)</span>
                </div>
                {couponCode && (
                  <div className="flex items-center justify-between text-xs text-forest bg-surface-subtle px-3 py-1.5 rounded-full">
                    <span>
                      Active: <strong>{couponCode}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="min-h-[44px] lg:min-h-0 px-2 underline hover:text-ink cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </form>

              <div className="space-y-2.5 pt-3 border-t border-line text-sm tabular-nums">
                <div className="flex justify-between text-muted-text">
                  <span>Subtotal</span>
                  <span className="font-medium text-ink">{formatMoney(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-forest">
                    <span>Discount ({couponCode})</span>
                    <span className="font-medium">-{formatMoney(discount)}</span>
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
                <div className="flex justify-between text-base font-bold text-ink pt-3 border-t border-line">
                  <span>Estimated Total</span>
                  <span className="text-forest">{formatMoney(total)}</span>
                </div>
              </div>

              <Button asChild size="lg" className="w-full">
                <Link to="/checkout">
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line text-center text-[11px] leading-tight text-muted-text">
                <div className="flex flex-col items-center gap-1">
                  <Lock className="h-4 w-4 text-forest" />
                  <span>Encrypted payment</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <RotateCcw className="h-4 w-4 text-forest" />
                  <span>30-day returns</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <ShieldCheck className="h-4 w-4 text-forest" />
                  <span>Verified studios</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cross-sell products */}
      {crossSellProducts.length > 0 && (
        <section className="space-y-5 pt-4 border-t border-line">
          <SectionHeader
            eyebrow="Complete Your Parcel"
            title="Often Paired Together"
            actionLabel="Browse all"
            actionTo="/shop"
          />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
            {crossSellProducts.map((product) => (
              <ProductCard key={product.id} product={product} showCompare />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
