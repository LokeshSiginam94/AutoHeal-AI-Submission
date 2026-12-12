import { env } from "../../config/env";

import {
  apiGet,
  type ApiRequestOptions,
} from "./client";

import {
  PRODUCT_ENDPOINTS,
  CATEGORY_ENDPOINTS,
} from "./endpoints";

import {
  DEMO_PRODUCTS,
  getDemoProductById,
  getDemoProductBySlug,
} from "../../constants/products";

import {
  CATEGORIES,
  getCategoryById,
} from "../../constants/categories";

import type {
  Product,
  ProductCategory,
  ProductFilters,
  ProductSort,
  ProductListResponse,
  ProductReview,
  Category,
} from "../../types/product";

// Product service configuration

export const PRODUCT_SERVICE_CONFIG = {
  defaultPage: 1,
  defaultLimit: 12,
  maximumLimit: 100,
  defaultRelatedLimit: 4,
  maximumSearchLength: 150,
} as const;

export interface ProductServiceOptions
  extends ApiRequestOptions {
  source?: "demo" | "api";
}

export interface ProductAvailability {
  productId: string;
  available: boolean;
  stock: number;
  status: Product["status"];
  checkedAt: string;
  source: "demo" | "api";
}

export interface ProductSearchSuggestion {
  id: string;
  title: string;
  subtitle: string;
  slug: string;
  category: ProductCategory;
  imageUrl: string | null;
  price: number;
}

export interface ProductReviewResponse {
  reviews: ProductReview[];
  total: number;
  averageRating: number;
  page: number;
  limit: number;
  hasNextPage: boolean;
}

export interface CatalogSummary {
  totalProducts: number;
  availableProducts: number;
  featuredProducts: number;
  bestsellingProducts: number;
  newArrivals: number;
  totalCategories: number;
  source: "demo" | "api";
}

interface NormalizedProductFilters
  extends ProductFilters {
  page: number;
  limit: number;
  sort: ProductSort;
}

const VALID_SORT_OPTIONS:
  readonly ProductSort[] = [
    "recommended",
    "newest",
    "price-low-high",
    "price-high-low",
    "top-rated",
    "bestselling",
  ];

// Determine catalog source.
// Demo mode never silently falls back
// from a failed live backend request.

function shouldUseDemo(
  options: ProductServiceOptions = {}
): boolean {
  if (options.source === "api") {
    return false;
  }

  if (options.source === "demo") {
    if (!env.features.demoMode) {
      throw new Error(
        "Demo catalog access is disabled."
      );
    }

    return true;
  }

  // Live catalog is the default source.
  // Explicit demo requests remain available for
  // isolated hackathon simulation scenarios.
  return false;
}

// Request cancellation

function ensureNotCancelled(
  options: ProductServiceOptions
): void {
  if (options.signal?.aborted) {
    const error = new Error(
      "Product request was cancelled."
    );

    error.name = "AbortError";

    throw error;
  }
}

// Normalize search text

export function normalizeSearchQuery(
  query: string
): string {
  return query
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .slice(
      0,
      PRODUCT_SERVICE_CONFIG.maximumSearchLength
    );
}

// Normalize pagination

function normalizePage(
  page?: number
): number {
  if (
    page === undefined ||
    !Number.isSafeInteger(page) ||
    page < 1
  ) {
    return PRODUCT_SERVICE_CONFIG.defaultPage;
  }

  return page;
}

function normalizeLimit(
  limit?: number
): number {
  if (
    limit === undefined ||
    !Number.isSafeInteger(limit) ||
    limit < 1
  ) {
    return PRODUCT_SERVICE_CONFIG.defaultLimit;
  }

  return Math.min(
    limit,
    PRODUCT_SERVICE_CONFIG.maximumLimit
  );
}

// Normalize numeric filters

function normalizePrice(
  value?: number
): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (
    !Number.isFinite(value) ||
    value < 0
  ) {
    throw new Error(
      "Price filters must be non-negative numbers."
    );
  }

  return value;
}

// Validate product filters

