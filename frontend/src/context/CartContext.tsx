import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { COUPON_CATALOG } from '@/src/api/productsApi';
import {
  getLiveAdminCoupons,
  getLiveFullSettings,
  getLiveShippingSettings,
  getLiveStorefrontProducts,
  useStoreSync,
} from '@/src/api/sharedStore';
import { STORE_CONFIG } from '@/src/config/store';
import { useLocale } from '@/src/context/LocaleContext';
import { useUI } from '@/src/context/UIContext';
import { CartItem, Product, ProductColor } from '@/src/types';
import { AdminCoupon } from '@/src/types/admin';

export interface CatalogAlert {
  itemId: string;
  title: string;
  type: 'price-changed' | 'out-of-stock' | 'low-stock';
  oldPrice?: number;
  newPrice?: number;
  availableStock?: number;
}

interface CartContextValue {
  items: CartItem[];
  savedForLater: CartItem[];
  itemCount: number;
  subtotal: number;
  couponCode: string | null;
  discount: number;
  shippingFee: number;
  giftWrap: boolean;
  giftWrapFee: number;
  estimatedTax: number;
  orderNote: string;
  total: number;
  catalogAlerts: CatalogAlert[];
  syncCartWithCatalog: () => void;
  addToCart: (
    product: Product,
    size: string,
    color?: ProductColor,
    quantity?: number,
    options?: { openDrawer?: boolean; priceOverride?: number; giftNote?: string }
  ) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  updateGiftNote: (itemId: string, note: string) => void;
  removeItem: (itemId: string) => void;
  saveForLater: (itemId: string) => void;
  moveToBag: (itemId: string) => void;
  removeSavedItem: (itemId: string) => void;
  toggleGiftWrap: (enabled?: boolean) => void;
  setOrderNote: (note: string) => void;
  clearCart: () => void;
  applyCoupon: (code: string) => { ok: boolean; message: string };
  removeCoupon: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

const CART_KEY = 'lumora_cart_v1';
const SAVED_FOR_LATER_KEY = 'lumora_saved_for_later_v1';
const GIFT_WRAP_KEY = 'lumora_gift_wrap_v1';
const ORDER_NOTE_KEY = 'lumora_order_note_v1';
const USER_CART_PREFIX = 'lumora_user_cart_v1_';
const COUPON_KEY = 'lumora_coupon_v1';
export const FREE_SHIPPING_THRESHOLD = STORE_CONFIG.freeShippingThreshold;
export const STANDARD_SHIPPING_FEE = STORE_CONFIG.standardShippingFee;
export const GIFT_WRAP_FEE = STORE_CONFIG.giftWrapFee;

function mergeCartItemLists(primary: CartItem[], secondary: CartItem[]): CartItem[] {
  const map = new Map<string, CartItem>();
  for (const item of [...primary, ...secondary]) {
    const existing = map.get(item.id);
    if (existing) {
      map.set(item.id, {
        ...existing,
        quantity: Math.min(existing.product.stock || 99, existing.quantity + item.quantity),
      });
    } else {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { openMiniCart } = useUI();
  const { formatMoney } = useLocale();
  const syncTick = useStoreSync(['products', 'coupons', 'settings']);

  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (!raw) return [];
      const parsed: CartItem[] = JSON.parse(raw);
      return parsed.map((item) => ({
        ...item,
        snapshotPrice: item.snapshotPrice ?? item.product.price,
      }));
    } catch {
      return [];
    }
  });

