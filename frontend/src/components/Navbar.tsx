import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import {
  getLiveCategories,
  getLiveFullSettings,
  getLiveMenus,
  useStoreSync,
} from '@/src/api/sharedStore';
import { STORE_CONFIG } from '@/src/config/store';
import { useAuth } from '@/src/context/AuthContext';
import { useCart } from '@/src/context/CartContext';
import { CurrencyCode, LOCALE_OPTIONS, useLocale } from '@/src/context/LocaleContext';
import { useUI } from '@/src/context/UIContext';
import { CATEGORY_IMAGES, SITE_IMAGES } from '@/src/data/images';
import { cn } from '@/src/lib/utils';
import { FashionImage } from './FashionImage';
import { SearchBar } from './SearchBar';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from './ui/sheet';

const MEGA_SHOP = [
  { label: 'Women', desc: 'Linen dresses, tailoring & knitwear', to: '/category/women', image: CATEGORY_IMAGES['women'].url },
  { label: 'Men', desc: 'Washed shirts, blazers & loafers', to: '/category/men', image: CATEGORY_IMAGES['men'].url },
  { label: 'Home & Living', desc: 'Candles, ceramics & organic textiles', to: '/category/home-living', image: CATEGORY_IMAGES['home-living'].url },
  { label: 'Beauty', desc: 'Clean botanical serums & parfum', to: '/category/beauty', image: CATEGORY_IMAGES['beauty'].url },
  { label: 'Accessories', desc: 'Handbags, gold hoops & eyewear', to: '/category/accessories', image: CATEGORY_IMAGES['accessories'].url },
];

const MEGA_COLLECTIONS = [
  { label: 'Spring Edit', desc: 'Sunlit linen, sage & cream neutrals', to: '/collections/spring-edit' },
  { label: 'New Arrivals', desc: 'Freshly arrived pieces this week', to: '/collections/new-arrivals' },
  { label: 'Best Sellers', desc: 'Most worn by the Lumora community', to: '/collections/best-sellers' },
  { label: 'Spring Sale (Up to 40% Off)', desc: 'Limited-time seasonal savings', to: '/collections/deals' },
];

export function BotanicalMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <g fill="var(--token-forest)">
        <ellipse cx="16" cy="7" rx="3.1" ry="5.5" />
        <ellipse cx="16" cy="25" rx="3.1" ry="5.5" />
        <ellipse cx="7" cy="16" rx="5.5" ry="3.1" />
        <ellipse cx="25" cy="16" rx="5.5" ry="3.1" />
        <ellipse cx="9.6" cy="9.6" rx="2.9" ry="5" transform="rotate(-45 9.6 9.6)" />
        <ellipse cx="22.4" cy="22.4" rx="2.9" ry="5" transform="rotate(-45 22.4 22.4)" />
        <ellipse cx="22.4" cy="9.6" rx="2.9" ry="5" transform="rotate(45 22.4 9.6)" />
        <ellipse cx="9.6" cy="22.4" rx="2.9" ry="5" transform="rotate(45 9.6 22.4)" />
      </g>
      <circle cx="16" cy="16" r="2.2" fill="var(--token-cream)" />
    </svg>
  );
}

