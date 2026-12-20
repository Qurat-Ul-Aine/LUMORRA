import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Mail, Package, RotateCcw, Search, ShieldCheck, Truck } from 'lucide-react';
import { getMyOrders, lookupGuestOrder } from '@/src/api/ordersApi';
import { useStoreSync } from '@/src/api/sharedStore';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { FashionImage } from '@/src/components/FashionImage';
import { InlineError } from '@/src/components/InlineError';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Chip } from '@/src/components/ui/chip';
import { Input } from '@/src/components/ui/input';
import { useAuth } from '@/src/context/AuthContext';
import { useLocale } from '@/src/context/LocaleContext';
import { cn } from '@/src/lib/utils';
import { Order, OrderTimelineStatus } from '@/src/types';

const TIMELINE_STEPS: { status: OrderTimelineStatus; label: string; desc: string }[] = [
  { status: 'placed', label: 'Placed', desc: 'Order received' },
  { status: 'confirmed', label: 'Confirmed', desc: 'Payment verified' },
  { status: 'packed', label: 'Packed', desc: 'Quality checked & wrapped' },
  { status: 'shipped', label: 'Shipped', desc: 'In transit with courier' },
  { status: 'out-for-delivery', label: 'Out for delivery', desc: 'Arriving today' },
  { status: 'delivered', label: 'Delivered', desc: 'Delivered to door' },
];

