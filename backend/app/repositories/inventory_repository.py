from __future__ import annotations

import re
from typing import Any
from uuid import UUID

from app.db.client import (
    SupabaseDatabaseClient,
    get_database,
)

from app.schemas.inventory import (
    InventoryBatchRequest,
)


# ==================================================
# AUTOHEAL AI - INVENTORY REPOSITORY
# ==================================================

INVENTORY_TABLE = "inventory"

RESERVATIONS_TABLE = "inventory_reservations"

MOVEMENTS_TABLE = "inventory_movements"

BATCH_OPERATIONS_TABLE = "inventory_batch_operations"

BATCH_OPERATION_RPC = "execute_inventory_batch"

IDENTIFIER_PATTERN = re.compile(
    r"^[A-Za-z0-9_-]{1,128}$"
)

MAXIMUM_READ_LIMIT = 250


# ==================================================
# EXPLICIT DATABASE COLUMNS
# ==================================================

INVENTORY_COLUMNS = ",".join([
    "product_id",
    "stock_quantity",
    "reserved_quantity",
    "available_quantity",
    "low_stock_threshold",
    "version",
    "last_reconciled_at",
    "created_at",
    "updated_at",
])

RESERVATION_COLUMNS = ",".join([
    "id",
    "checkout_id",
    "user_id",
    "product_id",
    "quantity",
    "status",
    "reservation_key",
    "correlation_id",
    "expires_at",
    "consumed_at",
    "released_at",
    "release_reason",
    "created_at",
    "updated_at",
])

MOVEMENT_COLUMNS = ",".join([
    "id",
    "product_id",
    "movement_type",
    "stock_delta",
    "reserved_delta",
    "stock_before",
    "stock_after",
    "reserved_before",
    "reserved_after",
    "reference_type",
    "reference_id",
    "correlation_id",
    "idempotency_key",
    "reason",
    "metadata",
    "created_at",
])

BATCH_OPERATION_COLUMNS = ",".join([
    "id",
    "idempotency_key",
    "checkout_id",
    "user_id",
    "operation",
    "correlation_id",
    "request",
    "result",
    "created_at",
])


# ==================================================
# INVENTORY REPOSITORY
# ==================================================

