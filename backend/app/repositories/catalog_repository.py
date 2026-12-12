from __future__ import annotations

import asyncio
import re

from typing import Any

from app.core.exceptions import DatabaseException

from app.db.client import (
    SupabaseDatabaseClient,
    get_database,
)


# ============================================
# AUTOHEAL AI
# Live Catalog Repository
# ============================================


PAGE_SIZE = 250

MAX_CATALOG_RECORDS = 10000

PUBLIC_PRODUCT_STATUSES = frozenset({
    "active",
    "out_of_stock",
})

IDENTIFIER_PATTERN = re.compile(
    r"^[A-Za-z0-9_-]{1,128}$"
)


# ============================================
# EXPLICIT DATABASE PROJECTIONS
# ============================================


CATEGORY_COLUMNS = (
    "id,name,slug,description,"
    "image_url,icon,display_order,is_active"
)


PRODUCT_COLUMNS = (
    "id,sku,slug,name,brand,"
    "description,short_description,"
    "category_id,price,original_price,"
    "currency,rating,review_count,status,"
    "featured,bestseller,new_arrival,"
    "tags,specifications,created_at,updated_at"
)


IMAGE_COLUMNS = (
    "id,product_id,url,alt,"
    "is_primary,display_order"
)


VARIANT_COLUMNS = (
    "id,product_id,name,value,"
    "price_adjustment,stock,is_active"
)


INVENTORY_COLUMNS = (
    "product_id,available_quantity"
)


# ============================================
# CATALOG REPOSITORY
# ============================================