export function Navbar() {
  const { itemCount } = useCart();
  const { user } = useAuth();
  const { currency, setCurrency } = useLocale();
  const { openMiniCart, searchOverlayOpen, setSearchOverlayOpen } = useUI();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeMega, setActiveMega] = useState<'shop' | 'collections' | null>(null);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);

  useStoreSync(['content', 'categories', 'settings']);
  const liveBrandName = getLiveFullSettings().brandName || STORE_CONFIG.brandName;
  const liveBrandSpaced = liveBrandName.toUpperCase().split('').join(' ');

  const liveCategories = getLiveCategories();
  const baseCategorySlugs = new Set(['women', 'men', 'home-living', 'beauty', 'accessories']);
  const customMegaShop = (liveCategories || [])
    .filter((c) => !c.parentId && !baseCategorySlugs.has(c.slug))
    .map((c) => ({
      label: c.name,
      desc: c.seoDescription || 'Curated studio edit',
      to: `/category/${c.slug}`,
      image: c.imageUrl || SITE_IMAGES.ogDefault.url,
    }));
  const liveMegaShop = [...MEGA_SHOP, ...customMegaShop];

  const liveMenus = getLiveMenus();
  const standardHeaderUrls = new Set([
    '/shop',
    '/collections/spring-edit',
    '/collections/new-arrivals',
    '/collections/deals',
    '/about',
  ]);
  const extraHeaderLinks = (liveMenus?.header || []).filter(
    (m) => !m.parentId && !standardHeaderUrls.has(m.url)
  );

  // Sticky navbar hide on scroll down, show on scroll up
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      if (currentY < 100 || activeMega || searchOverlayOpen || menuOpen) {
        setHiddenOnScroll(false);
      } else if (currentY > lastY + 8) {
        setHiddenOnScroll(true);
      } else if (currentY < lastY - 8) {
        setHiddenOnScroll(false);
      }
      lastY = currentY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeMega, searchOverlayOpen, menuOpen]);

  // Close overlays on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMega(null);
        setSearchOverlayOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchOverlayOpen]);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 bg-cream/90 backdrop-blur-md transition-transform duration-200 ease-lumora',
        hiddenOnScroll ? '-translate-y-full' : 'translate-y-0'
      )}
      onMouseLeave={() => setActiveMega(null)}
    >
      <div className="container-lumora h-[72px] flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Mobile Menu Trigger */}
        <div className="flex items-center md:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open navigation menu"
                className="min-h-[44px] min-w-[44px] -ms-2 flex items-center justify-center text-ink cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[92vw] sm:w-[86vw] max-w-sm bg-cream overflow-y-auto">
              <SheetHeader className="pe-12">
                <SheetTitle className="flex items-center gap-2 font-display text-2xl tracking-[0.18em] text-forest">
                  <BotanicalMark className="w-5 h-5" />
                  <span>{liveBrandSpaced}</span>
                </SheetTitle>
              </SheetHeader>

              <div className="space-y-6 mt-3">
                <SearchBar onSelect={() => setMenuOpen(false)} />

                <nav aria-label="Mobile menu" className="flex flex-col divide-y divide-line">
                  <Link
                    to="/shop"
                    onClick={() => setMenuOpen(false)}
                    className="py-3.5 text-sm font-semibold text-ink hover:text-forest min-h-[44px] flex items-center"
                  >
                    Shop All
                  </Link>
                  {liveMegaShop.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      className="py-3 ps-3 text-sm text-muted-text hover:text-forest min-h-[44px] flex items-center"
                    >
                      {item.label}
                    </Link>
                  ))}
                  <Link
                    to="/collections/spring-edit"
                    onClick={() => setMenuOpen(false)}
                    className="py-3.5 text-sm font-medium text-ink hover:text-forest min-h-[44px] flex items-center"
                  >
                    Collections
                  </Link>
                  <Link
                    to="/collections/new-arrivals"
                    onClick={() => setMenuOpen(false)}
                    className="py-3.5 text-sm font-medium text-ink hover:text-forest min-h-[44px] flex items-center"
                  >
                    New Arrivals
                  </Link>
                  <Link
                    to="/collections/deals"
                    onClick={() => setMenuOpen(false)}
                    className="py-3.5 text-sm font-medium text-forest min-h-[44px] flex items-center"
                  >
                    Deals (Up to 40% Off)
                  </Link>
                  <Link
                    to="/about"
                    onClick={() => setMenuOpen(false)}
                    className="py-3.5 text-sm font-medium text-ink hover:text-forest min-h-[44px] flex items-center"
                  >
                    About
                  </Link>
                  <Link
                    to="/track-order"
                    onClick={() => setMenuOpen(false)}
                    className="py-3.5 text-sm font-medium text-ink hover:text-forest min-h-[44px] flex items-center"
                  >
                    Track Order
                  </Link>
                  <Link
                    to="/loyalty"
                    onClick={() => setMenuOpen(false)}
                    className="py-3.5 text-sm font-medium text-ink hover:text-forest min-h-[44px] flex items-center"
                  >
                    Loyalty Circle
                  </Link>
                  <Link
                    to="/help"
                    onClick={() => setMenuOpen(false)}
                    className="py-3.5 text-sm font-medium text-ink hover:text-forest min-h-[44px] flex items-center"
                  >
                    Help Center
                  </Link>
                </nav>

                <div className="pt-2 border-t border-line space-y-1.5">
                  <label htmlFor="mobile-currency-select" className="text-xs font-semibold text-muted-text">
                    Currency &amp; Region
                  </label>
                  <select
                    id="mobile-currency-select"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full h-11 rounded-[14px] border border-line bg-surface px-4 text-xs font-medium text-ink"
                  >
                    {Object.values(LOCALE_OPTIONS).map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Zone 1: Brand Mark + Wordmark */}
        <Link
          to="/"
          onClick={() => setActiveMega(null)}
          className="flex items-center gap-2 sm:gap-2.5 text-ink whitespace-nowrap shrink-0"
        >
          <BotanicalMark className="w-6 h-6" />
          <span className="font-display text-lg sm:text-xl lg:text-2xl font-semibold tracking-[0.12em] lg:tracking-[0.2em]">
            {liveBrandName}
          </span>
        </Link>

        {/* Zone 2: Centered Links with Mega Menu triggers */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-3.5 lg:gap-7 text-xs lg:text-sm font-medium text-muted-text min-w-0">
          <div
            onMouseEnter={() => setActiveMega('shop')}
            className="relative flex items-center"
          >
            <NavLink
              to="/shop"
              onClick={() => setActiveMega(null)}
              className="inline-flex items-center gap-1 hover:text-forest transition-colors whitespace-nowrap shrink-0 py-1.5"
            >
              <span>Shop</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-200',
                  activeMega === 'shop' && 'rotate-180 text-forest'
                )}
              />
            </NavLink>
          </div>

          <div
            onMouseEnter={() => setActiveMega('collections')}
            className="relative flex items-center"
          >
            <NavLink
              to="/collections/spring-edit"
              onClick={() => setActiveMega(null)}
              className="inline-flex items-center gap-1 hover:text-forest transition-colors whitespace-nowrap shrink-0 py-1.5"
            >
              <span>Collections</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-200',
                  activeMega === 'collections' && 'rotate-180 text-forest'
                )}
              />
            </NavLink>
          </div>

          <NavLink
            to="/collections/new-arrivals"
            onMouseEnter={() => setActiveMega(null)}
            className="hover:text-forest transition-colors whitespace-nowrap shrink-0 py-1.5"
          >
            New Arrivals
          </NavLink>

          <NavLink
            to="/collections/deals"
            onMouseEnter={() => setActiveMega(null)}
            className="hover:text-forest transition-colors whitespace-nowrap shrink-0 py-1.5"
          >
            Deals
          </NavLink>

          <NavLink
            to="/about"
            onMouseEnter={() => setActiveMega(null)}
            className={({ isActive }) =>
              cn(
                'hover:text-forest transition-colors whitespace-nowrap shrink-0 py-1.5',
                isActive && 'text-forest font-semibold'
              )
            }
          >
            About
          </NavLink>
          {extraHeaderLinks.map((m) => (
            <NavLink
              key={m.id}
              to={m.url}
              onMouseEnter={() => setActiveMega(null)}
              className={({ isActive }) =>
                cn(
                  'hover:text-forest transition-colors whitespace-nowrap shrink-0 py-1.5',
                  isActive && 'text-forest font-semibold'
                )
              }
            >
              {m.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Icons & Header Currency Switcher */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <label htmlFor="header-currency-select" className="sr-only">
            Currency
          </label>
          <select
            id="header-currency-select"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            aria-label="Select store currency"
            className="hidden lg:inline-block h-9 px-2.5 rounded-full text-xs font-medium text-muted-text hover:text-forest hover:bg-surface-subtle bg-transparent cursor-pointer"
          >
            {Object.values(LOCALE_OPTIONS).map((opt) => (
              <option key={opt.code} value={opt.code} className="bg-surface text-ink">
                {opt.code} {opt.symbol}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSearchOverlayOpen(!searchOverlayOpen)}
            aria-label={searchOverlayOpen ? 'Close search' : 'Open search'}
            aria-expanded={searchOverlayOpen}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            {searchOverlayOpen ? (
              <X className="h-[19px] w-[19px]" />
            ) : (
              <Search className="h-[19px] w-[19px]" />
            )}
          </button>

          <Link
            to={user ? '/account' : '/auth'}
            aria-label={user ? 'My account' : 'Sign in'}
            className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink hover:bg-surface-subtle transition-colors"
          >
            <User className="h-[19px] w-[19px]" />
          </Link>

          <button
            type="button"
            onClick={openMiniCart}
            aria-label={`Open shopping bag (${itemCount} items)`}
            className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            <ShoppingBag className="h-[19px] w-[19px]" />
            <span className="absolute top-1.5 end-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-blush text-ink text-[10px] font-bold flex items-center justify-center tabular-nums">
              {itemCount}
            </span>
          </button>
        </div>
      </div>

      {/* Expanding Search Overlay */}
      {searchOverlayOpen && (
        <div className="border-t border-line bg-cream/98 backdrop-blur-md">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4">
            <SearchBar autoFocus onSelect={() => setSearchOverlayOpen(false)} />
          </div>
        </div>
      )}

      {/* Mega Menu Dropdown (Desktop) */}
      {activeMega && !searchOverlayOpen && (
        <div className="hidden md:block absolute inset-x-0 top-full bg-surface/98 backdrop-blur-md border-b border-line shadow-floating z-40">
          <div className="container-lumora py-7">
            {activeMega === 'shop' ? (
              <div className={cn('grid gap-6', liveMegaShop.length > 5 ? 'grid-cols-6' : 'grid-cols-5')}>
                {liveMegaShop.map((cat) => (
                  <Link
                    key={cat.to}
                    to={cat.to}
                    onClick={() => setActiveMega(null)}
                    className="group flex flex-col items-center text-center p-3 rounded-[24px] hover:bg-cream transition-colors"
                  >
                    <div className="w-20 h-20 rounded-full overflow-hidden bg-surface-tint border border-line mb-3 group-hover:scale-105 transition-transform">
                      <FashionImage
                        src={cat.image}
                        alt={cat.label}
                        focalPoint="center top"
                        width={160}
                        height={160}
                      />
                    </div>
                    <p className="text-sm font-semibold text-ink group-hover:text-forest">
                      {cat.label}
                    </p>
                    <p className="text-xs text-muted-text mt-0.5 line-clamp-2">{cat.desc}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-12 gap-8 items-center">
                <div className="col-span-7 grid grid-cols-2 gap-4">
                  {MEGA_COLLECTIONS.map((col) => (
                    <Link
                      key={col.label}
                      to={col.to}
                      onClick={() => setActiveMega(null)}
                      className="group p-4 rounded-[24px] border border-line bg-cream/60 hover:bg-cream transition-colors flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink group-hover:text-forest">
                          {col.label}
                        </p>
                        <p className="text-xs text-muted-text mt-1">{col.desc}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-forest shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  ))}
                </div>
                <div className="col-span-5 rounded-[24px] bg-forest text-white p-6 flex items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="eyebrow text-blush">
                      Limited Time Offer
                    </p>
                    <h4 className="type-h3 text-white">Spring Sale — Up to 40% Off</h4>
                    <Link
                      to="/collections/deals"
                      onClick={() => setActiveMega(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blush hover:underline pt-1"
                    >
                      <span>Explore Deals</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div className="w-20 h-20 rounded-full bg-blush text-ink flex flex-col items-center justify-center shrink-0">
                    <span className="font-display text-2xl font-bold leading-none">40%</span>
                    <span className="text-xs font-semibold uppercase">Off</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