export function normalizeProductFilters(
  filters: ProductFilters = {}
): NormalizedProductFilters {
  const minPrice =
    normalizePrice(filters.minPrice);

  const maxPrice =
    normalizePrice(filters.maxPrice);

  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    minPrice > maxPrice
  ) {
    throw new Error(
      "Minimum price cannot exceed maximum price."
    );
  }

  if (
    filters.minRating !== undefined &&
    (
      !Number.isFinite(filters.minRating) ||
      filters.minRating < 0 ||
      filters.minRating > 5
    )
  ) {
    throw new Error(
      "Rating must be between zero and five."
    );
  }

  if (
    filters.category &&
    !getCategoryById(filters.category)
  ) {
    throw new Error(
      "Unknown product category."
    );
  }

  const sort =
    filters.sort ?? "recommended";

  if (
    !VALID_SORT_OPTIONS.includes(sort)
  ) {
    throw new Error(
      "Unsupported product sorting option."
    );
  }

  return {
    ...filters,

    search: filters.search
      ? normalizeSearchQuery(filters.search)
      : undefined,

    minPrice,

    maxPrice,

    sort,

    page:
      normalizePage(filters.page),

    limit:
      normalizeLimit(filters.limit),
  };
}

// Build searchable product content

function getSearchableText(
  product: Product
): string {
  return normalizeSearchQuery(
    [
      product.name,
      product.brand,
      product.category,
      product.sku,
      product.shortDescription,
      product.description,
      ...product.tags,
    ].join(" ")
  );
}

// Intelligent weighted search.
//
// Product names receive the highest
// relevance, followed by brand,
// category, tags and descriptions.
//
// This is deterministic search,
// not an external AI model.

export function calculateSearchRelevance(
  product: Product,
  query: string
): number {
  const normalized =
    normalizeSearchQuery(query);

  if (!normalized) {
    return 0;
  }

  const name =
    normalizeSearchQuery(product.name);

  const brand =
    normalizeSearchQuery(product.brand);

  const category =
    normalizeSearchQuery(
      product.category.replace(/-/g, " ")
    );

  const tags =
    normalizeSearchQuery(
      product.tags.join(" ")
    );

  const description =
    normalizeSearchQuery(
      `${product.shortDescription} ${product.description}`
    );

  const sku =
    normalizeSearchQuery(product.sku);

  const searchable =
    getSearchableText(product);

  const tokens =
    normalized.split(" ").filter(Boolean);

  let score = 0;

  if (name === normalized) {
    score += 120;
  }

  if (sku === normalized) {
    score += 120;
  }

  if (name.startsWith(normalized)) {
    score += 70;
  }

  if (name.includes(normalized)) {
    score += 50;
  }

  if (brand.includes(normalized)) {
    score += 35;
  }

  if (category.includes(normalized)) {
    score += 25;
  }

  if (tags.includes(normalized)) {
    score += 20;
  }

  for (const token of tokens) {
    if (name.includes(token)) {
      score += 15;
    }

    if (brand.includes(token)) {
      score += 10;
    }

    if (category.includes(token)) {
      score += 8;
    }

    if (tags.includes(token)) {
      score += 6;
    }

    if (description.includes(token)) {
      score += 3;
    }
  }

  const allTokensMatch =
    tokens.every(
      (token) =>
        name.includes(token) ||
        brand.includes(token) ||
        category.includes(token) ||
        tags.includes(token) ||
        description.includes(token) ||
        searchable.includes(token)
    );

  if (!allTokensMatch) {
    return 0;
  }

  if (product.featured) {
    score += 3;
  }

  if (product.stock > 0) {
    score += 2;
  }

  return score;
}

// Product availability

export function isProductAvailable(
  product: Product
): boolean {
  return (
    product.status === "active" &&
    product.stock > 0
  );
}

// Calculate recommendation score

function getRecommendationScore(
  product: Product
): number {
  let score = 0;

  if (isProductAvailable(product)) {
    score += 100;
  }

  if (product.featured) {
    score += 35;
  }

  if (product.bestseller) {
    score += 25;
  }

  if (product.newArrival) {
    score += 15;
  }

  score += product.rating * 10;

  score += Math.log10(
    Math.max(0, product.reviewCount) + 1
  ) * 5;

  return score;
}

