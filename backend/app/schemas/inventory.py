from __future__ import annotations

from datetime import datetime
from typing import Literal, Self
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    field_validator,
    model_validator,
)


# ==================================================
# AUTOHEAL AI - INVENTORY SCHEMAS
# ==================================================

InventoryOperation = Literal[
    "reserve",
    "release",
    "consume",
    "expire",
]

ReservationStatus = Literal[
    "reserved",
    "consumed",
    "released",
    "expired",
]

MAX_BATCH_ITEMS = 50
MAX_INVENTORY_QUANTITY = 10000
MAX_BATCH_KEY_LENGTH = 128
MAX_CORRELATION_LENGTH = 200
MAX_REASON_LENGTH = 500

EXPECTED_RESERVATION_STATUS = {
    "reserve": "reserved",
    "release": "released",
    "consume": "consumed",
    "expire": "expired",
}


# ==================================================
# BASE SCHEMA
# ==================================================

class InventorySchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
        allow_inf_nan=False,
    )


# ==================================================
# BATCH ITEM
# ==================================================

class InventoryBatchItem(InventorySchema):

    productId: str = Field(
        min_length=1,
        max_length=128,
        pattern=r"^[A-Za-z0-9_-]+$",
    )

    quantity: StrictInt = Field(
        ge=1,
        le=MAX_INVENTORY_QUANTITY,
    )


# ==================================================
# BATCH REQUEST
# ==================================================

