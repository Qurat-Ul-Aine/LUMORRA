import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Gift,
  Leaf,
  Mail,
  MapPin,
  Navigation,
  Package,
  Phone,
  RotateCcw,
  Ruler,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { submitContactTicket } from '@/src/api/supportApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { openCookiePreferencesModal } from '@/src/components/CookieBanner';
import { SeoHead } from '@/src/components/SeoHead';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/src/components/ui/accordion';
import { Button } from '@/src/components/ui/button';
import { Chip } from '@/src/components/ui/chip';
import { Input } from '@/src/components/ui/input';
import { SelectField } from '@/src/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { Textarea } from '@/src/components/ui/textarea';
import { STORE_CONFIG } from '@/src/config/store';
import { useCart } from '@/src/context/CartContext';
import { useLocale } from '@/src/context/LocaleContext';
import { SITE_IMAGES } from '@/src/data/images';
import { cn } from '@/src/lib/utils';
import { Product } from '@/src/types';
import {
  getLiveCmsPageBySlug,
  getLiveFaqs,
  getLiveFullSettings,
  getLiveShippingSettings,
  useStoreSync,
} from '@/src/api/sharedStore';

function extractCmsParagraphs(html?: string): string[] {
  if (!html) return [];
  return html
    .split(/<\/p>|<\/div>|<\/li>|<br\s*\/?>/i)
    .map((chunk) => chunk.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function AboutPage() {
  useStoreSync(['content', 'settings']);
  const liveBrand = getLiveFullSettings().brandName || STORE_CONFIG.brandName;
  const cmsAbout = getLiveCmsPageBySlug('/about');
  const cmsParagraphs =
    cmsAbout && cmsAbout.versions.length > 0 ? extractCmsParagraphs(cmsAbout.contentHtml) : [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-12">
      <SeoHead
        title={cmsAbout?.seoTitle || 'Our Story & Values'}
        description={
          cmsAbout?.seoDescription ||
          'Learn how Lumora vets independent textile mills, leather workshops, botanical formulators, and ceramic studios.'
        }
        canonicalPath="/about"
      />
      <Breadcrumbs items={[{ label: 'Our Story' }]} />

      <div className="space-y-4 max-w-3xl">
        <p className="eyebrow">Our Story</p>
        <h1 className="type-h1 text-ink">
          Built around natural fibers, small workshops, and pieces made to hold up.
        </h1>
        <p className="type-body text-muted-text prose-measure">
          {liveBrand} partners directly with 14 independent ateliers across Europe, North America, and Japan—from flax weavers in Porto to vegetable-tanning workshops in Florence and small-batch botanical formulators in Portland. Every piece is photographed true to color, listed with exact material weights and care instructions, and shipped with 30-day tracked returns.
        </p>
        {cmsParagraphs.map((para, idx) => (
          <p key={idx} className="type-small text-ink/85 prose-measure">
            {para}
          </p>
        ))}
      </div>

      <div className="grid sm:grid-cols-3 gap-5">
        {[
          {
            title: 'Traceable Materials',
            desc: 'Every product page specifies fabric GSM, tannage, ceramic firing, or botanical origin—no vague blends.',
          },
          {
            title: 'Direct Studio Fulfilment',
            desc: 'Orders dispatch within 24–48 hours with encrypted checkout and insured door-to-door tracking.',
          },
          {
            title: '30-Day Home Trial',
            desc: 'Check fit and finish in natural daylight. Unused returns and size exchanges come with prepaid labels.',
          },
        ].map((card) => (
          <div key={card.title} className="rounded-[24px] border border-line bg-surface p-6 space-y-2.5 shadow-card">
            <ShieldCheck className="h-5 w-5 text-forest" />
            <h2 className="font-sans text-base font-semibold text-ink">{card.title}</h2>
            <p className="text-xs text-muted-text leading-relaxed">{card.desc}</p>
          </div>
        ))}
      </div>

      <section className="rounded-[24px] border border-line bg-surface p-6 sm:p-8 space-y-6 shadow-card">
        <div>
          <h2 className="type-h2 text-ink">Buying &amp; Quality Team</h2>
          <p className="type-small text-muted-text mt-1">
            The buyers and textile specialists behind every seasonal edit.
          </p>
        </div>
        <div className="grid sm:grid-cols-3 gap-5">
          {[
            {
              name: 'Nora Lindqvist',
              role: 'Head of Apparel & Textile Sourcing',
              city: 'London',
              note: 'Oversees European flax certifications and garment wash testing.',
            },
            {
              name: 'Mateo Alvarez',
              role: 'Leather Goods & Accessories Buyer',
              city: 'New York',
              note: 'Audits hardware durability, stitching density, and tannery standards.',
            },
            {
              name: 'Camille Moreau',
              role: 'Homeware & Botanical Lead',
              city: 'Paris',
              note: 'Works with ceramicists and clean fragrance formulators across Europe.',
            },
          ].map((member) => (
            <div key={member.name} className="rounded-[24px] bg-cream border border-line p-5 space-y-1.5">
              <p className="text-sm font-semibold text-ink">{member.name}</p>
              <p className="text-xs font-medium text-forest">{member.role} · {member.city}</p>
              <p className="text-xs text-muted-text leading-relaxed pt-1">{member.note}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  useStoreSync(['settings']);
  const liveSettings = getLiveFullSettings();
  const supportEmail = liveSettings.supportEmail || STORE_CONFIG.contact.email;
  const supportPhone = liveSettings.supportPhone || STORE_CONFIG.contact.phone;
  const hqAddress = liveSettings.storeAddress || STORE_CONFIG.contact.hqAddress;

  const [searchParams] = useSearchParams();
  const initialOrderId = searchParams.get('orderId') || '';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orderId, setOrderId] = useState(initialOrderId);
  const [topic, setTopic] = useState('Order Inquiry');
  const [message, setMessage] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [ticketConfirmation, setTicketConfirmation] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFieldError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError('Please provide a valid email address so our team can reply.');
      return;
    }
    if (message.trim().length < 10) {
      setFieldError('Please share at least a sentence or two about how we can help.');
      return;
    }
    setFieldError(null);
    setSubmitting(true);
    try {
      const res = await submitContactTicket({
        name: name.trim(),
        email: email.trim(),
        topic,
        orderId: orderId.trim() || undefined,
        message: message.trim(),
      });
      setTicketConfirmation(res.ticketId);
      toast.success(`Inquiry ${res.ticketId} received. ${STORE_CONFIG.contact.replySla}.`);
      setMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-10">
      <SeoHead
        title="Contact Customer Care"
        description="Reach the Lumora team by email, phone, or visit our New York, London, and Paris showrooms."
        canonicalPath="/contact"
      />
      <Breadcrumbs items={[{ label: 'Contact Us' }]} />

      <div className="grid md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-5">
          <h1 className="type-h1 text-ink">Customer Care</h1>
          <p className="type-small text-muted-text prose-measure">
            Reach our fit, order, or studio partnerships specialists directly. {STORE_CONFIG.contact.replySla} during business hours.
          </p>
          <div className="space-y-3 text-sm text-ink rounded-[24px] border border-line bg-surface p-5 shadow-card">
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-forest shrink-0" />
              <span className="tabular-nums">{supportPhone}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-forest shrink-0" />
              <span>{supportEmail}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 text-forest shrink-0" />
              <span>{STORE_CONFIG.contact.hours}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-forest shrink-0" />
              <span>{hqAddress}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-3 sm:gap-4">
            <Link
              to="/help"
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 text-xs font-semibold text-forest hover:underline"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Browse Help Center →</span>
            </Link>
            <Link
              to="/stores"
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 text-xs font-semibold text-forest hover:underline"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Boutique locator →</span>
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="md:col-span-7 rounded-[24px] border border-line bg-surface p-6 space-y-4 shadow-card"
        >
          <h2 className="type-h3 text-ink">Send a Message</h2>
          {ticketConfirmation && (
            <div
              role="status"
              className="rounded-[14px] border border-success-border bg-success-soft p-4 flex items-start gap-2.5 text-xs text-ink"
            >
              <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-success">
                  Ticket {ticketConfirmation} submitted
                </p>
                <p className="text-muted-text mt-0.5">
                  {STORE_CONFIG.contact.replySla} ({STORE_CONFIG.contact.hours}).
                </p>
              </div>
            </div>
          )}
          {fieldError && (
            <p role="alert" className="text-xs font-medium text-error bg-error-soft border border-error-border rounded-[14px] px-3.5 py-2.5">
              {fieldError}
            </p>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Your Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Hannah Mitchell"
              required
            />
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <SelectField
              label="Topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            >
              <option>Order Inquiry</option>
              <option>Sizing &amp; Fit Advice</option>
              <option>Returns &amp; Exchanges</option>
              <option>Press &amp; Studio Partnerships</option>
            </SelectField>
            <Input
              label="Order Number (optional)"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="LUM-2026-8412"
            />
          </div>
          <Textarea
            label="Message"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Include size, color, or parcel details so we can help quickly..."
            required
          />
          <Button type="submit" loading={submitting} size="lg">
            {submitting ? 'Sending...' : 'Send Message'}
          </Button>
        </form>
      </div>
    </div>
  );
}

export function ShippingPage() {
  const { formatMoney } = useLocale();
  useStoreSync(['settings', 'content']);
  const shipCfg = getLiveShippingSettings();
  const freeThreshold = shipCfg.freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold;
  const stdFee = shipCfg.standardShippingFee ?? STORE_CONFIG.standardShippingFee;
  const expFee = shipCfg.expressShippingFee ?? STORE_CONFIG.expressShippingFee;
  const activePickup = (shipCfg.pickupLocations || []).filter((p) => p.enabled);

  const rates = shipCfg.zones?.length
    ? shipCfg.zones.map((z) => {
        const stdRule = z.rates[0];
        const expRule = z.rates[1];
        return {
          region: `${z.name} (${z.countries.join(', ')})`,
          standard: stdRule?.estimatedDays || '2–4 business days',
          standardFee: `Free over ${formatMoney(freeThreshold)} (${formatMoney(stdRule?.fee ?? stdFee)} under)`,
          express: expRule ? `${expRule.estimatedDays} (${formatMoney(expRule.fee)})` : `1–2 Business Days (${formatMoney(expFee)})`,
        };
      })
    : [
        {
          region: 'United States & Canada',
          standard: '2–4 Business Days',
          standardFee: `Free over ${formatMoney(freeThreshold)} (${formatMoney(stdFee)} under)`,
          express: `1–2 Business Days (${formatMoney(expFee)})`,
        },
        {
          region: 'United Kingdom & European Union',
          standard: '2–3 Business Days',
          standardFee: `Free over ${formatMoney(freeThreshold)} (${formatMoney(stdFee)} under)`,
          express: `1–2 Business Days (${formatMoney(expFee)})`,
        },
        {
          region: 'Australia, UAE & Singapore',
          standard: '3–5 Business Days',
          standardFee: `Free over ${formatMoney(freeThreshold)} (${formatMoney(stdFee)} under)`,
          express: `2–3 Business Days (${formatMoney(expFee)})`,
        },
      ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8">
      <SeoHead
        title="Shipping & Delivery Rates"
        description="Worldwide shipping timelines, free-shipping threshold, and DHL Express priority rates."
        canonicalPath="/shipping"
      />
      <Breadcrumbs items={[{ label: 'Shipping & Delivery' }]} />

      <div className="space-y-2">
        <h1 className="type-h1 text-ink">Shipping &amp; Delivery</h1>
        <p className="type-small text-muted-text prose-measure">
          Orders placed before 2:00 PM local hub time dispatch the same business day with complimentary delivery over {formatMoney(freeThreshold)}.
        </p>
      </div>

      <div className="rounded-[24px] border border-line bg-surface overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-sm text-start">
            <thead className="bg-cream eyebrow text-muted-text">
              <tr>
                <th className="py-3.5 px-5 text-start">Destination</th>
                <th className="py-3.5 px-5 text-start">Standard Delivery</th>
                <th className="py-3.5 px-5 text-start">Standard Rate</th>
                <th className="py-3.5 px-5 text-start">Express Air</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rates.map((r) => (
                <tr key={r.region}>
                  <td className="py-4 px-5 font-medium text-ink">{r.region}</td>
                  <td className="py-4 px-5 text-muted-text">{r.standard}</td>
                  <td className="py-4 px-5 text-forest font-medium tabular-nums">{r.standardFee}</td>
                  <td className="py-4 px-5 text-muted-text tabular-nums">{r.express}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {activePickup.length > 0 && (
        <div className="rounded-[24px] border border-line bg-surface p-6 space-y-3 shadow-card">
          <h2 className="type-h3 text-ink">Complimentary Studio Pickup</h2>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            {activePickup.map((loc) => (
              <div key={loc.id} className="rounded-[14px] bg-cream border border-line p-4 space-y-1">
                <p className="font-semibold text-ink">{loc.name}</p>
                <p className="text-muted-text">{loc.address}</p>
                <p className="text-forest font-medium">{loc.hours} · {loc.prepTime}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-[24px] border border-line bg-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card">
        <div className="flex items-start gap-3">
          <Package className="h-5 w-5 text-forest mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-ink">Already placed an order?</h2>
            <p className="text-xs text-muted-text mt-0.5">
              Follow real-time courier scans and delivery windows using your Order ID.
            </p>
          </div>
        </div>
        <Button asChild variant="secondary" className="shrink-0">
          <Link to="/track-order">Track your parcel</Link>
        </Button>
      </div>
    </div>
  );
}

export function ReturnPolicyPage() {
  const { formatMoney } = useLocale();
  useStoreSync(['content', 'settings']);
  const freeThreshold =
    getLiveShippingSettings().freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold;
  const cmsReturns = getLiveCmsPageBySlug('/return-policy');
  const cmsParagraphs =
    cmsReturns && cmsReturns.versions.length > 0 ? extractCmsParagraphs(cmsReturns.contentHtml) : [];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
      <SeoHead
        title={cmsReturns?.seoTitle || 'Returns & Refunds Policy'}
        description={
          cmsReturns?.seoDescription ||
          '30-day return guarantee, instant exchanges, and prepaid return label guidelines.'
        }
        canonicalPath="/return-policy"
      />
      <Breadcrumbs items={[{ label: 'Returns & Refunds' }]} />

      <h1 className="type-h1 text-ink">Shipping, Returns &amp; Refunds</h1>
      <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-8 space-y-6 text-sm text-muted-text leading-relaxed shadow-card">
        <div className="flex items-start gap-3">
          <Truck className="h-5 w-5 text-forest shrink-0 mt-0.5" />
          <div>
            <h2 className="font-sans text-base font-semibold text-ink">
              Complimentary Shipping Over {formatMoney(freeThreshold)}
            </h2>
            <p className="mt-1 prose-measure">
              Standard tracked delivery arrives within 2–4 business days in North America and Europe, or 3–5 business days globally.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 pt-4 border-t border-line">
          <RotateCcw className="h-5 w-5 text-forest shrink-0 mt-0.5" />
          <div className="space-y-2 prose-measure">
            <h2 className="font-sans text-base font-semibold text-ink">
              30-Day Return &amp; Exchange Window
            </h2>
            <p>
              Return or exchange any unworn apparel, footwear, handbags, or unopened homeware within <strong>30 calendar days of delivery</strong>. Original swing tags, dust bags, and boxes must be intact.
            </p>
            <p>
              For hygiene reasons, opened botanical skincare and pierced earrings cannot be returned unless damaged or faulty on arrival.
            </p>
            <p>
              Refunds are credited to your original payment method within 3–5 business days of your courier drop-off scan. Size exchanges ship out as soon as the return parcel is scanned.
            </p>
            {cmsParagraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <Button asChild>
            <Link to="/returns/new">Start a return request</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  useStoreSync(['content', 'settings']);
  const liveSettings = getLiveFullSettings();
  const liveBrand = liveSettings.brandName || STORE_CONFIG.brandName;
  const supportEmail = liveSettings.supportEmail || STORE_CONFIG.supportEmail;
  const cmsPrivacy = getLiveCmsPageBySlug('/privacy');
  const cmsParagraphs =
    cmsPrivacy && cmsPrivacy.versions.length > 0 ? extractCmsParagraphs(cmsPrivacy.contentHtml) : [];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
      <SeoHead
        title={cmsPrivacy?.seoTitle || 'Privacy Policy'}
        description={
          cmsPrivacy?.seoDescription ||
          'How Lumora handles customer contact data, payment security, cookies, and deletion requests.'
        }
        canonicalPath="/privacy"
      />
      <Breadcrumbs items={[{ label: 'Privacy Policy' }]} />

      <h1 className="type-h1 text-ink">Privacy Policy</h1>
      <p className="type-caption text-muted-text">Last updated: December 2026</p>

      <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-8 space-y-5 text-sm text-muted-text leading-relaxed shadow-card">
        <section className="space-y-1.5 prose-measure">
          <h2 className="font-sans text-base font-semibold text-ink">1. Information We Collect</h2>
          <p>
            When you browse or place an order, {liveBrand} collects your name, shipping address, email address, phone number for courier delivery alerts, and encrypted payment tokens. We never store raw full credit card numbers on our servers.
          </p>
        </section>
        <section className="space-y-1.5 prose-measure">
          <h2 className="font-sans text-base font-semibold text-ink">2. How Data Is Used</h2>
          <p>
            Your information is used strictly to dispatch parcels, send order status notifications, process 30-day returns, and maintain your saved wishlist or bag across visits. We do not sell, rent, or broker customer data to advertisers.
          </p>
        </section>
        <section className="space-y-1.5 prose-measure">
          <h2 className="font-sans text-base font-semibold text-ink">3. Your Controls &amp; Deletion Requests</h2>
          <p>
            You can update or remove saved addresses, payment cards, and marketing emails from your account settings or request full account deletion at any time by writing to{' '}
            <a href={`mailto:${supportEmail}`} className="text-forest underline">
              {supportEmail}
            </a>.
          </p>
        </section>
        {cmsParagraphs.map((para, idx) => (
          <p key={idx} className="prose-measure">{para}</p>
        ))}
      </div>
    </div>
  );
}

export function TermsPage() {
  const { formatMoney } = useLocale();
  useStoreSync(['settings']);
  const freeThreshold =
    getLiveShippingSettings().freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold;
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
      <SeoHead
        title="Terms of Service"
        description="Terms governing purchases, pricing, promotional codes, shipping, and returns on Lumora."
        canonicalPath="/terms"
      />
      <Breadcrumbs items={[{ label: 'Terms of Service' }]} />

      <h1 className="type-h1 text-ink">Terms of Service</h1>
      <p className="type-caption text-muted-text">Effective: December 2026</p>

      <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-8 space-y-5 text-sm text-muted-text leading-relaxed shadow-card">
        <section className="space-y-1.5 prose-measure">
          <h2 className="font-sans text-base font-semibold text-ink">1. Pricing &amp; Currencies</h2>
          <p>
            Prices are displayed in your chosen store currency (USD, EUR, GBP, or CAD) and include applicable local marketplace handling. Orders totaling {formatMoney(freeThreshold)} or more after discounts qualify automatically for complimentary standard tracked delivery.
          </p>
        </section>
        <section className="space-y-1.5 prose-measure">
          <h2 className="font-sans text-base font-semibold text-ink">2. Promotional Codes &amp; Seasonal Sales</h2>
          <p>
            One promotional code may be applied per order unless expressly noted. Seasonal markdowns such as the Spring Sale (up to 40% off) apply strictly while workshop inventory remains in stock.
          </p>
        </section>
        <section className="space-y-1.5 prose-measure">
          <h2 className="font-sans text-base font-semibold text-ink">3. Order Fulfillment &amp; Inspection</h2>
          <p>
            Every studio order is insured against transit loss or damage until signed for at your shipping address. Report damaged parcels within 7 days of delivery for an immediate replacement or full refund.
          </p>
        </section>
      </div>
    </div>
  );
}

export function CookiePolicyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
      <SeoHead
        title="Cookie Policy"
        description="Details on strictly necessary, analytics, and preference cookies used across Lumora."
        canonicalPath="/cookies"
      />
      <Breadcrumbs items={[{ label: 'Cookie Policy' }]} />

      <h1 className="type-h1 text-ink">Cookie Policy</h1>
      <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-8 space-y-5 text-sm text-muted-text leading-relaxed shadow-card">
        <p className="prose-measure">
          Cookies and browser storage keep your shopping bag intact between tabs, remember your selected currency, and store your privacy preferences.
        </p>
        <ul className="space-y-3 list-disc ps-5 prose-measure">
          <li>
            <strong className="text-ink">Strictly Necessary:</strong> Bag contents, currency setting, coupon codes, and session security. Cannot be disabled.
          </li>
          <li>
            <strong className="text-ink">Site Analytics:</strong> Aggregated search relevance and page latency measurements with no third-party ad tracking.
          </li>
          <li>
            <strong className="text-ink">Remembered Preferences:</strong> Recently viewed pieces and recent search terms stored locally on your device.
          </li>
        </ul>
        <div className="pt-2">
          <Button onClick={openCookiePreferencesModal}>Manage Cookie Preferences</Button>
        </div>
      </div>
    </div>
  );
}

export function FaqPage() {
  const { formatMoney } = useLocale();
  const [search, setSearch] = useState('');
  const syncTick = useStoreSync(['content', 'settings']);
  const freeThreshold =
    getLiveShippingSettings().freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold;

  const sections = useMemo(() => {
    const adminFaqs = getLiveFaqs();
    if (adminFaqs && adminFaqs.length > 0) {
      const grouped = new Map<string, { q: string; a: string }[]>();
      const sorted = [...adminFaqs].sort((a, b) => a.order - b.order);
      for (const f of sorted) {
        const list = grouped.get(f.category) || [];
        list.push({ q: f.question, a: f.answer });
        grouped.set(f.category, list);
      }
      return Array.from(grouped.entries()).map(([group, items]) => ({ group, items }));
    }
    return [
      {
        group: 'Shipping & Delivery',
        items: [
          {
            q: 'How do I qualify for free shipping?',
            a: `All orders totaling ${formatMoney(freeThreshold)} or more after discounts qualify automatically for complimentary standard tracked delivery.`,
          },
          {
            q: 'How long does shipping take?',
            a: 'Standard orders arrive in 2–4 business days across North America and Europe, and 3–5 business days internationally. DHL Express delivers in 1–2 business days.',
          },
          {
            q: 'Can I track my order after checkout?',
            a: 'Yes—your Order ID and courier tracking number appear immediately on your confirmation page and in the Track Order portal.',
          },
        ],
      },
      {
        group: 'Sizing, Care & Materials',
        items: [
          {
            q: 'How does your linen apparel fit?',
            a: 'Our European flax shirts and dresses follow a relaxed tailored block. If you sit between two sizes and prefer a closer shoulder, size down; check the Size Guide on any product page.',
          },
          {
            q: 'How should I care for vegetable-tanned leather bags?',
            a: 'Wipe with a dry cotton cloth after rain and store upright inside the supplied dust bag away from direct radiators.',
          },
        ],
      },
      {
        group: 'Returns, Exchanges & Payments',
        items: [
          {
            q: 'What is your return window?',
            a: 'You have 30 days from delivery to return unworn items with original tags or request a free size exchange.',
          },
          {
            q: 'Which payment methods do you accept?',
            a: 'We accept Visa, Mastercard, American Express, PayPal, Apple Pay, and Cash on Delivery where courier coverage is supported.',
          },
        ],
      },
    ];
  }, [formatMoney, freeThreshold, syncTick]);

  const q = search.toLowerCase().trim();
  const filteredSections = sections
    .map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (item) =>
          !q || item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
      ),
    }))
    .filter((sec) => sec.items.length > 0);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
      <SeoHead
        title="Frequently Asked Questions"
        description="Answers on shipping thresholds, international sizing, garment care, and 30-day returns."
        canonicalPath="/faq"
      />
      <Breadcrumbs items={[{ label: 'FAQ' }]} />

      <div className="space-y-4">
        <h1 className="type-h1 text-ink">Frequently Asked Questions</h1>
        <div className="relative">
          <Search className="h-4 w-4 text-muted-text absolute start-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
          <Input
            aria-label="Search FAQ answers"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shipping, returns, sizing, leather care..."
            className="ps-10 rounded-full"
          />
        </div>
      </div>

      {filteredSections.length === 0 ? (
        <div className="rounded-[24px] border border-line bg-surface p-8 text-center space-y-2 shadow-card">
          <p className="type-small text-muted-text">No questions matched &ldquo;{search}&rdquo;.</p>
          <Button asChild variant="secondary" size="sm">
            <Link to="/contact">Ask Customer Care</Link>
          </Button>
        </div>
      ) : (
        filteredSections.map((section) => (
          <div key={section.group} className="rounded-[24px] border border-line bg-surface px-6 py-4 shadow-card">
            <h2 className="eyebrow text-forest pt-2 pb-1">{section.group}</h2>
            <Accordion type="single" collapsible>
              {section.items.map((item, idx) => (
                <AccordionItem key={item.q} value={`${section.group}-${idx}`}>
                  <AccordionTrigger>{item.q}</AccordionTrigger>
                  <AccordionContent className="type-small text-muted-text prose-measure">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        ))
      )}
    </div>
  );
}

export function SizeGuidePage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8">
      <SeoHead
        title="International Size Guide"
        description="Body measurements for Women, Men, and Footwear (US, UK, EU) plus fabric shrink notes."
        canonicalPath="/size-guide"
      />
      <Breadcrumbs items={[{ label: 'Size Guide' }]} />

      <div className="space-y-2">
        <p className="eyebrow inline-flex items-center gap-1.5">
          <Ruler className="h-3.5 w-3.5 text-forest" />
          <span>Fit Reference</span>
        </p>
        <h1 className="type-h1 text-ink">International Size Guide</h1>
        <p className="type-small text-muted-text prose-measure">
          Garments made from garment-washed flax linen are pre-shrunk before packing. Measure against a well-fitting piece laid flat or check the body measurements below.
        </p>
      </div>

      <Tabs defaultValue="women">
        <TabsList>
          <TabsTrigger value="women">Women&apos;s Apparel</TabsTrigger>
          <TabsTrigger value="men">Men&apos;s Apparel</TabsTrigger>
          <TabsTrigger value="shoes">Footwear (EU / US)</TabsTrigger>
        </TabsList>

        <TabsContent value="women">
          <div className="rounded-[24px] border border-line bg-surface overflow-x-auto shadow-card">
            <table className="w-full min-w-[460px] text-sm text-start tabular-nums">
              <thead className="bg-cream text-xs text-muted-text">
                <tr>
                  <th className="py-3 px-4 text-start">Size</th>
                  <th className="py-3 px-4 text-start">US</th>
                  <th className="py-3 px-4 text-start">EU</th>
                  <th className="py-3 px-4 text-start">Bust</th>
                  <th className="py-3 px-4 text-start">Waist</th>
                  <th className="py-3 px-4 text-start">Hip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[
                  ['XS', '0–2', '32–34', '32"', '25"', '35"'],
                  ['S', '4–6', '36', '34"', '27"', '37"'],
                  ['M', '8–10', '38–40', '36"', '29"', '39"'],
                  ['L', '12–14', '42', '39"', '32"', '42"'],
                  ['XL', '16', '44', '42"', '35"', '45"'],
                ].map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, idx) => (
                      <td key={idx} className={idx === 0 ? 'py-3 px-4 font-semibold' : 'py-3 px-4'}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="men">
          <div className="rounded-[24px] border border-line bg-surface overflow-x-auto shadow-card">
            <table className="w-full min-w-[380px] text-sm text-start tabular-nums">
              <thead className="bg-cream text-xs text-muted-text">
                <tr>
                  <th className="py-3 px-4 text-start">Size</th>
                  <th className="py-3 px-4 text-start">Chest</th>
                  <th className="py-3 px-4 text-start">Shoulder</th>
                  <th className="py-3 px-4 text-start">Sleeve</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[
                  ['S', '36–38"', '17.2"', '24.5"'],
                  ['M', '39–41"', '18.0"', '25.2"'],
                  ['L', '42–44"', '18.8"', '26.0"'],
                  ['XL', '45–47"', '19.5"', '26.5"'],
                ].map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, idx) => (
                      <td key={idx} className={idx === 0 ? 'py-3 px-4 font-semibold' : 'py-3 px-4'}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="shoes">
          <div className="rounded-[24px] border border-line bg-surface overflow-x-auto shadow-card">
            <table className="w-full min-w-[400px] text-sm text-start tabular-nums">
              <thead className="bg-cream text-xs text-muted-text">
                <tr>
                  <th className="py-3 px-4 text-start">EU</th>
                  <th className="py-3 px-4 text-start">US Men</th>
                  <th className="py-3 px-4 text-start">US Women</th>
                  <th className="py-3 px-4 text-start">Foot Length</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[
                  ['38', '6', '7.5', '24.2 cm'],
                  ['39', '6.5', '8.5', '24.9 cm'],
                  ['40', '7', '9', '25.5 cm'],
                  ['41', '8', '10', '26.2 cm'],
                  ['42', '9', '11', '26.9 cm'],
                ].map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, idx) => (
                      <td key={idx} className={idx === 0 ? 'py-3 px-4 font-semibold' : 'py-3 px-4'}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function CareersPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8">
      <SeoHead
        title="Careers"
        description="Work with Lumora across merchandising, textile quality, engineering, and retail operations."
        canonicalPath="/careers"
      />
      <Breadcrumbs items={[{ label: 'Careers' }]} />

      <div className="space-y-2 max-w-2xl">
        <h1 className="type-h1 text-ink">Careers at {STORE_CONFIG.brandName}</h1>
        <p className="type-small text-muted-text prose-measure">
          Our small teams operate across New York, London, and Paris supporting independent ateliers and daily storefront operations.
        </p>
      </div>

      <div className="rounded-[24px] border border-line bg-surface p-10 text-center space-y-4 shadow-card">
        <div className="w-12 h-12 rounded-full bg-cream text-forest flex items-center justify-center mx-auto">
          <Briefcase className="h-5 w-5" />
        </div>
        <h2 className="type-h3 text-ink">No open roles listed right now</h2>
        <p className="type-small text-muted-text max-w-md mx-auto">
          Our buying, retail, and engineering desks are fully staffed for this quarter. Send a portfolio or CV anytime to{' '}
          <a href={`mailto:${STORE_CONFIG.supportEmail}`} className="text-forest underline font-medium">
            {STORE_CONFIG.supportEmail}
          </a>{' '}
          to stay on file for spring openings.
        </p>
      </div>
    </div>
  );
}

export function SustainabilityPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8">
      <SeoHead
        title="Materials & Sustainability"
        description="Traceable European flax linen, recycled gold vermeil, vegetable-tanned leathers, and plastic-free packaging."
        canonicalPath="/sustainability"
      />
      <Breadcrumbs items={[{ label: 'Sustainability' }]} />

      <div className="space-y-3 max-w-2xl">
        <p className="eyebrow inline-flex items-center gap-1.5">
          <Leaf className="h-3.5 w-3.5 text-forest" />
          <span>Material Standards</span>
        </p>
        <h1 className="type-h1 text-ink">
          Fewer synthetic blends. Shorter supply chains.
        </h1>
        <p className="type-small text-muted-text prose-measure">
          We ask every partner workshop to share mill origin, dye chemistry, and hardware sourcing before listing a piece.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        {[
          {
            title: 'Certified European Flax',
            body: 'Cultivated in Normandy and Belgium without artificial irrigation, then woven and garment-washed in small batches.',
          },
          {
            title: 'Vegetable-Tanned Leathers',
            body: 'Tree-bark tannins replace heavy chrome salts, producing hides that soften and patina over years of carry.',
          },
          {
            title: '100% Soy & Beeswax Candles',
            body: 'Hand-poured with braided unbleached cotton wicks and essential oils—zero paraffin or synthetic phthalates.',
          },
          {
            title: 'Plastic-Free Dispatch',
            body: 'Shipments pack into FSC-certified kraft mailers, recycled tissue, and water-activated paper tape.',
          },
        ].map((item) => (
          <div key={item.title} className="rounded-[24px] border border-line bg-surface p-6 space-y-2 shadow-card">
            <CheckCircle2 className="h-5 w-5 text-forest" />
            <h2 className="font-sans text-base font-semibold text-ink">{item.title}</h2>
            <p className="text-xs text-muted-text leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GiftCardsPage() {
  const { addToCart } = useCart();
  const { formatMoney } = useLocale();
  const amounts = [25, 50, 100, 150, 250];
  const [amount, setAmount] = useState(100);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [note, setNote] = useState('');

  const handleAddGiftCard = (e: React.FormEvent) => {
    e.preventDefault();
    const giftProduct: Product = {
      id: `gift-card-${amount}`,
      slug: 'gift-cards',
      title: `Digital Gift Card (${formatMoney(amount)})`,
      brand: STORE_CONFIG.brandName,
      sellerId: 'seller-1',
      category: 'accessories',
      subCategory: 'Gift Cards',
      price: amount,
      rating: 5,
      reviewCount: 42,
      stock: 99,
      sizes: [`${formatMoney(amount)}`],
      colors: [{ name: recipientEmail.trim() || 'Digital Delivery', hex: '#214B40' }],
      images: [{ url: SITE_IMAGES.giftCard.url, alt: `${STORE_CONFIG.brandName} Digital Gift Card` }],
      material: 'Instant Email Delivery · Never Expires',
      care: 'Redeemable across all departments online and in-store.',
      description: note.trim() || 'Delivered straight to the recipient inbox with your personal message.',
      deliveryDaysByRegion: { 'New York, USA': 'Instant Email' },
      reviews: [],
    };
    addToCart(giftProduct, `${formatMoney(amount)}`, giftProduct.colors[0], 1);
    setNote('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8">
      <SeoHead
        title="Digital Gift Cards"
        description="Send an instant Lumora digital gift card with no expiration date or hidden fees."
        canonicalPath="/gift-cards"
      />
      <Breadcrumbs items={[{ label: 'Gift Cards' }]} />

      <div className="grid md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-5">
          <div className="rounded-[24px] bg-forest text-white p-8 aspect-[1.58/1] flex flex-col justify-between shadow-floating relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="font-display text-xl tracking-[0.2em]">{STORE_CONFIG.brandName}</span>
              <Gift className="h-5 w-5 text-blush" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-cream/80">Digital Gift Card</p>
              <p className="font-display text-4xl font-semibold tabular-nums mt-1">{formatMoney(amount)}</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleAddGiftCard} className="md:col-span-7 rounded-[24px] border border-line bg-surface p-6 sm:p-8 space-y-5 shadow-card">
          <div>
            <h1 className="type-h2 text-ink">Digital Gift Card</h1>
            <p className="text-xs text-muted-text mt-1">
              Valid across every workshop online and in-store with no expiration date.
            </p>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-ink">Select Amount</span>
            <div className="flex flex-wrap gap-2">
              {amounts.map((val) => (
                <Chip
                  key={val}
                  selected={amount === val}
                  onClick={() => setAmount(val)}
                  className="tabular-nums"
                >
                  {formatMoney(val)}
                </Chip>
              ))}
            </div>
          </div>

          <Input
            label="Recipient Email (optional)"
            type="email"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder="recipient@example.com"
          />

          <Input
            label="Gift Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Warmest birthday wishes..."
          />

          <Button type="submit" size="lg" className="w-full">
            Add Gift Card to Bag · {formatMoney(amount)}
          </Button>
        </form>
      </div>
    </div>
  );
}

export function StoreLocatorPage() {
  const [activeStudio, setActiveStudio] = useState<'ny' | 'london' | 'paris'>('ny');

  const studios = {
    ny: {
      label: 'New York Flagship',
      address: '42 Crosby Street, SoHo, NY 10013',
      hours: 'Mon–Sun · 10:00 AM – 7:00 PM',
      phone: '+1 (212) 555-0148',
      services: 'In-store tailoring, leather monogramming, and instant returns drop-off.',
    },
    london: {
      label: 'London Showroom',
      address: '24 Redchurch St, Shoreditch, London E2 7DP',
      hours: 'Mon–Sat · 10:00 AM – 6:30 PM',
      phone: '+44 20 7946 0921',
      services: 'Full linen wardrobe fittings, fragrance bar, and order pickup.',
    },
    paris: {
      label: 'Paris Atelier',
      address: '18 Rue de Saintonge, Le Marais, 75003 Paris',
      hours: 'Tue–Sun · 11:00 AM – 7:00 PM',
      phone: '+33 1 42 68 55 19',
      services: 'Private styling appointments, stoneware showcase, and parcel pickup.',
    },
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8">
      <SeoHead
        title="Boutique & Studio Locator"
        description="Find hours, phone numbers, and services for our New York, London, and Paris showrooms."
        canonicalPath="/stores"
      />
      <Breadcrumbs items={[{ label: 'Store Locator' }]} />

      <div className="space-y-2">
        <h1 className="type-h1 text-ink">Boutiques &amp; Showrooms</h1>
        <p className="type-small text-muted-text prose-measure">
          Drop off online returns in person, try garment-washed linen sizing, or smell small-batch fragrances before buying.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {(['ny', 'london', 'paris'] as const).map((key) => {
          const s = studios[key];
          const active = activeStudio === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveStudio(key)}
              className={cn(
                'rounded-[24px] border p-5 text-start space-y-2 transition-all cursor-pointer shadow-card',
                active ? 'border-forest bg-surface ring-1 ring-forest' : 'border-line bg-surface/75 hover:bg-surface'
              )}
            >
              <p className="text-sm font-semibold text-ink">{s.label}</p>
              <p className="text-xs text-muted-text">{s.address}</p>
              <p className="text-xs font-medium text-forest">{s.hours}</p>
              <p className="text-[11px] text-muted-text pt-1">{s.services}</p>
            </button>
          );
        })}
      </div>

      <div className="relative h-72 rounded-[24px] bg-surface-subtle border border-line overflow-hidden flex items-center justify-center p-6">
        <svg viewBox="0 0 600 200" className="absolute inset-0 w-full h-full opacity-35" aria-hidden="true">
          <path d="M0 60 Q180 40 320 110 T600 80" fill="none" stroke="var(--token-sage)" strokeWidth="2" />
          <path d="M0 140 Q210 160 390 90 T600 150" fill="none" stroke="var(--token-muted)" strokeWidth="1.5" />
          <line x1="180" y1="0" x2="180" y2="200" stroke="var(--token-line)" strokeWidth="1" />
          <line x1="420" y1="0" x2="420" y2="200" stroke="var(--token-line)" strokeWidth="1" />
        </svg>
        <div className="relative z-10 rounded-[24px] bg-surface/95 backdrop-blur-xs border border-line p-6 max-w-sm text-center shadow-floating space-y-1.5">
          <div className="w-9 h-9 rounded-full bg-forest text-white flex items-center justify-center mx-auto">
            <Navigation className="h-4 w-4" />
          </div>
          <h2 className="font-sans text-sm font-semibold text-ink">{studios[activeStudio].label}</h2>
          <p className="text-xs text-muted-text">{studios[activeStudio].address}</p>
          <p className="text-xs text-muted-text tabular-nums">{studios[activeStudio].phone}</p>
          <p className="text-[11px] font-medium text-forest">{studios[activeStudio].hours}</p>
        </div>
      </div>
    </div>
  );
}
