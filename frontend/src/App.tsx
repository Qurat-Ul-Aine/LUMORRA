import { lazy, Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from '@/src/components/ui/toast';
import { AnnouncementBar } from '@/src/components/AnnouncementBar';
import { BackToTop } from '@/src/components/BackToTop';
import { CompareDrawer } from '@/src/components/CompareDrawer';
import { CookieBanner } from '@/src/components/CookieBanner';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { ExitIntentModal } from '@/src/components/ExitIntentModal';
import { Footer } from '@/src/components/Footer';
import { MiniCartDrawer } from '@/src/components/MiniCartDrawer';
import { MobileBottomNav } from '@/src/components/MobileBottomNav';
import { Navbar } from '@/src/components/Navbar';
import { ProductSkeletonGrid } from '@/src/components/ProductSkeleton';
import { QuickViewModal } from '@/src/components/QuickViewModal';
import { SupportChatWidget } from '@/src/components/SupportChatWidget';
import { AdminRouteGuard } from '@/src/components/admin/AdminLayout';
import { AdminAuthProvider } from '@/src/context/AdminAuthContext';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { CartProvider } from '@/src/context/CartContext';
import { LocaleProvider } from '@/src/context/LocaleContext';
import { RecentlyViewedProvider } from '@/src/context/RecentlyViewedContext';
import { UIProvider } from '@/src/context/UIContext';
import { WishlistProvider } from '@/src/context/WishlistContext';
import { getLiveFullSettings, useStoreSync } from '@/src/api/sharedStore';
import { STORE_CONFIG } from '@/src/config/store';
import { HomePage } from '@/src/pages/HomePage';

const CatalogPage = lazy(() =>
  import('@/src/pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const SearchResultsPage = lazy(() =>
  import('@/src/pages/SearchResultsPage').then((m) => ({ default: m.SearchResultsPage }))
);
const ProductDetailPage = lazy(() =>
  import('@/src/pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const SellerStorefrontPage = lazy(() =>
  import('@/src/pages/SellerStorefrontPage').then((m) => ({ default: m.SellerStorefrontPage }))
);
const CartPage = lazy(() =>
  import('@/src/pages/CartPage').then((m) => ({ default: m.CartPage }))
);
const CheckoutPage = lazy(() =>
  import('@/src/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const OrderSuccessPage = lazy(() =>
  import('@/src/pages/OrderSuccessPage').then((m) => ({ default: m.OrderSuccessPage }))
);
const OrderTrackingPage = lazy(() =>
  import('@/src/pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage }))
);
const AuthPage = lazy(() =>
  import('@/src/pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/src/pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const AccountPage = lazy(() =>
  import('@/src/pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const ReturnDisputePage = lazy(() =>
  import('@/src/pages/ReturnDisputePage').then((m) => ({ default: m.ReturnDisputePage }))
);
const LoyaltyPage = lazy(() =>
  import('@/src/pages/LoyaltyPage').then((m) => ({ default: m.LoyaltyPage }))
);
const ReferralPage = lazy(() =>
  import('@/src/pages/ReferralPage').then((m) => ({ default: m.ReferralPage }))
);
const HelpCenterPage = lazy(() =>
  import('@/src/pages/HelpCenterPage').then((m) => ({ default: m.HelpCenterPage }))
);
const NotFoundPage = lazy(() =>
  import('@/src/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const DesignSystemPage = lazy(() =>
  import('@/src/pages/DesignSystemPage').then((m) => ({ default: m.DesignSystemPage }))
);
const AboutPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.ContactPage }))
);
const ShippingPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.ShippingPage }))
);
const ReturnPolicyPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.ReturnPolicyPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.TermsPage }))
);
const CookiePolicyPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.CookiePolicyPage }))
);
const FaqPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.FaqPage }))
);
const SizeGuidePage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.SizeGuidePage }))
);
const CareersPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.CareersPage }))
);
const SustainabilityPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.SustainabilityPage }))
);
const GiftCardsPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.GiftCardsPage }))
);
const StoreLocatorPage = lazy(() =>
  import('@/src/pages/StaticPages').then((m) => ({ default: m.StoreLocatorPage }))
);

