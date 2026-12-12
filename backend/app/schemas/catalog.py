from __future__ import annotations

from datetime import datetime
from typing import Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    field_validator,
    model_validator,
)

import unicodedata


# ============================================
# AUTOHEAL AI
# Live Catalog Schemas
# ============================================


ProductCategory = Literal[
    "electronics",
    "fashion",
    "home-living",
    "beauty",
    "sports-fitness",
    "accessories",
]


ProductStatus = Literal[
    "active",
    "inactive",
    "out_of_stock",
]


ProductSort = Literal[
    "recommended",
    "newest",
    "price-low-high",
    "price-high-low",
    "top-rated",
    "bestselling",
]


DEFAULT_PAGE = 1

DEFAULT_LIMIT = 12

MAXIMUM_LIMIT = 100

MAXIMUM_SEARCH_LENGTH = 150

MAXIMUM_PAGE = 100000

MAXIMUM_PRICE = 9999999999.99


# ============================================
# BASE CATALOG SCHEMA
# ============================================


class CatalogSchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
        populate_by_name=True,
        allow_inf_nan=False,
    )


# ============================================
# PRODUCT IMAGE
# ============================================


class ProductImage(CatalogSchema):

    id: str = Field(
        min_length=1,
        max_length=128,
    )

    url: str = Field(
        min_length=1,
        max_length=4096,
    )

    alt: str = Field(
        max_length=1000,
    )

    isPrimary: StrictBool


# ============================================
# PRODUCT VARIANT
# ============================================


class ProductVariant(CatalogSchema):

    id: str = Field(
        min_length=1,
        max_length=128,
    )

    name: str = Field(
        min_length=1,
        max_length=200,
    )

    value: str = Field(
        min_length=1,
        max_length=200,
    )

    stock: StrictInt = Field(
        ge=0,
    )

    priceAdjustment: float = Field(
        ge=-MAXIMUM_PRICE,
        le=MAXIMUM_PRICE,
    )


# ============================================
# PRODUCT SPECIFICATION
# ============================================


class ProductSpecification(CatalogSchema):

    label: str = Field(
        min_length=1,
        max_length=300,
    )

    value: str = Field(
        min_length=1,
        max_length=3000,
    )


# ============================================
# COMPLETE PRODUCT RESPONSE
# ============================================


class Product(CatalogSchema):

    id: str = Field(
        min_length=1,
        max_length=128,
    )

    sku: str = Field(
        min_length=1,
        max_length=200,
    )

    slug: str = Field(
        min_length=1,
        max_length=128,
    )

    name: str = Field(
        min_length=1,
        max_length=500,
    )

    brand: str = Field(
        min_length=1,
        max_length=300,
    )

    description: str = Field(
        max_length=30000,
    )

    shortDescription: str = Field(
        max_length=5000,
    )

    category: ProductCategory

    price: float = Field(
        ge=0,
        le=MAXIMUM_PRICE,
    )

    originalPrice: float | None = Field(
        ge=0,
        le=MAXIMUM_PRICE,
    )

    currency: Literal["INR"]

    images: list[ProductImage]

    variants: list[ProductVariant]

    specifications: list[ProductSpecification]

    rating: float = Field(
        ge=0,
        le=5,
    )

    reviewCount: StrictInt = Field(
        ge=0,
    )

    stock: StrictInt = Field(
        ge=0,
    )

    status: ProductStatus

    featured: StrictBool

    bestseller: StrictBool

    newArrival: StrictBool

    tags: list[str]

    createdAt: datetime

    updatedAt: datetime

    @model_validator(mode="after")
    def validate_product(self) -> Self:

        if (
            self.originalPrice is not None
            and self.originalPrice < self.price
        ):
            raise ValueError(
                "Original price cannot be lower "
                "than the selling price."
            )

        if (
            self.status == "active"
            and self.stock <= 0
        ):
            raise ValueError(
                "Active products must have "
                "available stock."
            )

        if (
            self.status == "out_of_stock"
            and self.stock != 0
        ):
            raise ValueError(
                "Out-of-stock products must "
                "have zero available stock."
            )

        image_ids = [
            image.id
            for image in self.images
        ]

        if len(image_ids) != len(set(image_ids)):
            raise ValueError(
                "Duplicate product image IDs."
            )

        variant_ids = [
            variant.id
            for variant in self.variants
        ]

        if len(variant_ids) != len(set(variant_ids)):
            raise ValueError(
                "Duplicate product variant IDs."
            )

        return self