class CatalogRepository:

    def __init__(
        self,
        database: SupabaseDatabaseClient | None = None,
    ) -> None:

        self._database = database

    @property
    def database(self) -> SupabaseDatabaseClient:

        if self._database is not None:
            return self._database

        return get_database()

    # ========================================
    # SAFE IDENTIFIERS
    # ========================================

    @staticmethod
    def validate_identifier(
        value: str,
    ) -> str:

        if not isinstance(value, str):
            raise ValueError(
                "Invalid catalog identifier."
            )

        normalized = value.strip()

        if not IDENTIFIER_PATTERN.fullmatch(
            normalized
        ):
            raise ValueError(
                "Invalid catalog identifier."
            )

        return normalized

    # ========================================
    # BOUNDED DATABASE PAGINATION
    # ========================================

    async def _read_all(
        self,
        table: str,
        columns: str,
        order: str,
        filters: dict[str, str] | None = None,
    ) -> list[dict[str, Any]]:

        records: list[dict[str, Any]] = []

        offset = 0

        while True:

            batch = await self.database.select(
                table=table,
                columns=columns,
                filters=filters,
                order=order,
                limit=PAGE_SIZE,
                offset=offset,
            )

            records.extend(batch)

            if len(records) > MAX_CATALOG_RECORDS:
                raise DatabaseException()

            if len(batch) < PAGE_SIZE:
                break

            offset += len(batch)

        return records

    # ========================================
    # ACTIVE CATEGORIES
    # ========================================

    async def get_categories(
        self,
    ) -> list[dict[str, Any]]:

        return await self._read_all(
            table="categories",
            columns=CATEGORY_COLUMNS,
            filters={
                "is_active": "eq.true",
            },
            order="display_order.asc,id.asc",
        )

    async def get_category(
        self,
        category_id: str,
    ) -> dict[str, Any] | None:

        category_id = self.validate_identifier(
            category_id
        )

        return await self.database.select_one(
            table="categories",
            columns=CATEGORY_COLUMNS,
            filters={
                "id": f"eq.{category_id}",
                "is_active": "eq.true",
            },
        )

    # ========================================
    # PUBLIC PRODUCT RECORDS
    # ========================================

    async def get_product_records(
        self,
        category_id: str | None = None,
    ) -> list[dict[str, Any]]:

        filters = {
            "status": "in.(active,out_of_stock)",
        }

        if category_id is not None:

            category_id = self.validate_identifier(
                category_id
            )

            filters["category_id"] = (
                f"eq.{category_id}"
            )

        return await self._read_all(
            table="products",
            columns=PRODUCT_COLUMNS,
            filters=filters,
            order="id.asc",
        )

    # ========================================
    # PRODUCT IMAGES
    # ========================================

    async def get_product_images(
        self,
        product_id: str | None = None,
    ) -> list[dict[str, Any]]:

        filters: dict[str, str] = {}

        if product_id is not None:

            product_id = self.validate_identifier(
                product_id
            )

            filters["product_id"] = (
                f"eq.{product_id}"
            )

        return await self._read_all(
            table="product_images",
            columns=IMAGE_COLUMNS,
            filters=filters,
            order=(
                "product_id.asc,"
                "is_primary.desc,"
                "display_order.asc,"
                "id.asc"
            ),
        )

    # ========================================
    # ACTIVE PRODUCT VARIANTS
    # ========================================

    async def get_product_variants(
        self,
        product_id: str | None = None,
    ) -> list[dict[str, Any]]:

        filters = {
            "is_active": "eq.true",
        }

        if product_id is not None:

            product_id = self.validate_identifier(
                product_id
            )

            filters["product_id"] = (
                f"eq.{product_id}"
            )

        return await self._read_all(
            table="product_variants",
            columns=VARIANT_COLUMNS,
            filters=filters,
            order="product_id.asc,id.asc",
        )

    # ========================================
    # LIVE INVENTORY AVAILABILITY
    # ========================================

    async def get_inventory_records(
        self,
        product_id: str | None = None,
    ) -> list[dict[str, Any]]:

        filters: dict[str, str] = {}

        if product_id is not None:

            product_id = self.validate_identifier(
                product_id
            )

            filters["product_id"] = (
                f"eq.{product_id}"
            )

        return await self._read_all(
            table="inventory",
            columns=INVENTORY_COLUMNS,
            filters=filters,
            order="product_id.asc",
        )

    # ========================================
    # GROUP RELATED DATABASE RECORDS
    # ========================================

    @staticmethod
    def _group_by_product(
        records: list[dict[str, Any]],
    ) -> dict[str, list[dict[str, Any]]]:

        grouped: dict[
            str,
            list[dict[str, Any]]
        ] = {}

        for record in records:

            product_id = record.get("product_id")

            if (
                not isinstance(product_id, str)
                or not product_id
            ):
                raise DatabaseException()

            grouped.setdefault(
                product_id,
                [],
            ).append(record)

        return grouped

    # ========================================
    # VALIDATE INVENTORY RECORDS
    # ========================================

    @staticmethod
    def _inventory_map(
        records: list[dict[str, Any]],
    ) -> dict[str, int]:

        inventory: dict[str, int] = {}

        for record in records:

            product_id = record.get("product_id")

            quantity = record.get(
                "available_quantity"
            )

            if (
                not isinstance(product_id, str)
                or not product_id
                or type(quantity) is not int
                or quantity < 0
                or product_id in inventory
            ):
                raise DatabaseException()

            inventory[product_id] = quantity

        return inventory

    # ========================================
    # ASSEMBLE PRODUCT DATABASE RECORD
    # ========================================

    @staticmethod
    def _assemble_product(
        product: dict[str, Any],
        images: list[dict[str, Any]],
        variants: list[dict[str, Any]],
        inventory: dict[str, int],
    ) -> dict[str, Any]:

        product_id = product.get("id")

        status = product.get("status")

        if (
            not isinstance(product_id, str)
            or not product_id
            or status not in PUBLIC_PRODUCT_STATUSES
        ):
            raise DatabaseException()

        if product_id not in inventory:
            raise DatabaseException()

        stock = inventory[product_id]

        # Never expose an unavailable product
        # as available for purchase.

        if status == "out_of_stock":
            stock = 0

        effective_status = (
            "active"
            if status == "active" and stock > 0
            else "out_of_stock"
        )

        return {
            **product,
            "images": images,
            "variants": variants,
            "stock": stock,
            "status": effective_status,
        }

    # ========================================
    # COMPLETE LIVE CATALOG
    # ========================================

    async def get_products(
        self,
        category_id: str | None = None,
    ) -> list[dict[str, Any]]:

        (
            categories,
            products,
            images,
            variants,
            inventory_records,
        ) = await asyncio.gather(
            self.get_categories(),
            self.get_product_records(category_id),
            self.get_product_images(),
            self.get_product_variants(),
            self.get_inventory_records(),
        )

        active_categories = {
            category["id"]
            for category in categories
        }

        image_map = self._group_by_product(
            images
        )

        variant_map = self._group_by_product(
            variants
        )

        inventory = self._inventory_map(
            inventory_records
        )

        results: list[dict[str, Any]] = []

        seen_ids: set[str] = set()

        for product in products:

            product_id = product.get("id")

            if (
                not isinstance(product_id, str)
                or not product_id
                or product_id in seen_ids
            ):
                raise DatabaseException()

            seen_ids.add(product_id)

            if (
                product.get("category_id")
                not in active_categories
            ):
                continue

            results.append(
                self._assemble_product(
                    product=product,
                    images=image_map.get(
                        product_id,
                        [],
                    ),
                    variants=variant_map.get(
                        product_id,
                        [],
                    ),
                    inventory=inventory,
                )
            )

        return results

    # ========================================
    # SINGLE PUBLIC PRODUCT
    # ========================================

    async def _get_single_product(
        self,
        field: str,
        value: str,
    ) -> dict[str, Any] | None:

        if field not in {"id", "slug"}:
            raise ValueError(
                "Unsupported product lookup."
            )

        value = self.validate_identifier(value)

        product = await self.database.select_one(
            table="products",
            columns=PRODUCT_COLUMNS,
            filters={
                field: f"eq.{value}",
                "status": (
                    "in.(active,out_of_stock)"
                ),
            },
        )

        if product is None:
            return None

        product_id = product.get("id")

        category_id = product.get("category_id")

        if (
            not isinstance(product_id, str)
            or not isinstance(category_id, str)
        ):
            raise DatabaseException()

        (
            category,
            images,
            variants,
            inventory_records,
        ) = await asyncio.gather(
            self.get_category(category_id),
            self.get_product_images(product_id),
            self.get_product_variants(product_id),
            self.get_inventory_records(product_id),
        )

        if category is None:
            return None

        inventory = self._inventory_map(
            inventory_records
        )

        return self._assemble_product(
            product=product,
            images=images,
            variants=variants,
            inventory=inventory,
        )

    # ========================================
    # PRODUCT BY ID
    # ========================================

    async def get_product_by_id(
        self,
        product_id: str,
    ) -> dict[str, Any] | None:

        return await self._get_single_product(
            field="id",
            value=product_id,
        )

    # ========================================
    # PRODUCT BY SLUG
    # ========================================

    async def get_product_by_slug(
        self,
        slug: str,
    ) -> dict[str, Any] | None:

        return await self._get_single_product(
            field="slug",
            value=slug,
        )

    # ========================================
    # FRESH PRODUCT AVAILABILITY
    # ========================================

    async def get_product_availability(
        self,
        product_id: str,
    ) -> dict[str, Any] | None:

        product_id = self.validate_identifier(
            product_id
        )

        product = await self.database.select_one(
            table="products",
            columns="id,category_id,status",
            filters={
                "id": f"eq.{product_id}",
                "status": (
                    "in.(active,out_of_stock)"
                ),
            },
        )

        if product is None:
            return None

        category_id = product.get("category_id")

        if not isinstance(category_id, str):
            raise DatabaseException()

        category, records = await asyncio.gather(
            self.get_category(category_id),
            self.get_inventory_records(product_id),
        )

        if category is None:
            return None

        inventory = self._inventory_map(
            records
        )

        if product_id not in inventory:
            raise DatabaseException()

        stock = inventory[product_id]

        if product["status"] != "active":
            stock = 0

        available = stock > 0

        return {
            "productId": product_id,
            "available": available,
            "stock": stock,
            "status": (
                "active"
                if available
                else "out_of_stock"
            ),
        }


# ============================================
# SHARED REPOSITORY INSTANCE
# ============================================


catalog_repository = CatalogRepository()


def get_catalog_repository() -> CatalogRepository:

    return catalog_repository


__all__ = [
    "CatalogRepository",
    "catalog_repository",
    "get_catalog_repository",
]