  const [savedForLater, setSavedForLater] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_FOR_LATER_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [giftWrap, setGiftWrap] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GIFT_WRAP_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [orderNote, setOrderNote] = useState<string>(() => {
    try {
      return localStorage.getItem(ORDER_NOTE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [couponCode, setCouponCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem(COUPON_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_FOR_LATER_KEY, JSON.stringify(savedForLater));
    } catch {
      // ignore
    }
  }, [savedForLater]);

  useEffect(() => {
    try {
      localStorage.setItem(GIFT_WRAP_KEY, giftWrap ? '1' : '0');
    } catch {
      // ignore
    }
  }, [giftWrap]);

  useEffect(() => {
    try {
      if (orderNote) localStorage.setItem(ORDER_NOTE_KEY, orderNote);
      else localStorage.removeItem(ORDER_NOTE_KEY);
    } catch {
      // ignore
    }
  }, [orderNote]);

  useEffect(() => {
    try {
      if (couponCode) localStorage.setItem(COUPON_KEY, couponCode);
      else localStorage.removeItem(COUPON_KEY);
    } catch {
      // ignore
    }
  }, [couponCode]);

  // Cross-tab cart synchronization
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_KEY) {
        try {
          setItems(e.newValue ? JSON.parse(e.newValue) : []);
        } catch {
          // ignore
        }
      }
      if (e.key === SAVED_FOR_LATER_KEY) {
        try {
          setSavedForLater(e.newValue ? JSON.parse(e.newValue) : []);
        } catch {
          // ignore
        }
      }
      if (e.key === COUPON_KEY) setCouponCode(e.newValue);
      if (e.key === GIFT_WRAP_KEY) setGiftWrap(e.newValue === '1');
      if (e.key === ORDER_NOTE_KEY) setOrderNote(e.newValue || '');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Guest cart merge when signing in
  useEffect(() => {
    const handleUserLogin = (e: Event) => {
      const detail = (e as CustomEvent<{ userId?: string }>).detail;
      if (!detail?.userId) return;
      try {
        const savedRaw = localStorage.getItem(`${USER_CART_PREFIX}${detail.userId}`);
        if (savedRaw) {
          const savedItems: CartItem[] = JSON.parse(savedRaw);
          if (savedItems.length > 0) {
            setItems((guestItems) => {
              const merged = mergeCartItemLists(guestItems, savedItems);
              if (guestItems.length > 0 && savedItems.length > 0) {
                toast.info('Your saved bag items were merged with your current bag.');
              }
              return merged;
            });
          }
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('lumora:user-login', handleUserLogin);
    return () => window.removeEventListener('lumora:user-login', handleUserLogin);
  }, []);

  // Persist user copy whenever signed in
  useEffect(() => {
    try {
      const rawUser = localStorage.getItem('lumora_user_v1');
      if (rawUser) {
        const parsed = JSON.parse(rawUser) as { id?: string };
        if (parsed?.id) {
          localStorage.setItem(`${USER_CART_PREFIX}${parsed.id}`, JSON.stringify(items));
        }
      }
    } catch {
      // ignore
    }
  }, [items]);

  // Detect live catalog price or stock changes
  const catalogAlerts = useMemo<CatalogAlert[]>(() => {
    const liveCatalog = getLiveStorefrontProducts();
    const alerts: CatalogAlert[] = [];
    for (const item of items) {
      if (item.product.id.startsWith('gift-card') || item.product.dataSource === 'api') continue;
      const live = liveCatalog.find((p) => p.id === item.product.id);
      if (!live || live.stock <= 0) {
        alerts.push({
          itemId: item.id,
          title: item.product.title,
          type: 'out-of-stock',
          availableStock: 0,
        });
        continue;
      }
      const previousPrice = item.snapshotPrice ?? item.product.price;
      if (live.price !== previousPrice) {
        alerts.push({
          itemId: item.id,
          title: item.product.title,
          type: 'price-changed',
          oldPrice: previousPrice,
          newPrice: live.price,
        });
      }
      if (item.quantity > live.stock) {
        alerts.push({
          itemId: item.id,
          title: item.product.title,
          type: 'low-stock',
          availableStock: live.stock,
        });
      }
    }
    return alerts;
  }, [items, syncTick]);

  const syncCartWithCatalog = () => {
    const liveCatalog = getLiveStorefrontProducts();
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.product.id.startsWith('gift-card')) return item;
          if (item.product.dataSource === 'api') return item;
          const live = liveCatalog.find((p) => p.id === item.product.id);
          if (!live || live.stock <= 0) return null;
          return {
            ...item,
            product: live,
            snapshotPrice: live.price,
            quantity: Math.min(item.quantity, live.stock),
          };
        })
        .filter((item): item is CartItem => item !== null)
    );
    if (items.some((item) => item.product.dataSource === 'api')) {
      toast.info('Live catalog refresh is not available yet; API-backed items were left unchanged.');
    } else {
      toast.success('Bag updated with current pricing and stock.');
    }
  };

  const addToCart = (
    product: Product,
    size: string,
    color?: ProductColor,
    quantity = 1,
    options?: { openDrawer?: boolean; priceOverride?: number; giftNote?: string }
  ) => {
    const effectiveProduct =
      typeof options?.priceOverride === 'number'
        ? { ...product, price: options.priceOverride }
        : product;
    const id = `${effectiveProduct.id}-${size}-${color?.name || ''}`;
    setItems((prev) => {
      const existing = prev.find((i) => i.id === id);
      if (existing) {
        return prev.map((i) =>
          i.id === id
            ? {
                ...i,
                product: effectiveProduct,
                snapshotPrice: effectiveProduct.price,
                quantity: Math.min(effectiveProduct.stock || 99, i.quantity + quantity),
                giftNote: options?.giftNote ?? i.giftNote,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          id,
          product: effectiveProduct,
          size,
          color,
          quantity,
          snapshotPrice: effectiveProduct.price,
          giftNote: options?.giftNote,
        },
      ];
    });
    toast.success(`${product.title} added to bag`, {
      description: color ? `${size} · ${color.name}` : size,
    });
    if (options?.openDrawer !== false) {
      openMiniCart();
    }
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(itemId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.id === itemId ? { ...i, quantity: Math.min(i.product.stock || 99, quantity) } : i
      )
    );
  };

