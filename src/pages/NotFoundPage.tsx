import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BotanicalMark } from '@/src/components/Navbar';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-6">
      <SeoHead title="Page Not Found" noindex />
      <div className="w-20 h-20 rounded-full bg-blush-soft flex items-center justify-center mx-auto">
        <BotanicalMark className="w-9 h-9" />
      </div>
      <div className="space-y-2">
        <p className="eyebrow">Page Not Found · 404</p>
        <h1 className="type-h1 text-ink">We could not find that page.</h1>
        <p className="type-small text-muted-text max-w-md mx-auto">
          The link may be outdated or a seasonal piece may have sold through. Head back to the storefront or jump into a department below.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Button asChild size="lg">
          <Link to="/">Return Home</Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link to="/shop">
            <span>Browse Full Catalog</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
