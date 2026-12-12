from __future__ import annotations

import re
import ssl

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from time import perf_counter
from typing import Any

import certifi
import httpx

from fastapi import HTTPException

from app.core.config import get_settings

from app.core.exceptions import (
    DatabaseException,
    ConflictException,
    ServiceTimeoutException,
)

from app.core.logging import get_logger


# ============================================
# AUTOHEAL AI
# Supabase Database Client
# ============================================


settings = get_settings()

logger = get_logger("autoheal.database")


IDENTIFIER_PATTERN = re.compile(
    r"^[a-zA-Z_][a-zA-Z0-9_]{0,127}$"
)


# ============================================
# DATABASE ERROR CONSTANTS
# ============================================


ADDRESS_RPC_PATHS = frozenset({
    "rpc/create_customer_address",
    "rpc/update_customer_address",
    "rpc/delete_customer_address",
    "rpc/set_default_customer_address",
})


ADDRESS_RESOURCE_RPC_PATHS = frozenset({
    "rpc/update_customer_address",
    "rpc/delete_customer_address",
    "rpc/set_default_customer_address",
})


KNOWN_DATABASE_ERROR_CODES = frozenset({
    "22001",
    "22023",
    "22P02",
    "23502",
    "23503",
    "23505",
    "23514",
    "40001",
    "40P01",
    "42501",
    "57014",
    "P0002",
    "PGRST202",
    "PGRST003",
})


ADDRESS_LIMIT_DATABASE_MESSAGE = (
    "Maximum saved address limit reached."
)


# ============================================
# DATABASE IDENTIFIER VALIDATION
# ============================================


def validate_identifier(
    value: str,
) -> str:

    if not IDENTIFIER_PATTERN.fullmatch(value):

        raise ValueError(
            "Invalid database identifier."
        )

    return value


# ============================================
# SAFE DATABASE ERROR EXTRACTION
# ============================================


def extract_database_error(
    response: httpx.Response,
) -> tuple[str | None, str | None]:

    try:

        body = response.json()

    except ValueError:

        return None, None

    if not isinstance(body, dict):

        return None, None

    code = body.get("code")

    message = body.get("message")

    if (
        not isinstance(code, str)
        or code not in KNOWN_DATABASE_ERROR_CODES
    ):

        code = None

    if not isinstance(message, str):

        message = None

    return code, message


# ============================================
# SAFE DATABASE ERROR TRANSLATION
# ============================================


