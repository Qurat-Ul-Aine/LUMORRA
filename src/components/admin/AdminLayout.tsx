import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Bell,
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  Command,
  CreditCard,
  Feather,
  FilePlus2,
  FileText,
  FolderTree,
  Gift,
  HelpCircle,
  History,
  Images,
  Inbox,
  Keyboard,
  LayoutGrid,
  LayoutTemplate,
  ListTree,
  Mail,
  Megaphone,
  Menu,
  Moon,
  Package,
  Percent,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sun,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  getAdminNotifications,
  getModerationReviews,
  getSupportTickets,
  markAllAdminNotificationsRead,
  markAdminNotificationRead,
} from '@/src/api/admin/analyticsApi';
import { getAdminCustomers } from '@/src/api/admin/operationsApi';
import { getAdminOrders, getAdminReturnRecords } from '@/src/api/admin/ordersApi';
import { getAdminProducts } from '@/src/api/admin/productsApi';
import { useStoreSync } from '@/src/api/sharedStore';
import AdminSidebar from '@/src/components/admin/AdminSidebar';
import { Button } from '@/src/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { cn } from '@/src/lib/utils';
import {
  AdminCustomer,
  AdminNotificationItem,
  AdminOrder,
  AdminPermissionSection,
  AdminProduct,
  AdminRole,
} from '@/src/types/admin';

const BREADCRUMB_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  reports: 'Reports & Analytics',
  products: 'Products',
  new: 'New product',
  categories: 'Categories & Collections',
  inventory: 'Inventory',
  orders: 'Orders',
  'draft-orders': 'Draft Orders',
  'abandoned-checkouts': 'Abandoned Checkouts',
  returns: 'Returns',
  customers: 'Customers',
  support: 'Support Inbox',
  reviews: 'Reviews',
  marketing: 'Marketing',
  coupons: 'Coupons',
  content: 'Content',
  finance: 'Finance',
  settings: 'Settings',
};

const TAB_LABELS: Record<string, string> = {
  discounts: 'Discounts & Coupons',
  homepage: 'Homepage Content',
  newsletter: 'Newsletter',
  popups: 'Popups & Banners',
  seo: 'SEO & Redirects',
  pages: 'Pages',
  blog: 'Blog',
  menus: 'Navigation',
  media: 'Media Library',
  faqs: 'FAQs',
  methods: 'Payments',
  overview: 'Payouts & Settlement',
  transactions: 'Transactions',
  payments: 'Payments',
  'gift-cards': 'Gift Cards',
  taxes: 'Taxes & Invoices',
  invoices: 'Invoices & Credit Notes',
  shipping: 'Shipping',
  store: 'Store Settings',
  emails: 'Email Templates',
  'api-backups': 'API Keys',
  marketplace: 'Marketplace',
  backups: 'Backups & Reset',
  staff: 'Staff & Roles',
  audit: 'Activity Log',
};

interface AdminPageCommand {
  label: string;
  group: string;
  to: string;
  section: AdminPermissionSection;
  icon: LucideIcon;
  keywords?: string;
}