// Filter demo products

export function filterProducts(
  products: readonly Product[],
  filters: ProductFilters = {}
): Product[] {
  const normalized =
    normalizeProductFilters(filters);

  return products.filter((product) => {
    if (product.status === "inactive") {
      return false;
    }

    if (
      normalized.category &&
      product.category !== normalized.category
    ) {
      return false;
    }

    if (
      normalized.minPrice !== undefined &&
      product.price < normalized.minPrice
    ) {
      return false;
    }

    if (
      normalized.maxPrice !== undefined &&
      product.price > normalized.maxPrice
    ) {
      return false;
    }

    if (
      normalized.minRating !== undefined &&
      product.rating < normalized.minRating
    ) {
      return false;
    }

    if (
      normalized.inStock !== undefined &&
      isProductAvailable(product) !==
        normalized.inStock
    ) {
      return false;
    }

    if (
      normalized.featured !== undefined &&
      product.featured !== normalized.featured
    ) {
      return false;
    }

    if (
      normalized.bestseller !== undefined &&
      product.bestseller !== normalized.bestseller
    ) {
      return false;
    }

    if (
      normalized.newArrival !== undefined &&
      product.newArrival !== normalized.newArrival
    ) {
      return false;
    }

    if (
      normalized.search &&
      calculateSearchRelevance(
        product,
        normalized.search
      ) <= 0
    ) {
      return false;
    }

    return true;
  });
}

// Sort products without modifying
// the original product array.

export function sortProducts(
  products: readonly Product[],
  sort: ProductSort = "recommended",
  search?: string
): Product[] {
  return [...products].sort(
    (first, second) => {
      let difference = 0;

      switch (sort) {
        case "price-low-high":
          difference =
            first.price - second.price;
          break;

        case "price-high-low":
          difference =
            second.price - first.price;
          break;

        case "newest":
          difference =
            Date.parse(second.createdAt) -
            Date.parse(first.createdAt);
          break;

        case "top-rated":
          difference =
            second.rating - first.rating ||
            second.reviewCount - first.reviewCount;
          break;

        case "bestselling":
          difference =
            Number(second.bestseller) -
            Number(first.bestseller) ||
            second.reviewCount - first.reviewCount;
          break;

        case "recommended":
        default:
          if (search) {
            difference =
              calculateSearchRelevance(
                second,
                search
              ) -
              calculateSearchRelevance(
                first,
                search
              );
          }

          if (!difference) {
            difference =
              getRecommendationScore(second) -
              getRecommendationScore(first);
          }

          break;
      }

      return (
        difference ||
        first.id.localeCompare(second.id)
      );
    }
  );
}

// Paginate filtered products.
//
// Explicit number types prevent the
// readonly configuration defaults from
// restricting parameters to literal types.

export function paginateProducts(
  products: readonly Product[],
  page: number = PRODUCT_SERVICE_CONFIG.defaultPage,
  limit: number = PRODUCT_SERVICE_CONFIG.defaultLimit
): ProductListResponse {
  const normalizedPage =
    normalizePage(page);

  const normalizedLimit =
    normalizeLimit(limit);

  const total = products.length;

  const totalPages =
    Math.ceil(total / normalizedLimit);

  const startIndex =
    (normalizedPage - 1) *
    normalizedLimit;

  return {
    products: products.slice(
      startIndex,
      startIndex + normalizedLimit
    ),

    total,

    page: normalizedPage,

    limit: normalizedLimit,

    totalPages,

    hasNextPage:
      normalizedPage < totalPages,
  };
}

// Build backend query parameters

function buildProductQuery(
  filters: NormalizedProductFilters
): Record<string, unknown> {
  return {
    search: filters.search,

    category: filters.category,

    minPrice: filters.minPrice,

    maxPrice: filters.maxPrice,

    minRating: filters.minRating,

    inStock: filters.inStock,

    featured: filters.featured,

    bestseller: filters.bestseller,

    newArrival: filters.newArrival,

    sort: filters.sort,

    page: filters.page,

    limit: filters.limit,
  };
}

