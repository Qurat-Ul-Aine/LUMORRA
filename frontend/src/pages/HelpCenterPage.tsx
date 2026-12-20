import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, HelpCircle, MessageSquare, Package, RotateCcw, Search } from 'lucide-react';
import { getHelpArticles } from '@/src/api/supportApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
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
import { STORE_CONFIG } from '@/src/config/store';
import { SupportArticle } from '@/src/types';

const HELP_CATEGORIES: ('All' | SupportArticle['category'])[] = [
  'All',
  'Orders & Shipping',
  'Returns & Refunds',
  'Sizing & Care',
  'Gift Cards & Loyalty',
];

export function HelpCenterPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | SupportArticle['category']>('All');
  const [articles, setArticles] = useState<SupportArticle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getHelpArticles(query, category).then((res) => {
      if (!active) return;
      setArticles(res);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [query, category]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-10">
      <SeoHead
        title="Help Center & Customer Support"
        description="Search Lumora help articles on shipping, returns, linen sizing, gift cards, and loyalty rewards."
        canonicalPath="/help"
      />
      <Breadcrumbs items={[{ label: 'Help Center' }]} />

      {/* Search Header */}
      <section className="rounded-[24px] bg-surface border border-line p-6 sm:p-10 space-y-5 shadow-card">
        <div className="space-y-2 max-w-2xl">
          <p className="eyebrow text-forest inline-flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Help Center</span>
          </p>
          <h1 className="type-h1 text-ink">How can we help today?</h1>
          <p className="type-small text-muted-text">
            {STORE_CONFIG.contact.hours} · {STORE_CONFIG.contact.replySla}
          </p>
        </div>

        <div className="relative max-w-xl">
          <Search className="h-4 w-4 text-muted-text absolute start-4 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
          <Input
            type="search"
            aria-label="Search help articles"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shipping rates, 30-day returns, linen washing, loyalty points..."
            className="ps-11 h-12 rounded-full bg-cream/60"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {HELP_CATEGORIES.map((cat) => (
            <Chip
              key={cat}
              selected={category === cat}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </Chip>
          ))}
        </div>
      </section>

      {/* Quick Self-Service Shortcuts */}
      <section className="grid sm:grid-cols-3 gap-4">
        <Link
          to="/track-order"
          className="rounded-[24px] border border-line bg-surface p-5 hover:border-forest transition-colors flex items-start gap-3 hover-lift shadow-card"
        >
          <Package className="h-5 w-5 text-forest shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">Track an Order</p>
            <p className="text-xs text-muted-text mt-0.5">Look up courier status with Order ID + email</p>
          </div>
        </Link>
        <Link
          to="/returns/new"
          className="rounded-[24px] border border-line bg-surface p-5 hover:border-forest transition-colors flex items-start gap-3 hover-lift shadow-card"
        >
          <RotateCcw className="h-5 w-5 text-forest shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">Start a Return</p>
            <p className="text-xs text-muted-text mt-0.5">Generate a prepaid 30-day return label</p>
          </div>
        </Link>
        <Link
          to="/contact"
          className="rounded-[24px] border border-line bg-surface p-5 hover:border-forest transition-colors flex items-start gap-3 hover-lift shadow-card"
        >
          <MessageSquare className="h-5 w-5 text-forest shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">Contact Customer Care</p>
            <p className="text-xs text-muted-text mt-0.5">{STORE_CONFIG.contact.replySla}</p>
          </div>
        </Link>
      </section>

      {/* Articles List */}
      <section className="rounded-[24px] border border-line bg-surface px-6 py-4 shadow-card">
        {loading ? (
          <p className="py-6 text-xs text-muted-text">Loading help guides...</p>
        ) : articles.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <p className="type-small text-muted-text">
              No guides matched &ldquo;{query}&rdquo;.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                }}
              >
                Reset search
              </Button>
              <Button asChild size="sm">
                <Link to="/contact">Message Support</Link>
              </Button>
            </div>
          </div>
        ) : (
          <Accordion type="single" collapsible defaultValue={articles[0]?.id}>
            {articles.map((art) => (
              <AccordionItem key={art.id} value={art.id}>
                <AccordionTrigger className="text-start">
                  <div>
                    <span className="eyebrow text-forest block mb-0.5">{art.category}</span>
                    <span className="text-sm font-semibold text-ink">{art.title}</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 type-small text-muted-text">
                  <p className="font-medium text-ink">{art.summary}</p>
                  <p className="prose-measure">{art.body}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </section>

      <div className="rounded-[24px] bg-surface-subtle border border-line p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Clock className="h-5 w-5 text-forest mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-ink">Still need help with an order?</p>
            <p className="text-xs text-muted-text mt-0.5">
              Reach our desk at {STORE_CONFIG.contact.email} or open the live chat widget in the corner.
            </p>
          </div>
        </div>
        <Button asChild className="shrink-0">
          <Link to="/contact">Send a support ticket</Link>
        </Button>
      </div>
    </div>
  );
}
