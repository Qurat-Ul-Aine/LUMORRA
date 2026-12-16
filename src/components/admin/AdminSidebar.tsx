import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  Boxes,
  ChevronDown,
  ChevronsUpDown,
  CreditCard,
  Feather,
  FilePlus2,
  FileText,
  FolderTree,
  Gift,
  History,
  Images,
  Inbox,
  LayoutGrid,
  LayoutTemplate,
  ListTree,
  LogOut,
  Mail,
  Megaphone,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Percent,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Store,
  Truck,
  UserCircle,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { BotanicalMark } from '@/src/components/Navbar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { cn } from '@/src/lib/utils';
import { AdminPermissionSection } from '@/src/types/admin';

type Item = {
  label: string;
  to: string;
  icon: LucideIcon;
  badgeKey?: string;
  end?: boolean;
  defaultTab?: boolean;
};

type Group = {
  section: AdminPermissionSection;
  title: string;
  items: Item[];
};

const GROUPS: Group[] = [
  {
    section: 'overview',
    title: 'Overview',
    items: [
      { label: 'Dashboard', to: '/admin', icon: LayoutGrid, end: true },
      { label: 'Reports & Analytics', to: '/admin/reports', icon: BarChart3 },
    ],
  },
  {
    section: 'catalog',
    title: 'Catalog',
    items: [
      { label: 'Products', to: '/admin/products', icon: Package },
      { label: 'Categories & Collections', to: '/admin/categories', icon: FolderTree },
      { label: 'Inventory', to: '/admin/inventory', icon: Boxes },
    ],
  },
  {
    section: 'sales',
    title: 'Sales',
    items: [
      { label: 'Orders', to: '/admin/orders', icon: ShoppingBag, badgeKey: 'orders' },
      { label: 'Draft Orders', to: '/admin/draft-orders', icon: FilePlus2 },
      { label: 'Abandoned Checkouts', to: '/admin/abandoned-checkouts', icon: ShoppingCart },
      { label: 'Returns', to: '/admin/returns', icon: RotateCcw, badgeKey: 'returns' },
    ],
  },
  {
    section: 'customers',
    title: 'Customers',
    items: [
      { label: 'Customers', to: '/admin/customers', icon: Users },
      { label: 'Reviews', to: '/admin/reviews', icon: Sparkles, badgeKey: 'reviews' },
      { label: 'Support Inbox', to: '/admin/support', icon: Inbox, badgeKey: 'support' },
    ],
  },
  {
    section: 'marketing',
    title: 'Marketing',
    items: [
      {
        label: 'Discounts & Coupons',
        to: '/admin/marketing?tab=discounts',
        icon: Percent,
        defaultTab: true,
      },
      { label: 'Homepage Content', to: '/admin/marketing?tab=homepage', icon: LayoutTemplate },
      { label: 'Newsletter', to: '/admin/marketing?tab=newsletter', icon: Mail },
      { label: 'Popups & Banners', to: '/admin/marketing?tab=popups', icon: Megaphone },
    ],
  },
  {
    section: 'content',
    title: 'Content',
    items: [
      { label: 'Pages', to: '/admin/content?tab=pages', icon: FileText, defaultTab: true },
      { label: 'Blog', to: '/admin/content?tab=blog', icon: Feather },
      { label: 'Navigation', to: '/admin/content?tab=menus', icon: ListTree },
      { label: 'Media Library', to: '/admin/content?tab=media', icon: Images },
    ],
  },
  {
    section: 'finance',
    title: 'Finance',
    items: [
      { label: 'Payments', to: '/admin/finance?tab=methods', icon: CreditCard, defaultTab: true },
      { label: 'Gift Cards', to: '/admin/finance?tab=gift-cards', icon: Gift },
      { label: 'Taxes & Invoices', to: '/admin/finance?tab=taxes', icon: Receipt },
    ],
  },
  {
    section: 'settings',
    title: 'Settings',
    items: [
      { label: 'Shipping', to: '/admin/settings?tab=shipping', icon: Truck },
      {
        label: 'Store Settings',
        to: '/admin/settings?tab=store',
        icon: SlidersHorizontal,
        defaultTab: true,
      },
      { label: 'Staff & Roles', to: '/admin/settings?tab=staff', icon: ShieldCheck },
      { label: 'Activity Log', to: '/admin/settings?tab=audit', icon: History },
    ],
  },
];

const read = (k: string, d: string) => {
  try {
    return localStorage.getItem(k) ?? d;
  } catch {
    return d;
  }
};