  const updateGiftNote = (itemId: string, note: string) => {
    setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, giftNote: note } : i)));
  };

  const removeItem = (itemId: string) => {
    const removed = items.find((i) => i.id === itemId);
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    if (removed) {
      toast.info(`${removed.product.title} removed from bag`, {
        action: {
          label: 'Undo',
          onClick: () => {
            setItems((current) =>
              current.some((i) => i.id === removed.id) ? current : [...current, removed]
            );
          },
        },
      });
    } else {
      toast.info('Item removed from bag');
    }
  };

  const saveForLater = (itemId: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setSavedForLater((prev) =>
      prev.some((i) => i.id === itemId) ? prev : [target, ...prev]
    );
    toast.success(`${target.product.title} saved for later`, {
      action: {
        label: 'Undo',
        onClick: () => {
          setSavedForLater((prev) => prev.filter((i) => i.id !== itemId));
          setItems((prev) => (prev.some((i) => i.id === itemId) ? prev : [...prev, target]));
        },
      },
    });
  };

  const moveToBag = (itemId: string) => {
    const target = savedForLater.find((i) => i.id === itemId);
    if (!target) return;
    setSavedForLater((prev) => prev.filter((i) => i.id !== itemId));
    setItems((prev) => mergeCartItemLists(prev, [target]));
    toast.success(`${target.product.title} moved back to bag`);
  };

  const removeSavedItem = (itemId: string) => {
    setSavedForLater((prev) => prev.filter((i) => i.id !== itemId));
  };

  const toggleGiftWrap = (enabled?: boolean) => {
    setGiftWrap((prev) => (typeof enabled === 'boolean' ? enabled : !prev));
  };

  const clearCart = () => {
    setItems([]);
    setCouponCode(null);
    setGiftWrap(false);
    setOrderNote('');
  };

  const liveStoreCfg = useMemo(() => {
    const fullCfg = getLiveFullSettings();
    const shipCfg = getLiveShippingSettings();
    return {
      freeShippingThreshold: shipCfg.freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold,
      standardShippingFee: shipCfg.standardShippingFee ?? STORE_CONFIG.standardShippingFee,
      giftWrapRate:
        fullCfg.enableGiftWrap === false ? 0 : (fullCfg.giftWrapFee ?? STORE_CONFIG.giftWrapFee),
      taxRate:
        typeof fullCfg.taxRatePercent === 'number'
          ? fullCfg.taxRatePercent / 100
          : STORE_CONFIG.taxRate,
    };
  }, [syncTick]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [items]
  );

  const computeCouponDiscount = (
    rule: Pick<AdminCoupon, 'type' | 'value' | 'buyQty' | 'getQty' | 'minSpend'>,
    cartItems: CartItem[],
    sub: number
  ): number => {
    if (sub <= 0) return 0;
    if (rule.minSpend && sub < rule.minSpend) return 0;
    if (rule.type === 'freeship') return 0;
    if (rule.type === 'percent') return Number(((sub * rule.value) / 100).toFixed(2));
    if (rule.type === 'flat') return Math.min(sub, rule.value);
    if (rule.type === 'bxgy') {
      const buyQty = rule.buyQty ?? 2;
      const getQty = rule.getQty ?? 1;
      const groupSize = Math.max(2, buyQty + getQty);
      const unitPrices = cartItems
        .flatMap((ci) => Array(ci.quantity).fill(ci.product.price) as number[])
        .sort((a, b) => a - b);
      const freeUnits = Math.floor(unitPrices.length / groupSize) * getQty;
      const off = unitPrices.slice(0, freeUnits).reduce((s, p) => s + p, 0);
      return Number(off.toFixed(2));
    }
    return 0;
  };

  const resolveCouponRule = (code: string): AdminCoupon | null => {
    const liveCoupons = getLiveAdminCoupons();
    const foundLive = liveCoupons.find((c) => c.code.toUpperCase() === code.toUpperCase());
    if (foundLive) return foundLive;
    const fallback = COUPON_CATALOG[code.toUpperCase()];
    if (!fallback) return null;
    return {
      id: `static-${code}`,
      code: fallback.code,
      type: fallback.type,
      value: fallback.value,
      minSpend: fallback.minSpend || 0,
      usageCount: 0,
      appliesTo: 'all',
      startDate: '2026-01-01',
      expiresAt: fallback.expired ? '2026-01-01' : '2028-12-31',
      active: !fallback.expired,
    };
  };

  const discount = useMemo(() => {
    if (subtotal === 0) return 0;
    if (couponCode) {
      const rule = resolveCouponRule(couponCode);
      if (!rule || !rule.active) return 0;
      if (rule.usageLimit && rule.usageCount >= rule.usageLimit) return 0;
      return computeCouponDiscount(rule, items, subtotal);
    }
    // Check automatic tiered or automatic coupons when no manual code is applied
    const autoCoupons = getLiveAdminCoupons().filter(
      (c) => c.active && c.isAutomatic && (!c.usageLimit || c.usageCount < c.usageLimit)
    );
    let bestAuto = 0;
    for (const c of autoCoupons) {
      const candidate = computeCouponDiscount(c, items, subtotal);
      if (candidate > bestAuto) bestAuto = candidate;
    }
    return bestAuto;
  }, [couponCode, items, subtotal, syncTick]);

  const giftWrapFee = items.length > 0 && giftWrap ? liveStoreCfg.giftWrapRate : 0;

  const shippingFee = useMemo(() => {
    if (items.length === 0) return 0;
    if (couponCode) {
      const rule = resolveCouponRule(couponCode);
      if (rule && rule.active && rule.type === 'freeship') return 0;
    }
    return subtotal - discount >= liveStoreCfg.freeShippingThreshold
      ? 0
      : liveStoreCfg.standardShippingFee;
  }, [items.length, subtotal, discount, couponCode, liveStoreCfg, syncTick]);

  const estimatedTax = useMemo(() => {
    const taxable = Math.max(0, subtotal - discount + giftWrapFee);
    return Number((taxable * liveStoreCfg.taxRate).toFixed(2));
  }, [subtotal, discount, giftWrapFee, liveStoreCfg.taxRate]);

  const total = Math.max(
    0,
    Number((subtotal - discount + giftWrapFee + shippingFee + estimatedTax).toFixed(2))
  );
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  const applyCoupon = (rawCode: string): { ok: boolean; message: string } => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      return { ok: false, message: 'Enter a promo code first.' };
    }
    const rule = resolveCouponRule(code);
    if (!rule) {
      return {
        ok: false,
        message: 'Promo code not found. Try WELCOME10 (10% off) or FREESHIP.',
      };
    }
    if (!rule.active) {
      return {
        ok: false,
        message: `Code ${code} is currently inactive or expired. Try WELCOME10 or FREESHIP.`,
      };
    }
    const today = new Date().toISOString().split('T')[0];
    if (rule.expiresAt && rule.expiresAt < today) {
      return {
        ok: false,
        message: `Code ${code} expired on ${rule.expiresAt}. Try WELCOME10 or FREESHIP.`,
      };
    }
    if (rule.usageLimit && rule.usageCount >= rule.usageLimit) {
      return {
        ok: false,
        message: `Code ${code} has reached its redemption limit.`,
      };
    }
    if (rule.minSpend && subtotal < rule.minSpend) {
      return {
        ok: false,
        message: `Add ${formatMoney(rule.minSpend - subtotal)} more to use ${code}.`,
      };
    }
    setCouponCode(code);
    if (rule.type === 'freeship') {
      return { ok: true, message: `${code} applied — standard shipping is now complimentary.` };
    }
    if (rule.type === 'bxgy') {
      return {
        ok: true,
        message: `Code ${code} applied (Buy ${rule.buyQty ?? 2}, get ${rule.getQty ?? 1} on eligible bag quantities).`,
      };
    }
    return {
      ok: true,
      message:
        rule.type === 'percent'
          ? `Code ${code} applied (${rule.value}% off your items).`
          : `Code ${code} applied (${formatMoney(rule.value)} off).`,
    };
  };

  const removeCoupon = () => setCouponCode(null);

  return (
    <CartContext.Provider
      value={{
        items,
        savedForLater,
        itemCount,
        subtotal,
        couponCode,
        discount,
        shippingFee,
        giftWrap,
        giftWrapFee,
        estimatedTax,
        orderNote,
        total,
        catalogAlerts,
        syncCartWithCatalog,
        addToCart,
        updateQuantity,
        updateGiftNote,
        removeItem,
        saveForLater,
        moveToBag,
        removeSavedItem,
        toggleGiftWrap,
        setOrderNote,
        clearCart,
        applyCoupon,
        removeCoupon,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
