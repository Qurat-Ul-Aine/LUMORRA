import { Link } from 'react-router-dom';
import { Award, Globe, Headphones, Instagram, Star } from 'lucide-react';
import { getLiveFullSettings, getLiveMenus, useStoreSync } from '@/src/api/sharedStore';
import { STORE_CONFIG } from '@/src/config/store';
import { CurrencyCode, LOCALE_OPTIONS, useLocale } from '@/src/context/LocaleContext';
import { BotanicalMark } from './Navbar';

export function Footer() {
  const { currency, setCurrency } = useLocale();
  useStoreSync(['content', 'settings']);
  const liveSettings = getLiveFullSettings();
  const liveBrandName = liveSettings.brandName || STORE_CONFIG.brandName;
  const liveMenus = getLiveMenus();
  const standardUrls = new Set([
    '/shipping',
    '/return-policy',
    '/size-guide',
    '/track-order',
    '/privacy',
    '/terms',
    '/cookies',
  ]);
  const extraFooterLinks = (liveMenus?.footer || []).filter((m) => !m.parentId && !standardUrls.has(m.url));

  const pillars = [
    {
      icon: Award,
      title: 'Quality You Can Trust',
      desc: 'Natural materials vetted by our buyers.',
    },
    {
      icon: Headphones,
      title: 'Customer Care',
      desc: `${STORE_CONFIG.contact.replySla} · ${STORE_CONFIG.contact.hours}`,
    },
    {
      icon: Star,
      title: 'Verified Reviews',
      desc: 'Real fit notes from confirmed buyers.',
    },
    {
      icon: Globe,
      title: 'Traceable Sourcing',
      desc: 'Small-batch studios & plastic-free mailers.',
    },
  ];

  const columns = [
    {
      heading: 'Shop',
      links: [
        { label: 'Women', to: '/category/women' },
        { label: 'Men', to: '/category/men' },
        { label: 'Home & Living', to: '/category/home-living' },
        { label: 'Beauty', to: '/category/beauty' },
        { label: 'Accessories', to: '/category/accessories' },
        { label: 'Gift Cards', to: '/gift-cards' },
      ],
    },
    {
      heading: 'Customer Care',
      links: [
        { label: 'Help Center', to: '/help' },
        { label: 'Track Order', to: '/track-order' },
        { label: 'Shipping & Delivery', to: '/shipping' },
        { label: 'Returns & Refunds', to: '/return-policy' },
        { label: 'Start a Return', to: '/returns/new' },
        { label: 'Size Guide', to: '/size-guide' },
        { label: 'FAQ', to: '/faq' },
        { label: 'Contact Us', to: '/contact' },
        ...extraFooterLinks.map((m) => ({ label: m.label, to: m.url })),
      ],
    },
    {
      heading: 'Company',
      links: [
        { label: 'Our Story', to: '/about' },
        { label: 'Loyalty Circle', to: '/loyalty' },
        { label: 'Refer a Friend', to: '/referrals' },
        { label: 'Sustainability', to: '/sustainability' },
        { label: 'Boutique Locator', to: '/stores' },
        { label: 'Careers', to: '/careers' },
      ],
    },
    {
      heading: 'Legal',
      links: [
        { label: 'Privacy Policy', to: liveSettings.legalLinks?.privacyUrl || '/privacy' },
        { label: 'Terms of Service', to: liveSettings.legalLinks?.termsUrl || '/terms' },
        { label: 'Cookie Policy', to: liveSettings.legalLinks?.cookiesUrl || '/cookies' },
        { label: 'Return Guarantee', to: liveSettings.legalLinks?.returnsUrl || '/shipping-returns' },
      ],
    },
  ];

  return (
    <footer className="no-print bg-cream mt-8 pb-20 md:pb-10">
      <div className="container-lumora pt-2 pb-8">
        {/* Trust Footer Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-line sm:gap-6 lg:gap-0 py-7 border-b border-line">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="flex items-start gap-3 py-4 sm:py-1 lg:px-6 first:lg:ps-0 last:lg:pe-0">
                <Icon className="h-6 w-6 text-forest shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-sans text-sm font-semibold text-ink">{p.title}</h4>
                  <p className="text-xs text-muted-text mt-0.5 leading-snug">{p.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Main 4-Column Footer */}
        <div className="py-10 grid grid-cols-1 md:grid-cols-12 gap-8 border-b border-line">
          <div className="md:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 text-ink">
              <BotanicalMark className="w-6 h-6" />
              <span className="font-display text-2xl font-semibold tracking-[0.2em]">
                {liveBrandName}
              </span>
            </Link>
            <p className="text-xs text-muted-text max-w-xs leading-relaxed">
              {STORE_CONFIG.subTagline} Linen clothing, leather handbags, clean skincare, and stoneware home goods.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={STORE_CONFIG.socialLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Lumora on Instagram"
                className="min-w-[44px] min-h-[44px] lg:min-w-[40px] lg:min-h-[40px] rounded-full border border-line bg-surface flex items-center justify-center text-ink hover:border-forest hover:text-forest transition-colors"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <Link
                to="/help"
                aria-label="Customer Care Help Center"
                className="px-3.5 min-h-[44px] lg:min-h-[40px] rounded-full border border-line bg-surface inline-flex items-center text-xs font-medium text-ink hover:border-forest hover:text-forest transition-colors"
              >
                Help Center
              </Link>
              <label className="sr-only" htmlFor="footer-currency">
                Select store currency
              </label>
              <select
                id="footer-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="min-h-[44px] lg:min-h-[40px] px-3 rounded-full border border-line bg-surface text-xs font-medium text-ink hover:border-forest cursor-pointer transition-colors"
              >
                {Object.values(LOCALE_OPTIONS).map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.code} ({opt.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6">
            {columns.map((col) => (
              <div key={col.heading} className="space-y-3">
                <h5 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink">
                  {col.heading}
                </h5>
                <ul className="space-y-0.5 sm:space-y-2">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="text-xs text-muted-text hover:text-forest transition-colors min-h-[44px] sm:min-h-0 inline-flex items-center sm:py-0.5"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Badges & Copyright */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-text">
          <p className="text-center sm:text-start">© {new Date().getFullYear()} {liveBrandName}. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
            {['Visa', 'Mastercard', 'PayPal', 'Apple Pay', ...(liveSettings.enableCod === false ? [] : ['COD'])].map((method) => (
              <span
                key={method}
                className="px-3 py-1 rounded-full border border-line bg-surface text-xs font-medium text-ink"
              >
                {method}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