const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // ignore
  }
};

const TAB_ALIAS_MAP: Record<string, Record<string, string>> = {
  '/admin/marketing': {
    seo: 'discounts',
  },
  '/admin/content': {
    faqs: 'pages',
  },
  '/admin/finance': {
    overview: 'methods',
    transactions: 'methods',
    payments: 'methods',
    invoices: 'taxes',
  },
  '/admin/settings': {
    emails: 'store',
    'api-backups': 'store',
    marketplace: 'store',
    backups: 'store',
  },
};

export function isSidebarItemActive(item: Item, pathname: string, search: string): boolean {
  const [basePath, queryString] = item.to.split('?');
  if (item.end) {
    return pathname === basePath;
  }
  if (queryString) {
    if (basePath === '/admin/marketing' && pathname.startsWith('/admin/marketing/coupons')) {
      return Boolean(item.defaultTab);
    }
    if (pathname !== basePath) return false;
    const targetTab = new URLSearchParams(queryString).get('tab');
    const rawTab = new URLSearchParams(search).get('tab');
    const resolvedTab = rawTab ? (TAB_ALIAS_MAP[basePath]?.[rawTab] ?? rawTab) : null;
    if (resolvedTab) return resolvedTab === targetTab;
    return Boolean(item.defaultTab);
  }
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-forest-soft dark:bg-forest/25 border border-line">
        <BotanicalMark className="h-5 w-5" />
      </span>
      {!collapsed && (
        <span className="font-display text-[19px] font-semibold tracking-[0.2em] text-ink truncate">
          LUMORA
        </span>
      )}
    </div>
  );
}

