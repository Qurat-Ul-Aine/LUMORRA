import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Bell,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  Gift,
  Heart,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Share2,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  changeAccountPassword,
  deleteAddress,
  deletePaymentMethod,
  getNotifications,
  getSavedAddresses,
  getSavedPaymentMethods,
  markAllNotificationsRead,
  saveAddress,
  savePaymentMethod,
  setDefaultAddress,
  setDefaultPaymentMethod,
} from '@/src/api/authApi';
import {
  cancelOrder,
  getMyOrders,
  getReturnRequests,
  isOrderCancelable,
} from '@/src/api/ordersApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { EmptyState } from '@/src/components/EmptyState';
import { FashionImage } from '@/src/components/FashionImage';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Chip } from '@/src/components/ui/chip';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectField,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { STORE_CONFIG } from '@/src/config/store';
import { useAuth } from '@/src/context/AuthContext';
import { useCart } from '@/src/context/CartContext';
import { CurrencyCode, LOCALE_OPTIONS, useLocale } from '@/src/context/LocaleContext';
import { useWishlist } from '@/src/context/WishlistContext';
import { getLiveStorefrontProducts, useStoreSync } from '@/src/api/sharedStore';
import { GLOBAL_COUNTRIES } from '@/src/i18n/translations';
import { cn } from '@/src/lib/utils';
import {
  Order,
  OrderTimelineStatus,
  Product,
  ReturnRequest,
  SavedPaymentMethod,
  ShippingAddress,
  UserNotification,
} from '@/src/types';
import { evaluatePasswordStrength } from './AuthPage';

const ORDER_TIMELINE: { status: OrderTimelineStatus; label: string }[] = [
  { status: 'placed', label: 'Placed' },
  { status: 'confirmed', label: 'Confirmed' },
  { status: 'packed', label: 'Packed' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'out-for-delivery', label: 'Out for Delivery' },
  { status: 'delivered', label: 'Delivered' },
];

const CATEGORY_LABELS: Record<string, string> = {
  women: 'Women',
  men: 'Men',
  'home-living': 'Home & Living',
  beauty: 'Beauty',
  accessories: 'Accessories',
};

function statusChipClasses(status: OrderTimelineStatus): string {
  switch (status) {
    case 'delivered':
      return 'bg-success-soft text-success border border-success-border';
    case 'cancelled':
      return 'bg-error-soft text-error border border-error-border';
    case 'out-for-delivery':
    case 'shipped':
      return 'bg-blush-soft text-ink border border-blush';
    default:
      return 'bg-cream text-forest border border-line';
  }
}