def translate_database_error(
    method: str,
    path: str,
    response: httpx.Response,
) -> Exception:

    code, message = extract_database_error(
        response
    )

    is_address_rpc = (
        method.upper() == "POST"
        and path in ADDRESS_RPC_PATHS
    )

    # ----------------------------------------
    # ADDRESS CAPACITY CONFLICT
    # ----------------------------------------

    if (
        is_address_rpc
        and path == "rpc/create_customer_address"
        and code == "23514"
        and message == ADDRESS_LIMIT_DATABASE_MESSAGE
    ):

        return ConflictException(
            message=(
                "You can save a maximum of "
                "10 delivery addresses."
            ),
            code="ADDRESS_LIMIT_REACHED",
        )

    # ----------------------------------------
    # ADDRESS RESOURCE NO LONGER AVAILABLE
    # ----------------------------------------

    if (
        is_address_rpc
        and path in ADDRESS_RESOURCE_RPC_PATHS
        and code == "P0002"
    ):

        return HTTPException(
            status_code=404,
            detail="Customer address not found.",
        )

    # ----------------------------------------
    # CUSTOMER ACCOUNT NO LONGER AVAILABLE
    # ----------------------------------------

    if (
        is_address_rpc
        and path == "rpc/create_customer_address"
        and code == "P0002"
    ):

        return ConflictException(
            message=(
                "Your customer account is "
                "currently unavailable."
            ),
            code="CUSTOMER_ACCOUNT_UNAVAILABLE",
        )

    # ----------------------------------------
    # ADDRESS VALIDATION CONSTRAINTS
    # ----------------------------------------

    if (
        is_address_rpc
        and code in {
            "22001",
            "22023",
            "22P02",
            "23502",
            "23514",
        }
    ):

        return HTTPException(
            status_code=422,
            detail=(
                "The supplied address data "
                "does not satisfy address requirements."
            ),
        )

    # ----------------------------------------
    # DATABASE CONCURRENCY CONFLICTS
    # ----------------------------------------

    if code in {
        "40001",
        "40P01",
    }:

        return ConflictException(
            message=(
                "The database operation encountered "
                "a concurrent update. "
                "Refresh the current state before retrying."
            ),
            code="DATABASE_CONCURRENT_UPDATE",
        )

    # ----------------------------------------
    # DATABASE TIMEOUT
    # ----------------------------------------

    if (
        code in {
            "57014",
            "PGRST003",
        }
        or response.status_code == 504
    ):

        return ServiceTimeoutException(
            message=(
                "The database took too long "
                "to respond."
            ),
            code="DATABASE_TIMEOUT",
        )

    # ----------------------------------------
    # DATABASE UNIQUENESS CONFLICT
    # ----------------------------------------

    if (
        code == "23505"
        or response.status_code == 409
    ):

        return ConflictException(
            message=(
                "The database operation "
                "conflicts with existing data."
            ),
            code="DATABASE_CONFLICT",
        )

    # ----------------------------------------
    # UNKNOWN OR INTERNAL DATABASE ERROR
    # ----------------------------------------

    return DatabaseException()


# ============================================
# DATABASE CLIENT
# ============================================