const ADMIN_PAGES: AdminPageCommand[] = [
  { label: 'Dashboard', group: 'Overview', to: '/admin', section: 'overview', icon: LayoutGrid, keywords: 'home summary kpi' },
  { label: 'Reports & Analytics', group: 'Overview', to: '/admin/reports', section: 'overview', icon: BarChart3, keywords: 'sales metrics charts' },
  { label: 'Products', group: 'Catalog', to: '/admin/products', section: 'catalog', icon: Package, keywords: 'items catalog sku' },
  { label: 'Categories & Collections', group: 'Catalog', to: '/admin/categories', section: 'catalog', icon: FolderTree },
  { label: 'Inventory', group: 'Catalog', to: '/admin/inventory', section: 'catalog', icon: Boxes, keywords: 'stock restock warehouse' },
  { label: 'Orders', group: 'Sales', to: '/admin/orders', section: 'sales', icon: ShoppingBag, keywords: 'fulfilment shipping' },
  { label: 'Draft Orders', group: 'Sales', to: '/admin/draft-orders', section: 'sales', icon: FilePlus2 },
  { label: 'Abandoned Checkouts', group: 'Sales', to: '/admin/abandoned-checkouts', section: 'sales', icon: ShoppingCart },
  { label: 'Returns', group: 'Sales', to: '/admin/returns', section: 'sales', icon: RotateCcw, keywords: 'refunds rma' },
  { label: 'Customers', group: 'Customers', to: '/admin/customers', section: 'customers', icon: Users },
  { label: 'Reviews', group: 'Customers', to: '/admin/reviews', section: 'customers', icon: Sparkles, keywords: 'moderation q&a' },
  { label: 'Support Inbox', group: 'Customers', to: '/admin/support', section: 'customers', icon: Inbox, keywords: 'tickets helpdesk' },
  { label: 'Discounts & Coupons', group: 'Marketing', to: '/admin/marketing?tab=discounts', section: 'marketing', icon: Percent, keywords: 'promo codes' },
  { label: 'Homepage Content', group: 'Marketing', to: '/admin/marketing?tab=homepage', section: 'marketing', icon: LayoutTemplate },
  { label: 'Newsletter', group: 'Marketing', to: '/admin/marketing?tab=newsletter', section: 'marketing', icon: Mail },
  { label: 'Popups & Banners', group: 'Marketing', to: '/admin/marketing?tab=popups', section: 'marketing', icon: Megaphone },
  { label: 'Pages', group: 'Content', to: '/admin/content?tab=pages', section: 'content', icon: FileText },
  { label: 'Blog', group: 'Content', to: '/admin/content?tab=blog', section: 'content', icon: Feather },
  { label: 'Navigation', group: 'Content', to: '/admin/content?tab=menus', section: 'content', icon: ListTree },
  { label: 'Media Library', group: 'Content', to: '/admin/content?tab=media', section: 'content', icon: Images },
  { label: 'Payments', group: 'Finance', to: '/admin/finance?tab=methods', section: 'finance', icon: CreditCard },
  { label: 'Gift Cards', group: 'Finance', to: '/admin/finance?tab=gift-cards', section: 'finance', icon: Gift },
  { label: 'Taxes & Invoices', group: 'Finance', to: '/admin/finance?tab=taxes', section: 'finance', icon: Receipt },
  { label: 'Shipping', group: 'Settings', to: '/admin/settings?tab=shipping', section: 'settings', icon: Truck },
  { label: 'Store Settings', group: 'Settings', to: '/admin/settings?tab=store', section: 'settings', icon: SlidersHorizontal },
  { label: 'Staff & Roles', group: 'Settings', to: '/admin/settings?tab=staff', section: 'settings', icon: ShieldCheck },
  { label: 'Activity Log', group: 'Settings', to: '/admin/settings?tab=audit', section: 'settings', icon: History },
];

const QUICK_ACTIONS: {
  id: string;
  label: string;
  subtitle: string;
  to: string;
  section: AdminPermissionSection;
  icon: LucideIcon;
  keywords: string;
}[] = [
  {
    id: 'qa-product',
    label: 'Add product',
    subtitle: 'Create a new catalog item & variants',
    to: '/admin/products/new',
    section: 'catalog',
    icon: Package,
    keywords: 'add new product create sku',
  },
  {
    id: 'qa-coupon',
    label: 'Create coupon',
    subtitle: 'Launch a discount or promo code',
    to: '/admin/marketing/coupons/new',
    section: 'marketing',
    icon: Percent,
    keywords: 'create coupon discount promo code',
  },
  {
    id: 'qa-order',
    label: 'New order',
    subtitle: 'Create a draft order for a customer',
    to: '/admin/draft-orders/new',
    section: 'sales',
    icon: FilePlus2,
    keywords: 'new draft order manual checkout',
  },
];

