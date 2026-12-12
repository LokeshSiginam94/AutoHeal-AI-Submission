from __future__ import annotations

import hashlib

from typing import Any
from uuid import UUID

from pydantic import ValidationError

from app.repositories.inventory_repository import (
    InventoryRepository,
    get_inventory_repository,
)

from app.schemas.inventory import (
    InventoryOperation,
    InventoryBatchItem,
    InventoryBatchRequest,
    InventoryBatchResult,
    InventorySnapshot,
)


# ==================================================
# AUTOHEAL AI - INVENTORY SERVICE
# ==================================================

MAX_CHECKOUT_PRODUCT_QUANTITY = 10

MAX_CHECKOUT_DISTINCT_PRODUCTS = 50


# ==================================================
# SERVICE EXCEPTIONS
# ==================================================

class InventoryServiceError(RuntimeError):

    """Base inventory service exception."""


class InventoryIntegrityError(InventoryServiceError):

    """Inventory evidence failed integrity validation."""


class InventoryNotFoundError(InventoryServiceError):

    """Requested inventory record does not exist."""


# ==================================================
# INVENTORY SERVICE
# ==================================================

class InventoryService:

    def __init__(
        self,
        repository: InventoryRepository | None = None,
    ) -> None:

        self.repository = (
            repository
            if repository is not None
            else get_inventory_repository()
        )

    # ==============================================
    # DETERMINISTIC IDEMPOTENCY
    # ==============================================

    @staticmethod
    def build_idempotency_key(
        checkout_id: UUID | str,
        operation: InventoryOperation,
    ) -> str:

        checkout_id = (
            InventoryRepository.validate_uuid(
                checkout_id
            )
        )

        if operation not in (
            "reserve",
            "release",
            "consume",
            "expire",
        ):
            raise ValueError(
                "Invalid inventory operation."
            )

        raw_key = (
            f"autoheal:inventory:v1:"
            f"{checkout_id}:{operation}"
        )

        digest = hashlib.sha256(
            raw_key.encode("utf-8")
        ).hexdigest()

        return f"inventory:{operation}:{digest}"

    # ==============================================
    # NORMALIZE CHECKOUT ITEMS
    # ==============================================

    @staticmethod
    def normalize_items(
        items: list[
            InventoryBatchItem | dict[str, Any]
        ],
    ) -> list[InventoryBatchItem]:

        if not isinstance(items, list):
            raise ValueError(
                "Inventory items must be a list."
            )

        if not 1 <= len(items) <= (
            MAX_CHECKOUT_DISTINCT_PRODUCTS
        ):
            raise ValueError(
                "Invalid number of checkout products."
            )

        normalized_items = []

        seen_products: set[str] = set()

        for item in items:

            if isinstance(item, InventoryBatchItem):

                item = InventoryBatchItem.model_validate(
                    item.model_dump(mode="python")
                )

            else:

                item = InventoryBatchItem.model_validate(
                    item
                )

            if item.productId in seen_products:

                raise ValueError(
                    "Duplicate checkout product."
                )

            seen_products.add(item.productId)

            normalized_items.append(item)

        return sorted(
            normalized_items,
            key=lambda item: item.productId,
        )

    # ==============================================
    # BUILD VALIDATED BATCH REQUEST
    # ==============================================

    def build_request(
        self,
        operation: InventoryOperation,
        checkout_id: UUID | str,
        user_id: UUID | str,
        items: list[
            InventoryBatchItem | dict[str, Any]
        ],
        correlation_id: str,
        reason: str | None = None,
    ) -> InventoryBatchRequest:

        normalized_items = self.normalize_items(
            items
        )

        if operation == "reserve":

            for item in normalized_items:

                if item.quantity > (
                    MAX_CHECKOUT_PRODUCT_QUANTITY
                ):

                    raise ValueError(
                        "Checkout product quantity "
                        "cannot exceed 10 units."
                    )

        return InventoryBatchRequest(
            operation=operation,
            checkoutId=checkout_id,
            userId=user_id,
            items=normalized_items,
            idempotencyKey=self.build_idempotency_key(
                checkout_id,
                operation,
            ),
            correlationId=correlation_id,
            reason=reason,
        )

    # ==============================================
    # VALIDATE DATABASE RESPONSE
    # ==============================================

    @staticmethod
    def validate_batch_response(
        raw_result: Any,
        request: InventoryBatchRequest,
    ) -> InventoryBatchResult:

        if not isinstance(raw_result, dict):

            raise InventoryIntegrityError(
                "Inventory RPC returned an "
                "unexpected response format. "
                "Reconciliation is required."
            )

        try:

            result = (
                InventoryBatchResult.model_validate(
                    raw_result
                )
            )

            result.verify_request(request)

        except (ValidationError, ValueError) as exc:

            raise InventoryIntegrityError(
                "Inventory response failed validation. "
                "Reconciliation is required before "
                "another transaction is attempted."
            ) from exc

        return result

    # ==============================================
    # CONTROLLED BATCH EXECUTION
    # ==============================================

    async def execute(
        self,
        request: InventoryBatchRequest,
    ) -> InventoryBatchResult:

        if not isinstance(
            request,
            InventoryBatchRequest,
        ):

            raise TypeError(
                "InventoryBatchRequest is required."
            )

        request = (
            InventoryBatchRequest.model_validate(
                request.model_dump(mode="python")
            )
        )

        expected_key = self.build_idempotency_key(
            request.checkoutId,
            request.operation,
        )

        if request.idempotencyKey != expected_key:

            raise ValueError(
                "Unexpected inventory idempotency key."
            )

        if request.operation == "reserve":

            for item in request.items:

                if item.quantity > (
                    MAX_CHECKOUT_PRODUCT_QUANTITY
                ):

                    raise ValueError(
                        "Checkout product quantity "
                        "cannot exceed 10 units."
                    )

        # Do not automatically retry database writes.
        #
        # A network failure may occur after a successful
        # database commit. The caller must reconcile
        # using the same checkout and idempotency key.

        raw_result = await self.repository.execute_batch(
            request
        )

        return self.validate_batch_response(
            raw_result,
            request,
        )

    # ==============================================
    # RESERVE COMPLETE CHECKOUT
    # ==============================================

    async def reserve_checkout(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        items: list[
            InventoryBatchItem | dict[str, Any]
        ],
        correlation_id: str,
    ) -> InventoryBatchResult:

        request = self.build_request(
            operation="reserve",
            checkout_id=checkout_id,
            user_id=user_id,
            items=items,
            correlation_id=correlation_id,
        )

        return await self.execute(request)

    # ==============================================
    # CONSUME COMPLETE CHECKOUT
    # ==============================================

    async def consume_checkout(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        items: list[
            InventoryBatchItem | dict[str, Any]
        ],
        correlation_id: str,
    ) -> InventoryBatchResult:

        # The trusted checkout orchestrator must verify
        # payment and order eligibility before calling
        # this method.

        request = self.build_request(
            operation="consume",
            checkout_id=checkout_id,
            user_id=user_id,
            items=items,
            correlation_id=correlation_id,
        )

        return await self.execute(request)

    # ==============================================
    # RELEASE COMPLETE CHECKOUT
    # ==============================================

    async def release_checkout(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        items: list[
            InventoryBatchItem | dict[str, Any]
        ],
        correlation_id: str,
        reason: str,
    ) -> InventoryBatchResult:

        request = self.build_request(
            operation="release",
            checkout_id=checkout_id,
            user_id=user_id,
            items=items,
            correlation_id=correlation_id,
            reason=reason,
        )

        return await self.execute(request)

    # ==============================================
    # EXPIRE COMPLETE CHECKOUT
    # ==============================================

    async def expire_checkout(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        items: list[
            InventoryBatchItem | dict[str, Any]
        ],
        correlation_id: str,
    ) -> InventoryBatchResult:

        # The caller must verify that expiration is
        # safe for the current payment and order state.
        #
        # The database independently verifies that
        # every reservation has reached its deadline.

        request = self.build_request(
            operation="expire",
            checkout_id=checkout_id,
            user_id=user_id,
            items=items,
            correlation_id=correlation_id,
            reason="Reservation expiration deadline reached",
        )

        return await self.execute(request)

    # ==============================================
    # RECONCILE PREVIOUS OPERATION
    # ==============================================

    async def reconcile_operation(
        self,
        request: InventoryBatchRequest,
    ) -> InventoryBatchResult | None:

        request = (
            InventoryBatchRequest.model_validate(
                request.model_dump(mode="python")
            )
        )

        expected_key = self.build_idempotency_key(
            request.checkoutId,
            request.operation,
        )

        if request.idempotencyKey != expected_key:

            raise ValueError(
                "Unexpected reconciliation key."
            )

        record = (
            await self.repository.get_batch_operation(
                idempotency_key=request.idempotencyKey,
                checkout_id=request.checkoutId,
                user_id=request.userId,
            )
        )

        if record is None:

            # Absence is not proof that an operation
            # failed. It may still be in progress.

            return None

        expected_request = {
            "operation": request.operation,
            "checkoutId": str(request.checkoutId),
            "userId": str(request.userId),
            "items": [
                item.model_dump(mode="json")
                for item in sorted(
                    request.items,
                    key=lambda item: item.productId,
                )
            ],
            "reason": request.reason,
        }

        if record.get("request") != expected_request:

            raise InventoryIntegrityError(
                "Stored inventory request does not "
                "match the reconciliation request."
            )

        stored_result = record.get("result")

        if not isinstance(stored_result, dict):

            raise InventoryIntegrityError(
                "Stored inventory result is invalid."
            )

        replay_result = {
            **stored_result,
            "replayed": True,
        }

        return self.validate_batch_response(
            replay_result,
            request,
        )

    # ==============================================
    # MAP LIVE INVENTORY SNAPSHOT
    # ==============================================

    @staticmethod
    def map_snapshot(
        record: dict[str, Any],
    ) -> InventorySnapshot:

        try:

            return InventorySnapshot.model_validate({
                "productId": record["product_id"],

                "stockQuantity":
                    record["stock_quantity"],

                "reservedQuantity":
                    record["reserved_quantity"],

                "availableQuantity":
                    record["available_quantity"],

                "lowStockThreshold":
                    record["low_stock_threshold"],

                "version":
                    record["version"],

                "lastReconciledAt":
                    record.get("last_reconciled_at"),

                "updatedAt":
                    record["updated_at"],
            })

        except (
            KeyError,
            TypeError,
            ValidationError,
        ) as exc:

            raise InventoryIntegrityError(
                "Invalid live inventory snapshot."
            ) from exc

    # ==============================================
    # GET CURRENT PRODUCT INVENTORY
    # ==============================================

    async def get_inventory_snapshot(
        self,
        product_id: str,
    ) -> InventorySnapshot:

        record = await self.repository.get_inventory(
            product_id
        )

        if record is None:

            raise InventoryNotFoundError(
                "Inventory record not found."
            )

        snapshot = self.map_snapshot(record)

        if snapshot.productId != product_id:

            raise InventoryIntegrityError(
                "Inventory product identifier mismatch."
            )

        return snapshot

    # ==============================================
    # LIST INVENTORY SNAPSHOTS
    # ==============================================

    async def list_inventory_snapshots(
        self,
        limit: int = 100,
        offset: int = 0,
    ) -> list[InventorySnapshot]:

        records = await self.repository.list_inventory(
            limit=limit,
            offset=offset,
        )

        snapshots = [
            self.map_snapshot(record)
            for record in records
        ]

        product_ids = [
            snapshot.productId
            for snapshot in snapshots
        ]

        if len(product_ids) != len(set(product_ids)):

            raise InventoryIntegrityError(
                "Duplicate inventory records returned."
            )

        return snapshots

    # ==============================================
    # INVENTORY AVAILABILITY PREVIEW
    # ==============================================

    async def check_checkout_availability(
        self,
        items: list[
            InventoryBatchItem | dict[str, Any]
        ],
    ) -> dict[str, Any]:

        import asyncio

        normalized_items = self.normalize_items(
            items
        )

        for item in normalized_items:

            if item.quantity > (
                MAX_CHECKOUT_PRODUCT_QUANTITY
            ):

                raise ValueError(
                    "Checkout product quantity "
                    "cannot exceed 10 units."
                )

        snapshots = await asyncio.gather(
            *[
                self.get_inventory_snapshot(
                    item.productId
                )
                for item in normalized_items
            ]
        )

        results = []

        for item, snapshot in zip(
            normalized_items,
            snapshots,
            strict=True,
        ):

            sufficient = (
                snapshot.availableQuantity
                >= item.quantity
            )

            results.append({
                "productId": item.productId,

                "requestedQuantity":
                    item.quantity,

                "availableQuantity":
                    snapshot.availableQuantity,

                "sufficientStock":
                    sufficient,

                "inventoryVersion":
                    snapshot.version,
            })

        return {
            "allHaveSufficientStock": all(
                item["sufficientStock"]
                for item in results
            ),
            "itemCount": len(results),
            "items": results,
            "authoritative": False,
            "source": "inventory_preview",
        }

    # ==============================================
    # CUSTOMER-SCOPED RESERVATION EVIDENCE
    # ==============================================

    async def get_checkout_reservations(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        active_only: bool = False,
    ) -> list[dict[str, Any]]:

        return await (
            self.repository.get_checkout_reservations(
                checkout_id=checkout_id,
                user_id=user_id,
                active_only=active_only,
            )
        )

    # ==============================================
    # CHECKOUT MOVEMENT EVIDENCE
    # ==============================================

    async def get_checkout_movements(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        return await (
            self.repository.get_checkout_movements(
                checkout_id=checkout_id,
                user_id=user_id,
                limit=limit,
                offset=offset,
            )
        )

    # ==============================================
    # DISCOVER EXPIRATION CANDIDATES
    # ==============================================

    async def discover_expired_checkouts(
        self,
        limit: int = 100,
    ) -> list[dict[str, Any]]:

        records = (
            await self.repository.get_expired_reservations(
                limit=limit
            )
        )

        candidates: dict[
            tuple[str, str],
            dict[str, Any],
        ] = {}

        for record in records:

            checkout_id = (
                InventoryRepository.validate_uuid(
                    record["checkout_id"]
                )
            )

            user_id = (
                InventoryRepository.validate_uuid(
                    record["user_id"]
                )
            )

            key = (checkout_id, user_id)

            if key not in candidates:

                candidates[key] = {
                    "checkoutId": checkout_id,
                    "userId": user_id,
                    "expiredItemsDiscovered": 0,
                    "requiresStateVerification": True,
                }

            candidates[key][
                "expiredItemsDiscovered"
            ] += 1

        # These are discovery candidates only.
        # Never release inventory directly from this
        # potentially incomplete discovery result.

        return list(candidates.values())


# ==================================================
# SHARED SERVICE INSTANCE
# ==================================================

inventory_service = InventoryService()


def get_inventory_service() -> InventoryService:

    return inventory_service


# ==================================================
# EXPORTS
# ==================================================

__all__ = [
    "InventoryService",
    "InventoryServiceError",
    "InventoryIntegrityError",
    "InventoryNotFoundError",
    "inventory_service",
    "get_inventory_service",
    "MAX_CHECKOUT_PRODUCT_QUANTITY",
    "MAX_CHECKOUT_DISTINCT_PRODUCTS",
]