class InventoryBatchRequest(InventorySchema):

    operation: InventoryOperation

    checkoutId: UUID

    userId: UUID

    items: list[InventoryBatchItem] = Field(
        min_length=1,
        max_length=MAX_BATCH_ITEMS,
    )

    idempotencyKey: str = Field(
        min_length=1,
        max_length=MAX_BATCH_KEY_LENGTH,
    )

    correlationId: str = Field(
        min_length=1,
        max_length=MAX_CORRELATION_LENGTH,
    )

    reason: str | None = Field(
        default=None,
        max_length=MAX_REASON_LENGTH,
    )

    @field_validator("checkoutId", "userId")
    @classmethod
    def validate_uuid(cls, value: UUID) -> UUID:

        if value.int == 0:
            raise ValueError("UUID cannot be zero.")

        return value

    @field_validator(
        "idempotencyKey",
        "correlationId",
        mode="before",
    )
    @classmethod
    def validate_keys(cls, value):

        if not isinstance(value, str):
            raise ValueError("Key must be a string.")

        if value != value.strip():
            raise ValueError(
                "Key cannot contain surrounding whitespace."
            )

        if any(
            ord(character) < 32
            or 127 <= ord(character) <= 159
            for character in value
        ):
            raise ValueError(
                "Key cannot contain control characters."
            )

        return value

    @field_validator("reason")
    @classmethod
    def normalize_reason(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:
            return None

        return value.strip() or None

    @model_validator(mode="after")
    def validate_batch(self) -> Self:

        product_ids = [
            item.productId
            for item in self.items
        ]

        if len(product_ids) != len(set(product_ids)):
            raise ValueError(
                "Duplicate products are not allowed."
            )

        if self.operation == "release" and not self.reason:
            raise ValueError(
                "A release reason is required."
            )

        return self

    def to_rpc_arguments(self) -> dict:

        return {
            "p_operation": self.operation,
            "p_checkout_id": str(self.checkoutId),
            "p_user_id": str(self.userId),
            "p_items": [
                item.model_dump(mode="json")
                for item in sorted(
                    self.items,
                    key=lambda item: item.productId,
                )
            ],
            "p_idempotency_key": self.idempotencyKey,
            "p_correlation_id": self.correlationId,
            "p_reason": self.reason,
        }


# ==================================================
# INDIVIDUAL INVENTORY OPERATION RESULT
# ==================================================

class InventoryOperationResult(InventorySchema):

    success: Literal[True]

    operation: InventoryOperation

    checkoutId: UUID

    userId: UUID

    productId: str = Field(
        min_length=1,
        max_length=128,
        pattern=r"^[A-Za-z0-9_-]+$",
    )

    reservationId: UUID

    reservationStatus: ReservationStatus

    quantity: StrictInt = Field(
        ge=1,
        le=MAX_INVENTORY_QUANTITY,
    )

    stockBefore: StrictInt = Field(ge=0)

    stockAfter: StrictInt = Field(ge=0)

    reservedBefore: StrictInt = Field(ge=0)

    reservedAfter: StrictInt = Field(ge=0)

    availableQuantity: StrictInt = Field(ge=0)

    inventoryVersion: StrictInt = Field(ge=1)

    expiresAt: datetime

    idempotencyKey: str = Field(
        min_length=1,
        max_length=200,
    )

    correlationId: str = Field(
        min_length=1,
        max_length=MAX_CORRELATION_LENGTH,
    )

    processedAt: datetime

    replayed: StrictBool

    @field_validator(
        "checkoutId",
        "userId",
        "reservationId",
    )
    @classmethod
    def validate_uuid(cls, value: UUID) -> UUID:

        if value.int == 0:
            raise ValueError("UUID cannot be zero.")

        return value

    @field_validator("expiresAt", "processedAt")
    @classmethod
    def validate_timestamp(
        cls,
        value: datetime,
    ) -> datetime:

        if value.utcoffset() is None:
            raise ValueError(
                "Timestamp must include timezone information."
            )

        return value

    @model_validator(mode="after")
    def validate_inventory_result(self) -> Self:

        expected_status = (
            EXPECTED_RESERVATION_STATUS[self.operation]
        )

        if self.reservationStatus != expected_status:
            raise ValueError(
                "Unexpected reservation status."
            )

        if self.reservedBefore > self.stockBefore:
            raise ValueError(
                "Invalid original reserved stock."
            )

        if self.reservedAfter > self.stockAfter:
            raise ValueError(
                "Reserved stock exceeds physical stock."
            )

        if self.availableQuantity != (
            self.stockAfter - self.reservedAfter
        ):
            raise ValueError(
                "Available stock calculation is inconsistent."
            )

        stock_delta = (
            self.stockAfter - self.stockBefore
        )

        reserved_delta = (
            self.reservedAfter - self.reservedBefore
        )

        if self.operation == "reserve":

            if stock_delta != 0:
                raise ValueError(
                    "Reservation changed physical stock."
                )

            if reserved_delta != self.quantity:
                raise ValueError(
                    "Incorrect reservation quantity."
                )

        elif self.operation == "consume":

            if stock_delta != -self.quantity:
                raise ValueError(
                    "Incorrect physical stock deduction."
                )

            if reserved_delta != -self.quantity:
                raise ValueError(
                    "Incorrect reserved stock deduction."
                )

        elif self.operation in ("release", "expire"):

            if stock_delta != 0:
                raise ValueError(
                    "Release changed physical stock."
                )

            if reserved_delta != -self.quantity:
                raise ValueError(
                    "Incorrect released quantity."
                )

        return self


# ==================================================
# COMPLETE BATCH RESULT
# ==================================================

class InventoryBatchResult(InventorySchema):

    success: Literal[True]

    operation: InventoryOperation

    checkoutId: UUID

    userId: UUID

    itemCount: StrictInt = Field(
        ge=1,
        le=MAX_BATCH_ITEMS,
    )

    totalQuantity: StrictInt = Field(
        ge=1,
        le=MAX_BATCH_ITEMS * MAX_INVENTORY_QUANTITY,
    )

    items: list[InventoryOperationResult] = Field(
        min_length=1,
        max_length=MAX_BATCH_ITEMS,
    )

    idempotencyKey: str = Field(
        min_length=1,
        max_length=MAX_BATCH_KEY_LENGTH,
    )

    correlationId: str = Field(
        min_length=1,
        max_length=MAX_CORRELATION_LENGTH,
    )

    processedAt: datetime

    replayed: StrictBool

    @field_validator("processedAt")
    @classmethod
    def validate_timestamp(
        cls,
        value: datetime,
    ) -> datetime:

        if value.utcoffset() is None:
            raise ValueError(
                "Timestamp must include timezone information."
            )

        return value

    @model_validator(mode="after")
    def validate_batch_result(self) -> Self:

        if self.itemCount != len(self.items):
            raise ValueError(
                "Batch item count is inconsistent."
            )

        total_quantity = sum(
            item.quantity
            for item in self.items
        )

        if self.totalQuantity != total_quantity:
            raise ValueError(
                "Batch total quantity is inconsistent."
            )

        product_ids = [
            item.productId
            for item in self.items
        ]

        if len(product_ids) != len(set(product_ids)):
            raise ValueError(
                "Duplicate products in batch result."
            )

        if product_ids != sorted(product_ids):
            raise ValueError(
                "Batch results are not deterministically ordered."
            )

        for item in self.items:

            if item.operation != self.operation:
                raise ValueError(
                    "Batch operation mismatch."
                )

            if item.checkoutId != self.checkoutId:
                raise ValueError(
                    "Batch checkout mismatch."
                )

            if item.userId != self.userId:
                raise ValueError(
                    "Batch customer mismatch."
                )

            if item.correlationId != self.correlationId:
                raise ValueError(
                    "Batch correlation mismatch."
                )

            if item.replayed:
                raise ValueError(
                    "Unexpected individual item replay."
                )

        return self

    def verify_request(
        self,
        request: InventoryBatchRequest,
    ) -> None:

        if self.operation != request.operation:
            raise ValueError(
                "Response operation mismatch."
            )

        if self.checkoutId != request.checkoutId:
            raise ValueError(
                "Response checkout mismatch."
            )

        if self.userId != request.userId:
            raise ValueError(
                "Response customer mismatch."
            )

        if self.idempotencyKey != request.idempotencyKey:
            raise ValueError(
                "Response idempotency key mismatch."
            )

        if (
            not self.replayed
            and self.correlationId != request.correlationId
        ):
            raise ValueError(
                "Response correlation mismatch."
            )

        requested_items = {
            item.productId: item.quantity
            for item in request.items
        }

        returned_items = {
            item.productId: item.quantity
            for item in self.items
        }

        if requested_items != returned_items:
            raise ValueError(
                "Response inventory items mismatch."
            )


# ==================================================
# LIVE INVENTORY SNAPSHOT
# ==================================================

class InventorySnapshot(InventorySchema):

    productId: str = Field(
        min_length=1,
        max_length=128,
    )

    stockQuantity: StrictInt = Field(ge=0)

    reservedQuantity: StrictInt = Field(ge=0)

    availableQuantity: StrictInt = Field(ge=0)

    lowStockThreshold: StrictInt = Field(ge=0)

    version: StrictInt = Field(ge=1)

    lastReconciledAt: datetime | None = None

    updatedAt: datetime

    @model_validator(mode="after")
    def validate_snapshot(self) -> Self:

        if self.reservedQuantity > self.stockQuantity:
            raise ValueError(
                "Reserved stock exceeds physical stock."
            )

        if self.availableQuantity != (
            self.stockQuantity - self.reservedQuantity
        ):
            raise ValueError(
                "Inventory snapshot is inconsistent."
            )

        return self


# ==================================================
# EXPORTS
# ==================================================

__all__ = [
    "InventoryOperation",
    "ReservationStatus",
    "InventoryBatchItem",
    "InventoryBatchRequest",
    "InventoryOperationResult",
    "InventoryBatchResult",
    "InventorySnapshot",
    "MAX_BATCH_ITEMS",
    "MAX_INVENTORY_QUANTITY",
    "MAX_BATCH_KEY_LENGTH",
    "MAX_CORRELATION_LENGTH",
    "MAX_REASON_LENGTH",
]