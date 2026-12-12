import type {
  Category,
  ProductCategory,
} from "../types/product";

import { DEMO_PRODUCTS } from "./products";

export const CATEGORIES: Category[] = [
  {
    id: "electronics",
    name: "Electronics",
    slug: "electronics",
    description:
      "Smart technology for a more connected everyday life.",
    imageUrl:
      "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=800&q=85",
    icon: "headset-outline",
  },
  {
    id: "fashion",
    name: "Fashion",
    slug: "fashion",
    description:
      "Timeless styles and contemporary wardrobe essentials.",
    imageUrl:
      "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=800&q=85",
    icon: "shirt-outline",
  },
  {
    id: "home-living",
    name: "Home & Living",
    slug: "home-living",
    description:
      "Thoughtfully designed products for beautiful spaces.",
    imageUrl:
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=800&q=85",
    icon: "home-outline",
  },
  {
    id: "beauty",
    name: "Beauty & Care",
    slug: "beauty",
    description:
      "Everyday essentials for your personal care routine.",
    imageUrl:
      "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=800&q=85",
    icon: "flower-outline",
  },
  {
    id: "sports-fitness",
    name: "Sports & Fitness",
    slug: "sports-fitness",
    description:
      "Performance essentials for an active lifestyle.",
    imageUrl:
      "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=85",
    icon: "fitness-outline",
  },
  {
    id: "accessories",
    name: "Accessories",
    slug: "accessories",
    description:
      "Finishing touches that make every day extraordinary.",
    imageUrl:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=85",
    icon: "bag-handle-outline",
  },
];

export const CATEGORY_COLORS: Record<
  ProductCategory,
  string
> = {
  electronics: "#E8EDF5",
  fashion: "#F3E9DF",
  "home-living": "#E8EFE5",
  beauty: "#F5E7EC",
  "sports-fitness": "#E6EBF2",
  accessories: "#F4EDD9",
};

export function getCategoryById(
  id: ProductCategory
): Category | undefined {
  return CATEGORIES.find(
    (category) => category.id === id
  );
}

export function getCategoryBySlug(
  slug: string
): Category | undefined {
  return CATEGORIES.find(
    (category) => category.slug === slug
  );
}

export function getCategoryName(
  id: ProductCategory
): string {
  return getCategoryById(id)?.name ?? id;
}

export function getCategoryProductCount(
  id: ProductCategory
): number {
  return DEMO_PRODUCTS.filter(
    (product) =>
      product.category === id &&
      product.status === "active"
  ).length;
}

export const CATEGORIES_WITH_COUNTS = CATEGORIES.map(
  (category) => ({
    ...category,
    productCount: getCategoryProductCount(category.id),
    backgroundColor: CATEGORY_COLORS[category.id],
  })
);

export const CATEGORY_FILTER_OPTIONS = [
  {
    label: "All Products",
    value: "all",
  },
  ...CATEGORIES.map((category) => ({
    label: category.name,
    value: category.id,
  })),
] as const;

export default CATEGORIES;