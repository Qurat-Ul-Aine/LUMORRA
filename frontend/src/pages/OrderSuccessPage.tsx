import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Mail,
  Package,
  Printer,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { getOrderById } from '@/src/api/ordersApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { FashionImage } from '@/src/components/FashionImage';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { useAuth } from '@/src/context/AuthContext';
import { useLocale } from '@/src/context/LocaleContext';
import { Order } from '@/src/types';

export function OrderSuccessPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();
  const { formatMoney } = useLocale();
  const { user } = useAuth();

  const stateOrder = (location.state as { order?: Order } | null)?.order || null;
  const [order, setOrder] = useState<Order | null>(stateOrder);
  const [showEmailPreview, setShowEmailPreview] = useState(false);

  useEffect(() => {
    if (!order && orderId) {
      getOrderById(orderId).then(setOrder);
    }
  }, [order, orderId]);

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <SeoHead title="Order Confirmed" noindex />
        <CheckCircle2 className="h-12 w-12 text-forest mx-auto" />
        <h1 className="type-h2 text-ink">Order Placed</h1>
        <p className="type-small text-muted-text">Order Reference: {orderId}</p>
        <Button asChild>
          <Link to={`/track-order?id=${orderId}`}>Track Order</Link>
        </Button>
      </div>
    );
  }

  const formattedDate = new Date(order.createdAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const signupUrl = `/auth?tab=signup&email=${encodeURIComponent(
    order.email || ''
  )}&name=${encodeURIComponent(order.shippingAddress.fullName)}`;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <SeoHead title={`Order Confirmed #${order.id}`} noindex />
      <div className="no-print">
        <Breadcrumbs items={[{ label: 'Order Confirmation' }]} />
      </div>

      <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-10 space-y-8 shadow-card">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-forest text-white flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <p className="eyebrow">Order Confirmation</p>
          <h1 className="type-h1 text-ink">
            Thank you, {order.shippingAddress.fullName}
          </h1>
          <p className="type-small text-muted-text max-w-lg mx-auto">
            Order <strong className="text-ink tabular-nums">#{order.id}</strong> was placed on{' '}
            {formattedDate}. Confirmation sent to{' '}
            <strong className="text-ink">{order.email || 'your email'}</strong>.
          </p>
        </div>

        {/* Dispatch & Address Details */}
        <div className="grid sm:grid-cols-2 gap-4 text-sm rounded-[24px] bg-cream border border-line p-5">
          <div>
            <p className="eyebrow mb-1.5">
              {order.deliveryMethod === 'pickup' ? 'Pickup Studio' : 'Shipping To'}
            </p>
            <p className="font-semibold text-ink">{order.shippingAddress.fullName}</p>
            <p className="text-muted-text text-xs mt-0.5">{order.shippingAddress.fullAddress}</p>
            <p className="text-muted-text text-xs">
              {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
              {order.shippingAddress.postalCode}
            </p>
            <p className="text-muted-text text-xs">{order.shippingAddress.country}</p>
            {order.billingAddress && !order.billingSameAsShipping && (
              <p className="text-[11px] text-muted-text mt-2">
                Billing: {order.billingAddress.fullAddress}, {order.billingAddress.city}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <p className="eyebrow mb-1.5">Dispatch &amp; Payment</p>
            <p className="text-xs text-ink">
              Delivery: <strong>{order.courier}</strong> ({order.estimatedDelivery})
            </p>
            <p className="text-xs text-ink tabular-nums">
              Tracking ID: <strong>{order.trackingNumber}</strong>
            </p>
            <p className="text-xs text-ink capitalize">
              Payment: <strong>{order.paymentMethod.replace('-', ' ')}</strong>
            </p>
            {order.orderNote && (
              <p className="text-xs text-muted-text italic">
                Note: &ldquo;{order.orderNote}&rdquo;
              </p>
            )}
          </div>
        </div>

        {/* Itemized Receipt */}
        <div className="space-y-4">
          <h2 className="type-h3 text-ink">Itemized Receipt</h2>
          <div className="divide-y divide-line border border-line rounded-[24px] overflow-hidden">
            {order.items.map((item) => (
              <div key={item.id} className="p-4 flex items-center gap-4">
                <div className="w-16 h-20 rounded-[14px] overflow-hidden bg-surface-subtle shrink-0">
                  <FashionImage
                    src={item.product.images[0]?.url}
                    alt={item.product.title}
                    width={120}
                    height={150}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">
                    {item.product.title}
                  </p>
                  <p className="text-xs text-muted-text">
                    Size {item.size}{item.color ? ` · ${item.color.name}` : ''} · Qty {item.quantity} ×{' '}
                    {formatMoney(item.product.price)}
                  </p>
                  {item.giftNote && (
                    <p className="text-[11px] text-forest mt-0.5">
                      Gift note: {item.giftNote}
                    </p>
                  )}
                </div>
                <span className="text-sm font-semibold tabular-nums text-ink">
                  {formatMoney(item.product.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-[24px] bg-cream/60 border border-line p-4 space-y-2 text-sm tabular-nums">
            <div className="flex justify-between text-muted-text">
              <span>Subtotal</span>
              <span>{formatMoney(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-forest">
                <span>Promo {order.couponCode ? `(${order.couponCode})` : ''}</span>
                <span>-{formatMoney(order.discount)}</span>
              </div>
            )}
            {order.giftWrap && (order.giftWrapFee ?? 0) > 0 && (
              <div className="flex justify-between text-muted-text">
                <span>Linen Gift Wrap</span>
                <span>{formatMoney(order.giftWrapFee!)}</span>
              </div>
            )}
            <div className="flex justify-between text-muted-text">
              <span>Delivery</span>
              <span>{order.shippingFee === 0 ? 'Free' : formatMoney(order.shippingFee)}</span>
            </div>
            {(order.tax ?? 0) > 0 && (
              <div className="flex justify-between text-muted-text">
                <span>Estimated Tax</span>
                <span>{formatMoney(order.tax!)}</span>
              </div>
            )}
            {(order.giftCardApplied ?? 0) > 0 && (
              <div className="flex justify-between text-forest">
                <span>Gift Card Applied</span>
                <span>-{formatMoney(order.giftCardApplied!)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-ink pt-2 border-t border-line">
              <span>Total Paid</span>
              <span className="text-forest">{formatMoney(order.total)}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="no-print flex flex-col sm:flex-row gap-3">
          <Button asChild size="lg" className="flex-1">
            <Link to={`/track-order?id=${order.id}`}>
              <Package className="h-4 w-4" />
              <span>Track Order</span>
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg" className="flex-1">
            <Link to="/shop">Continue Shopping</Link>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            <span>Print Receipt</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={() => setShowEmailPreview((v) => !v)}
          >
            <Mail className="h-4 w-4" />
            <span>{showEmailPreview ? 'Hide Email' : 'Email Preview'}</span>
          </Button>
        </div>

        {/* Guest Account Conversion Card */}
        {!user && (
          <div className="no-print rounded-[24px] border border-line bg-blush-soft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <UserPlus className="h-5 w-5 text-forest shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-ink">
                  Save your details for faster checkout next time
                </p>
                <p className="text-xs text-muted-text mt-0.5">
                  Create a Lumora account using {order.email || 'your email'} to track this parcel and manage 30-day returns in one place.
                </p>
              </div>
            </div>
            <Button asChild className="shrink-0">
              <Link to={signupUrl}>Create account</Link>
            </Button>
          </div>
        )}

        {/* Confirmation Email Preview */}
        {showEmailPreview && (
          <div className="no-print rounded-[24px] border border-line bg-cream p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-2.5 text-xs">
              <div>
                <p className="text-muted-text">
                  <strong className="text-ink">From:</strong> Lumora Studio &lt;orders@lumora.studio&gt;
                </p>
                <p className="text-muted-text">
                  <strong className="text-ink">To:</strong> {order.email || order.shippingAddress.fullName}
                </p>
                <p className="text-muted-text">
                  <strong className="text-ink">Subject:</strong> Order #{order.id} confirmed — thank you for shopping with Lumora
                </p>
              </div>
            </div>
            <div className="bg-surface rounded-[14px] border border-line p-5 space-y-3 text-xs text-ink leading-relaxed">
              <p className="font-display text-xl text-forest">L U M O R A</p>
              <p>Hi {order.shippingAddress.fullName.split(' ')[0]},</p>
              <p>
                We have received your order <strong>#{order.id}</strong> and alerted our partner studios to prepare your parcel.
                Your estimated delivery window is <strong>{order.estimatedDelivery}</strong> via {order.courier}.
              </p>
              <ul className="space-y-1 border-y border-line py-2.5">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between">
                    <span>
                      {item.quantity} × {item.product.title} ({item.size}{item.color ? `, ${item.color.name}` : ''})
                    </span>
                    <span className="font-semibold">{formatMoney(item.product.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <p className="flex justify-between font-bold text-sm">
                <span>Total Paid</span>
                <span>{formatMoney(order.total)}</span>
              </p>
              <p className="text-muted-text">
                Tracking link: <strong>{order.trackingNumber}</strong> · Questions? Reply to this email within 30 days for free exchanges or returns.
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-xs text-muted-text">
          <ShieldCheck className="h-4 w-4 text-forest" />
          <span>Covered by our 30-day return guarantee.</span>
        </div>
      </div>
    </div>
  );
}
