import { create } from "zustand";

import {
  persist,
  createJSONStorage,
} from "zustand/middleware";

import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Product } from "../types/product";

import {
  getCachedProduct,
  useCatalogCache,
} from "./catalogCache";

export interface WishlistItem {
  productId: string;
  addedAt: string;
}

export interface WishlistActionResult {
  success: boolean;
  isWishlisted: boolean;
  message: string;
}

interface WishlistStoreState {
  items: WishlistItem[];
  hasHydrated: boolean;
  lastUpdatedAt: string | null;

  addItem: (
    product: Product
  ) => WishlistActionResult;

  removeItem: (
    productId: string
  ) => WishlistActionResult;

  toggleItem: (
    product: Product
  ) => WishlistActionResult;

  isWishlisted: (
    productId: string
  ) => boolean;

  getWishlistIds: () => string[];

  getWishlistProducts: () => Product[];

  getWishlistCount: () => number;

  clearWishlist: () => void;

  removeUnavailableProducts: () => number;

  setHasHydrated: (value: boolean) => void;
}

export const useWishlistStore =
  create<WishlistStoreState>()(
    persist(
      (set, get) => ({
        items: [],
        hasHydrated: false,
        lastUpdatedAt: null,

        addItem: (product) => {
          if (get().isWishlisted(product.id)) {
            return {
              success: true,
              isWishlisted: true,
              message:
                "This product is already in your wishlist.",
            };
          }

          if (product.status === "inactive") {
            return {
              success: false,
              isWishlisted: false,
              message:
                "This product is no longer available.",
            };
          }

          useCatalogCache
            .getState()
            .upsertProduct(product);

          set((state) => ({
            items: [
              {
                productId: product.id,
                addedAt: new Date().toISOString(),
              },
              ...state.items,
            ],

            lastUpdatedAt:
              new Date().toISOString(),
          }));

          return {
            success: true,
            isWishlisted: true,
            message:
              `${product.name} saved to your wishlist.`,
          };
        },

        removeItem: (productId) => {
          set((state) => ({
            items: state.items.filter(
              (item) =>
                item.productId !== productId
            ),

            lastUpdatedAt:
              new Date().toISOString(),
          }));

          return {
            success: true,
            isWishlisted: false,
            message: "Removed from your wishlist.",
          };
        },

        toggleItem: (product) => {
          if (get().isWishlisted(product.id)) {
            return get().removeItem(product.id);
          }

          return get().addItem(product);
        },

        isWishlisted: (productId) => {
          return get().items.some(
            (item) =>
              item.productId === productId
          );
        },

        getWishlistIds: () => {
          return get().items.map(
            (item) => item.productId
          );
        },

        getWishlistProducts: () => {
          return get().items.flatMap((item) => {
            const product = getCachedProduct(item.productId);

            return product ? [product] : [];
          });
        },

        getWishlistCount: () => {
          return get().items.length;
        },

        clearWishlist: () => {
          set({
            items: [],
            lastUpdatedAt:
              new Date().toISOString(),
          });
        },

        removeUnavailableProducts: () => {
          if (
            useCatalogCache.getState().status !== "ready"
          ) {
            return 0;
          }

          const previousItems = get().items;

          const availableItems =
            previousItems.filter((item) => {
              const product = getCachedProduct(item.productId);

              return (
                product === undefined ||
                product.status !== "inactive"
              );
            });

          const removedCount =
            previousItems.length -
            availableItems.length;

          if (removedCount > 0) {
            set({
              items: availableItems,
              lastUpdatedAt:
                new Date().toISOString(),
            });
          }

          return removedCount;
        },

        setHasHydrated: (value) => {
          set({ hasHydrated: value });
        },
      }),

      {
        name: "autoheal-customer-wishlist",

        version: 1,

        storage: createJSONStorage(
          () => AsyncStorage
        ),

        partialize: (state) => ({
          items: state.items,
          lastUpdatedAt: state.lastUpdatedAt,
        }),

        onRehydrateStorage: (state) => {
          return (_restoredState, error) => {
            if (error) {
              console.error(
                "AutoHeal wishlist restoration failed:",
                error
              );
            }

            state.setHasHydrated(true);
          };
        },
      }
    )
  );

export default useWishlistStore;

useCatalogCache.subscribe((state, previous) => {
  if (
    state.products !== previous.products ||
    state.status !== previous.status
  ) {
    useWishlistStore.setState((wishlist) => ({
      items: [...wishlist.items],
    }));
  }
});