class InventoryRepository:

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

    # ==============================================
    # VALIDATION HELPERS
    # ==============================================

    @staticmethod
    def validate_product_id(product_id: str) -> str:

        if not isinstance(product_id, str):
            raise ValueError(
                "Product ID must be a string."
            )

        if not IDENTIFIER_PATTERN.fullmatch(product_id):
            raise ValueError(
                "Invalid product identifier."
            )

        return product_id

    @staticmethod
    def validate_uuid(
        value: UUID | str,
    ) -> str:

        try:

            normalized = UUID(str(value))

        except (ValueError, TypeError, AttributeError) as exc:

            raise ValueError(
                "Invalid UUID identifier."
            ) from exc

        if normalized.int == 0:

            raise ValueError(
                "UUID cannot be zero."
            )

        return str(normalized)

    @staticmethod
    def validate_limit(limit: int) -> int:

        if type(limit) is not int:
            raise ValueError(
                "Read limit must be an integer."
            )

        if not 1 <= limit <= MAXIMUM_READ_LIMIT:
            raise ValueError(
                "Read limit must be between 1 and 250."
            )

        return limit

    @staticmethod
    def validate_offset(offset: int) -> int:

        if type(offset) is not int or offset < 0:

            raise ValueError(
                "Offset must be a non-negative integer."
            )

        return offset

    @staticmethod
    def validate_key(
        value: str,
        maximum_length: int = 128,
    ) -> str:

        if not isinstance(value, str):
            raise ValueError(
                "Invalid key type."
            )

        if not 1 <= len(value) <= maximum_length:
            raise ValueError(
                "Invalid key length."
            )

        if value != value.strip():
            raise ValueError(
                "Invalid key whitespace."
            )

        if any(
            ord(character) < 32
            or 127 <= ord(character) <= 159
            for character in value
        ):
            raise ValueError(
                "Invalid key control characters."
            )

        return value

    # ==============================================
    # ATOMIC INVENTORY MUTATION
    # ==============================================

    async def execute_batch(
        self,
        request: InventoryBatchRequest,
    ) -> Any:

        if not isinstance(
            request,
            InventoryBatchRequest,
        ):
            raise TypeError(
                "InventoryBatchRequest is required."
            )

        # Revalidate in case a mutable model was
        # modified after its initial validation.

        validated_request = (
            InventoryBatchRequest.model_validate(
                request.model_dump(mode="python")
            )
        )

        return await self.database.rpc(
            function_name=BATCH_OPERATION_RPC,
            arguments=validated_request.to_rpc_arguments(),
        )

    # ==============================================
    # READ LIVE INVENTORY
    # ==============================================

    async def get_inventory(
        self,
        product_id: str,
    ) -> dict[str, Any] | None:

        product_id = self.validate_product_id(
            product_id
        )

        return await self.database.select_one(
            table=INVENTORY_TABLE,
            columns=INVENTORY_COLUMNS,
            filters={
                "product_id": f"eq.{product_id}",
            },
        )

    async def list_inventory(
        self,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        return await self.database.select(
            table=INVENTORY_TABLE,
            columns=INVENTORY_COLUMNS,
            order="product_id.asc",
            limit=self.validate_limit(limit),
            offset=self.validate_offset(offset),
        )

    async def get_out_of_stock_inventory(
        self,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        return await self.database.select(
            table=INVENTORY_TABLE,
            columns=INVENTORY_COLUMNS,
            filters={
                "available_quantity": "eq.0",
            },
            order="product_id.asc",
            limit=self.validate_limit(limit),
            offset=self.validate_offset(offset),
        )

    # ==============================================
    # CHECKOUT RESERVATIONS
    # ==============================================

    async def get_checkout_reservations(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        active_only: bool = False,
    ) -> list[dict[str, Any]]:

        if type(active_only) is not bool:

            raise ValueError(
                "active_only must be a boolean."
            )

        filters = {
            "checkout_id": (
                f"eq.{self.validate_uuid(checkout_id)}"
            ),
            "user_id": (
                f"eq.{self.validate_uuid(user_id)}"
            ),
        }

        if active_only:
            filters["status"] = "eq.reserved"

        return await self.database.select(
            table=RESERVATIONS_TABLE,
            columns=RESERVATION_COLUMNS,
            filters=filters,
            order="product_id.asc",
            limit=250,
        )

    async def get_reservation(
        self,
        reservation_id: UUID | str,
        user_id: UUID | str,
    ) -> dict[str, Any] | None:

        return await self.database.select_one(
            table=RESERVATIONS_TABLE,
            columns=RESERVATION_COLUMNS,
            filters={
                "id": (
                    f"eq.{self.validate_uuid(reservation_id)}"
                ),
                "user_id": (
                    f"eq.{self.validate_uuid(user_id)}"
                ),
            },
        )

    # ==============================================
    # EXPIRED RESERVATION DISCOVERY
    # ==============================================

    async def get_expired_reservations(
        self,
        limit: int = 100,
    ) -> list[dict[str, Any]]:

        from datetime import datetime, timezone

        current_time = datetime.now(
            timezone.utc
        ).isoformat()

        return await self.database.select(
            table=RESERVATIONS_TABLE,
            columns=RESERVATION_COLUMNS,
            filters={
                "status": "eq.reserved",
                "expires_at": f"lte.{current_time}",
            },
            order="expires_at.asc,id.asc",
            limit=self.validate_limit(limit),
        )

    # ==============================================
    # INVENTORY MOVEMENT EVIDENCE
    # ==============================================

    async def get_product_movements(
        self,
        product_id: str,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        product_id = self.validate_product_id(
            product_id
        )

        return await self.database.select(
            table=MOVEMENTS_TABLE,
            columns=MOVEMENT_COLUMNS,
            filters={
                "product_id": f"eq.{product_id}",
            },
            order="created_at.desc,id.desc",
            limit=self.validate_limit(limit),
            offset=self.validate_offset(offset),
        )

    async def get_checkout_movements(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        checkout_id = self.validate_uuid(
            checkout_id
        )

        user_id = self.validate_uuid(
            user_id
        )

        limit = self.validate_limit(limit)
        offset = self.validate_offset(offset)

        # Verify checkout ownership before retrieving
        # private inventory movement evidence.

        reservations = await self.get_checkout_reservations(
            checkout_id=checkout_id,
            user_id=user_id,
        )

        if not reservations:
            return []

        records = await self.database.select(
            table=MOVEMENTS_TABLE,
            columns=MOVEMENT_COLUMNS,
            filters={
                "reference_type": "eq.checkout",
                "reference_id": f"eq.{checkout_id}",
            },
            order="created_at.asc,id.asc",
            limit=limit,
            offset=offset,
        )

        # Fail closed if any movement contains missing
        # or inconsistent customer ownership evidence.

        for record in records:

            metadata = record.get("metadata")

            if not isinstance(metadata, dict):

                raise RuntimeError(
                    "Invalid inventory movement metadata."
                )

            if metadata.get("userId") != user_id:

                raise RuntimeError(
                    "Inventory movement ownership mismatch."
                )

        return records

    # ==============================================
    # BATCH IDEMPOTENCY AND RECOVERY EVIDENCE
    # ==============================================

    async def get_batch_operation(
        self,
        idempotency_key: str,
        checkout_id: UUID | str,
        user_id: UUID | str,
    ) -> dict[str, Any] | None:

        idempotency_key = self.validate_key(
            idempotency_key
        )

        return await self.database.select_one(
            table=BATCH_OPERATIONS_TABLE,
            columns=BATCH_OPERATION_COLUMNS,
            filters={
                "idempotency_key": (
                    f"eq.{idempotency_key}"
                ),
                "checkout_id": (
                    f"eq.{self.validate_uuid(checkout_id)}"
                ),
                "user_id": (
                    f"eq.{self.validate_uuid(user_id)}"
                ),
            },
        )

    async def get_checkout_batch_operations(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        return await self.database.select(
            table=BATCH_OPERATIONS_TABLE,
            columns=BATCH_OPERATION_COLUMNS,
            filters={
                "checkout_id": (
                    f"eq.{self.validate_uuid(checkout_id)}"
                ),
                "user_id": (
                    f"eq.{self.validate_uuid(user_id)}"
                ),
            },
            order="created_at.asc,id.asc",
            limit=self.validate_limit(limit),
            offset=self.validate_offset(offset),
        )


# ==================================================
# SHARED REPOSITORY INSTANCE
# ==================================================

inventory_repository = InventoryRepository()


def get_inventory_repository() -> InventoryRepository:

    return inventory_repository


# ==================================================
# EXPORTS
# ==================================================

__all__ = [
    "InventoryRepository",
    "inventory_repository",
    "get_inventory_repository",
    "BATCH_OPERATION_RPC",
]