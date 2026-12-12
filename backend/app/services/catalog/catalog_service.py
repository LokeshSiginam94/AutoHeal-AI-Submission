from __future__ import annotations

import asyncio
import math
import unicodedata

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException
from pydantic import ValidationError

from app.core.exceptions import DatabaseException

from app.repositories.catalog_repository import (
    CatalogRepository,
    catalog_repository,
)

from app.schemas.catalog import (
    Product,
    Category,
    ProductFilters,
    ProductListResponse,
    ProductAvailability,
    ProductReviewResponse,
    CatalogSummary,
    MAXIMUM_LIMIT,
    MAXIMUM_SEARCH_LENGTH,
)


# ============================================
# AUTOHEAL AI
# Live Catalog Service Engine
# ============================================


class CatalogService:

    def __init__(
        self,
        repository: CatalogRepository | None = None,
    ) -> None:

        self.repository = (
            repository
            if repository is not None
            else catalog_repository
        )

    # ========================================
    # IDENTIFIER VALIDATION
    # ========================================

    @staticmethod
    def validate_identifier(value: str) -> str:

        try:
            return CatalogRepository.validate_identifier(
                value
            )

        except ValueError:

            raise HTTPException(
                status_code=422,
                detail="Invalid catalog identifier.",
            ) from None

    # ========================================
    # PRODUCT NOT FOUND
    # ========================================

    @staticmethod
    def product_not_found() -> HTTPException:

        return HTTPException(
            status_code=404,
            detail="Product not found.",
        )

    # ========================================
    # DATABASE TO FRONTEND PRODUCT MAPPING
    # ========================================

    @staticmethod
    def map_product(
        record: dict[str, Any],
    ) -> Product:

        try:

            images = [
                {
                    "id": image["id"],
                    "url": image["url"],
                    "alt": image["alt"] or "",
                    "isPrimary": image["is_primary"],
                }
                for image in record["images"]
            ]

            variants = [
                {
                    "id": variant["id"],
                    "name": variant["name"],
                    "value": variant["value"],
                    "stock": variant["stock"],
                    "priceAdjustment": (
                        variant["price_adjustment"]
                    ),
                }
                for variant in record["variants"]
            ]

            payload = {
                "id": record["id"],
                "sku": record["sku"],
                "slug": record["slug"],
                "name": record["name"],
                "brand": record["brand"],
                "description": record["description"],
                "shortDescription": (
                    record["short_description"]
                ),
                "category": record["category_id"],
                "price": record["price"],
                "originalPrice": (
                    record["original_price"]
                ),
                "currency": record["currency"],
                "images": images,
                "variants": variants,
                "specifications": (
                    record["specifications"]
                ),
                "rating": record["rating"],
                "reviewCount": record["review_count"],
                "stock": record["stock"],
                "status": record["status"],
                "featured": record["featured"],
                "bestseller": record["bestseller"],
                "newArrival": record["new_arrival"],
                "tags": record["tags"],
                "createdAt": record["created_at"],
                "updatedAt": record["updated_at"],
            }

            return Product.model_validate(payload)

        except (
            KeyError,
            TypeError,
            ValueError,
            ValidationError,
        ):

            raise DatabaseException() from None

    # ========================================
    # DATABASE TO FRONTEND CATEGORY MAPPING
    # ========================================

    @staticmethod
    def map_category(
        record: dict[str, Any],
    ) -> Category:

        try:

            return Category.model_validate({
                "id": record["id"],
                "name": record["name"],
                "slug": record["slug"],
                "description": (
                    record["description"] or ""
                ),
                "imageUrl": (
                    record["image_url"] or ""
                ),
                "icon": record["icon"],
            })

        except (
            KeyError,
            TypeError,
            ValueError,
            ValidationError,
        ):

            raise DatabaseException() from None

    # ========================================
    # SEARCH TEXT NORMALIZATION
    # ========================================

    @staticmethod
    def normalize_text(value: str) -> str:

        return " ".join(
            unicodedata.normalize(
                "NFKC",
                value,
            ).lower().split()
        )

    # ========================================
    # LIVE PRODUCT AVAILABILITY
    # ========================================

    @staticmethod
    def is_available(product: Product) -> bool:

        return (
            product.status == "active"
            and product.stock > 0
        )

    # ========================================
    # DETERMINISTIC WEIGHTED SEARCH
    # ========================================

    @classmethod
    def calculate_search_relevance(
        cls,
        product: Product,
        query: str,
    ) -> float:

        normalized = cls.normalize_text(
            query
        )[:MAXIMUM_SEARCH_LENGTH]

        if not normalized:
            return 0

        name = cls.normalize_text(
            product.name
        )

        brand = cls.normalize_text(
            product.brand
        )

        category = cls.normalize_text(
            product.category.replace("-", " ")
        )

        sku = cls.normalize_text(
            product.sku
        )

        tags = cls.normalize_text(
            " ".join(product.tags)
        )

        description = cls.normalize_text(
            product.shortDescription
            + " "
            + product.description
        )

        specifications = cls.normalize_text(
            " ".join(
                f"{item.label} {item.value}"
                for item in product.specifications
            )
        )

        searchable = " ".join([
            name,
            brand,
            category,
            sku,
            tags,
            description,
            specifications,
        ])

        tokens = normalized.split()

        if not all(
            token in searchable
            for token in tokens
        ):
            return 0

        score = 0.0

        if name == normalized:
            score += 120

        if sku == normalized:
            score += 120

        if name.startswith(normalized):
            score += 70

        if normalized in name:
            score += 50

        if normalized in brand:
            score += 35

        if normalized in category:
            score += 25

        if normalized in tags:
            score += 20

        for token in tokens:

            if token in name:
                score += 15

            if token in brand:
                score += 10

            if token in sku:
                score += 12

            if token in category:
                score += 8

            if token in tags:
                score += 6

            if token in description:
                score += 3

            if token in specifications:
                score += 2

        if product.featured:
            score += 3

        if cls.is_available(product):
            score += 2

        return score

    # ========================================
    # PRODUCT RECOMMENDATION SCORE
    # ========================================

    @classmethod
    def recommendation_score(
        cls,
        product: Product,
    ) -> float:

        score = 0.0

        if cls.is_available(product):
            score += 100

        if product.featured:
            score += 35

        if product.bestseller:
            score += 25

        if product.newArrival:
            score += 15

        score += product.rating * 10

        score += (
            math.log10(
                product.reviewCount + 1
            ) * 5
        )

        return score

    # ========================================
    # PRODUCT FILTERING
    # ========================================

    @classmethod
    def filter_products(
        cls,
        products: list[Product],
        filters: ProductFilters,
    ) -> list[Product]:

        results: list[Product] = []

        for product in products:

            if product.status == "inactive":
                continue

            if (
                filters.category is not None
                and product.category
                != filters.category
            ):
                continue

            if (
                filters.minPrice is not None
                and product.price
                < filters.minPrice
            ):
                continue

            if (
                filters.maxPrice is not None
                and product.price
                > filters.maxPrice
            ):
                continue

            if (
                filters.minRating is not None
                and product.rating
                < filters.minRating
            ):
                continue

            if (
                filters.inStock is not None
                and cls.is_available(product)
                != filters.inStock
            ):
                continue

            if (
                filters.featured is not None
                and product.featured
                != filters.featured
            ):
                continue

            if (
                filters.bestseller is not None
                and product.bestseller
                != filters.bestseller
            ):
                continue

            if (
                filters.newArrival is not None
                and product.newArrival
                != filters.newArrival
            ):
                continue

            if (
                filters.search
                and cls.calculate_search_relevance(
                    product,
                    filters.search,
                ) <= 0
            ):
                continue

            results.append(product)

        return results

    # ========================================
    # ALL SIX PRODUCT SORTING MODES
    # ========================================

    @classmethod
    def sort_products(
        cls,
        products: list[Product],
        filters: ProductFilters,
    ) -> list[Product]:

        if filters.sort == "price-low-high":

            return sorted(
                products,
                key=lambda product: (
                    product.price,
                    product.id,
                ),
            )

        if filters.sort == "price-high-low":

            return sorted(
                products,
                key=lambda product: (
                    -product.price,
                    product.id,
                ),
            )

        if filters.sort == "newest":

            return sorted(
                products,
                key=lambda product: (
                    -product.createdAt.timestamp(),
                    product.id,
                ),
            )

        if filters.sort == "top-rated":

            return sorted(
                products,
                key=lambda product: (
                    -product.rating,
                    -product.reviewCount,
                    product.id,
                ),
            )

        if filters.sort == "bestselling":

            return sorted(
                products,
                key=lambda product: (
                    -int(product.bestseller),
                    -product.reviewCount,
                    product.id,
                ),
            )

        # Recommended sorting prioritizes
        # search relevance when a query exists.

        return sorted(
            products,
            key=lambda product: (
                -cls.calculate_search_relevance(
                    product,
                    filters.search,
                )
                if filters.search
                else 0,

                -cls.recommendation_score(
                    product
                ),

                product.id,
            ),
        )

    # ========================================
    # PRODUCT PAGINATION
    # ========================================

    @staticmethod
    def paginate_products(
        products: list[Product],
        page: int,
        limit: int,
    ) -> ProductListResponse:

        total = len(products)

        total_pages = (
            total + limit - 1
        ) // limit

        offset = (
            page - 1
        ) * limit

        return ProductListResponse(
            products=products[
                offset:offset + limit
            ],
            total=total,
            page=page,
            limit=limit,
            totalPages=total_pages,
            hasNextPage=(
                page < total_pages
            ),
        )

    # ========================================
    # LOAD LIVE PRODUCTS
    # ========================================

    async def load_products(
        self,
        category_id: str | None = None,
    ) -> list[Product]:

        records = await self.repository.get_products(
            category_id=category_id,
        )

        return [
            self.map_product(record)
            for record in records
        ]

    # ========================================
    # PRODUCT LIST
    # ========================================

    async def get_products(
        self,
        filters: ProductFilters | None = None,
    ) -> ProductListResponse:

        filters = (
            filters
            if filters is not None
            else ProductFilters()
        )

        products = await self.load_products(
            category_id=filters.category,
        )

        filtered = self.filter_products(
            products,
            filters,
        )

        sorted_products = self.sort_products(
            filtered,
            filters,
        )

        return self.paginate_products(
            products=sorted_products,
            page=filters.page,
            limit=filters.limit,
        )

    # ========================================
    # PRODUCT BY ID
    # ========================================

    async def get_product_by_id(
        self,
        product_id: str,
    ) -> Product | None:

        product_id = self.validate_identifier(
            product_id
        )

        record = (
            await self.repository.get_product_by_id(
                product_id
            )
        )

        if record is None:
            return None

        return self.map_product(record)

    # ========================================
    # PRODUCT BY SLUG
    # ========================================

    async def get_product_by_slug(
        self,
        slug: str,
    ) -> Product | None:

        slug = self.validate_identifier(
            slug
        )

        record = (
            await self.repository.get_product_by_slug(
                slug
            )
        )

        if record is None:
            return None

        return self.map_product(record)

    # ========================================
    # REQUIRED PRODUCT
    # ========================================

    async def require_product(
        self,
        product_id: str,
    ) -> Product:

        product = await self.get_product_by_id(
            product_id
        )

        if product is None:
            raise self.product_not_found()

        return product

    # ========================================
    # CATEGORY LIST
    # ========================================

    async def get_categories(
        self,
    ) -> list[Category]:

        records = (
            await self.repository.get_categories()
        )

        return [
            self.map_category(record)
            for record in records
        ]

    # ========================================
    # CATEGORY DETAILS
    # ========================================

    async def get_category(
        self,
        category_id: str,
    ) -> Category | None:

        category_id = self.validate_identifier(
            category_id
        )

        record = await self.repository.get_category(
            category_id
        )

        if record is None:
            return None

        return self.map_category(record)

    # ========================================
    # RELATED PRODUCT RECOMMENDATIONS
    # ========================================

    async def get_related_products(
        self,
        product_id: str,
        limit: int = 4,
    ) -> list[Product]:

        if not 1 <= limit <= MAXIMUM_LIMIT:

            raise HTTPException(
                status_code=422,
                detail="Invalid related product limit.",
            )

        current_product = (
            await self.require_product(product_id)
        )

        products = await self.load_products()

        current_tags = {
            self.normalize_text(tag)
            for tag in current_product.tags
        }

        candidates = [
            product
            for product in products
            if (
                product.id != current_product.id
                and self.is_available(product)
            )
        ]

        def related_score(
            product: Product,
        ) -> float:

            score = 0.0

            if (
                product.category
                == current_product.category
            ):
                score += 100

            if (
                self.normalize_text(product.brand)
                == self.normalize_text(
                    current_product.brand
                )
            ):
                score += 30

            product_tags = {
                self.normalize_text(tag)
                for tag in product.tags
            }

            score += (
                len(product_tags & current_tags)
                * 15
            )

            score += (
                self.recommendation_score(
                    product
                ) / 10
            )

            return score

        return sorted(
            candidates,
            key=lambda product: (
                -related_score(product),
                product.id,
            ),
        )[:limit]

    # ========================================
    # FRESH INVENTORY AVAILABILITY
    # ========================================

    async def get_product_availability(
        self,
        product_id: str,
    ) -> ProductAvailability:

        product_id = self.validate_identifier(
            product_id
        )

        record = (
            await self.repository
            .get_product_availability(
                product_id
            )
        )

        if record is None:
            raise self.product_not_found()

        try:

            return ProductAvailability.model_validate({
                **record,
                "checkedAt": datetime.now(
                    timezone.utc
                ),
                "source": "api",
            })

        except ValidationError:

            raise DatabaseException() from None

    # ========================================
    # PRODUCT REVIEWS
    # ========================================

    async def get_product_reviews(
        self,
        product_id: str,
        page: int = 1,
        limit: int = 10,
    ) -> ProductReviewResponse:

        if (
            page < 1
            or not 1 <= limit <= MAXIMUM_LIMIT
        ):

            raise HTTPException(
                status_code=422,
                detail="Invalid review pagination.",
            )

        product = await self.require_product(
            product_id
        )

        # Individual review records are not
        # currently stored in the database.
        # Never generate fictional reviews.

        return ProductReviewResponse(
            reviews=[],
            total=0,
            averageRating=product.rating,
            page=page,
            limit=limit,
            hasNextPage=False,
        )

    # ========================================
    # LIVE CATALOG SUMMARY
    # ========================================

    async def get_catalog_summary(
        self,
    ) -> CatalogSummary:

        products, categories = (
            await asyncio.gather(
                self.load_products(),
                self.get_categories(),
            )
        )

        return CatalogSummary(
            totalProducts=len(products),

            availableProducts=sum(
                self.is_available(product)
                for product in products
            ),

            featuredProducts=sum(
                product.featured
                for product in products
            ),

            bestsellingProducts=sum(
                product.bestseller
                for product in products
            ),

            newArrivals=sum(
                product.newArrival
                for product in products
            ),

            totalCategories=len(categories),

            source="api",
        )


# ============================================
# SHARED CATALOG SERVICE
# ============================================


catalog_service = CatalogService()


def get_catalog_service() -> CatalogService:

    return catalog_service


__all__ = [
    "CatalogService",
    "catalog_service",
    "get_catalog_service",
]