import React, { createContext, useContext, useState } from 'react';
import { toast } from 'sonner';
import { Product } from '@/src/types';

interface UIContextValue {
  miniCartOpen: boolean;
  setMiniCartOpen: (open: boolean) => void;
  openMiniCart: () => void;
  closeMiniCart: () => void;
  quickViewProduct: Product | null;
  openQuickView: (product: Product) => void;
  closeQuickView: () => void;
  searchOverlayOpen: boolean;
  setSearchOverlayOpen: (open: boolean) => void;
  openSearchOverlay: () => void;
  closeSearchOverlay: () => void;
  compareIds: string[];
  toggleCompare: (productId: string, title?: string) => void;
  removeFromCompare: (productId: string) => void;
  clearCompare: () => void;
  compareDrawerOpen: boolean;
  setCompareDrawerOpen: (open: boolean) => void;
  hasStickyBottomBar: boolean;
  setHasStickyBottomBar: (active: boolean) => void;
}

const UIContext = createContext<UIContextValue | null>(null);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareDrawerOpen, setCompareDrawerOpen] = useState(false);
  const [hasStickyBottomBar, setHasStickyBottomBar] = useState(false);

  const toggleCompare = (productId: string, title?: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 4) {
        toast.info('You can compare up to 4 items side by side. Remove one first.');
        return prev;
      }
      if (title) {
        toast.success(`${title} added to comparison`);
      }
      return [...prev, productId];
    });
  };

  return (
    <UIContext.Provider
      value={{
        miniCartOpen,
        setMiniCartOpen,
        openMiniCart: () => setMiniCartOpen(true),
        closeMiniCart: () => setMiniCartOpen(false),
        quickViewProduct,
        openQuickView: (product) => setQuickViewProduct(product),
        closeQuickView: () => setQuickViewProduct(null),
        searchOverlayOpen,
        setSearchOverlayOpen,
        openSearchOverlay: () => setSearchOverlayOpen(true),
        closeSearchOverlay: () => setSearchOverlayOpen(false),
        compareIds,
        toggleCompare,
        removeFromCompare: (productId) =>
          setCompareIds((prev) => prev.filter((id) => id !== productId)),
        clearCompare: () => {
          setCompareIds([]);
          setCompareDrawerOpen(false);
        },
        compareDrawerOpen,
        setCompareDrawerOpen,
        hasStickyBottomBar,
        setHasStickyBottomBar,
      }}
    >
      {children}
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used within UIProvider');
  return ctx;
}