# ============================================
# CATEGORY RESPONSE
# ============================================


class Category(CatalogSchema):

    id: ProductCategory

    name: str = Field(
        min_length=1,
        max_length=300,
    )

    slug: str = Field(
        min_length=1,
        max_length=128,
    )

    description: str = Field(
        max_length=5000,
    )

    imageUrl: str = Field(
        max_length=4096,
    )

    icon: str = Field(
        max_length=200,
    )


# ============================================
# PRODUCT FILTER REQUEST
# ============================================


class ProductFilters(CatalogSchema):

    search: str | None = Field(
        default=None,
        max_length=MAXIMUM_SEARCH_LENGTH,
    )

    category: ProductCategory | None = None

    minPrice: float | None = Field(
        default=None,
        ge=0,
        le=MAXIMUM_PRICE,
    )

    maxPrice: float | None = Field(
        default=None,
        ge=0,
        le=MAXIMUM_PRICE,
    )

    minRating: float | None = Field(
        default=None,
        ge=0,
        le=5,
    )

    inStock: bool | None = None

    featured: bool | None = None

    bestseller: bool | None = None

    newArrival: bool | None = None

    sort: ProductSort = "recommended"

    page: int = Field(
        default=DEFAULT_PAGE,
        ge=1,
        le=MAXIMUM_PAGE,
    )

    limit: int = Field(
        default=DEFAULT_LIMIT,
        ge=1,
        le=MAXIMUM_LIMIT,
    )

    @field_validator(
        "search",
        mode="before",
    )
    @classmethod
    def normalize_search(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:
            return None

        if not isinstance(value, str):
            raise ValueError(
                "Search must be a string."
            )

        if len(value) > MAXIMUM_SEARCH_LENGTH:
            raise ValueError(
                "Search cannot exceed "
                "150 characters."
            )

        normalized = unicodedata.normalize(
            "NFKC",
            value,
        )

        if any(
            unicodedata.category(character)
            == "Cc"
            for character in normalized
        ):
            raise ValueError(
                "Search contains invalid characters."
            )

        normalized = " ".join(
            normalized.lower().split()
        )

        if len(normalized) > MAXIMUM_SEARCH_LENGTH:
            raise ValueError(
                "Normalized search is too long."
            )

        return normalized or None

    @model_validator(mode="after")
    def validate_price_range(self) -> Self:

        if (
            self.minPrice is not None
            and self.maxPrice is not None
            and self.minPrice > self.maxPrice
        ):
            raise ValueError(
                "Minimum price cannot exceed "
                "maximum price."
            )

        return self


# ============================================
# PRODUCT LIST RESPONSE
# ============================================


class ProductListResponse(CatalogSchema):

    products: list[Product]

    total: StrictInt = Field(
        ge=0,
    )

    page: StrictInt = Field(
        ge=1,
        le=MAXIMUM_PAGE,
    )

    limit: StrictInt = Field(
        ge=1,
        le=MAXIMUM_LIMIT,
    )

    totalPages: StrictInt = Field(
        ge=0,
    )

    hasNextPage: StrictBool

    @model_validator(mode="after")
    def validate_pagination(self) -> Self:

        expected_pages = (
            self.total + self.limit - 1
        ) // self.limit

        if self.totalPages != expected_pages:
            raise ValueError(
                "Invalid total page count."
            )

        expected_next_page = (
            self.page < self.totalPages
        )

        if self.hasNextPage != expected_next_page:
            raise ValueError(
                "Invalid next-page indicator."
            )

        offset = (
            self.page - 1
        ) * self.limit

        expected_count = min(
            self.limit,
            max(0, self.total - offset),
        )

        if len(self.products) != expected_count:
            raise ValueError(
                "Invalid product page size."
            )

        product_ids = [
            product.id
            for product in self.products
        ]

        if len(product_ids) != len(set(product_ids)):
            raise ValueError(
                "Duplicate products in response."
            )

        return self


# ============================================
# PRODUCT AVAILABILITY RESPONSE
# ============================================


class ProductAvailability(CatalogSchema):

    productId: str = Field(
        min_length=1,
        max_length=128,
    )

    available: StrictBool

    stock: StrictInt = Field(
        ge=0,
    )

    status: ProductStatus

    checkedAt: datetime

    source: Literal["api"] = "api"

    @model_validator(mode="after")
    def validate_availability(self) -> Self:

        expected_available = (
            self.status == "active"
            and self.stock > 0
        )

        if self.available != expected_available:
            raise ValueError(
                "Inconsistent product availability."
            )

        if (
            self.status != "active"
            and self.stock != 0
        ):
            raise ValueError(
                "Unavailable products cannot "
                "report purchasable stock."
            )

        return self


# ============================================
# RELATED PRODUCT REQUEST
# ============================================


class RelatedProductRequest(CatalogSchema):

    limit: int = Field(
        default=4,
        ge=1,
        le=MAXIMUM_LIMIT,
    )


# ============================================
# PRODUCT REVIEW REQUEST
# ============================================


class ProductReviewRequest(CatalogSchema):

    page: int = Field(
        default=1,
        ge=1,
        le=MAXIMUM_PAGE,
    )

    limit: int = Field(
        default=10,
        ge=1,
        le=MAXIMUM_LIMIT,
    )


# ============================================
# PRODUCT REVIEW RESPONSE
# ============================================


class ProductReview(CatalogSchema):

    id: str

    productId: str

    userId: str

    customerName: str

    rating: float = Field(
        ge=0,
        le=5,
    )

    title: str

    comment: str

    verifiedPurchase: StrictBool

    createdAt: datetime


class ProductReviewResponse(CatalogSchema):

    reviews: list[ProductReview]

    total: StrictInt = Field(
        ge=0,
    )

    averageRating: float = Field(
        ge=0,
        le=5,
    )

    page: StrictInt = Field(
        ge=1,
    )

    limit: StrictInt = Field(
        ge=1,
        le=MAXIMUM_LIMIT,
    )

    hasNextPage: StrictBool

    @model_validator(mode="after")
    def validate_reviews(self) -> Self:

        total_pages = (
            self.total + self.limit - 1
        ) // self.limit

        if self.hasNextPage != (
            self.page < total_pages
        ):
            raise ValueError(
                "Invalid review pagination."
            )

        offset = (
            self.page - 1
        ) * self.limit

        expected_count = min(
            self.limit,
            max(0, self.total - offset),
        )

        if len(self.reviews) != expected_count:
            raise ValueError(
                "Invalid review page size."
            )

        return self


# ============================================
# CATALOG SUMMARY RESPONSE
# ============================================


class CatalogSummary(CatalogSchema):

    totalProducts: StrictInt = Field(
        ge=0,
    )

    availableProducts: StrictInt = Field(
        ge=0,
    )

    featuredProducts: StrictInt = Field(
        ge=0,
    )

    bestsellingProducts: StrictInt = Field(
        ge=0,
    )

    newArrivals: StrictInt = Field(
        ge=0,
    )

    totalCategories: StrictInt = Field(
        ge=0,
    )

    source: Literal["api"] = "api"

    @model_validator(mode="after")
    def validate_summary(self) -> Self:

        counts = (
            self.availableProducts,
            self.featuredProducts,
            self.bestsellingProducts,
            self.newArrivals,
        )

        if any(
            count > self.totalProducts
            for count in counts
        ):
            raise ValueError(
                "Invalid catalog summary counts."
            )

        return self


# ============================================
# PUBLIC EXPORTS
# ============================================


__all__ = [
    "ProductCategory",
    "ProductStatus",
    "ProductSort",
    "ProductImage",
    "ProductVariant",
    "ProductSpecification",
    "Product",
    "Category",
    "ProductFilters",
    "ProductListResponse",
    "ProductAvailability",
    "RelatedProductRequest",
    "ProductReviewRequest",
    "ProductReview",
    "ProductReviewResponse",
    "CatalogSummary",
    "DEFAULT_PAGE",
    "DEFAULT_LIMIT",
    "MAXIMUM_LIMIT",
    "MAXIMUM_SEARCH_LENGTH",
]