// Retrieve product catalog

export async function getProducts(
  filters: ProductFilters = {},
  options: ProductServiceOptions = {}
): Promise<ProductListResponse> {
  ensureNotCancelled(options);

  const normalized =
    normalizeProductFilters(filters);

  if (shouldUseDemo(options)) {
    const filtered =
      filterProducts(
        DEMO_PRODUCTS,
        normalized
      );

    const sorted =
      sortProducts(
        filtered,
        normalized.sort,
        normalized.search
      );

    return paginateProducts(
      sorted,
      normalized.page,
      normalized.limit
    );
  }

  return apiGet<ProductListResponse>(
    PRODUCT_ENDPOINTS.LIST,

    buildProductQuery(normalized),

    {
      ...options,
      skipAuth: true,
    }
  );
}

// Retrieve product by ID

export async function getProductById(
  productId: string,
  options: ProductServiceOptions = {}
): Promise<Product | null> {
  ensureNotCancelled(options);

  if (!productId.trim()) {
    throw new Error(
      "Product ID is required."
    );
  }

  if (shouldUseDemo(options)) {
    const product =
      getDemoProductById(productId.trim());

    return product &&
      product.status !== "inactive"
      ? product
      : null;
  }

  return apiGet<Product | null>(
    PRODUCT_ENDPOINTS.DETAILS(productId),

    undefined,

    {
      ...options,
      skipAuth: true,
    }
  );
}

// Retrieve product by URL slug

export async function getProductBySlug(
  slug: string,
  options: ProductServiceOptions = {}
): Promise<Product | null> {
  ensureNotCancelled(options);

  if (!slug.trim()) {
    throw new Error(
      "Product slug is required."
    );
  }

  if (shouldUseDemo(options)) {
    const product =
      getDemoProductBySlug(slug.trim());

    return product &&
      product.status !== "inactive"
      ? product
      : null;
  }

  return apiGet<Product | null>(
    PRODUCT_ENDPOINTS.BY_SLUG(slug),

    undefined,

    {
      ...options,
      skipAuth: true,
    }
  );
}

// Featured products

export async function getFeaturedProducts(
  limit: number = 8,
  options: ProductServiceOptions = {}
): Promise<Product[]> {
  const response =
    await getProducts(
      {
        featured: true,
        inStock: true,
        sort: "recommended",
        page: 1,
        limit,
      },
      options
    );

  return response.products;
}

// Bestselling products

export async function getBestsellingProducts(
  limit: number = 8,
  options: ProductServiceOptions = {}
): Promise<Product[]> {
  const response =
    await getProducts(
      {
        bestseller: true,
        inStock: true,
        sort: "bestselling",
        page: 1,
        limit,
      },
      options
    );

  return response.products;
}

// New arrivals

export async function getNewArrivalProducts(
  limit: number = 8,
  options: ProductServiceOptions = {}
): Promise<Product[]> {
  const response =
    await getProducts(
      {
        newArrival: true,
        inStock: true,
        sort: "newest",
        page: 1,
        limit,
      },
      options
    );

  return response.products;
}

// Category products

export async function getProductsByCategory(
  category: ProductCategory,
  filters: ProductFilters = {},
  options: ProductServiceOptions = {}
): Promise<ProductListResponse> {
  return getProducts(
    {
      ...filters,
      category,
    },
    options
  );
}

// Intelligent product search

export async function searchProducts(
  query: string,
  filters: ProductFilters = {},
  options: ProductServiceOptions = {}
): Promise<ProductListResponse> {
  return getProducts(
    {
      ...filters,

      search:
        normalizeSearchQuery(query),

      sort:
        filters.sort ?? "recommended",
    },

    options
  );
}

// Search autocomplete suggestions

