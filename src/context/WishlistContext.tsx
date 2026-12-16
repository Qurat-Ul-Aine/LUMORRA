import React, { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';

interface WishlistContextValue {
  wishlistIds: string[];
  alertIds: string[];
  isWishlisted: (productId: string) => boolean;
  hasAlert: (productId: string) => boolean;
  toggleWishlist: (productId: string, title?: string) => void;
  toggleAlert: (productId: string, title?: string) => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);
const WISHLIST_KEY = 'lumora_wishlist_v1';
const WISHLIST_ALERTS_KEY = 'lumora_wishlist_alerts_v1';
const LEGACY_WISHLIST_KEY = 'qave_wishlist_v1';

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY) || localStorage.getItem(LEGACY_WISHLIST_KEY);
      return raw ? JSON.parse(raw) : ['prod-1', 'prod-3'];
    } catch {
      return ['prod-1', 'prod-3'];
    }
  });

  const [alertIds, setAlertIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_ALERTS_KEY);
      return raw ? JSON.parse(raw) : ['prod-3'];
    } catch {
      return ['prod-3'];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_ALERTS_KEY, JSON.stringify(alertIds));
    } catch {
      // ignore
    }
  }, [alertIds]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === WISHLIST_KEY) {
        try {
          setWishlistIds(e.newValue ? JSON.parse(e.newValue) : []);
        } catch {
          // ignore
        }
      }
      if (e.key === WISHLIST_ALERTS_KEY) {
        try {
          setAlertIds(e.newValue ? JSON.parse(e.newValue) : []);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const isWishlisted = (productId: string) => wishlistIds.includes(productId);
  const hasAlert = (productId: string) => alertIds.includes(productId);

  const toggleWishlist = (productId: string, title?: string) => {
    const exists = wishlistIds.includes(productId);
    if (exists) {
      setWishlistIds((prev) => prev.filter((id) => id !== productId));
      toast.info(title ? `Removed ${title} from saved items` : 'Removed from saved items', {
        action: {
          label: 'Undo',
          onClick: () => {
            setWishlistIds((curr) => (curr.includes(productId) ? curr : [...curr, productId]));
          },
        },
      });
    } else {
      setWishlistIds((prev) => [...prev, productId]);
      toast.success(title ? `Saved ${title} to wishlist` : 'Saved to wishlist');
    }
  };

  const toggleAlert = (productId: string, title?: string) => {
    const active = alertIds.includes(productId);
    if (active) {
      setAlertIds((prev) => prev.filter((id) => id !== productId));
      toast.info(`Price-drop & restock alerts paused${title ? ` for ${title}` : ''}`);
    } else {
      setAlertIds((prev) => [...prev, productId]);
      toast.success(`Price-drop & restock alerts enabled${title ? ` for ${title}` : ''}`);
    }
  };

  return (
    <WishlistContext.Provider
      value={{ wishlistIds, alertIds, isWishlisted, hasAlert, toggleWishlist, toggleAlert }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