export function AccountPage() {
  const { user, updateUser, removeAccount, logout } = useAuth();
  const { wishlistIds, hasAlert, toggleAlert, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { currency, setCurrency, formatMoney } = useLocale();
  const { orderId: routeOrderId } = useParams<{ orderId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialTab = routeOrderId
    ? 'orders'
    : searchParams.get('tab') || 'dashboard';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<'all' | 'active' | 'delivered' | 'cancelled'>('all');
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [addresses, setAddresses] = useState<ShippingAddress[]>([]);
  const [payments, setPayments] = useState<SavedPaymentMethod[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Profile fields
  const [profileName, setProfileName] = useState(user?.name || 'Claire Bennett');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '+1 (415) 555-0194');
  const [profileEmail, setProfileEmail] = useState(user?.email || 'claire.bennett@example.com');
  const [profileBirthday, setProfileBirthday] = useState(user?.birthday || '1994-05-14');
  const [languagePref, setLanguagePref] = useState<'en' | 'fr' | 'es'>(user?.language || 'en');
  const [notifPrefs, setNotifPrefs] = useState(
    user?.notificationPrefs || {
      orderUpdates: true,
      restockAndPriceDrops: true,
      seasonalEdits: false,
    }
  );

  // Password change fields
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPwFields, setShowPwFields] = useState(false);

  // Address form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrCountry, setAddrCountry] = useState('United States');
  const [addrState, setAddrState] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrStreet, setAddrStreet] = useState('');

  // Card form
  const [showCardForm, setShowCardForm] = useState(false);
  const [cardBrand, setCardBrand] = useState<SavedPaymentMethod['brand']>('Visa');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');

  // Account deletion dialog
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const syncTick = useStoreSync(['orders', 'returns', 'products']);

  useEffect(() => {
    getMyOrders().then((list) => {
      setOrders(list);
      if (routeOrderId) {
        const match = list.find((o) => o.id === routeOrderId) || null;
        setSelectedOrder(match);
      }
    });
    getReturnRequests().then(setReturns);
    getSavedAddresses().then(setAddresses);
    getSavedPaymentMethods().then(setPayments);
    getNotifications().then(setNotifications);
  }, [routeOrderId, syncTick]);

  const wishlistProducts = useMemo(
    () => getLiveStorefrontProducts().filter((p) => wishlistIds.includes(p.id)),
    [wishlistIds, syncTick]
  );

  const groupedWishlist = useMemo(() => {
    const groups: Record<string, Product[]> = {};
    for (const p of wishlistProducts) {
      const label = CATEGORY_LABELS[p.category] || 'Other';
      if (!groups[label]) groups[label] = [];
      groups[label].push(p);
    }
    return groups;
  }, [wishlistProducts]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    if (orderFilter === 'delivered') return orders.filter((o) => o.status === 'delivered');
    if (orderFilter === 'cancelled') return orders.filter((o) => o.status === 'cancelled');
    return orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  }, [orders, orderFilter]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const loyaltyPoints = user?.loyaltyPoints ?? 566;
  const tiers = STORE_CONFIG.loyalty.tiers;
  const currentTier =
    loyaltyPoints >= tiers[2].minPoints
      ? tiers[2]
      : loyaltyPoints >= tiers[1].minPoints
        ? tiers[1]
        : tiers[0];
  const nextTier =
    currentTier.id === 'bronze' ? tiers[1] : currentTier.id === 'silver' ? tiers[2] : null;
  const tierProgress = nextTier
    ? Math.min(100, Math.round((loyaltyPoints / nextTier.minPoints) * 100))
    : 100;

  const pwStrength = useMemo(() => evaluatePasswordStrength(newPw), [newPw]);

  const handleTabChange = (next: string) => {
    setActiveTab(next);
    if (!routeOrderId) {
      setSearchParams(next === 'dashboard' ? {} : { tab: next });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user) {
      await updateUser({
        ...user,
        name: profileName.trim(),
        phone: profilePhone.trim(),
        email: profileEmail.trim(),
        birthday: profileBirthday,
        language: languagePref,
        currency,
        notificationPrefs: notifPrefs,
      });
    }
    toast.success('Account details and preferences saved.');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw !== confirmPw) {
      toast.error('New password and confirmation do not match.');
      return;
    }
    try {
      await changeAccountPassword({ currentPassword: currentPw, newPassword: newPw });
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      toast.success('Password updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  const handleBuyAgain = (ord: Order) => {
    ord.items.forEach((item, idx) => {
      addToCart(item.product, item.size, item.color, item.quantity, {
        openDrawer: idx === ord.items.length - 1,
      });
    });
    setSelectedOrder(null);
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancelling(true);
    try {
      const updated = await cancelOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setSelectedOrder(updated);
      setConfirmCancelOrderId(null);
      toast.success(`Order #${orderId} cancelled. Refund initiated to original payment.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel this order.');
    } finally {
      setCancelling(false);
    }
  };

  const handleShareWishlist = async () => {
    const ids = wishlistProducts.map((p) => p.id).join(',');
    const url = `${window.location.origin}/account?tab=wishlist&shared=${encodeURIComponent(ids)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Shareable wishlist link copied to clipboard.');
    } catch {
      toast.info(`Share link ready: ${url}`);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrCity.trim() || !addrStreet.trim()) return;
    const next = await saveAddress({
      label: addrLabel,
      fullName: profileName,
      phone: profilePhone,
      country: addrCountry,
      state: addrState.trim(),
      city: addrCity.trim(),
      postalCode: addrPostal.trim(),
      fullAddress: addrStreet.trim(),
      isDefault: addresses.length === 0,
    });
    setAddresses(next);
    setShowAddrForm(false);
    setAddrCity('');
    setAddrState('');
    setAddrPostal('');
    setAddrStreet('');
    toast.success('Shipping address saved.');
  };

  const handleSetDefaultAddress = async (id: string) => {
    const next = await setDefaultAddress(id);
    setAddresses(next);
    toast.success('Default address updated.');
  };

  const handleDeleteAddress = async (id: string) => {
    const next = await deleteAddress(id);
    setAddresses(next);
    toast.info('Address removed.');
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 4 || !cardExpiry.trim()) return;
    const next = await savePaymentMethod({
      brand: cardBrand,
      last4: digits.slice(-4),
      expiry: cardExpiry.trim(),
      holderName: profileName,
      isDefault: payments.length === 0,
    });
    setPayments(next);
    setShowCardForm(false);
    setCardNumber('');
    setCardExpiry('');
    toast.success('Payment method saved.');
  };

  const handleSetDefaultCard = async (id: string) => {
    const next = await setDefaultPaymentMethod(id);
    setPayments(next);
    toast.success('Default payment card updated.');
  };

  const handleDeleteCard = async (id: string) => {
    const next = await deletePaymentMethod(id);
    setPayments(next);
    toast.info('Payment method removed.');
  };

  const handleMarkAllRead = async () => {
    const next = await markAllNotificationsRead();
    setNotifications(next);
    toast.success('All notifications marked as read.');
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    try {
      await removeAccount();
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Account deletion is not available yet.');
    } finally {
      setDeleteModalOpen(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out');
    navigate('/auth');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      <SeoHead title="My Account" canonicalPath="/account" noindex />
      <div className="no-print">
        <Breadcrumbs items={[{ label: 'Account' }]} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-line">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            {user ? `Hello, ${user.name}` : 'My Account'}
          </h1>
          <p className="text-sm text-muted-text mt-1">
            {user
              ? `${user.email} · ${currentTier.name} Circle Member`
              : 'Orders, loyalty points, saved items, addresses, and payment cards.'}
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          {!user ? (
            <Button asChild className="min-h-[44px]">
              <Link to="/auth">Sign In / Register</Link>
            </Button>
          ) : (
            <Button variant="outline" onClick={handleLogout} className="min-h-[44px]">
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </Button>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="no-print w-full justify-start overflow-x-auto no-scrollbar">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="orders">Orders ({orders.length})</TabsTrigger>
          <TabsTrigger value="wishlist">Wishlist ({wishlistProducts.length})</TabsTrigger>
          <TabsTrigger value="addresses">Addresses ({addresses.length})</TabsTrigger>
          <TabsTrigger value="payments">Payments ({payments.length})</TabsTrigger>
          <TabsTrigger value="returns">Returns ({returns.length})</TabsTrigger>
          <TabsTrigger value="notifications">
            Alerts {unreadCount > 0 ? `(${unreadCount})` : ''}
          </TabsTrigger>
          <TabsTrigger value="profile">Profile &amp; Settings</TabsTrigger>
        </TabsList>

        {/* DASHBOARD OVERVIEW */}
        <TabsContent value="dashboard" className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              { label: 'Total Orders', value: orders.length, icon: Package, tab: 'orders' },
              { label: 'Saved Items', value: wishlistProducts.length, icon: Heart, tab: 'wishlist' },
              { label: 'Circle Points', value: loyaltyPoints, icon: Award, to: '/loyalty' },
              { label: 'Unread Alerts', value: unreadCount, icon: Bell, tab: 'notifications' },
            ].map((stat) => {
              const Icon = stat.icon;
              if (stat.to) {
                return (
                  <Link
                    key={stat.label}
                    to={stat.to}
                    className="rounded-[24px] border border-line bg-surface p-4 sm:p-5 text-start hover:border-forest transition-colors block shadow-card"
                  >
                    <div className="w-10 h-10 rounded-full bg-cream text-forest flex items-center justify-center mb-3">
                      <Icon className="h-4 w-4" />
                    </div>
                    <p className="text-2xl font-bold tabular-nums text-ink">{stat.value}</p>
                    <p className="text-xs text-muted-text mt-0.5">{stat.label} →</p>
                  </Link>
                );
              }
              return (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => handleTabChange(stat.tab!)}
                  className="rounded-[24px] border border-line bg-surface p-4 sm:p-5 text-start hover:border-forest transition-colors cursor-pointer shadow-card"
                >
                  <div className="w-10 h-10 rounded-full bg-cream text-forest flex items-center justify-center mb-3">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-2xl font-bold tabular-nums text-ink">{stat.value}</p>
                  <p className="text-xs text-muted-text mt-0.5">{stat.label}</p>
                </button>
              );
            })}
          </div>

          {/* Loyalty Tier Progress Card */}
          <div className="rounded-[24px] border border-line bg-forest text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-card">
            <div className="space-y-2 flex-1">
              <p className="eyebrow text-blush">
                {currentTier.name} Tier · {loyaltyPoints} Points
              </p>
              <h2 className="font-display text-2xl font-medium text-white">
                {nextTier
                  ? `${nextTier.minPoints - loyaltyPoints} points until ${nextTier.name} status`
                  : 'Gold Tier benefits unlocked'}
              </h2>
              <div className="max-w-md h-2 rounded-full bg-white/20 overflow-hidden">
                <div className="h-full bg-blush" style={{ width: `${tierProgress}%` }} />
              </div>
              <p className="text-xs text-white/80">{currentTier.perk}</p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Button asChild variant="blush">
                <Link to="/loyalty">View Loyalty &amp; Redeem</Link>
              </Button>
              <Button asChild variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white">
                <Link to="/referrals">Give {formatMoney(10)}, Get {formatMoney(10)}</Link>
              </Button>
            </div>
          </div>

          {/* Recent Order & Quick Links */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              {orders[0] ? (
                <div className="rounded-[24px] border border-line bg-surface p-4 sm:p-6 space-y-4 shadow-card">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-forest flex items-center gap-1.5">
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      Recent Order
                    </p>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize',
                        statusChipClasses(orders[0].status)
                      )}
                    >
                      {orders[0].status.replace(/-/g, ' ')}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-base font-semibold text-ink tabular-nums">
                        #{orders[0].id} · {formatMoney(orders[0].total)}
                      </p>
                      <p className="text-xs text-muted-text mt-0.5">
                        {orders[0].estimatedDelivery} via {orders[0].courier}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedOrder(orders[0])}
                        className="min-h-[44px] lg:min-h-[40px]"
                      >
                        Order Details
                      </Button>
                      <Button asChild size="sm" className="min-h-[44px] lg:min-h-[40px]">
                        <Link to={`/track-order?id=${orders[0].id}`}>Track Parcel</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={Package}
                  title="No orders placed yet"
                  description="Your recent parcels, tracking numbers, and return options will show here once you place an order."
                  actionLabel="Browse collection"
                  actionTo="/shop"
                />
              )}

              {wishlistProducts.length > 0 && (
                <div className="rounded-[24px] border border-line bg-surface p-4 sm:p-6 space-y-3 shadow-card">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-ink">Saved Pieces</h3>
                    <button
                      type="button"
                      onClick={() => handleTabChange('wishlist')}
                      className="min-h-[44px] lg:min-h-0 px-1 inline-flex items-center text-xs font-semibold text-forest hover:underline cursor-pointer"
                    >
                      View all ({wishlistProducts.length})
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {wishlistProducts.slice(0, 3).map((p) => (
                      <Link
                        key={p.id}
                        to={`/product/${p.slug}`}
                        className="group flex items-center gap-2.5 p-2 rounded-[14px] border border-line hover:border-forest"
                      >
                        <div className="w-12 h-14 rounded-[14px] overflow-hidden bg-surface-subtle shrink-0">
                          <FashionImage src={p.images[0]?.url} alt={p.title} width={96} height={112} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-ink truncate group-hover:text-forest">
                            {p.title}
                          </p>
                          <p className="text-[11px] text-muted-text tabular-nums">{formatMoney(p.price)}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-5 rounded-[24px] border border-line bg-surface p-4 sm:p-6 space-y-3 shadow-card">
              <h3 className="text-sm font-semibold text-ink">Quick Links</h3>
              <div className="grid grid-cols-1 divide-y divide-line">
                {[
                  { label: 'Track a Parcel', to: '/track-order', icon: Package },
                  { label: 'Start Return or Exchange', to: '/returns/new', icon: RotateCcw },
                  { label: 'Lumora Circle Loyalty', to: '/loyalty', icon: Award },
                  { label: 'Give $10, Get $10 Referral', to: '/referrals', icon: Gift },
                  { label: 'Help Center & Support', to: '/help', icon: HelpCircle },
                ].map((ql) => {
                  const Icon = ql.icon;
                  return (
                    <Link
                      key={ql.to}
                      to={ql.to}
                      className="min-h-[44px] py-3 flex items-center justify-between text-xs font-medium text-ink hover:text-forest"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-forest" />
                        {ql.label}
                      </span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ORDERS */}
        <TabsContent value="orders" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `All (${orders.length})` },
                {
                  id: 'active',
                  label: `Active (${orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length})`,
                },
                {
                  id: 'delivered',
                  label: `Delivered (${orders.filter((o) => o.status === 'delivered').length})`,
                },
                {
                  id: 'cancelled',
                  label: `Cancelled (${orders.filter((o) => o.status === 'cancelled').length})`,
                },
              ] as const
            ).map((pill) => (
              <Chip
                key={pill.id}
                selected={orderFilter === pill.id}
                onClick={() => setOrderFilter(pill.id)}
              >
                {pill.label}
              </Chip>
            ))}
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No matching orders"
              description="Adjust the order status filter or browse new arrivals to place an order."
              actionLabel="Browse collection"
              actionTo="/shop"
            />
          ) : (
            filteredOrders.map((ord) => (
              <div
                key={ord.id}
                className="rounded-[24px] border border-line bg-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-card"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5 text-sm">
                    <span className="font-bold text-ink tabular-nums">#{ord.id}</span>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize',
                        statusChipClasses(ord.status)
                      )}
                    >
                      {ord.status.replace(/-/g, ' ')}
                    </span>
                    <span className="text-xs text-muted-text tabular-nums">
                      {new Date(ord.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-ink font-medium">
                    {ord.items.map((i) => `${i.product.title} (${i.quantity})`).join(', ')}
                  </p>
                  <p className="text-xs text-muted-text tabular-nums">
                    {ord.courier} · Tracking {ord.trackingNumber} · Total {formatMoney(ord.total)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedOrder(ord)}
                    className="min-h-[44px] lg:min-h-[38px]"
                  >
                    View Order
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleBuyAgain(ord)}
                    className="min-h-[44px] lg:min-h-[38px]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Buy again</span>
                  </Button>
                  {ord.status !== 'cancelled' && (
                    <Button asChild size="sm" variant="secondary" className="min-h-[44px] lg:min-h-[38px]">
                      <Link to={`/returns/new?orderId=${ord.id}`}>Return items</Link>
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        {/* WISHLIST */}
        <TabsContent value="wishlist" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-text">
              Saved pieces grouped by department with restock and price-drop alerts.
            </p>
            {wishlistProducts.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleShareWishlist}
                className="min-h-[44px] lg:min-h-[40px]"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share wishlist link</span>
              </Button>
            )}
          </div>

          {wishlistProducts.length === 0 ? (
            <EmptyState
              icon={Heart}
              title="Your Wishlist is Empty"
              description="Tap the heart icon on any piece to save it here."
              actionLabel="Browse Collection"
              actionTo="/shop"
            />
          ) : (
            <div className="space-y-8">
              {Object.entries(groupedWishlist).map(([groupName, groupItems]) => (
                <section key={groupName} className="space-y-3">
                  <h3 className="eyebrow">
                    {groupName} ({groupItems.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {groupItems.map((p) => {
                      const alerting = hasAlert(p.id);
                      return (
                        <div
                          key={p.id}
                          className="rounded-[24px] border border-line bg-surface p-4 flex flex-col justify-between gap-3 shadow-card"
                        >
                          <div className="flex gap-3.5">
                            <Link
                              to={`/product/${p.slug}`}
                              className="w-20 aspect-[4/5] rounded-[14px] overflow-hidden bg-surface-subtle shrink-0"
                            >
                              <FashionImage
                                src={p.images[0]?.url}
                                alt={p.title}
                                width={160}
                                height={200}
                              />
                            </Link>
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-[11px] text-muted-text">{p.brand}</p>
                              <Link
                                to={`/product/${p.slug}`}
                                className="text-sm font-semibold text-ink hover:text-forest line-clamp-2"
                              >
                                {p.title}
                              </Link>
                              <p className="text-sm font-semibold text-forest tabular-nums">
                                {formatMoney(p.price)}
                              </p>
                            </div>
                          </div>

                          <label className="flex items-center justify-between gap-2 min-h-[44px] text-xs text-muted-text bg-cream rounded-[14px] px-3 py-2 cursor-pointer">
                            <span>Restock &amp; price-drop alerts</span>
                            <input
                              type="checkbox"
                              checked={alerting}
                              onChange={() => toggleAlert(p.id, p.title)}
                              className="h-4 w-4 accent-[var(--token-forest)] cursor-pointer"
                            />
                          </label>

                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={p.stock === 0}
                              onClick={() =>
                                addToCart(p, p.sizes[0] || 'One Size', p.colors[0], 1)
                              }
                              className="flex-1 text-xs min-h-[44px] lg:min-h-0 lg:h-9"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>{p.stock === 0 ? 'Sold out' : 'Move to bag'}</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleWishlist(p.id, p.title)}
                              className="text-xs text-muted-text hover:text-error min-h-[44px] lg:min-h-0 lg:h-9"
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ADDRESSES */}
        <TabsContent value="addresses" className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <p className="text-sm text-muted-text">Saved international shipping addresses</p>
            <Button
              size="sm"
              onClick={() => setShowAddrForm((v) => !v)}
              className="min-h-[44px] lg:min-h-[40px]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Address</span>
            </Button>
          </div>

          {showAddrForm && (
            <form
              onSubmit={handleAddAddress}
              className="rounded-[24px] border border-line bg-surface p-5 space-y-4 shadow-card"
            >
              <div className="grid sm:grid-cols-3 gap-3">
                <Input
                  placeholder="Label (Home / Studio)"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                />
                <Select value={addrCountry} onValueChange={setAddrCountry}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GLOBAL_COUNTRIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  placeholder="City"
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  required
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Input
                  placeholder="State / Region"
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                />
                <Input
                  placeholder="Postal / ZIP Code"
                  value={addrPostal}
                  onChange={(e) => setAddrPostal(e.target.value)}
                  required
                />
              </div>
              <Input
                placeholder="Street address & apartment"
                value={addrStreet}
                onChange={(e) => setAddrStreet(e.target.value)}
                required
              />
              <div className="flex gap-2">
                <Button type="submit" size="sm">
                  Save Address
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddrForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="rounded-[24px] border border-line bg-surface p-5 flex justify-between items-start gap-3 shadow-card"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-forest" />
                    <span className="text-sm font-semibold text-ink">
                      {addr.label || 'Address'}
                    </span>
                    {addr.isDefault && (
                      <span className="text-xs font-medium text-forest">· Default</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-text">{addr.fullAddress}</p>
                  <p className="text-xs text-muted-text">
                    {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                  </p>
                  <p className="text-xs text-ink tabular-nums">{addr.phone}</p>
                  {!addr.isDefault && addr.id && (
                    <button
                      type="button"
                      onClick={() => handleSetDefaultAddress(addr.id!)}
                      className="min-h-[44px] lg:min-h-0 flex items-center text-xs lg:text-[11px] font-semibold text-forest hover:underline pt-1 cursor-pointer"
                    >
                      Set as default
                    </button>
                  )}
                </div>
                {addr.id && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id!)}
                    aria-label="Delete address"
                    className="min-w-[44px] min-h-[44px] lg:min-w-[40px] lg:min-h-[40px] flex items-center justify-center text-muted-text hover:text-error cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </TabsContent>

        {/* PAYMENT METHODS */}
        <TabsContent value="payments" className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <p className="text-sm text-muted-text">Masked encrypted payment cards</p>
            <Button
              size="sm"
              onClick={() => setShowCardForm((v) => !v)}
              className="min-h-[44px] lg:min-h-[40px]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Card</span>
            </Button>
          </div>

          {showCardForm && (
            <form
              onSubmit={handleAddCard}
              className="rounded-[24px] border border-line bg-surface p-5 space-y-4 max-w-xl shadow-card"
            >
              <div className="grid sm:grid-cols-3 gap-3">
                <Select
                  value={cardBrand}
                  onValueChange={(v) => setCardBrand(v as SavedPaymentMethod['brand'])}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Visa">Visa</SelectItem>
                    <SelectItem value="Mastercard">Mastercard</SelectItem>
                    <SelectItem value="Amex">Amex</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="Card number"
                  inputMode="numeric"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  required
                />
                <Input
                  placeholder="MM/YY"
                  inputMode="numeric"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm">
                  Save Card
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowCardForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            {payments.map((pm) => (
              <div
                key={pm.id}
                className="rounded-[24px] border border-line bg-surface p-5 flex justify-between items-center gap-3 shadow-card"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-cream text-forest flex items-center justify-center shrink-0">
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink tabular-nums">
                      {pm.brand} •••• {pm.last4}
                      {pm.isDefault && (
                        <span className="text-xs font-medium text-forest ms-2">· Default</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-text tabular-nums">
                      Expires {pm.expiry} · {pm.holderName}
                    </p>
                    {!pm.isDefault && (
                      <button
                        type="button"
                        onClick={() => handleSetDefaultCard(pm.id)}
                        className="min-h-[44px] lg:min-h-0 flex items-center text-xs lg:text-[11px] font-semibold text-forest hover:underline mt-0.5 cursor-pointer"
                      >
                        Set as default
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCard(pm.id)}
                  aria-label="Delete payment card"
                  className="min-w-[44px] min-h-[44px] lg:min-w-[40px] lg:min-h-[40px] flex items-center justify-center text-muted-text hover:text-error cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* RETURNS */}
        <TabsContent value="returns" className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <p className="text-sm text-muted-text">30-day return &amp; exchange requests</p>
            <Button asChild size="sm" className="min-h-[44px] lg:min-h-[40px]">
              <Link to="/returns/new">New Return Request</Link>
            </Button>
          </div>

          {returns.length === 0 ? (
            <EmptyState
              icon={RotateCcw}
              title="No Active Return Requests"
              description="All orders are covered by our 30-day return window."
              actionLabel="Request Return"
              actionTo="/returns/new"
            />
          ) : (
            returns.map((ret) => (
              <div
                key={ret.id}
                className="rounded-[24px] border border-line bg-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold text-ink tabular-nums">{ret.id}</span>
                    <span className="text-xs text-muted-text">· Order #{ret.orderId}</span>
                  </div>
                  <p className="text-sm font-medium text-ink">
                    {ret.items?.join(', ') || ret.productTitle}
                  </p>
                  <p className="text-xs text-muted-text">
                    Reason: {ret.reason} · Refund:{' '}
                    <span className="capitalize">
                      {ret.refundMethod === 'store-credit' ? 'Store Credit' : 'Original Payment'}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-forest capitalize">
                    {ret.status.replace(/-/g, ' ')}
                  </span>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/returns/new?orderId=${ret.orderId}`}>View / Print Label</Link>
                  </Button>
                </div>
              </div>
            ))
          )}
        </TabsContent>

        {/* NOTIFICATIONS */}
        <TabsContent value="notifications" className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <p className="text-sm text-muted-text">Order updates &amp; restock alerts</p>
            {unreadCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleMarkAllRead}
                className="min-h-[44px] lg:min-h-[40px]"
              >
                Mark All Read
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={cn(
                  'rounded-[24px] border p-4 sm:p-5 flex items-start justify-between gap-4 shadow-card',
                  n.read ? 'bg-surface border-line' : 'bg-blush-soft border-blush'
                )}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-forest shrink-0" />
                    <h3 className="text-sm font-semibold text-ink">{n.title}</h3>
                  </div>
                  <p className="text-xs text-muted-text leading-relaxed">{n.message}</p>
                </div>
                <span className="text-[11px] text-muted-text whitespace-nowrap shrink-0">{n.date}</span>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* PROFILE, PASSWORD, PREFERENCES & DELETE ACCOUNT */}
        <TabsContent value="profile" className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-7 rounded-[24px] border border-line bg-surface p-5 sm:p-6 space-y-5 shadow-card"
            >
              <div className="flex items-center gap-2 text-base font-semibold text-ink">
                <User className="h-4 w-4 text-forest" />
                <span>Personal Details &amp; Preferences</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                />
                <Input
                  label="Phone"
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                />
                <Input
                  label="Birthday (for annual gift)"
                  type="date"
                  value={profileBirthday}
                  onChange={(e) => setProfileBirthday(e.target.value)}
                />
                <SelectField
                  label="Language"
                  value={languagePref}
                  onChange={(e) => setLanguagePref(e.target.value as 'en' | 'fr' | 'es')}
                >
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                  <option value="es">Español</option>
                </SelectField>
                <SelectField
                  label="Currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                >
                  {Object.values(LOCALE_OPTIONS).map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-line">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-text">
                  Notification Preferences
                </p>
                {[
                  {
                    key: 'orderUpdates' as const,
                    label: 'Order confirmation & delivery SMS/email alerts',
                  },
                  {
                    key: 'restockAndPriceDrops' as const,
                    label: 'Wishlist restock & price-drop alerts',
                  },
                  {
                    key: 'seasonalEdits' as const,
                    label: 'New arrivals & seasonal editorial notes',
                  },
                ].map((pref) => (
                  <label
                    key={pref.key}
                    className="flex items-center gap-2.5 min-h-[44px] lg:min-h-[32px] text-xs text-ink cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={notifPrefs[pref.key]}
                      onChange={(e) =>
                        setNotifPrefs((prev) => ({ ...prev, [pref.key]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[var(--token-forest)] shrink-0"
                    />
                    <span>{pref.label}</span>
                  </label>
                ))}
              </div>

              <Button type="submit" className="min-h-[44px]">
                Save Changes
              </Button>
            </form>

            <div className="lg:col-span-5 space-y-6">
              {/* Password Change */}
              <form
                onSubmit={handlePasswordChange}
                className="rounded-[24px] border border-line bg-surface p-5 sm:p-6 space-y-4 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">Change Password</h3>
                  <button
                    type="button"
                    onClick={() => setShowPwFields((v) => !v)}
                    className="min-h-[44px] lg:min-h-0 px-2 text-xs text-muted-text hover:text-ink inline-flex items-center gap-1 cursor-pointer"
                  >
                    {showPwFields ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showPwFields ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <Input
                  type={showPwFields ? 'text' : 'password'}
                  placeholder="Current password"
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  required
                />
                <div className="space-y-1.5">
                  <Input
                    type={showPwFields ? 'text' : 'password'}
                    placeholder="New password (min 8 chars)"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    minLength={8}
                    required
                  />
                  {newPw.length > 0 && (
                    <p className="text-[11px] text-muted-text">Strength: {pwStrength.label}</p>
                  )}
                </div>
                <Input
                  type={showPwFields ? 'text' : 'password'}
                  placeholder="Confirm new password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  minLength={8}
                  required
                />
                <Button type="submit" variant="outline" className="w-full min-h-[44px]">
                  Update Password
                </Button>
              </form>

              {/* Delete Account */}
              <div className="rounded-[24px] border border-error-border bg-error-soft p-6 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-error">
                  <AlertTriangle className="h-4 w-4 text-error" />
                  <span>Delete Account</span>
                </div>
                <p className="text-xs text-muted-text leading-relaxed">
                  Permanently remove your saved profile, addresses, payment methods, and loyalty balance from this storefront.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteModalOpen(true)}
                  className="border-error text-error hover:bg-error-soft"
                >
                  Request Account Deletion
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Order Detail Modal (Timeline, Invoice Download, Buy Again, Cancel, Return, Support) */}
      <Dialog
        open={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedOrder(null);
            setConfirmCancelOrderId(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          {selectedOrder && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pe-12">
                  <DialogTitle className="font-display text-2xl">
                    Order #{selectedOrder.id}
                  </DialogTitle>
                  <span
                    className={cn(
                      'px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize',
                      statusChipClasses(selectedOrder.status)
                    )}
                  >
                    {selectedOrder.status.replace(/-/g, ' ')}
                  </span>
                </div>
              </DialogHeader>

              <div className="space-y-5 text-sm">
                {/* Inline 6-Step Tracking Timeline */}
                {selectedOrder.status !== 'cancelled' && (
                  <div className="rounded-[14px] border border-line bg-cream p-4">
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {ORDER_TIMELINE.map((step, idx) => {
                        const activeIdx = ORDER_TIMELINE.findIndex(
                          (s) => s.status === selectedOrder.status
                        );
                        const done = idx <= activeIdx;
                        return (
                          <div key={step.status} className="text-center space-y-1">
                            <div
                              className={cn(
                                'w-6 h-6 rounded-full mx-auto flex items-center justify-center text-[11px] font-semibold',
                                done ? 'bg-forest text-white' : 'bg-surface border border-line text-muted-text'
                              )}
                            >
                              {done ? <Check className="h-3 w-3" /> : idx + 1}
                            </div>
                            <p
                              className={cn(
                                'text-[11px] font-medium leading-tight',
                                done ? 'text-ink' : 'text-muted-text'
                              )}
                            >
                              {step.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3 rounded-[14px] bg-cream p-4 text-xs">
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold text-muted-text uppercase tracking-wider text-[11px]">
                      Shipping Address
                    </p>
                    <p className="font-semibold text-ink">
                      {selectedOrder.shippingAddress.fullName}
                    </p>
                    <p className="text-muted-text">{selectedOrder.shippingAddress.fullAddress}</p>
                    <p className="text-muted-text">
                      {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state}{' '}
                      {selectedOrder.shippingAddress.postalCode}
                    </p>
                  </div>
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold text-muted-text uppercase tracking-wider text-[11px]">
                      Courier &amp; Payment
                    </p>
                    <p className="text-ink">
                      Carrier: <strong>{selectedOrder.courier}</strong>
                    </p>
                    <p className="text-ink tabular-nums">
                      Tracking: <strong>{selectedOrder.trackingNumber}</strong>
                    </p>
                    <p className="text-ink capitalize">
                      Payment: <strong>{selectedOrder.paymentMethod.replace('-', ' ')}</strong>
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-line">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center gap-3">
                      <div className="w-12 h-14 rounded-[14px] overflow-hidden bg-surface-subtle shrink-0">
                        <FashionImage
                          src={item.product.images[0]?.url}
                          alt={item.product.title}
                          width={96}
                          height={112}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-ink truncate">{item.product.title}</p>
                        <p className="text-xs text-muted-text">
                          {item.size}{item.color ? ` · ${item.color.name}` : ''} · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums text-ink">
                        {formatMoney(item.product.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1 text-xs tabular-nums pt-2 border-t border-line">
                  <div className="flex justify-between text-muted-text">
                    <span>Subtotal</span>
                    <span>{formatMoney(selectedOrder.subtotal)}</span>
                  </div>
                  {(selectedOrder.tax ?? 0) > 0 && (
                    <div className="flex justify-between text-muted-text">
                      <span>Tax</span>
                      <span>{formatMoney(selectedOrder.tax!)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm text-forest pt-1">
                    <span>Total Paid</span>
                    <span>{formatMoney(selectedOrder.total)}</span>
                  </div>
                </div>

                {/* Cancel confirmation */}
                {confirmCancelOrderId === selectedOrder.id && (
                  <div className="rounded-[14px] border border-error-border bg-error-soft p-4 space-y-2.5 text-xs">
                    <p className="font-semibold text-error">
                      Cancel Order #{selectedOrder.id}?
                    </p>
                    <p className="text-muted-text">
                      Your items have not shipped yet. Cancelling refunds {formatMoney(selectedOrder.total)} immediately.
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={cancelling}
                        onClick={() => handleCancelOrder(selectedOrder.id)}
                      >
                        {cancelling ? 'Cancelling...' : 'Confirm cancellation'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirmCancelOrderId(null)}
                      >
                        Keep order
                      </Button>
                    </div>
                  </div>
                )}

                <div className="no-print flex flex-wrap gap-2 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleBuyAgain(selectedOrder)}
                    className="min-h-[44px] lg:min-h-[40px]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Buy again</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => window.print()}
                    className="min-h-[44px] lg:min-h-[40px]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Download / Print Invoice</span>
                  </Button>
                  {selectedOrder.status !== 'cancelled' && (
                    <Button asChild size="sm" variant="outline" className="min-h-[44px] lg:min-h-[40px]">
                      <Link to={`/returns/new?orderId=${selectedOrder.id}`}>Return items</Link>
                    </Button>
                  )}
                  <Button asChild size="sm" variant="outline" className="min-h-[44px] lg:min-h-[40px]">
                    <Link to={`/contact?orderId=${selectedOrder.id}`}>
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Contact support</span>
                    </Link>
                  </Button>
                  {isOrderCancelable(selectedOrder) && confirmCancelOrderId !== selectedOrder.id && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setConfirmCancelOrderId(selectedOrder.id)}
                      className="text-error hover:bg-error-soft min-h-[44px] lg:min-h-[40px]"
                    >
                      Cancel order
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Account Confirmation Modal */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl text-error">
              Confirm Account Deletion
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <p className="text-xs text-muted-text leading-relaxed">
              This will permanently clear your profile, loyalty points, saved addresses, and saved cards. Type <strong>DELETE</strong> below to confirm.
            </p>
            <Input
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setDeleteModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={handleDeleteAccount}
              >
                Delete My Account
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
