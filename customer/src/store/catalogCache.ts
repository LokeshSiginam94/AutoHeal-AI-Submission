import { create } from "zustand";

import type { Product } from "../types/product";

import {
  getProducts,
  getProductById,
} from "../services/api/productService";


// ==================================================
// AUTOHEAL AI - LIVE CATALOG CACHE
// ==================================================

interface CatalogCacheState {
  products: Record<string, Product>;
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
  lastUpdatedAt: string | null;

  replaceProducts: (products: Product[]) => void;
  upsertProduct: (product: Product) => void;
  removeProduct: (productId: string) => void;

  refreshCatalog: () => Promise<void>;

  ensureCatalog: (
    maxAgeMs?: number
  ) => Promise<void>;

  hasCompleteCatalog: boolean;

  refreshProduct: (
    productId: string
  ) => Promise<Product | null>;
}


let activeRefresh: Promise<void> | null = null;

let catalogGeneration = 0;

// AUTOHEAL_SHARED_CATALOG_V2
const CATALOG_FRESHNESS_MS = 30_000;

let lastCompleteCatalogAt = 0;

const productGenerations = new Map<string, number>();


// ==================================================
// SHARED LIVE CATALOG STORE
// ==================================================

export const useCatalogCache = create<CatalogCacheState>(
  (set, get) => ({

    products: {},

    status: "idle",

    hasCompleteCatalog: false,

    error: null,

    lastUpdatedAt: null,


    replaceProducts: (products) => {

      const records: Record<string, Product> =
        Object.create(null);

      for (const product of products) {

        records[product.id] = product;

      }

      catalogGeneration++;

      lastCompleteCatalogAt = Date.now();

      set({
        hasCompleteCatalog: true,
        products: records,
        status: "ready",
        error: null,
        lastUpdatedAt: new Date().toISOString(),
      });

    },


    upsertProduct: (product) => {

      catalogGeneration++;

      set((state) => ({

        products: {
          ...state.products,
          [product.id]: product,
        },

        lastUpdatedAt: new Date().toISOString(),

      }));

    },


    removeProduct: (productId) => {

      catalogGeneration++;

      set((state) => {

        const products = {
          ...state.products,
        };

        delete products[productId];

        return {
          products,
        };

      });

    },


    ensureCatalog: (
      maxAgeMs = CATALOG_FRESHNESS_MS
    ) => {

      if (activeRefresh) {
        return activeRefresh;
      }

      const state = get();

      const age =
        Date.now() - lastCompleteCatalogAt;

      if (
        state.hasCompleteCatalog &&
        state.status === "ready" &&
        age >= 0 &&
        age < maxAgeMs
      ) {
        return Promise.resolve();
      }

      return state.refreshCatalog();

    },

    refreshCatalog: () => {

      if (activeRefresh) {

        return activeRefresh;

      }

      const generation = ++catalogGeneration;

      set({
        status: "loading",
        error: null,
      });

      activeRefresh = (async () => {

        try {

          const firstPage = await getProducts(
            {
              page: 1,
              limit: 100,
            },
            {
              source: "api",
            }
          );

          if (firstPage.totalPages > 100) {

            throw new Error(
              "Catalog exceeds supported size."
            );

          }

          const products = [
            ...firstPage.products,
          ];

          for (
            let page = 2;
            page <= firstPage.totalPages;
            page++
          ) {

            const response = await getProducts(
              {
                page,
                limit: 100,
              },
              {
                source: "api",
              }
            );

            products.push(
              ...response.products
            );

          }

          const uniqueIds = new Set(
            products.map((product) => product.id)
          );

          if (
            uniqueIds.size !== products.length ||
            products.length !== firstPage.total
          ) {

            throw new Error(
              "Catalog changed during synchronization."
            );

          }

          if (generation !== catalogGeneration) {

            throw new Error(
              "Catalog refresh was superseded. Retry synchronization."
            );

          }

          get().replaceProducts(products);

        } catch (error) {

          set({
            status: "error",
            error:
              "Unable to synchronize the live catalog.",
          });

          throw error;

        } finally {

          activeRefresh = null;

        }

      })();

      return activeRefresh;

    },


    refreshProduct: async (productId) => {

      const generation =
        (productGenerations.get(productId) ?? 0) + 1;

      productGenerations.set(
        productId,
        generation
      );

      const product = await getProductById(
        productId,
        {
          source: "api",
        }
      );

      if (
        productGenerations.get(productId)
        !== generation
      ) {

        return get().products[productId] ?? null;

      }

      if (!product) {

        get().removeProduct(productId);

        return null;

      }

      if (product.id !== productId) {

        throw new Error(
          "Product identifier mismatch."
        );

      }

      get().upsertProduct(product);

      return product;

    },

  })
);


// ==================================================
// SYNCHRONOUS PRODUCT LOOKUP
// ==================================================

export function getCachedProduct(
  productId: string
): Product | undefined {

  const products =
    useCatalogCache.getState().products;

  if (
    !Object.prototype.hasOwnProperty.call(
      products,
      productId
    )
  ) {

    return undefined;

  }

  return products[productId];

}


// ==================================================
// GET ALL CACHED PRODUCTS
// ==================================================

export function getCachedProducts(): Product[] {

  return Object.values(
    useCatalogCache.getState().products
  );

}


// ==================================================
// REFRESH HELPERS
// ==================================================

export async function refreshLiveCatalog(): Promise<void> {

  await useCatalogCache
    .getState()
    .refreshCatalog();

}


export async function refreshLiveProduct(
  productId: string
): Promise<Product | null> {

  return useCatalogCache
    .getState()
    .refreshProduct(productId);

}