export async function getSearchSuggestions(
  query: string,
  limit: number = 5,
  options: ProductServiceOptions = {}
): Promise<ProductSearchSuggestion[]> {
  ensureNotCancelled(options);

  const normalized =
    normalizeSearchQuery(query);

  if (normalized.length < 2) {
    return [];
  }

  const response =
    await searchProducts(
      normalized,

      {
        page: 1,
        limit: Math.min(
          normalizeLimit(limit),
          10
        ),
      },

      options
    );

  return response.products.map(
    (product) => {
      const primaryImage =
        product.images.find(
          (image) => image.isPrimary
        ) ?? product.images[0];

      return {
        id: product.id,

        title: product.name,

        subtitle: product.brand,

        slug: product.slug,

        category: product.category,

        imageUrl:
          primaryImage?.url ?? null,

        price: product.price,
      };
    }
  );
}

// Related product recommendations

export async function getRelatedProducts(
  productId: string,

  limit: number =
    PRODUCT_SERVICE_CONFIG.defaultRelatedLimit,

  options: ProductServiceOptions = {}
): Promise<Product[]> {
  ensureNotCancelled(options);

  const normalizedLimit =
    normalizeLimit(limit);

  if (!shouldUseDemo(options)) {
    return apiGet<Product[]>(
      PRODUCT_ENDPOINTS.RELATED(productId),

      {
        limit: normalizedLimit,
      },

      {
        ...options,
        skipAuth: true,
      }
    );
  }

  const currentProduct =
    getDemoProductById(productId);

  if (
    !currentProduct ||
    currentProduct.status === "inactive"
  ) {
    return [];
  }

  const currentTags =
    new Set(
      currentProduct.tags.map(
        (tag) =>
          normalizeSearchQuery(tag)
      )
    );

  const candidates =
    DEMO_PRODUCTS.filter(
      (product) =>
        product.id !== productId &&
        isProductAvailable(product)
    );

  function getRelatedScore(
    product: Product
  ): number {
    let score = 0;

    if (
      product.category ===
      currentProduct?.category
    ) {
      score += 100;
    }

    if (
      product.brand ===
      currentProduct?.brand
    ) {
      score += 30;
    }

    for (const tag of product.tags) {
      if (
        currentTags.has(
          normalizeSearchQuery(tag)
        )
      ) {
        score += 15;
      }
    }

    score +=
      getRecommendationScore(product) / 10;

    return score;
  }

  return candidates
    .sort(
      (first, second) =>
        getRelatedScore(second) -
        getRelatedScore(first) ||
        first.id.localeCompare(second.id)
    )
    .slice(0, normalizedLimit);
}

// Product stock verification

export async function checkProductAvailability(
  productId: string,

  options: ProductServiceOptions = {}
): Promise<ProductAvailability> {
  ensureNotCancelled(options);

  if (!shouldUseDemo(options)) {
    return apiGet<ProductAvailability>(
      PRODUCT_ENDPOINTS.AVAILABILITY(
        productId
      ),

      undefined,

      {
        ...options,

        skipAuth: true,

        retry: false,

        headers: {
          ...options.headers,
          
        },
      }
    );
  }

  const product =
    getDemoProductById(productId);

  if (!product) {
    throw new Error(
      "Product could not be found."
    );
  }

  return {
    productId: product.id,

    available:
      isProductAvailable(product),

    stock: product.stock,

    status: product.status,

    checkedAt:
      new Date().toISOString(),

    source: "demo",
  };
}

// Verify requested product quantity

export async function validateProductQuantity(
  productId: string,

  quantity: number,

  options: ProductServiceOptions = {}
): Promise<{
  valid: boolean;
  message: string;
  availableStock: number;
}> {
  if (
    !Number.isSafeInteger(quantity) ||
    quantity <= 0
  ) {
    return {
      valid: false,

      message:
        "Please select a valid quantity.",

      availableStock: 0,
    };
  }

  const availability =
    await checkProductAvailability(
      productId,
      options
    );

  if (!availability.available) {
    return {
      valid: false,

      message:
        "This product is currently unavailable.",

      availableStock:
        availability.stock,
    };
  }

  if (
    quantity > availability.stock
  ) {
    return {
      valid: false,

      message:
        `Only ${availability.stock} units are currently available.`,

      availableStock:
        availability.stock,
    };
  }

  return {
    valid: true,

    message:
      availability.source === "demo"
        ? "Quantity passed the demo catalog stock check."
        : "Quantity passed the latest server stock check.",

    availableStock:
      availability.stock,
  };
}

