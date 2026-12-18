"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { MarketplacePattern } from "@/types/marketplace";
import { resolvePatternImage } from "@/lib/pattern-image";
import {
  CartItem,
  DeliveryFormat,
  PaperFormat,
  DEFAULT_PRINT_ADDON_TOMAN,
  normalizeSupportedSizes,
  getDefaultSelectedSizes,
  calculateCartTotals,
  CartPricingSummary,
} from "@/lib/cart-pricing";

const CART_STORAGE_KEY = "dooz_cart_v1";

export interface AddToCartOptions {
  deliveryFormat?: DeliveryFormat;
  selectedSizes?: string[];
  paperFormat?: PaperFormat;
  openDrawer?: boolean;
}

interface CartContextValue {
  items: CartItem[];
  hydrated: boolean;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addPattern: (pattern: MarketplacePattern, options?: AddToCartOptions) => void;
  updateItem: (patternId: string, patch: Partial<CartItem>) => void;
  removeItem: (patternId: string) => void;
  clearCart: () => void;
  isInCart: (patternId: string) => boolean;
  itemCount: number;
  totals: CartPricingSummary;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isDrawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed.filter((x) => x && typeof x.patternId === "string"));
        }
      }
    } catch {
      // Ignore storage read failure
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota failure
    }
  }, [items, hydrated]);

  const addPattern = useCallback(
    (pattern: MarketplacePattern, options: AddToCartOptions = {}) => {
      const printEnabled = pattern.printEnabled !== false;
      const requestedFormat: DeliveryFormat =
        options.deliveryFormat === "PRINTED" && printEnabled ? "PRINTED" : "DIGITAL";
      const supportedSizes = normalizeSupportedSizes(pattern.supportedSizes);
      const selectedSizes =
        Array.isArray(options.selectedSizes) && options.selectedSizes.length > 0
          ? options.selectedSizes
          : getDefaultSelectedSizes(supportedSizes);
      const paperFormat: PaperFormat =
        options.paperFormat === "A4_BOOKLET" ? "A4_BOOKLET" : "A0_PLOTTER";

      const nextItem: CartItem = {
        patternId: pattern.id,
        slug: pattern.slug,
        title: pattern.title,
        coverImage: resolvePatternImage(pattern.coverImage, pattern.slug),
        category: pattern.category,
        creatorName: pattern.creator?.name || "طراح دوز",
        price: pattern.price,
        printEnabled,
        printAddonPrice: pattern.printAddonPrice ?? DEFAULT_PRINT_ADDON_TOMAN,
        supportedSizes,
        deliveryFormat: requestedFormat,
        selectedSizes,
        paperFormat,
      };

      setItems((prev) => {
        const existsIdx = prev.findIndex(
          (i) => i.patternId === pattern.id || i.slug === pattern.slug
        );
        if (existsIdx >= 0) {
          const updated = [...prev];
          updated[existsIdx] = nextItem;
          return updated;
        }
        return [...prev, nextItem];
      });

      if (options.openDrawer !== false) {
        setDrawerOpen(true);
      }
    },
    []
  );

  const updateItem = useCallback((patternId: string, patch: Partial<CartItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.patternId !== patternId) return item;
        const merged = { ...item, ...patch };
        if (!merged.printEnabled && merged.deliveryFormat === "PRINTED") {
          merged.deliveryFormat = "DIGITAL";
        }
        return merged;
      })
    );
  }, []);

  const removeItem = useCallback((patternId: string) => {
    setItems((prev) => prev.filter((item) => item.patternId !== patternId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const isInCart = useCallback(
    (patternId: string) => items.some((i) => i.patternId === patternId),
    [items]
  );

  const totals = useMemo(() => calculateCartTotals(items), [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      hydrated,
      isDrawerOpen,
      setDrawerOpen,
      addPattern,
      updateItem,
      removeItem,
      clearCart,
      isInCart,
      itemCount: items.length,
      totals,
    }),
    [
      items,
      hydrated,
      isDrawerOpen,
      addPattern,
      updateItem,
      removeItem,
      clearCart,
      isInCart,
      totals,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
