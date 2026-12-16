import React, { createContext, useContext, useEffect, useState } from 'react';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD';

export interface LocaleOption {
  code: CurrencyCode;
  symbol: string;
  rate: number;
  label: string;
  locale: string;
}

export const LOCALE_OPTIONS: Record<CurrencyCode, LocaleOption> = {
  USD: { code: 'USD', symbol: '$', rate: 1, label: 'United States (USD $)', locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', rate: 0.92, label: 'Europe (EUR €)', locale: 'en-IE' },
  GBP: { code: 'GBP', symbol: '£', rate: 0.79, label: 'United Kingdom (GBP £)', locale: 'en-GB' },
  CAD: { code: 'CAD', symbol: 'C$', rate: 1.38, label: 'Canada (CAD C$)', locale: 'en-CA' },
};

export const LOCALE_STORAGE_KEY = 'lumora_locale_v1';

export function getStoredLocaleCode(): CurrencyCode {
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY) as CurrencyCode | null;
    if (raw && raw in LOCALE_OPTIONS) return raw;
  } catch {
    // ignore storage errors
  }
  return 'USD';
}

interface LocaleContextValue {
  currency: CurrencyCode;
  option: LocaleOption;
  setCurrency: (code: CurrencyCode) => void;
  formatMoney: (usdAmount: number) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => getStoredLocaleCode());

  const setCurrency = (code: CurrencyCode) => {
    setCurrencyState(code);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, code);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCALE_STORAGE_KEY && e.newValue && e.newValue in LOCALE_OPTIONS) {
        setCurrencyState(e.newValue as CurrencyCode);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const option = LOCALE_OPTIONS[currency];

  const formatMoney = (usdAmount: number) => {
    const converted = usdAmount * option.rate;
    return `${option.symbol}${converted.toFixed(2)}`;
  };

  return (
    <LocaleContext.Provider value={{ currency, option, setCurrency, formatMoney }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider');
  return ctx;
}
