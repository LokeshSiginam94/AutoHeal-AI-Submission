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

export interface CartStoreItem {
  productId: string;
  quantity: number;
  addedAt: string;
}

export interface CartActionResult {
  success: boolean;
  message: string;
}

interface CheckoutCartSnapshot {
  key: string;
  customerId: string;
  items: CartStoreItem[];
  lastUpdatedAt: string | null;
}

interface CartStoreState {
  checkoutSnapshot: CheckoutCartSnapshot | null;

  captureCheckoutSnapshot: (
    key: string,
    customerId: string
  ) => void;

  clearVerifiedCheckoutCart: (
    key: string,
    customerId: string,
    purchased: { productId: string; quantity: number }[]
  ) => boolean;

  items: CartStoreItem[];
  hasHydrated: boolean;
  lastUpdatedAt: string | null;

  addItem: (
    product: Product,
    quantity?: number
  ) => CartActionResult;

  removeItem: (productId: string) => void;

  updateQuantity: (
    productId: string,
    quantity: number
  ) => CartActionResult;

  incrementItem: (
    productId: string
  ) => CartActionResult;

  decrementItem: (
    productId: string
  ) => CartActionResult;

  clearCart: () => void;

  getItemQuantity: (productId: string) => number;

  getTotalQuantity: () => number;

  getSubtotal: () => number;

  getTotalSavings: () => number;

  getCartProducts: () => {
    product: Product;
    quantity: number;
    totalPrice: number;
  }[];

  validateCart: () => CartActionResult;

  setHasHydrated: (value: boolean) => void;
}

function findProduct(
  productId: string
): Product | undefined {
  return getCachedProduct(productId);
}

function success(
  message: string
): CartActionResult {
  return {
    success: true,
    message,
  };
}

function failure(
  message: string
): CartActionResult {
  return {
    success: false,
    message,
  };
}

