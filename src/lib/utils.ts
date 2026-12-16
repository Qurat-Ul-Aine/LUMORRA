import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getStoredLocaleCode, LOCALE_OPTIONS } from '@/src/context/LocaleContext';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(usdAmount: number): string {
  const code = getStoredLocaleCode();
  const opt = LOCALE_OPTIONS[code];
  const converted = usdAmount * opt.rate;
  return `${opt.symbol}${converted.toFixed(2)}`;
}

export function getDiscountPercentage(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}
