export type ProductCategory =
  | "electronics"
  | "fashion"
  | "home-living"
  | "beauty"
  | "sports-fitness"
  | "accessories";

export type ProductStatus =
  | "active"
  | "inactive"
  | "out_of_stock";

export interface ProductImage {
  id: string;
  url: string;
  alt: string;
  isPrimary: boolean;
}

export interface ProductVariant {
  id: string;
  name: string;
  value: string;
  stock: number;
  priceAdjustment: number;
}

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;

  name: string;
  brand: string;
  description: string;
  shortDescription: string;

  category: ProductCategory;

  price: number;
  originalPrice: number | null;
  currency: string;

  images: ProductImage[];
  variants: ProductVariant[];
  specifications: ProductSpecification[];

  rating: number;
  reviewCount: number;

  stock: number;
  status: ProductStatus;

  featured: boolean;
  bestseller: boolean;
  newArrival: boolean;

  tags: string[];

  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: ProductCategory;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  icon: string;
}

export type ProductSort =
  | "recommended"
  | "newest"
  | "price-low-high"
  | "price-high-low"
  | "top-rated"
  | "bestselling";

export interface ProductFilters {
  search?: string;
  category?: ProductCategory;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
  featured?: boolean;
  bestseller?: boolean;
  newArrival?: boolean;
  sort?: ProductSort;
  page?: number;
  limit?: number;
}

export interface ProductListResponse {
  products: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}