export const useCartStore = create<CartStoreState>()(
  persist(
    (set, get) => ({
      items: [],
      hasHydrated: false,
      lastUpdatedAt: null,
      checkoutSnapshot: null,

      captureCheckoutSnapshot: (key, customerId) => {
        const state = get();

        if (!state.hasHydrated || !customerId || !key) {
          return;
        }

        set({
          checkoutSnapshot: {
            key,
            customerId,
            items: state.items.map((item) => ({
              ...item,
            })),
            lastUpdatedAt: state.lastUpdatedAt,
          },
        });
      },

      clearVerifiedCheckoutCart: (
        key,
        customerId,
        purchased
      ) => {
        const state = get();
        const snapshot = state.checkoutSnapshot;

        if (
          !state.hasHydrated ||
          !snapshot ||
          snapshot.key !== key ||
          snapshot.customerId !== customerId
        ) {
          return false;
        }

        const quantities = new Map<string, number>();

        for (const item of purchased) {
          quantities.set(
            item.productId,
            (quantities.get(item.productId) ?? 0) +
              item.quantity
          );
        }

        const purchasedMatches =
          snapshot.items.length === quantities.size &&
          snapshot.items.every(
            (item) =>
              quantities.get(item.productId) === item.quantity
          );

        if (!purchasedMatches) {
          return false;
        }

        const unchanged =
          state.lastUpdatedAt === snapshot.lastUpdatedAt &&
          state.items.length === snapshot.items.length &&
          state.items.every((item) =>
            snapshot.items.some(
              (original) =>
                original.productId === item.productId &&
                original.quantity === item.quantity &&
                original.addedAt === item.addedAt
            )
          );

        if (!unchanged) {
          console.info(
            "[AutoHeal] Cart changed after checkout; preserving products."
          );

          return false;
        }

        set({
          items: [],
          checkoutSnapshot: null,
          lastUpdatedAt: new Date().toISOString(),
        });

        console.info(
          "[AutoHeal] Verified checkout cart reset successfully."
        );

        return true;
      },

      addItem: (product, quantity = 1) => {
        if (!Number.isInteger(quantity) || quantity < 1) {
          return failure("Invalid product quantity.");
        }

        if (
          product.status !== "active" ||
          product.stock <= 0
        ) {
          return failure(
            "This product is currently unavailable."
          );
        }

        const existingItem = get().items.find(
          (item) => item.productId === product.id
        );

        const currentQuantity =
          existingItem?.quantity ?? 0;

        const newQuantity =
          currentQuantity + quantity;

        if (newQuantity > 10) {
          return failure(
            "Maximum 10 units per product."
          );
        }

        if (!existingItem && get().items.length >= 50) {
          return failure(
            "Maximum 50 distinct products per cart."
          );
        }

        if (newQuantity > product.stock) {
          return failure(
            `Only ${product.stock} units are available.`
          );
        }

        useCatalogCache
          .getState()
          .upsertProduct(product);

        set((state) => ({
          items: existingItem
            ? state.items.map((item) =>
                item.productId === product.id
                  ? {
                      ...item,
                      quantity: newQuantity,
                    }
                  : item
              )
            : [
                ...state.items,
                {
                  productId: product.id,
                  quantity,
                  addedAt: new Date().toISOString(),
                },
              ],

          lastUpdatedAt: new Date().toISOString(),
        }));

        return success(
          `${product.name} added to your cart.`
        );
      },

      removeItem: (productId) => {
        set((state) => ({
          items: state.items.filter(
            (item) => item.productId !== productId
          ),
          lastUpdatedAt: new Date().toISOString(),
        }));
      },

      updateQuantity: (productId, quantity) => {
        if (!Number.isInteger(quantity) || quantity < 0) {
          return failure("Invalid product quantity.");
        }

        if (quantity === 0) {
          get().removeItem(productId);

          return success("Product removed from cart.");
        }

        const product = findProduct(productId);

        if (!product || product.status !== "active") {
          return failure(
            "This product is no longer available."
          );
        }

        if (quantity > 10) {
          return failure(
            "Maximum 10 units per product."
          );
        }

        if (quantity > product.stock) {
          return failure(
            `Only ${product.stock} units are available.`
          );
        }

        const existingItem = get().items.find(
          (item) => item.productId === productId
        );

        if (!existingItem) {
          return failure("Product not found in cart.");
        }

        set((state) => ({
          items: state.items.map((item) =>
            item.productId === productId
              ? {
                  ...item,
                  quantity,
                }
              : item
          ),
          lastUpdatedAt: new Date().toISOString(),
        }));

        return success("Cart quantity updated.");
      },

      incrementItem: (productId) => {
        const quantity =
          get().getItemQuantity(productId);

        return get().updateQuantity(
          productId,
          quantity + 1
        );
      },

      decrementItem: (productId) => {
        const quantity =
          get().getItemQuantity(productId);

        if (quantity <= 0) {
          return failure("Product not found in cart.");
        }

        return get().updateQuantity(
          productId,
          quantity - 1
        );
      },

      clearCart: () => {
        set({
          items: [],
          lastUpdatedAt: new Date().toISOString(),
        });
      },

      getItemQuantity: (productId) => {
        return (
          get().items.find(
            (item) => item.productId === productId
          )?.quantity ?? 0
        );
      },

      getTotalQuantity: () => {
        return get().items.reduce(
          (total, item) => total + item.quantity,
          0
        );
      },

      getSubtotal: () => {
        const subtotal = get().items.reduce(
          (total, item) => {
            const product = findProduct(
              item.productId
            );

            if (!product) return total;

            return (
              total +
              product.price * item.quantity
            );
          },
          0
        );

        return Math.round(subtotal * 100) / 100;
      },

      getTotalSavings: () => {
        const savings = get().items.reduce(
          (total, item) => {
            const product = findProduct(
              item.productId
            );

            if (
              !product ||
              product.originalPrice === null
            ) {
              return total;
            }

            const discount = Math.max(
              0,
              product.originalPrice - product.price
            );

            return (
              total + discount * item.quantity
            );
          },
          0
        );

        return Math.round(savings * 100) / 100;
      },

      getCartProducts: () => {
        return get().items.flatMap((item) => {
          const product = findProduct(
            item.productId
          );

          if (!product) return [];

          return [
            {
              product,
              quantity: item.quantity,
              totalPrice:
                Math.round(
                  product.price * item.quantity * 100
                ) / 100,
            },
          ];
        });
      },

      validateCart: () => {
        const items = get().items;

        if (useCatalogCache.getState().status !== "ready") {
          return failure(
            "Live catalog is not synchronized. Please retry."
          );
        }

        if (items.length > 50) {
          return failure(
            "Maximum 50 distinct products per cart."
          );
        }

        if (items.length === 0) {
          return failure("Your cart is empty.");
        }

        for (const item of items) {
          const product = findProduct(
            item.productId
          );

          if (!product) {
            return failure(
              "A product in your cart no longer exists."
            );
          }

          if (
            product.status !== "active" ||
            product.stock <= 0
          ) {
            return failure(
              `${product.name} is currently unavailable.`
            );
          }

          if (
            !Number.isInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 10
          ) {
            return failure(
              `Invalid quantity for ${product.name}.`
            );
          }

          if (item.quantity > product.stock) {
            return failure(
              `Insufficient stock for ${product.name}.`
            );
          }
        }

        return success("Cart validation successful.");
      },

      setHasHydrated: (value) => {
        set({ hasHydrated: value });
      },
    }),

    {
      name: "autoheal-customer-cart",

      version: 1,

      storage: createJSONStorage(
        () => AsyncStorage
      ),

      partialize: (state) => ({
        items: state.items,
        lastUpdatedAt: state.lastUpdatedAt,
        checkoutSnapshot: state.checkoutSnapshot,
      }),

      onRehydrateStorage: (state) => {
        return (_restoredState, error) => {
          if (error) {
            console.error(
              "AutoHeal cart restoration failed:",
              error
            );
          }

          state.setHasHydrated(true);
        };
      },
    }
  )
);

export default useCartStore;

useCatalogCache.subscribe((state, previous) => {
  if (
    state.products !== previous.products ||
    state.status !== previous.status
  ) {
    useCartStore.setState((cart) => ({
      items: [...cart.items],
    }));
  }
});