export function OrderTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { formatMoney } = useLocale();

  const initialId = searchParams.get('id') || 'LUM-2026-8412';
  const initialEmail = searchParams.get('email') || user?.email || 'claire.bennett@example.com';

  const [queryId, setQueryId] = useState(initialId);
  const [queryEmail, setQueryEmail] = useState(initialEmail);
  const [order, setOrder] = useState<Order | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const syncTick = useStoreSync(['orders']);

  useEffect(() => {
    getMyOrders().then(setRecentOrders).catch(() => {});
  }, [syncTick]);

  const lookupOrder = useCallback(async (idVal: string, emailVal: string) => {
    if (!idVal.trim() || !emailVal.trim()) {
      setOrder(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setSearchedOnce(true);
    try {
      const found = await lookupGuestOrder(idVal, emailVal);
      setOrder(found);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach tracking service. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    lookupOrder(initialId, initialEmail);
  }, [initialId, initialEmail, lookupOrder, syncTick]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryId.trim() || !queryEmail.trim()) return;
    setSearchParams({ id: queryId.trim(), email: queryEmail.trim() });
    lookupOrder(queryId, queryEmail);
  };

  const currentStepIndex = order
    ? TIMELINE_STEPS.findIndex((s) => s.status === order.status)
    : -1;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      <SeoHead
        title="Track Order"
        description="Look up your parcel status using your Order ID and email address."
        canonicalPath="/track-order"
      />
      <Breadcrumbs items={[{ label: 'Track Order' }]} />

      <div className="space-y-2">
        <h1 className="type-h1 text-ink">Order Tracking</h1>
        <p className="type-small text-muted-text prose-measure">
          Enter your order number and the email used at checkout to see live courier scans.
        </p>
      </div>

      <form onSubmit={handleSearch} className="grid sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5 relative">
          <Search className="h-4 w-4 text-muted-text absolute start-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
          <Input
            aria-label="Order number"
            value={queryId}
            onChange={(e) => setQueryId(e.target.value)}
            placeholder="Order number (e.g. LUM-2026-8412)"
            className="ps-10 rounded-full"
            required
          />
        </div>
        <div className="sm:col-span-5 relative">
          <Mail className="h-4 w-4 text-muted-text absolute start-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
          <Input
            type="email"
            aria-label="Order email address"
            value={queryEmail}
            onChange={(e) => setQueryEmail(e.target.value)}
            placeholder="Email address on order"
            className="ps-10 rounded-full"
            required
          />
        </div>
        <Button type="submit" className="sm:col-span-2 min-h-[44px]">
          Track
        </Button>
      </form>

      {recentOrders.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-text">
          <span>Sample / recent orders:</span>
          {recentOrders.slice(0, 3).map((ro) => (
            <Chip
              key={ro.id}
              selected={order?.id === ro.id}
              onClick={() => {
                const emailToUse = ro.email || 'claire.bennett@example.com';
                setQueryId(ro.id);
                setQueryEmail(emailToUse);
                setSearchParams({ id: ro.id, email: emailToUse });
              }}
              className="tabular-nums"
            >
              {ro.id}
            </Chip>
          ))}
        </div>
      )}

      {loading ? (
        <div className="rounded-[24px] border border-line bg-surface p-10 text-center text-sm text-muted-text shadow-card">
          Checking courier status...
        </div>
      ) : error ? (
        <InlineError message={error} onRetry={() => lookupOrder(queryId, queryEmail)} />
      ) : !order && searchedOnce ? (
        <div
          role="status"
          className="rounded-[24px] border border-line bg-surface p-10 text-center space-y-3 shadow-card"
        >
          <Package className="h-10 w-10 text-muted-text mx-auto" />
          <h2 className="type-h3 text-ink">We couldn&apos;t find that order</h2>
          <p className="type-small text-muted-text max-w-md mx-auto">
            Make sure both the Order ID (e.g. LUM-2026-8412) and the exact email address from checkout match your receipt.
          </p>
          <Button asChild variant="secondary" size="sm">
            <Link to="/contact">Contact Customer Care</Link>
          </Button>
        </div>
      ) : order ? (
        <div className="rounded-[24px] border border-line bg-surface p-5 sm:p-8 space-y-8 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-line">
            <div className="space-y-1">
              <p className="eyebrow">Order #{order.id}</p>
              <h2 className="type-h3 text-ink">
                {order.status === 'cancelled'
                  ? 'Order Cancelled'
                  : TIMELINE_STEPS[currentStepIndex]?.label || 'Processing'}
              </h2>
              <p className="text-xs text-muted-text break-words">
                Courier: <strong className="text-ink">{order.courier}</strong> · Tracking:{' '}
                <strong className="text-ink tabular-nums break-all sm:break-normal">{order.trackingNumber}</strong>
              </p>
            </div>

            <div className="text-start sm:text-end space-y-1">
              <p className="text-xs text-muted-text">Estimated Delivery</p>
              <p className="text-sm font-semibold text-forest flex items-center gap-1.5 sm:justify-end">
                <Truck className="h-4 w-4" />
                <span>{order.estimatedDelivery}</span>
              </p>
              <p className="text-xs text-muted-text tabular-nums">
                Total: {formatMoney(order.total)}
              </p>
            </div>
          </div>

          {order.status !== 'cancelled' && (
            <div className="py-2">
              <div className="grid grid-cols-1 md:grid-cols-6 gap-4 md:gap-2">
                {TIMELINE_STEPS.map((step, idx) => {
                  const completed = idx <= currentStepIndex;
                  const active = idx === currentStepIndex;
                  return (
                    <div
                      key={step.status}
                      className="flex md:flex-col items-start md:items-center md:text-center gap-3 md:gap-2 relative"
                    >
                      <div
                        className={cn(
                          'w-9 h-9 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors',
                          completed
                            ? 'bg-forest border-forest text-white'
                            : 'bg-surface border-line text-muted-text',
                          active && 'ring-4 ring-blush/50'
                        )}
                      >
                        {completed ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <span className="text-xs font-semibold tabular-nums">{idx + 1}</span>
                        )}
                      </div>
                      <div>
                        <p
                          className={cn(
                            'text-xs font-semibold',
                            completed ? 'text-ink' : 'text-muted-text'
                          )}
                        >
                          {step.label}
                        </p>
                        <p className="text-[11px] text-muted-text mt-0.5 leading-snug">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-6 border-t border-line space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-ink">Items in this Shipment</h3>
              {order.status !== 'cancelled' && (
                <Button asChild variant="secondary" size="sm">
                  <Link to={`/returns/new?orderId=${order.id}`}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Request Return</span>
                  </Link>
                </Button>
              )}
            </div>

            <div className="space-y-3">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-3 rounded-[14px] bg-cream border border-line"
                >
                  <div className="w-14 h-14 aspect-square rounded-[14px] overflow-hidden bg-surface-subtle shrink-0">
                    <FashionImage
                      src={item.product.images[0]?.url}
                      alt={item.product.title}
                      width={112}
                      height={112}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/product/${item.product.slug}`}
                      className="text-sm font-semibold text-ink hover:text-forest truncate block"
                    >
                      {item.product.title}
                    </Link>
                    <p className="text-xs text-muted-text">
                      Size {item.size}{item.color ? ` · ${item.color.name}` : ''} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-ink">
                    {formatMoney(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-text pt-2">
              <ShieldCheck className="h-4 w-4 text-forest" />
              <span>Every parcel is insured and eligible for 30-day returns.</span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