// Retrieve product categories

export async function getCategories(
  options: ProductServiceOptions = {}
): Promise<Category[]> {
  ensureNotCancelled(options);

  if (shouldUseDemo(options)) {
    return [...CATEGORIES];
  }

  return apiGet<Category[]>(
    CATEGORY_ENDPOINTS.LIST,

    undefined,

    {
      ...options,
      skipAuth: true,
    }
  );
}

// Retrieve individual category

export async function getCategory(
  categoryId: ProductCategory,

  options: ProductServiceOptions = {}
): Promise<Category | null> {
  ensureNotCancelled(options);

  if (shouldUseDemo(options)) {
    return (
      getCategoryById(categoryId) ??
      null
    );
  }

  return apiGet<Category | null>(
    CATEGORY_ENDPOINTS.DETAILS(
      categoryId
    ),

    undefined,

    {
      ...options,
      skipAuth: true,
    }
  );
}

// Product reviews.
//
// Individual reviews are not fabricated
// when demo review records are unavailable.

export async function getProductReviews(
  productId: string,

  page: number = 1,

  limit: number = 10,

  options: ProductServiceOptions = {}
): Promise<ProductReviewResponse> {
  ensureNotCancelled(options);

  const normalizedPage =
    normalizePage(page);

  const normalizedLimit =
    normalizeLimit(limit);

  if (shouldUseDemo(options)) {
    const product =
      getDemoProductById(productId);

    if (!product) {
      throw new Error(
        "Product could not be found."
      );
    }

    return {
      reviews: [],

      total: 0,

      averageRating: product.rating,

      page: normalizedPage,

      limit: normalizedLimit,

      hasNextPage: false,
    };
  }

  return apiGet<ProductReviewResponse>(
    PRODUCT_ENDPOINTS.REVIEWS(productId),

    {
      page: normalizedPage,

      limit: normalizedLimit,
    },

    {
      ...options,
      skipAuth: true,
    }
  );
}

// Catalog statistics

export async function getCatalogSummary(
  options: ProductServiceOptions = {}
): Promise<CatalogSummary> {
  ensureNotCancelled(options);

  if (shouldUseDemo(options)) {
    const products =
      DEMO_PRODUCTS.filter(
        (product) =>
          product.status !== "inactive"
      );

    return {
      totalProducts:
        products.length,

      availableProducts:
        products.filter(
          isProductAvailable
        ).length,

      featuredProducts:
        products.filter(
          (product) => product.featured
        ).length,

      bestsellingProducts:
        products.filter(
          (product) => product.bestseller
        ).length,

      newArrivals:
        products.filter(
          (product) => product.newArrival
        ).length,

      totalCategories:
        CATEGORIES.length,

      source: "demo",
    };
  }

  const [
    all,
    available,
    featured,
    bestselling,
    newArrivals,
    categories,
  ] = await Promise.all([
    getProducts(
      { limit: 1 },
      options
    ),

    getProducts(
      {
        inStock: true,
        limit: 1,
      },
      options
    ),

    getProducts(
      {
        featured: true,
        limit: 1,
      },
      options
    ),

    getProducts(
      {
        bestseller: true,
        limit: 1,
      },
      options
    ),

    getProducts(
      {
        newArrival: true,
        limit: 1,
      },
      options
    ),

    getCategories(options),
  ]);

  return {
    totalProducts: all.total,

    availableProducts: available.total,

    featuredProducts: featured.total,

    bestsellingProducts: bestselling.total,

    newArrivals: newArrivals.total,

    totalCategories: categories.length,

    source: "api",
  };
}

// Public product service interface

export const productService = {
  getProducts,

  getProductById,

  getProductBySlug,

  getFeaturedProducts,

  getBestsellingProducts,

  getNewArrivalProducts,

  getProductsByCategory,

  searchProducts,

  getSearchSuggestions,

  getRelatedProducts,

  checkProductAvailability,

  validateProductQuantity,

  getCategories,

  getCategory,

  getProductReviews,

  getCatalogSummary,
};

export default productService;