class SupabaseDatabaseClient:

    def __init__(self) -> None:

        self._client: httpx.AsyncClient | None = None

    # ========================================
    # CONNECTION INITIALIZATION
    # ========================================

    async def connect(self) -> None:

        if (
            self._client is not None
            and not self._client.is_closed
        ):

            return

        ssl_context = ssl.create_default_context(
            cafile=certifi.where()
        )

        self._client = httpx.AsyncClient(
            base_url=(
                settings.supabase_rest_url + "/"
            ),
            headers={
                "apikey": (
                    settings
                    .supabase_service_role_key
                    .get_secret_value()
                ),
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Accept-Profile": "public",
                "Content-Profile": "public",
            },
            timeout=httpx.Timeout(
                settings.supabase_timeout_seconds,
                connect=10.0,
            ),
            limits=httpx.Limits(
                max_connections=20,
                max_keepalive_connections=10,
                keepalive_expiry=30.0,
            ),
            verify=ssl_context,
            follow_redirects=False,
            trust_env=False,
        )

        logger.info(
            "database_client_initialized",
            transport="https",
            tls_verification=True,
            schema="public",
        )

    # ========================================
    # CONNECTION CLEANUP
    # ========================================

    async def close(self) -> None:

        if self._client is not None:

            try:

                await self._client.aclose()

            finally:

                self._client = None

        logger.info(
            "database_client_closed"
        )

    # ========================================
    # CLIENT ACCESS
    # ========================================

    @property
    def is_connected(self) -> bool:

        return (
            self._client is not None
            and not self._client.is_closed
        )

    def _require_client(
        self,
    ) -> httpx.AsyncClient:

        if (
            self._client is None
            or self._client.is_closed
        ):

            raise DatabaseException()

        return self._client

    # ========================================
    # INTERNAL REQUEST EXECUTION
    # ========================================

    async def _request(
        self,
        method: str,
        path: str,
        params: dict[str, Any] | None = None,
        payload: Any = None,
        headers: dict[str, str] | None = None,
    ) -> httpx.Response:

        client = self._require_client()

        started_at = perf_counter()

        try:

            request_options: dict[str, Any] = {
                "params": params,
                "headers": headers,
            }

            if payload is not None:

                request_options["json"] = payload

            response = await client.request(
                method=method,
                url=path,
                **request_options,
            )

        except httpx.TimeoutException:

            logger.error(
                "database_request_timeout",
                method=method,
                resource=path,
            )

            raise ServiceTimeoutException(
                message=(
                    "The database took too long "
                    "to respond."
                ),
                code="DATABASE_TIMEOUT",
            ) from None

        except httpx.RequestError as error:

            logger.error(
                "database_connection_failed",
                method=method,
                resource=path,
                exception_type=type(error).__name__,
            )

            raise DatabaseException() from None

        duration_ms = round(
            (
                perf_counter() - started_at
            ) * 1000,
            2,
        )

        if not response.is_success:

            database_code, _ = (
                extract_database_error(response)
            )

            translated_error = (
                translate_database_error(
                    method=method,
                    path=path,
                    response=response,
                )
            )

            logger.error(
                "database_request_failed",
                method=method,
                resource=path,
                status_code=response.status_code,
                database_code=(
                    database_code or "UNKNOWN"
                ),
                exception_type=(
                    type(translated_error).__name__
                ),
                duration_ms=duration_ms,
            )

            raise translated_error from None

        logger.debug(
            "database_request_completed",
            method=method,
            resource=path,
            status_code=response.status_code,
            duration_ms=duration_ms,
        )

        return response

    # ========================================
    # SAFE JSON DECODING
    # ========================================

    @staticmethod
    def _decode_json(
        response: httpx.Response,
    ) -> Any:

        if (
            response.status_code == 204
            or not response.content
        ):

            return None

        try:

            return response.json()

        except ValueError:

            logger.error(
                "database_invalid_json_response"
            )

            raise DatabaseException() from None

    # ========================================
    # SELECT RECORDS
    # ========================================

    async def select(
        self,
        table: str,
        columns: str = "*",
        filters: dict[str, str] | None = None,
        order: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        table = validate_identifier(table)

        if not 1 <= limit <= 1000:

            raise ValueError(
                "Database limit must be between 1 and 1000."
            )

        if offset < 0:

            raise ValueError(
                "Database offset cannot be negative."
            )

        params: dict[str, Any] = {}

        for field, expression in (
            filters or {}
        ).items():

            validate_identifier(field)

            if field in {
                "select",
                "limit",
                "offset",
                "order",
            }:

                raise ValueError(
                    "Reserved query parameter."
                )

            params[field] = expression

        params["select"] = columns

        params["limit"] = limit

        params["offset"] = offset

        if order:

            params["order"] = order

        response = await self._request(
            method="GET",
            path=table,
            params=params,
        )

        data = self._decode_json(response)

        if (
            not isinstance(data, list)
            or not all(
                isinstance(item, dict)
                for item in data
            )
        ):

            raise DatabaseException()

        return data

    # ========================================
    # SELECT SINGLE RECORD
    # ========================================

    async def select_one(
        self,
        table: str,
        filters: dict[str, str],
        columns: str = "*",
    ) -> dict[str, Any] | None:

        if not filters:

            raise ValueError(
                "Filters are required."
            )

        records = await self.select(
            table=table,
            columns=columns,
            filters=filters,
            limit=2,
        )

        if not records:

            return None

        if len(records) > 1:

            raise ConflictException(
                message=(
                    "Multiple matching records were found."
                ),
                code="MULTIPLE_DATABASE_RECORDS",
            )

        return records[0]

    # ========================================
    # COUNT RECORDS
    # ========================================

    async def count(
        self,
        table: str,
        filters: dict[str, str] | None = None,
    ) -> int:

        table = validate_identifier(table)

        params: dict[str, Any] = {}

        for field, expression in (
            filters or {}
        ).items():

            validate_identifier(field)

            if field in {
                "select",
                "limit",
                "offset",
                "order",
            }:

                raise ValueError(
                    "Reserved query parameter."
                )

            params[field] = expression

        params["select"] = "*"

        params["limit"] = 1

        response = await self._request(
            method="HEAD",
            path=table,
            params=params,
            headers={
                "Prefer": "count=exact",
            },
        )

        content_range = response.headers.get(
            "Content-Range",
            "",
        )

        if "/" not in content_range:

            raise DatabaseException()

        total = content_range.rsplit(
            "/",
            1,
        )[-1]

        if not total.isdigit():

            raise DatabaseException()

        return int(total)

    # ========================================
    # INSERT RECORDS
    # ========================================

    async def insert(
        self,
        table: str,
        data: (
            dict[str, Any]
            | list[dict[str, Any]]
        ),
    ) -> list[dict[str, Any]]:

        table = validate_identifier(table)

        if not data:

            raise ValueError(
                "Insert data cannot be empty."
            )

        response = await self._request(
            method="POST",
            path=table,
            payload=data,
            headers={
                "Prefer": "return=representation",
            },
        )

        result = self._decode_json(response)

        if (
            not isinstance(result, list)
            or not all(
                isinstance(item, dict)
                for item in result
            )
        ):

            raise DatabaseException()

        return result

    # ========================================
    # UPDATE RECORDS
    # ========================================

    async def update(
        self,
        table: str,
        data: dict[str, Any],
        filters: dict[str, str],
    ) -> list[dict[str, Any]]:

        table = validate_identifier(table)

        if not data:

            raise ValueError(
                "Update data cannot be empty."
            )

        if not filters:

            raise ValueError(
                "Unfiltered database updates are forbidden."
            )

        for field in filters:

            validate_identifier(field)

            if field in {
                "select",
                "limit",
                "offset",
                "order",
            }:

                raise ValueError(
                    "Reserved query parameter."
                )

        response = await self._request(
            method="PATCH",
            path=table,
            params=filters,
            payload=data,
            headers={
                "Prefer": "return=representation",
            },
        )

        result = self._decode_json(response)

        if (
            not isinstance(result, list)
            or not all(
                isinstance(item, dict)
                for item in result
            )
        ):

            raise DatabaseException()

        return result

    # ========================================
    # DATABASE RPC FUNCTIONS
    # ========================================

    async def rpc(
        self,
        function_name: str,
        arguments: dict[str, Any] | None = None,
    ) -> Any:

        function_name = validate_identifier(
            function_name
        )

        response = await self._request(
            method="POST",
            path=f"rpc/{function_name}",
            payload=arguments or {},
        )

        return self._decode_json(response)

    # ========================================
    # DATABASE HEALTH CHECK
    # ========================================

    async def health_check(
        self,
    ) -> dict[str, Any]:

        started_at = perf_counter()

        try:

            await self.select(
                table="categories",
                columns="id",
                limit=1,
            )

        except (
            DatabaseException,
            ServiceTimeoutException,
            ConflictException,
        ):

            logger.warning(
                "database_health_check_failed"
            )

            return {
                "healthy": False,
                "status": "unavailable",
                "latencyMs": round(
                    (
                        perf_counter() - started_at
                    ) * 1000,
                    2,
                ),
            }

        return {
            "healthy": True,
            "status": "connected",
            "latencyMs": round(
                (
                    perf_counter() - started_at
                ) * 1000,
                2,
            ),
        }


# ============================================
# SHARED DATABASE CLIENT
# ============================================


database_client = SupabaseDatabaseClient()


async def initialize_database() -> dict[str, Any]:

    await database_client.connect()

    return await database_client.health_check()


async def close_database() -> None:

    await database_client.close()


def get_database() -> SupabaseDatabaseClient:

    if not database_client.is_connected:

        raise DatabaseException()

    return database_client


# ============================================
# INDEPENDENT DATABASE SESSION
# ============================================


@asynccontextmanager
async def database_session() -> AsyncIterator[
    SupabaseDatabaseClient
]:

    client = SupabaseDatabaseClient()

    try:

        await client.connect()

        yield client

    finally:

        await client.close()


# ============================================
# DATABASE VERIFICATION
# ============================================


async def verify_database() -> None:

    import json

    async with database_session() as client:

        health = await client.health_check()

        print("\nDATABASE HEALTH")

        print(
            json.dumps(
                health,
                indent=2,
            )
        )

        if not health["healthy"]:

            raise RuntimeError(
                "Database health verification failed."
            )

        # All verification operations are read-only.

        categories = await client.count(
            "categories"
        )

        products = await client.count(
            "products"
        )

        product_images = await client.count(
            "product_images"
        )

        product_variants = await client.count(
            "product_variants"
        )

        inventory_records = await client.count(
            "inventory"
        )

        inventory_movements = await client.count(
            "inventory_movements"
        )

        inventory = await client.select(
            table="inventory",
            columns=(
                "product_id,"
                "stock_quantity,"
                "reserved_quantity,"
                "available_quantity"
            ),
            order="product_id.asc",
            limit=1000,
        )

        total_stock = sum(
            item["stock_quantity"]
            for item in inventory
        )

        total_reserved = sum(
            item["reserved_quantity"]
            for item in inventory
        )

        total_available = sum(
            item["available_quantity"]
            for item in inventory
        )

        out_of_stock = sum(
            1
            for item in inventory
            if item["available_quantity"] == 0
        )

        product = await client.select_one(
            table="products",
            columns="id,name,sku,price,currency",
            filters={
                "id": "eq.prod-001",
            },
        )

        checks = {
            "categories": categories == 6,
            "products": products == 200,
            "product_images": product_images == 200,
            "product_variants": product_variants == 0,
            "inventory_records": inventory_records == 200,
            "inventory_movements": inventory_movements == 200,
            "inventory_rows_loaded": (
                len(inventory) == inventory_records
            ),
            "total_stock": total_stock == 9992,
            "reserved_stock": total_reserved == 0,
            "available_stock": total_available == 9992,
            "out_of_stock_products": out_of_stock == 8,
            "sample_product": (
                product is not None
                and product["id"] == "prod-001"
            ),
            "inventory_consistency": all(
                item["available_quantity"]
                == (
                    item["stock_quantity"]
                    - item["reserved_quantity"]
                )
                for item in inventory
            ),
        }

        summary = {
            "categories": categories,
            "products": products,
            "productImages": product_images,
            "productVariants": product_variants,
            "inventoryRecords": inventory_records,
            "inventoryMovements": inventory_movements,
            "totalStock": total_stock,
            "reservedStock": total_reserved,
            "availableStock": total_available,
            "outOfStockProducts": out_of_stock,
        }

        print("\nDATABASE SUMMARY")

        print(
            json.dumps(
                summary,
                indent=2,
            )
        )

        print("\nSAMPLE PRODUCT")

        print(
            json.dumps(
                product,
                indent=2,
            )
        )

        print("\n" + "=" * 55)

        print(" AUTOHEAL AI - DATABASE VERIFICATION")

        print("=" * 55)

        for name, passed in checks.items():

            status = (
                "PASS"
                if passed
                else "FAIL"
            )

            print(
                f"[{status}] {name}"
            )

        passed_count = sum(
            checks.values()
        )

        failed_count = (
            len(checks) - passed_count
        )

        print("=" * 55)

        print(
            f"Total checks : {len(checks)}"
        )

        print(
            f"Passed       : {passed_count}"
        )

        print(
            f"Failed       : {failed_count}"
        )

        if failed_count:

            raise RuntimeError(
                "Database verification checks failed."
            )

        print(
            "SUPABASE DATABASE CONNECTION VERIFIED"
        )

        print("=" * 55)


# ============================================
# DIRECT VERIFICATION ENTRY POINT
# ============================================


if __name__ == "__main__":

    import asyncio

    asyncio.run(
        verify_database()
    )