const AdminLayoutLazy = lazy(() =>
  import('@/src/components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminLoginPage = lazy(() =>
  import('@/src/pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('@/src/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminProductsPage = lazy(() =>
  import('@/src/pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage }))
);
const AdminProductEditorPage = lazy(() =>
  import('@/src/pages/admin/AdminProductEditorPage').then((m) => ({ default: m.AdminProductEditorPage }))
);
const AdminCategoriesPage = lazy(() =>
  import('@/src/pages/admin/AdminCategoriesPage').then((m) => ({ default: m.AdminCategoriesPage }))
);
const AdminInventoryPage = lazy(() =>
  import('@/src/pages/admin/AdminInventoryPage').then((m) => ({ default: m.AdminInventoryPage }))
);
const AdminOrdersPage = lazy(() =>
  import('@/src/pages/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminOrderDetailPage = lazy(() =>
  import('@/src/pages/admin/AdminOrderDetailPage').then((m) => ({ default: m.AdminOrderDetailPage }))
);
const AdminDraftOrdersPage = lazy(() =>
  import('@/src/pages/admin/AdminDraftOrdersPage').then((m) => ({ default: m.AdminDraftOrdersPage }))
);
const AdminDraftOrderDetailPage = lazy(() =>
  import('@/src/pages/admin/AdminDraftOrderDetailPage').then((m) => ({
    default: m.AdminDraftOrderDetailPage,
  }))
);
const AdminAbandonedCheckoutsPage = lazy(() =>
  import('@/src/pages/admin/AdminAbandonedCheckoutsPage').then((m) => ({
    default: m.AdminAbandonedCheckoutsPage,
  }))
);
const AdminReturnsPage = lazy(() =>
  import('@/src/pages/admin/AdminReturnsPage').then((m) => ({ default: m.AdminReturnsPage }))
);
const AdminReturnDetailPage = lazy(() =>
  import('@/src/pages/admin/AdminReturnDetailPage').then((m) => ({
    default: m.AdminReturnDetailPage,
  }))
);
const AdminCustomersPage = lazy(() =>
  import('@/src/pages/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminCustomerDetailPage = lazy(() =>
  import('@/src/pages/admin/AdminCustomerDetailPage').then((m) => ({
    default: m.AdminCustomerDetailPage,
  }))
);
const AdminReviewsSupportPage = lazy(() =>
  import('@/src/pages/admin/AdminReviewsSupportPage').then((m) => ({
    default: m.AdminReviewsSupportPage,
  }))
);
const AdminMarketingPage = lazy(() =>
  import('@/src/pages/admin/AdminMarketingPage').then((m) => ({ default: m.AdminMarketingPage }))
);
const AdminCouponFormPage = lazy(() =>
  import('@/src/pages/admin/AdminCouponFormPage').then((m) => ({
    default: m.AdminCouponFormPage,
  }))
);
const AdminContentPage = lazy(() =>
  import('@/src/pages/admin/AdminContentPage').then((m) => ({ default: m.AdminContentPage }))
);
const AdminFinancePage = lazy(() =>
  import('@/src/pages/admin/AdminFinancePage').then((m) => ({ default: m.AdminFinancePage }))
);
const AdminSettingsPage = lazy(() =>
  import('@/src/pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminReportsPage = lazy(() =>
  import('@/src/pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage }))
);

function RouteSkeletonFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <ProductSkeletonGrid count={8} />
    </div>
  );
}

function CustomerRouteGuard({ children }: { children: React.ReactNode }) {
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();

  if (isAuthLoading) return <RouteSkeletonFallback />;
  if (!user) {
    return <Navigate to={`/auth?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }
  if (user.role !== 'customer') {
    return <Navigate to="/auth?redirect=%2Faccount" replace />;
  }
  return <>{children}</>;
}

function RouteChangeHandler({ mainRef }: { mainRef: React.RefObject<HTMLElement | null> }) {
  const { pathname, search } = useLocation();
  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const isScrollRestoredRoute =
      pathname.startsWith('/shop') ||
      pathname.startsWith('/category') ||
      pathname.startsWith('/collections') ||
      pathname.startsWith('/search');
    if (!isScrollRestoredRoute) {
      window.scrollTo(0, 0);
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname, search, mainRef]);

  return null;
}

function AppShell() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useStoreSync(['settings']);
  const liveSettings = getLiveFullSettings();

  if (liveSettings.maintenanceMode) {
    const brand = liveSettings.brandName || STORE_CONFIG.brandName;
    const supportEmail = liveSettings.supportEmail || STORE_CONFIG.contact.email;
    return (
      <div className="min-h-screen bg-cream text-ink flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-[24px] border border-line bg-surface p-8 sm:p-10 text-center space-y-4 shadow-card">
          <p className="eyebrow">
            {brand} · Scheduled Refresh
          </p>
          <h1 className="type-h2">
            We&apos;ll be right back shortly
          </h1>
          <p className="type-small text-muted-text leading-relaxed prose-measure mx-auto">
            {liveSettings.maintenanceMessage ||
              'We are updating our seasonal collection and storefront inventory. Please check back in a few minutes.'}
          </p>
          <p className="type-caption text-muted-text pt-2">
            Need help with an active order? Write to{' '}
            <a href={`mailto:${supportEmail}`} className="text-forest font-medium underline">
              {supportEmail}
            </a>
            .
          </p>
          <div className="pt-3">
            <a
              href="/admin/login"
              className="inline-flex items-center justify-center rounded-full border border-line px-4 py-2 text-xs font-medium text-muted-text hover:border-forest hover:text-forest transition-colors"
            >
              Staff Admin Login
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:rounded-full focus:bg-forest focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <AnnouncementBar />
      <Navbar />
      <RouteChangeHandler mainRef={mainRef} />

      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        key={pathname}
        className="flex-1 focus:outline-none animate-page-enter"
      >
        <Suspense fallback={<RouteSkeletonFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<CatalogPage />} />
            <Route path="/category/:categorySlug" element={<CatalogPage />} />
            <Route path="/category/:categorySlug/:subSlug" element={<CatalogPage />} />
            <Route path="/collections/:collectionSlug" element={<CatalogPage />} />
            <Route path="/search" element={<SearchResultsPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/seller/:slug" element={<SellerStorefrontPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order-success/:orderId" element={<OrderSuccessPage />} />
            <Route path="/track-order" element={<OrderTrackingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route
              path="/account"
              element={<CustomerRouteGuard><AccountPage /></CustomerRouteGuard>}
            />
            <Route
              path="/account/orders/:orderId"
              element={<CustomerRouteGuard><AccountPage /></CustomerRouteGuard>}
            />
            <Route path="/returns/new" element={<ReturnDisputePage />} />
            <Route path="/loyalty" element={<LoyaltyPage />} />
            <Route path="/referrals" element={<ReferralPage />} />
            <Route path="/help" element={<HelpCenterPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/shipping" element={<ShippingPage />} />
            <Route path="/return-policy" element={<ReturnPolicyPage />} />
            <Route path="/shipping-returns" element={<ReturnPolicyPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/cookies" element={<CookiePolicyPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/size-guide" element={<SizeGuidePage />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/sustainability" element={<SustainabilityPage />} />
            <Route path="/gift-cards" element={<GiftCardsPage />} />
            <Route path="/stores" element={<StoreLocatorPage />} />
            <Route path="/design-system" element={<DesignSystemPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>

      <Footer />
      <MobileBottomNav />
      <MiniCartDrawer />
      <QuickViewModal />
      <CompareDrawer />
      <SupportChatWidget />
      <BackToTop />
      <CookieBanner />
      <ExitIntentModal />
    </div>
  );
}

function AdminLoadingFallback() {
  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-6 text-xs text-muted-text">
      Loading admin workspace...
    </div>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <ErrorBoundary>
        <LocaleProvider>
          <UIProvider>
            <AuthProvider>
              <AdminAuthProvider>
                <WishlistProvider>
                  <RecentlyViewedProvider>
                    <CartProvider>
                      <BrowserRouter>
                        <Routes>
                          <Route
                            path="/admin/login"
                            element={
                              <Suspense fallback={<AdminLoadingFallback />}>
                                <AdminLoginPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/admin"
                            element={
                              <Suspense fallback={<AdminLoadingFallback />}>
                                <AdminLayoutLazy />
                              </Suspense>
                            }
                          >
                            <Route
                              index
                              element={
                                <AdminRouteGuard section="overview">
                                  <AdminDashboardPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="reports"
                              element={
                                <AdminRouteGuard section="overview">
                                  <AdminReportsPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="products"
                              element={
                                <AdminRouteGuard section="catalog">
                                  <AdminProductsPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="products/:productId"
                              element={
                                <AdminRouteGuard section="catalog">
                                  <AdminProductEditorPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="categories"
                              element={
                                <AdminRouteGuard section="catalog">
                                  <AdminCategoriesPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="inventory"
                              element={
                                <AdminRouteGuard section="catalog">
                                  <AdminInventoryPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="orders"
                              element={
                                <AdminRouteGuard section="sales">
                                  <AdminOrdersPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="orders/:orderId"
                              element={
                                <AdminRouteGuard section="sales">
                                  <AdminOrderDetailPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="draft-orders"
                              element={
                                <AdminRouteGuard section="sales">
                                  <AdminDraftOrdersPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="draft-orders/new"
                              element={
                                <AdminRouteGuard section="sales">
                                  <AdminDraftOrderDetailPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="draft-orders/:draftId"
                              element={
                                <AdminRouteGuard section="sales">
                                  <AdminDraftOrderDetailPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="abandoned-checkouts"
                              element={
                                <AdminRouteGuard section="sales">
                                  <AdminAbandonedCheckoutsPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="returns"
                              element={
                                <AdminRouteGuard section="sales">
                                  <AdminReturnsPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="returns/:returnId"
                              element={
                                <AdminRouteGuard section="sales">
                                  <AdminReturnDetailPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="customers"
                              element={
                                <AdminRouteGuard section="customers">
                                  <AdminCustomersPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="customers/:customerId"
                              element={
                                <AdminRouteGuard section="customers">
                                  <AdminCustomerDetailPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="support"
                              element={
                                <AdminRouteGuard section="customers">
                                  <AdminReviewsSupportPage defaultTab="support" />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="reviews"
                              element={
                                <AdminRouteGuard section="customers">
                                  <AdminReviewsSupportPage defaultTab="reviews" />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="marketing"
                              element={
                                <AdminRouteGuard section="marketing">
                                  <AdminMarketingPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="marketing/coupons/new"
                              element={
                                <AdminRouteGuard section="marketing">
                                  <AdminCouponFormPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="marketing/coupons/:couponId"
                              element={
                                <AdminRouteGuard section="marketing">
                                  <AdminCouponFormPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="content"
                              element={
                                <AdminRouteGuard section="content">
                                  <AdminContentPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="finance"
                              element={
                                <AdminRouteGuard section="finance">
                                  <AdminFinancePage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route
                              path="settings"
                              element={
                                <AdminRouteGuard section="settings">
                                  <AdminSettingsPage />
                                </AdminRouteGuard>
                              }
                            />
                            <Route path="*" element={<NotFoundPage />} />
                          </Route>
                          <Route path="/*" element={<AppShell />} />
                        </Routes>
                        <Toaster />
                      </BrowserRouter>
                    </CartProvider>
                  </RecentlyViewedProvider>
                </WishlistProvider>
              </AdminAuthProvider>
            </AuthProvider>
          </UIProvider>
        </LocaleProvider>
      </ErrorBoundary>
    </HelmetProvider>
  );
}