const NOTIFICATION_GROUPS: {
  category: AdminNotificationItem['category'];
  label: string;
  icon: LucideIcon;
  toneClass: string;
}[] = [
  { category: 'order', label: 'Orders', icon: ShoppingBag, toneClass: 'text-forest bg-forest-soft dark:text-sage' },
  { category: 'return', label: 'Returns', icon: RotateCcw, toneClass: 'text-warning bg-warning-soft' },
  { category: 'review', label: 'Reviews', icon: Sparkles, toneClass: 'text-ink bg-blush-soft dark:text-blush dark:bg-blush/15' },
  { category: 'stock', label: 'Stock', icon: AlertTriangle, toneClass: 'text-error bg-error-soft' },
];

export function AccessDeniedPage() {
  const { adminUser } = useAdminAuth();
  return (
    <div className="max-w-lg mx-auto py-16 px-6 text-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-error-soft text-error flex items-center justify-center mx-auto">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="font-display text-3xl font-medium text-ink">
        You don&apos;t have access
      </h1>
      <p className="text-sm text-muted-text">
        Your current role ({adminUser?.role || 'Guest'}) does not include permissions for this section. Ask a Super Admin to update your access or switch to an authorized workspace view.
      </p>
      <div className="pt-2 flex justify-center gap-2">
        <Button asChild>
          <Link to="/admin">Return to Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}

export function AdminRouteGuard({
  section,
  children,
}: {
  section: AdminPermissionSection;
  children: React.ReactNode;
}) {
  const { adminUser, hasAccess } = useAdminAuth();
  if (!adminUser) return <Navigate to="/admin/login" replace />;
  if (!hasAccess(section)) return <AccessDeniedPage />;
  return <>{children}</>;
}

export function AdminLayout() {
  const { adminUser, darkMode, toggleDarkMode, hasAccess, switchRoleDemo, signOut } =
    useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const syncTick = useStoreSync(['orders', 'returns', 'products', 'settings']);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [badges, setBadges] = useState<Record<string, number>>({});

  // Global Cmd/Ctrl+K Command Palette
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    orders: AdminOrder[];
    products: AdminProduct[];
    customers: AdminCustomer[];
  }>({ orders: [], products: [], customers: [] });

  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([]);

  // Apply Tailwind v4 `.dark` class cleanly ONLY while mounted in /admin
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    return () => {
      root.classList.remove('dark');
    };
  }, [darkMode]);

  // Cmd/Ctrl+K shortcut for command palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    getAdminNotifications().then(setNotifications);
  }, [location.pathname, syncTick]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAdminOrders(),
      getAdminReturnRecords(),
      getModerationReviews(),
      getSupportTickets(),
    ]).then(([orders, returnsList, reviewsList, ticketsList]) => {
      if (!active) return;
      setBadges({
        orders: orders.filter(
          (o) => o.fulfillmentStatus === 'Unfulfilled' && o.status !== 'Cancelled'
        ).length,
        returns: returnsList.filter(
          (r) => r.status === 'submitted' || r.status === 'under-review'
        ).length,
        reviews: reviewsList.filter((r) => r.status === 'Pending').length,
        support: ticketsList.filter(
          (t) => t.status === 'Open' || t.status === 'Pending'
        ).length,
      });
    });
    return () => {
      active = false;
    };
  }, [location.pathname, syncTick]);

  useEffect(() => {
    if (!searchOpen) {
      setSearchQuery('');
      return;
    }
    let active = true;
    Promise.all([getAdminOrders(), getAdminProducts(), getAdminCustomers()]).then(
      ([orders, products, customers]) => {
        if (!active) return;
        const q = searchQuery.trim().toLowerCase();
        setSearchResults({
          orders: orders
            .filter(
              (o) =>
                !q ||
                o.id.toLowerCase().includes(q) ||
                o.orderNumber.toLowerCase().includes(q) ||
                o.customerName.toLowerCase().includes(q) ||
                o.customerEmail.toLowerCase().includes(q)
            )
            .slice(0, 4),
          products: products
            .filter(
              (p) =>
                !q ||
                p.title.toLowerCase().includes(q) ||
                p.sku.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q)
            )
            .slice(0, 4),
          customers: customers
            .filter(
              (c) =>
                !q ||
                c.name.toLowerCase().includes(q) ||
                c.email.toLowerCase().includes(q)
            )
            .slice(0, 3),
        });
      }
    );
    return () => {
      active = false;
    };
  }, [searchOpen, searchQuery]);

  // Breadcrumbs without standalone "Admin" root prefix
  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    const subParts = parts[0] === 'admin' ? parts.slice(1) : parts;
    const tabParam = new URLSearchParams(location.search).get('tab');

    if (subParts.length === 0) {
      return [{ to: '/admin', label: 'Dashboard', isLast: true }];
    }

    const trail = subParts.map((seg, idx) => {
      const to = '/admin/' + subParts.slice(0, idx + 1).join('/');
      const label = BREADCRUMB_LABELS[seg] || decodeURIComponent(seg);
      return {
        to,
        label,
        isLast: idx === subParts.length - 1 && !(tabParam && TAB_LABELS[tabParam]),
      };
    });

    if (tabParam && TAB_LABELS[tabParam]) {
      trail.push({
        to: `${location.pathname}?tab=${tabParam}`,
        label: TAB_LABELS[tabParam],
        isLast: true,
      });
    }

    return trail;
  }, [location.pathname, location.search]);

  const filteredQuickActions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return QUICK_ACTIONS.filter(
      (qa) =>
        hasAccess(qa.section) &&
        (!q ||
          qa.label.toLowerCase().includes(q) ||
          qa.subtitle.toLowerCase().includes(q) ||
          qa.keywords.includes(q))
    );
  }, [searchQuery, hasAccess]);

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const accessible = ADMIN_PAGES.filter((page) => hasAccess(page.section));
    if (!q) return accessible.slice(0, 8);
    return accessible.filter(
      (page) =>
        page.label.toLowerCase().includes(q) ||
        page.group.toLowerCase().includes(q) ||
        (page.keywords && page.keywords.toLowerCase().includes(q))
    );
  }, [searchQuery, hasAccess]);

  const groupedNotifications = useMemo(() => {
    return NOTIFICATION_GROUPS.map((group) => ({
      ...group,
      items: notifications.filter((n) => n.category === group.category),
    })).filter((g) => g.items.length > 0);
  }, [notifications]);

  if (!adminUser) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleLogout = () => {
    signOut();
    navigate('/admin/login');
  };

  const quickNewItems = [
    { label: 'Add product', to: '/admin/products/new', section: 'catalog' as const, icon: Package },
    { label: 'New order', to: '/admin/draft-orders/new', section: 'sales' as const, icon: FilePlus2 },
    { label: 'Create coupon', to: '/admin/marketing/coupons/new', section: 'marketing' as const, icon: Percent },
    { label: 'New banner', to: '/admin/marketing?tab=popups', section: 'marketing' as const, icon: Megaphone },
  ].filter((item) => hasAccess(item.section));

  const hasSearchMatches =
    filteredQuickActions.length > 0 ||
    filteredPages.length > 0 ||
    (hasAccess('sales') && searchResults.orders.length > 0) ||
    (hasAccess('catalog') && searchResults.products.length > 0) ||
    (hasAccess('customers') && searchResults.customers.length > 0);

  return (
    <div className="flex min-h-screen bg-cream text-ink">
      <AdminSidebar
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        badges={badges}
        user={{ name: adminUser.name, role: adminUser.role }}
        onLogout={handleLogout}
      />

      <div className="min-w-0 flex-1 flex flex-col">
        {/* Topbar: 56px, white/surface, 1px bottom border */}
        <header className="no-print h-14 shrink-0 sticky top-0 z-30 border-b border-line bg-surface px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-4">
          {/* Left: Mobile hamburger + Breadcrumbs only */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 sm:flex-initial">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden w-10 h-11 sm:w-11 rounded-full flex items-center justify-center text-ink hover:bg-surface-subtle transition-colors cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumbs" className="flex items-center gap-1.5 text-[13px] min-w-0 flex-1 sm:flex-initial">
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={`${bc.to}-${bc.label}`}>
                  {idx > 0 && (
                    <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-muted-text shrink-0" />
                  )}
                  {bc.isLast ? (
                    <span className="font-medium text-ink truncate block sm:max-w-[240px] md:max-w-none">
                      {bc.label}
                    </span>
                  ) : (
                    <Link
                      to={bc.to}
                      className="hidden sm:inline text-muted-text hover:text-forest transition-colors truncate"
                    >
                      {bc.label}
                    </Link>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          {/* Center: Neutral search trigger with Cmd/Ctrl+K */}
          <div className="shrink-0 sm:flex-1 flex justify-end sm:justify-center sm:min-w-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open command palette (Cmd+K)"
              className={cn(
                'flex items-center justify-center sm:justify-between gap-2.5 text-xs text-muted-text transition-colors cursor-pointer',
                'w-10 h-11 rounded-full sm:w-full sm:max-w-[360px] sm:h-9 sm:px-3 sm:rounded-[12px]',
                'border border-line bg-surface-tint hover:bg-surface-subtle hover:border-ink/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest'
              )}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-muted-text" />
                <span className="hidden sm:inline truncate">
                  Search pages, orders, products...
                </span>
              </span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-surface border border-line text-[10px] font-mono text-muted-text shrink-0">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>
          </div>

          {/* Right: + New menu, Notifications bell, Help, Theme toggle */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {/* Green + New dropdown */}
            {quickNewItems.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    aria-label="Create new item"
                    className="h-11 w-10 p-0 sm:w-auto sm:px-3.5 lg:h-9 rounded-full bg-forest hover:bg-forest-hover text-white gap-1.5 text-xs font-medium shrink-0 shadow-none"
                  >
                    <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    <span className="hidden sm:inline">New</span>
                    <ChevronDown className="hidden sm:inline h-3.5 w-3.5 opacity-80" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 p-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-text px-2.5 py-1.5">
                    Quick Create
                  </p>
                  {quickNewItems.map((item) => (
                    <DropdownMenuItem
                      key={item.label}
                      onClick={() => navigate(item.to)}
                      className="rounded-[10px] px-2.5 py-2 text-xs gap-2.5 cursor-pointer"
                    >
                      <item.icon className="h-3.5 w-3.5 text-forest dark:text-sage shrink-0" />
                      <span>{item.label}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Notifications Bell with unread dot + grouped dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                  className="relative w-10 h-11 sm:w-11 lg:w-9 lg:h-9 rounded-full flex items-center justify-center text-ink hover:bg-surface-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 end-2.5 lg:top-2 lg:end-2 h-2 w-2 rounded-full bg-error ring-2 ring-surface"
                    />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[min(360px,calc(100vw-20px))] sm:w-[370px] p-0 overflow-hidden">
                <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-surface">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-ink">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-forest-soft text-forest dark:text-sage text-[10px] font-semibold tabular-nums">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={unreadCount === 0}
                    onClick={() => markAllAdminNotificationsRead().then(setNotifications)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-forest dark:text-sage hover:underline disabled:opacity-45 disabled:no-underline cursor-pointer"
                  >
                    <Check className="h-3 w-3" />
                    Mark all read
                  </button>
                </div>

                <div className="max-h-[360px] overflow-y-auto divide-y divide-line">
                  {groupedNotifications.length === 0 ? (
                    <div className="py-8 px-4 text-center text-xs text-muted-text">
                      You&apos;re all caught up. No notifications right now.
                    </div>
                  ) : (
                    groupedNotifications.map((group) => (
                      <div key={group.category} className="py-1.5">
                        <div className="px-4 py-1.5 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-text">
                            <group.icon className="h-3 w-3" />
                            {group.label}
                          </span>
                          <span className="text-[10px] text-muted-text tabular-nums">
                            {group.items.length}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          {group.items.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                markAdminNotificationRead(n.id).then(setNotifications);
                                navigate(n.to);
                              }}
                              className={cn(
                                'w-full text-start px-4 py-2.5 flex items-start gap-2.5 hover:bg-surface-subtle transition-colors cursor-pointer',
                                !n.read && 'bg-surface-tint/80'
                              )}
                            >
                              <span
                                className={cn(
                                  'mt-0.5 h-6 w-6 rounded-lg flex items-center justify-center shrink-0',
                                  group.toneClass
                                )}
                              >
                                <group.icon className="h-3 w-3" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-ink truncate">
                                    {n.title}
                                  </span>
                                  {!n.read && (
                                    <span className="h-1.5 w-1.5 rounded-full bg-forest shrink-0" />
                                  )}
                                </span>
                                <span className="block text-[11px] text-muted-text mt-0.5 line-clamp-2">
                                  {n.description}
                                </span>
                                <span className="block text-[10px] text-muted-text mt-1">
                                  {n.createdAt}
                                </span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Help menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Help & resources"
                  className="w-10 h-11 sm:w-11 lg:w-9 lg:h-9 rounded-full flex items-center justify-center text-ink hover:bg-surface-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
                >
                  <HelpCircle className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 p-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-text px-2.5 py-1.5">
                  Help &amp; Workspace
                </p>
                <DropdownMenuItem
                  onClick={() => setSearchOpen(true)}
                  className="rounded-[10px] px-2.5 py-2 text-xs justify-between cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Keyboard className="h-3.5 w-3.5 text-muted-text" />
                    Command palette
                  </span>
                  <kbd className="text-[10px] font-mono text-muted-text">⌘K</kbd>
                </DropdownMenuItem>
                {hasAccess('customers') && (
                  <DropdownMenuItem
                    onClick={() => navigate('/admin/support')}
                    className="rounded-[10px] px-2.5 py-2 text-xs gap-2 cursor-pointer"
                  >
                    <Inbox className="h-3.5 w-3.5 text-muted-text" />
                    <span>Customer Support Inbox</span>
                  </DropdownMenuItem>
                )}
                {hasAccess('settings') && (
                  <DropdownMenuItem
                    onClick={() => navigate('/admin/settings?tab=audit')}
                    className="rounded-[10px] px-2.5 py-2 text-xs gap-2 cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5 text-muted-text" />
                    <span>Audit &amp; Activity Log</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() => navigate('/')}
                  className="rounded-[10px] px-2.5 py-2 text-xs justify-between cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Store className="h-3.5 w-3.5 text-muted-text" />
                    View live storefront
                  </span>
                  <ArrowUpRight className="h-3 w-3 text-muted-text" />
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-text px-2.5 py-1">
                  Switch Demo Role
                </p>
                {(['Super Admin', 'Manager', 'Support', 'Content Editor'] as AdminRole[]).map((role) => (
                  <DropdownMenuItem
                    key={role}
                    onClick={() => void switchRoleDemo(role)}
                    className="rounded-[10px] px-2.5 py-1.5 text-xs justify-between cursor-pointer"
                  >
                    <span>{role}</span>
                    {adminUser.role === role && (
                      <Check className="h-3.5 w-3.5 text-forest dark:text-sage" />
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-10 h-11 sm:w-11 lg:w-9 lg:h-9 rounded-full flex items-center justify-center text-ink hover:bg-surface-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas — begins cleanly below the 56px sticky topbar */}
        <main className="flex-1 px-4 sm:px-6 pt-6 pb-10 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Command Palette (Cmd/Ctrl+K) */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="sm:max-w-xl p-0 overflow-hidden gap-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Admin Command Palette</DialogTitle>
          </DialogHeader>

          <div className="px-4 py-3 border-b border-line flex items-center gap-2.5 bg-surface">
            <Search className="h-4 w-4 text-muted-text shrink-0" />
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Jump to a page, search orders, products, customers, or run an action..."
              className="flex-1 bg-transparent text-sm text-ink placeholder:text-muted-text focus:outline-none"
            />
            <kbd className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-surface-tint border border-line text-[10px] font-mono text-muted-text">
              ESC
            </kbd>
          </div>

          <div className="max-h-[440px] overflow-y-auto p-3 space-y-4 text-xs">
            {/* Quick Actions */}
            {filteredQuickActions.length > 0 && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-text">
                  Quick Actions
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {filteredQuickActions.map((qa) => (
                    <button
                      key={qa.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(qa.to);
                      }}
                      className="text-start px-3 py-2.5 min-h-[44px] rounded-[14px] border border-line bg-surface-tint/60 hover:border-forest/40 hover:bg-forest-soft/50 transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <span className="h-7 w-7 rounded-lg bg-forest text-white flex items-center justify-center shrink-0">
                        <qa.icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-ink truncate">{qa.label}</span>
                        <span className="block text-[10px] text-muted-text truncate">
                          {qa.subtitle}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Jump to Admin Page */}
            {filteredPages.length > 0 && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-text">
                  {searchQuery.trim() ? 'Matching Pages' : 'Jump to Page'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {filteredPages.map((page) => (
                    <button
                      key={page.to}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(page.to);
                      }}
                      className="w-full text-start px-3 py-2 min-h-[44px] sm:min-h-0 rounded-[12px] hover:bg-surface-subtle flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <page.icon className="h-3.5 w-3.5 text-forest dark:text-sage shrink-0" />
                        <span className="font-medium text-ink truncate">{page.label}</span>
                      </span>
                      <span className="text-[10px] text-muted-text shrink-0">{page.group}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Orders */}
            {searchResults.orders.length > 0 && hasAccess('sales') && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-text">
                  Orders
                </p>
                {searchResults.orders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/admin/orders/${o.id}`);
                    }}
                    className="w-full text-start px-3 py-2.5 min-h-[44px] sm:min-h-0 rounded-[12px] hover:bg-surface-subtle flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="min-w-0 truncate">
                      <strong className="font-mono text-ink">{o.orderNumber}</strong> ·{' '}
                      <span className="text-ink">{o.customerName}</span>
                    </span>
                    <span className="tabular-nums text-muted-text shrink-0">
                      ${o.total.toFixed(2)} · {o.status}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Products */}
            {searchResults.products.length > 0 && hasAccess('catalog') && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-text">
                  Products
                </p>
                {searchResults.products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/admin/products/${p.id}`);
                    }}
                    className="w-full text-start px-3 py-2 min-h-[44px] sm:min-h-0 rounded-[12px] hover:bg-surface-subtle flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {p.images[0]?.url ? (
                        <img
                          src={p.images[0].url}
                          alt={p.title}
                          className="w-7 h-7 rounded-lg object-cover bg-surface-subtle shrink-0"
                        />
                      ) : (
                        <Package className="h-4 w-4 text-muted-text shrink-0" />
                      )}
                      <span className="min-w-0 truncate">
                        <strong className="text-ink">{p.title}</strong> ·{' '}
                        <span className="font-mono text-muted-text">{p.sku}</span>
                      </span>
                    </span>
                    <span className="tabular-nums text-muted-text shrink-0">
                      ${p.price.toFixed(2)} · {p.stock} left
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Customers */}
            {searchResults.customers.length > 0 && hasAccess('customers') && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-text">
                  Customers
                </p>
                {searchResults.customers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/admin/customers/${c.id}`);
                    }}
                    className="w-full text-start px-3 py-2.5 min-h-[44px] sm:min-h-0 rounded-[12px] hover:bg-surface-subtle flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="min-w-0 truncate">
                      <strong className="text-ink">{c.name}</strong> ·{' '}
                      <span className="text-muted-text">{c.email}</span>
                    </span>
                    <span className="tabular-nums text-muted-text shrink-0">
                      {c.ordersCount} orders
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!hasSearchMatches && (
              <p className="text-center py-8 text-muted-text">
                No matching pages, actions, orders, products, or customers found.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
