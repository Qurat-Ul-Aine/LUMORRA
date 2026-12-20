import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, FolderOpen, Search, ShieldCheck, Trash2, TrendingUp, X } from 'lucide-react';
import { searchSuggestions } from '@/src/api/productsApi';
import { useLocale } from '@/src/context/LocaleContext';
import { cn } from '@/src/lib/utils';
import { ProductSuggestion, Seller } from '@/src/types';
import { FashionImage } from './FashionImage';

interface SearchBarProps {
  className?: string;
  onSelect?: () => void;
  autoFocus?: boolean;
}

const RECENT_KEY = 'lumora_recent_searches_v1';
const TRENDING_TERMS = [
  'Luxe Handbag',
  'Linen Shirt',
  'Minimal Sneakers',
  'Scented Candle',
  'Gold Hoops',
];

function highlightMatch(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="bg-blush-soft text-forest font-semibold rounded-[4px] px-0.5">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export function SearchBar({ className, onSelect, autoFocus }: SearchBarProps) {
  const { formatMoney } = useLocale();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [results, setResults] = useState<{
    products: ProductSuggestion[];
    sellers: Seller[];
    categories: { slug: string; label: string; count?: number }[];
    didYouMean: string | null;
  }>({
    products: [],
    sellers: [],
    categories: [],
    didYouMean: null,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const clearRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      // ignore
    }
  };

  // 250ms debounced instant search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ products: [], sellers: [], categories: [], didYouMean: null });
      setSuggestionError(null);
      setLoading(false);
      setActiveIndex(-1);
      return;
    }
    let active = true;
    setLoading(true);
    setSuggestionError(null);
    const timer = setTimeout(async () => {
      try {
        const data = await searchSuggestions(trimmed);
        if (active) setResults(data);
      } catch (error) {
        if (active) {
          setSuggestionError(
            error instanceof Error ? error.message : 'Search suggestions could not be loaded.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
          setActiveIndex(-1);
        }
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, retryToken]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Flattened keyboard items
  const keyboardItems = useMemo(() => {
    if (!query.trim()) return [];
    const list: { type: 'category' | 'seller' | 'product'; label: string; to: string }[] = [];
    for (const c of results.categories) {
      list.push({ type: 'category', label: c.label, to: `/category/${c.slug}` });
    }
    for (const s of results.sellers) {
      list.push({ type: 'seller', label: s.name, to: `/seller/${s.slug}` });
    }
    for (const p of results.products) {
      list.push({ type: 'product', label: p.title, to: `/product/${p.slug}` });
    }
    return list;
  }, [query, results]);

  const goToSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    saveRecent(clean);
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(clean)}`);
    onSelect?.();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && keyboardItems[activeIndex]) {
      setOpen(false);
      navigate(keyboardItems[activeIndex].to);
      onSelect?.();
      return;
    }
    goToSearch(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) return;
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (keyboardItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % keyboardItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? keyboardItems.length - 1 : prev - 1));
    }
  };

  let runningIndex = 0;

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
        <Search className="h-4 w-4 text-muted-text absolute start-3.5 pointer-events-none" />
        <input
          type="search"
          value={query}
          autoFocus={autoFocus}
          aria-label="Search handbags, apparel, skincare, and home goods"
          aria-expanded={open}
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search handbags, linen, skincare, candles..."
          className="w-full h-11 ps-10 pe-10 rounded-[14px] border border-line bg-surface text-sm text-ink placeholder:text-muted-text focus:outline-none focus:ring-2 focus:ring-forest/25 focus:border-forest transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search query"
            className="absolute end-0.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-text hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {open && (
        <div
          role="listbox"
          className="absolute top-full mt-2 start-0 end-0 z-50 rounded-[24px] border border-line bg-surface shadow-floating overflow-hidden"
        >
          {!query.trim() ? (
            <div className="p-4 space-y-4">
              {recentSearches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-medium text-muted-text inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Recent Searches</span>
                    </p>
                    <button
                      type="button"
                      onClick={clearRecent}
                      className="inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 px-2 text-xs lg:text-[11px] text-muted-text hover:text-error cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setQuery(term);
                          goToSearch(term);
                        }}
                        className="px-3.5 py-2 lg:py-1.5 min-h-[44px] lg:min-h-0 text-xs font-medium rounded-full bg-cream border border-line text-ink hover:border-forest transition-colors cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-muted-text mb-2.5 inline-flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-forest" />
                  <span>Trending Searches</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {TRENDING_TERMS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        goToSearch(term);
                      }}
                      className="px-3.5 py-2 lg:py-1.5 min-h-[44px] lg:min-h-0 text-xs font-medium rounded-full bg-surface-subtle text-ink hover:bg-forest hover:text-white transition-colors cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : loading ? (
            <div className="p-4 space-y-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3 animate-pulse">
                  <div className="w-10 h-10 rounded-[14px] bg-surface-subtle" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-1/2 rounded-full bg-surface-subtle" />
                    <div className="h-2.5 w-1/3 rounded-full bg-surface-tint" />
                  </div>
                </div>
              ))}
            </div>
          ) : suggestionError ? (
            <div role="alert" className="p-5 text-sm text-error text-center space-y-3">
              <p>{suggestionError}</p>
              <button
                type="button"
                onClick={() => setRetryToken((token) => token + 1)}
                className="inline-flex items-center min-h-[44px] px-3 text-xs font-semibold text-forest underline cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : results.products.length === 0 && results.sellers.length === 0 && results.categories.length === 0 ? (
            <div className="p-5 text-sm text-muted-text text-center space-y-2">
              <p>No close matches found for &ldquo;{query}&rdquo;.</p>
              {results.didYouMean && (
                <p className="text-xs">
                  Did you mean{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(results.didYouMean!);
                      goToSearch(results.didYouMean!);
                    }}
                    className="inline-flex items-center min-h-[44px] px-1 font-semibold text-forest underline cursor-pointer"
                  >
                    {results.didYouMean}
                  </button>
                  ?
                </p>
              )}
              <button
                type="button"
                onClick={handleSubmit}
                className="inline-flex items-center min-h-[44px] px-3 text-xs font-semibold text-forest hover:underline cursor-pointer"
              >
                Search full catalog anyway
              </button>
            </div>
          ) : (
            <div className="divide-y divide-line max-h-[60vh] overflow-y-auto">
              {results.categories.length > 0 && (
                <div className="p-3">
                  <p className="text-xs font-medium text-muted-text px-2 mb-1.5">Categories</p>
                  {results.categories.map((cat) => {
                    const itemIndex = runningIndex++;
                    return (
                      <button
                        key={cat.slug}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate(`/category/${cat.slug}`);
                          onSelect?.();
                        }}
                        className={cn(
                          'w-full flex items-center justify-between px-2 py-2 rounded-[14px] text-start cursor-pointer min-h-[44px]',
                          activeIndex === itemIndex ? 'bg-surface-subtle' : 'hover:bg-cream'
                        )}
                      >
                        <span className="text-sm font-medium text-ink flex items-center gap-2">
                          <FolderOpen className="h-4 w-4 text-forest" />
                          <span>{highlightMatch(cat.label, query)}</span>
                        </span>
                        {typeof cat.count === 'number' && (
                          <span className="text-xs text-muted-text tabular-nums">{cat.count} pieces</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {results.sellers.length > 0 && (
                <div className="p-3">
                  <p className="text-xs font-medium text-muted-text px-2 mb-1.5">Partner Studios</p>
                  {results.sellers.map((s) => {
                    const itemIndex = runningIndex++;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate(`/seller/${s.slug}`);
                          onSelect?.();
                        }}
                        className={cn(
                          'w-full flex items-center justify-between px-2 py-2 rounded-[14px] text-start cursor-pointer min-h-[44px]',
                          activeIndex === itemIndex ? 'bg-surface-subtle' : 'hover:bg-cream'
                        )}
                      >
                        <span className="text-sm font-medium text-ink flex items-center gap-1.5">
                          {highlightMatch(s.name, query)}
                          {s.verified && <ShieldCheck className="h-4 w-4 text-forest" />}
                        </span>
                        <span className="text-xs text-muted-text">{s.city}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {results.products.length > 0 && (
                <div className="p-3">
                  <p className="text-xs font-medium text-muted-text px-2 mb-1.5">Products</p>
                  {results.products.map((p) => {
                    const itemIndex = runningIndex++;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          saveRecent(query);
                          setOpen(false);
                          navigate(`/product/${p.slug}`);
                          onSelect?.();
                        }}
                        className={cn(
                          'w-full flex items-center gap-3 px-2 py-2 rounded-[14px] text-start cursor-pointer',
                          activeIndex === itemIndex ? 'bg-surface-subtle' : 'hover:bg-cream'
                        )}
                      >
                        <div className="w-11 h-11 aspect-square rounded-[10px] overflow-hidden bg-surface-tint shrink-0">
                          <FashionImage
                            src={p.images[0]?.url}
                            alt={p.title}
                            width={96}
                            height={96}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink truncate">
                            {highlightMatch(p.title, query)}
                          </p>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-forest shrink-0">
                          {formatMoney(p.price)}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="w-full mt-2 py-2.5 text-xs font-semibold text-forest hover:underline cursor-pointer min-h-[44px]"
                  >
                    See all results for &ldquo;{query}&rdquo; →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