function Content({
  collapsed,
  onToggleCollapse,
  onNavigate,
  badges,
  user,
  onLogout,
}: {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  badges: Record<string, number>;
  user: { name: string; role: string };
  onLogout?: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasAccess } = useAdminAuth();

  const [closed, setClosed] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(read('lumora-admin-groups', '{}'));
    } catch {
      return {};
    }
  });

  const toggleGroup = (title: string) =>
    setClosed((c) => {
      const next = { ...c, [title]: !c[title] };
      write('lumora-admin-groups', JSON.stringify(next));
      return next;
    });

  const initials = user.name
    .split(' ')
    .map((s) => s[0])
    .slice(0, 2)
    .join('');

  const visibleGroups = GROUPS.filter((g) => hasAccess(g.section));

  return (
    <div className="flex h-full flex-col overflow-hidden bg-surface border-e border-line">
      {/* Header */}
      <div
        className={cn(
          'flex h-14 shrink-0 items-center border-b border-line',
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <Logo collapsed={collapsed} />
        {!collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-muted-text hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Collapsed expand trigger */}
      {collapsed && onToggleCollapse && (
        <div className="hidden lg:flex justify-center pt-3 px-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
                className="flex h-9 w-10 items-center justify-center rounded-[12px] border border-line bg-surface-tint text-muted-text hover:text-forest hover:border-forest/40 transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Navigation */}
      <nav
        aria-label="Admin sidebar navigation"
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4 space-y-4 no-scrollbar"
      >
        {visibleGroups.map((group, gi) => {
          const isClosed = !collapsed && Boolean(closed[group.title]);
          return (
            <div
              key={group.title}
              className={cn(gi > 0 && collapsed && 'border-t border-line pt-3')}
            >
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  aria-expanded={!isClosed}
                  className="mb-1.5 flex w-full items-center justify-between px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-text hover:text-ink transition-colors cursor-pointer"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-200',
                      isClosed && '-rotate-90'
                    )}
                  />
                </button>
              )}

              {!isClosed && (
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const count = item.badgeKey ? badges[item.badgeKey] || 0 : 0;
                    const active = isSidebarItemActive(item, location.pathname, location.search);

                    const link = (
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onNavigate}
                        className={cn(
                          'group/item flex items-center gap-2.5 rounded-[12px] text-[13px] transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-forest',
                          collapsed
                            ? 'h-10 w-10 justify-center mx-auto'
                            : 'min-h-[44px] lg:min-h-0 lg:h-9 px-2',
                          active
                            ? collapsed
                              ? 'bg-forest text-white shadow-card'
                              : 'bg-forest-soft text-forest font-semibold dark:bg-forest/25 dark:text-sage'
                            : 'text-ink/80 font-medium hover:bg-surface-subtle hover:text-ink'
                        )}
                      >
                        <span
                          className={cn(
                            'relative flex items-center justify-center shrink-0 transition-colors',
                            collapsed
                              ? 'h-5 w-5'
                              : cn(
                                  'h-7 w-7 rounded-[9px]',
                                  active
                                    ? 'bg-forest text-white shadow-card'
                                    : 'bg-surface-tint text-muted-text group-hover/item:bg-surface group-hover/item:text-forest'
                                )
                          )}
                        >
                          <item.icon className="h-[15px] w-[15px]" strokeWidth={1.7} />
                          {collapsed && count > 0 && (
                            <span className="absolute -end-1.5 -top-1.5 h-2 w-2 rounded-full bg-blush ring-2 ring-surface" />
                          )}
                        </span>

                        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}

                        {!collapsed && count > 0 && (
                          <span
                            className={cn(
                              'flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
                              active
                                ? 'bg-forest text-white'
                                : 'bg-blush text-ink'
                            )}
                          >
                            {count > 99 ? '99+' : count}
                          </span>
                        )}
                      </NavLink>
                    );

                    return (
                      <li key={item.to}>
                        {collapsed ? (
                          <Tooltip>
                            <TooltipTrigger asChild>{link}</TooltipTrigger>
                            <TooltipContent side="right">
                              {item.label}
                              {count > 0 ? ` (${count})` : ''}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          link
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="shrink-0 space-y-2 border-t border-line p-3 bg-surface-tint/60">
        <NavLink
          to="/"
          target="_blank"
          onClick={onNavigate}
          className={cn(
            'flex items-center gap-2.5 rounded-[12px] border border-line bg-surface text-xs font-medium text-ink transition-colors hover:border-forest/40 hover:text-forest',
            collapsed ? 'h-10 w-10 justify-center mx-auto' : 'min-h-[44px] lg:min-h-0 lg:h-9 px-3'
          )}
          title="View storefront"
        >
          <Store className="h-4 w-4 text-forest dark:text-sage shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 truncate">View storefront</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-text" />
            </>
          )}
        </NavLink>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                'flex w-full items-center gap-2.5 rounded-[12px] p-1.5 text-start outline-none transition-colors hover:bg-surface cursor-pointer focus-visible:ring-2 focus-visible:ring-forest',
                collapsed && 'justify-center'
              )}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-semibold text-white">
                {initials}
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-ink">
                      {user.name}
                    </span>
                    <span className="block truncate text-[11px] text-muted-text">{user.role}</span>
                  </span>
                  <ChevronsUpDown className="h-3.5 w-3.5 text-muted-text shrink-0" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-56">
            <DropdownMenuItem
              onClick={() => {
                onNavigate?.();
                navigate('/admin/settings?tab=staff');
              }}
            >
              <UserCircle className="me-2 h-4 w-4 text-muted-text" />
              <span>Team &amp; profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                onNavigate?.();
                navigate('/admin/settings?tab=store');
              }}
            >
              <Settings className="me-2 h-4 w-4 text-muted-text" />
              <span>Store settings</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onLogout} className="text-error focus:text-error">
              <LogOut className="me-2 h-4 w-4" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export default function AdminSidebar({
  mobileOpen,
  setMobileOpen,
  badges = {},
  user = { name: 'Elena Vance', role: 'Super Admin' },
  onLogout,
}: {
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
  badges?: Record<string, number>;
  user?: { name: string; role: string };
  onLogout?: () => void;
}) {
  const [collapsed, setCollapsed] = useState(() => read('lumora-admin-collapsed', '0') === '1');
  const toggleCollapse = () =>
    setCollapsed((c) => {
      write('lumora-admin-collapsed', c ? '0' : '1');
      return !c;
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setMobileOpen]);

  return (
    <TooltipProvider delayDuration={100}>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={cn(
          'no-print relative z-30 hidden h-screen shrink-0 transition-[width] duration-200 ease-lumora lg:sticky lg:top-0 lg:block',
          collapsed ? 'w-[72px]' : 'w-[258px]'
        )}
        aria-label="Admin navigation"
      >
        <Content
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
          badges={badges}
          user={user}
          onLogout={onLogout}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-ink/45 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-[280px] max-w-[85vw] shadow-floating">
            <Content
              collapsed={false}
              onNavigate={() => setMobileOpen(false)}
              badges={badges}
              user={user}
              onLogout={onLogout}
            />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute end-2.5 top-2 h-10 w-10 rounded-full flex items-center justify-center text-muted-text hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </TooltipProvider>
  );
}
