import { useLocale } from '@/src/context/LocaleContext';
import { cn, getDiscountPercentage } from '@/src/lib/utils';
import { Badge } from './badge';

export interface PriceTagProps {
  price: number;
  originalPrice?: number;
  size?: 'sm' | 'md' | 'lg';
  showDiscountBadge?: boolean;
  className?: string;
}

export function PriceTag({
  price,
  originalPrice,
  size = 'md',
  showDiscountBadge = false,
  className,
}: PriceTagProps) {
  const { formatMoney } = useLocale();
  const discount = getDiscountPercentage(price, originalPrice);

  const priceCls =
    size === 'sm'
      ? 'text-[13px] font-semibold'
      : size === 'lg'
        ? 'text-2xl font-semibold'
        : 'text-sm sm:text-base font-semibold';

  return (
    <div className={cn('inline-flex flex-wrap items-baseline gap-2 tabular-nums', className)}>
      <span className={cn('text-ink', priceCls)}>{formatMoney(price)}</span>
      {originalPrice && originalPrice > price && (
        <span className="text-xs text-muted-text line-through">{formatMoney(originalPrice)}</span>
      )}
      {showDiscountBadge && discount > 0 && (
        <Badge variant="blush">Save {discount}%</Badge>
      )}
    </div>
  );
}
