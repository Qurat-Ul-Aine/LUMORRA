import { ChevronRight, ShieldCheck } from 'lucide-react';
import { FacetCounts, slugifyTerm } from '@/src/api/productsApi';
import { Button } from '@/src/components/ui/button';
import { Checkbox } from '@/src/components/ui/checkbox';
import { Input } from '@/src/components/ui/input';
import { Slider } from '@/src/components/ui/slider';
import { useLocale } from '@/src/context/LocaleContext';
import { SELLERS } from '@/src/data/sellers';
import { cn } from '@/src/lib/utils';
import { CategorySlug, FilterState } from '@/src/types';

interface FilterSidebarProps {
  filters: FilterState;
  facets?: FacetCounts;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

const CATEGORY_TREE: {
  value: CategorySlug | 'all';
  label: string;
  subCategories?: string[];
}[] = [
  { value: 'all', label: 'All Departments' },
  {
    value: 'women',
    label: 'Women',
    subCategories: ['Dresses', 'Outerwear', 'Knitwear', 'Bottoms', 'Tops', 'Footwear', 'Loungewear'],
  },
  {
    value: 'men',
    label: 'Men',
    subCategories: ['Shirts', 'Outerwear', 'Knitwear', 'Bottoms', 'Footwear', 'Bags', 'Accessories'],
  },
  {
    value: 'home-living',
    label: 'Home & Living',
    subCategories: ['Home Fragrance', 'Decor', 'Tableware', 'Textiles', 'Bath & Spa'],
  },
  {
    value: 'beauty',
    label: 'Beauty',
    subCategories: ['Skincare', 'Serums', 'Fragrance', 'Cleansers', 'Body Care'],
  },
  {
    value: 'accessories',
    label: 'Accessories',
    subCategories: ['Handbags', 'Jewelry', 'Hats', 'Scarves', 'Eyewear', 'Bags', 'Watches'],
  },
];

const SIZES = ['XS', 'S', 'M', 'L', 'XL', '38', '39', '40', '41', '42', 'One Size'];

const COLORS = [
  { name: 'Warm Cream', hex: '#DFD1BC' },
  { name: 'Sage Olive', hex: '#5D7466' },
  { name: 'Dusty Blush', hex: '#E9B5B8' },
  { name: 'Chalk White', hex: '#FAF8F4' },
  { name: 'Sandstone', hex: '#D4C2A6' },
  { name: 'Deep Pine', hex: '#214B40' },
  { name: 'Espresso', hex: '#3D2E25' },
  { name: 'Warm Gold', hex: '#C8A96A' },
];

export function FilterSidebar({ filters, facets, onChange, onReset }: FilterSidebarProps) {
  const { formatMoney } = useLocale();

  const toggleSize = (size: string) => {
    const current = filters.sizes || [];
    const next = current.includes(size) ? current.filter((s) => s !== size) : [...current, size];
    onChange({ ...filters, sizes: next });
  };

  const toggleColor = (colorName: string) => {
    const current = filters.colors || [];
    const next = current.includes(colorName)
      ? current.filter((c) => c !== colorName)
      : [...current, colorName];
    onChange({ ...filters, colors: next });
  };

  const toggleSeller = (sellerId: string) => {
    const current = filters.sellerIds || [];
    const next = current.includes(sellerId)
      ? current.filter((id) => id !== sellerId)
      : [...current, sellerId];
    onChange({ ...filters, sellerIds: next });
  };

  const minPrice = filters.minPrice ?? 0;
  const maxPrice = filters.maxPrice ?? 250;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-sans text-base font-semibold text-ink">Filters</h3>
        <Button type="button" variant="ghost" size="sm" onClick={onReset} className="text-xs px-3">
          Clear all
        </Button>
      </div>

      {/* Availability & Quick Toggles */}
      <div className="space-y-1.5 pb-5 border-b border-line">
        <label className="flex items-center justify-between gap-2 cursor-pointer min-h-[44px] lg:min-h-[34px]">
          <span className="flex items-center gap-2.5">
            <Checkbox
              checked={Boolean(filters.inStockOnly)}
              onCheckedChange={(checked) =>
                onChange({ ...filters, inStockOnly: Boolean(checked) })
              }
            />
            <span className="text-sm font-medium text-ink">In stock only</span>
          </span>
          {facets && <span className="text-xs text-muted-text tabular-nums">{facets.inStock}</span>}
        </label>

        <label className="flex items-center justify-between gap-2 cursor-pointer min-h-[44px] lg:min-h-[34px]">
          <span className="flex items-center gap-2.5">
            <Checkbox
              checked={Boolean(filters.dealsOnly)}
              onCheckedChange={(checked) =>
                onChange({ ...filters, dealsOnly: Boolean(checked) })
              }
            />
            <span className="text-sm font-medium text-ink">On sale only</span>
          </span>
          {facets && <span className="text-xs text-muted-text tabular-nums">{facets.onSale}</span>}
        </label>

        <label className="flex items-center justify-between gap-2 cursor-pointer min-h-[44px] lg:min-h-[34px]">
          <span className="flex items-center gap-2.5">
            <Checkbox
              checked={Boolean(filters.newOnly)}
              onCheckedChange={(checked) =>
                onChange({ ...filters, newOnly: Boolean(checked) })
              }
            />
            <span className="text-sm font-medium text-ink">New arrivals only</span>
          </span>
          {facets && <span className="text-xs text-muted-text tabular-nums">{facets.newOnly}</span>}
        </label>

        <label className="flex items-center justify-between gap-2 cursor-pointer min-h-[44px] lg:min-h-[34px]">
          <span className="flex items-center gap-2.5">
            <Checkbox
              checked={Boolean(filters.verifiedOnly)}
              onCheckedChange={(checked) =>
                onChange({ ...filters, verifiedOnly: Boolean(checked) })
              }
            />
            <span className="text-sm font-medium text-ink flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-forest" />
              Verified studios only
            </span>
          </span>
          {facets && <span className="text-xs text-muted-text tabular-nums">{facets.verified}</span>}
        </label>
      </div>

      {/* Category Tree */}
      <div className="space-y-2 pb-5 border-b border-line">
        <p className="eyebrow text-muted-text">Category</p>
        <div className="space-y-1">
          {CATEGORY_TREE.map((cat) => {
            const active = (filters.category || 'all') === cat.value;
            const catCount = facets?.categories[cat.value];
            return (
              <div key={cat.value} className="space-y-1">
                <button
                  type="button"
                  onClick={() => onChange({ ...filters, category: cat.value, subCategory: undefined })}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-1.5 rounded-[14px] text-xs transition-colors cursor-pointer min-h-[44px] lg:min-h-[36px]',
                    active
                      ? 'bg-forest text-white font-semibold'
                      : 'text-ink hover:bg-cream'
                  )}
                >
                  <span className="flex items-center gap-1.5">
                    {cat.subCategories && (
                      <ChevronRight className={cn('h-3 w-3 transition-transform', active && 'rotate-90')} />
                    )}
                    <span>{cat.label}</span>
                  </span>
                  {typeof catCount === 'number' && (
                    <span className={cn('tabular-nums text-[11px]', active ? 'text-white/80' : 'text-muted-text')}>
                      {catCount}
                    </span>
                  )}
                </button>

                {active && cat.subCategories && (
                  <div className="ps-5 space-y-0.5 pt-0.5">
                    {cat.subCategories.map((sub) => {
                      const subSlug = slugifyTerm(sub);
                      const subActive =
                        filters.subCategory && slugifyTerm(filters.subCategory) === subSlug;
                      const subCount = facets?.subCategories[sub] ?? 0;
                      if (facets && subCount === 0) return null;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() =>
                            onChange({
                              ...filters,
                              subCategory: subActive ? undefined : subSlug,
                            })
                          }
                          className={cn(
                            'w-full flex items-center justify-between px-2.5 py-1 rounded-[10px] text-xs cursor-pointer transition-colors min-h-[44px] lg:min-h-[30px]',
                            subActive
                              ? 'bg-surface-subtle text-forest font-semibold'
                              : 'text-muted-text hover:text-ink'
                          )}
                        >
                          <span>{sub}</span>
                          {facets && <span className="tabular-nums text-[11px]">{subCount}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Price Range with Slider & Numeric Inputs */}
      <div className="space-y-3 pb-5 border-b border-line">
        <div className="flex items-center justify-between text-xs">
          <span className="eyebrow text-muted-text">Price Range</span>
          <span className="font-semibold tabular-nums text-forest">
            {formatMoney(minPrice)} – {formatMoney(maxPrice)}
          </span>
        </div>
        <Slider
          min={0}
          max={250}
          step={5}
          value={[minPrice, maxPrice]}
          onValueChange={([nextMin, nextMax]) =>
            onChange({
              ...filters,
              minPrice: nextMin > 0 ? nextMin : undefined,
              maxPrice: nextMax,
            })
          }
        />
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="space-y-1">
            <label htmlFor="filter-min-price" className="text-[11px] text-muted-text">
              Min ($)
            </label>
            <Input
              id="filter-min-price"
              type="number"
              inputMode="numeric"
              min={0}
              max={maxPrice}
              value={minPrice}
              onChange={(e) => {
                const v = Math.max(0, Math.min(maxPrice, Number(e.target.value) || 0));
                onChange({ ...filters, minPrice: v > 0 ? v : undefined });
              }}
              className="h-11 lg:h-9 text-sm lg:text-xs tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="filter-max-price" className="text-[11px] text-muted-text">
              Max ($)
            </label>
            <Input
              id="filter-max-price"
              type="number"
              inputMode="numeric"
              min={minPrice}
              max={250}
              value={maxPrice}
              onChange={(e) => {
                const v = Math.max(minPrice, Math.min(250, Number(e.target.value) || 250));
                onChange({ ...filters, maxPrice: v });
              }}
              className="h-11 lg:h-9 text-sm lg:text-xs tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Size */}
      <div className="space-y-2.5 pb-5 border-b border-line">
        <p className="eyebrow text-muted-text">Size</p>
        <div className="flex flex-wrap gap-1.5">
          {SIZES.map((size) => {
            const active = (filters.sizes || []).includes(size);
            const count = facets?.sizes[size];
            return (
              <button
                key={size}
                type="button"
                onClick={() => toggleSize(size)}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer min-w-[44px] min-h-[44px] lg:min-w-[40px] lg:min-h-[34px] inline-flex items-center justify-center gap-1',
                  active
                    ? 'bg-forest text-white border-forest'
                    : 'bg-surface text-ink border-line hover:border-forest'
                )}
              >
                <span>{size}</span>
                {typeof count === 'number' && (
                  <span className={cn('text-[10px] tabular-nums', active ? 'text-white/75' : 'text-muted-text')}>
                    ({count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Color */}
      <div className="space-y-2.5 pb-5 border-b border-line">
        <p className="eyebrow text-muted-text">Color</p>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((color) => {
            const active = (filters.colors || []).includes(color.name);
            const count = facets?.colors[color.name];
            return (
              <button
                key={color.name}
                type="button"
                onClick={() => toggleColor(color.name)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-colors cursor-pointer min-h-[44px] lg:min-h-[34px]',
                  active
                    ? 'border-forest bg-forest-soft font-semibold text-forest'
                    : 'border-line bg-surface text-ink hover:border-forest/50'
                )}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-ink/15 shrink-0"
                  style={{ backgroundColor: color.hex }}
                />
                <span>{color.name}</span>
                {typeof count === 'number' && (
                  <span className="text-[10px] text-muted-text tabular-nums">({count})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Brand / Partner Studios */}
      <div className="space-y-2.5 pb-5 border-b border-line">
        <p className="eyebrow text-muted-text">
          Brand &amp; Studio
        </p>
        <div className="space-y-1">
          {SELLERS.map((seller) => {
            const count = facets?.sellers[seller.id];
            return (
              <label key={seller.id} className="flex items-center justify-between gap-2 cursor-pointer min-h-[44px] lg:min-h-[34px]">
                <span className="flex items-center gap-2.5 min-w-0">
                  <Checkbox
                    checked={(filters.sellerIds || []).includes(seller.id)}
                    onCheckedChange={() => toggleSeller(seller.id)}
                  />
                  <span className="text-sm text-ink flex items-center gap-1.5 truncate">
                    <span className="truncate">{seller.name}</span>
                    {seller.verified && <ShieldCheck className="h-3.5 w-3.5 text-forest shrink-0" />}
                  </span>
                </span>
                {typeof count === 'number' && (
                  <span className="text-xs text-muted-text tabular-nums shrink-0">{count}</span>
                )}
              </label>
            );
          })}
        </div>
      </div>

      {/* Rating */}
      <div className="space-y-2.5">
        <p className="eyebrow text-muted-text">
          Minimum Rating
        </p>
        <div className="flex flex-wrap gap-2">
          {[0, 4.5, 4.8].map((rating) => {
            const active = (filters.minRating || 0) === rating;
            return (
              <button
                key={rating}
                type="button"
                onClick={() => onChange({ ...filters, minRating: rating })}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer min-h-[44px] lg:min-h-[34px] transition-colors',
                  active
                    ? 'bg-forest text-white border-forest'
                    : 'bg-surface text-ink border-line hover:border-forest/50'
                )}
              >
                {rating === 0 ? 'All ratings' : `${rating}+ Stars`}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
