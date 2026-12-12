from __future__ import annotations

import asyncio
from typing import Any
from uuid import UUID

from app.db.client import get_database

from app.schemas.catalog import Product

from app.schemas.checkout import (
    CheckoutCartSummary,
    CheckoutExecutionResponse,
    CheckoutShippingAddress,
    minor_to_money,
)

from app.repositories.checkout_repository import (
    CheckoutRepository,
    get_checkout_repository,
)


# ==================================================
# AUTOHEAL AI 3.0
# CUSTOMER-SAFE CHECKOUT RESPONSE SERVICE
# ==================================================


class CheckoutResponseError(RuntimeError):
    pass


STATUS_MESSAGES = {
    "processing": (
        "Your checkout is being processed. "
        "Please do not submit another payment."
    ),
    "completed": (
        "Your order has been placed successfully."
    ),
    "recovering": (
        "Your checkout requires recovery. "
        "Please do not pay again."
    ),
    "failed": (
        "Your checkout could not be completed. "
        "Please review the transaction status."
    ),
    "reconciliation_required": (
        "We are verifying your transaction. "
        "Please do not submit another payment."
    ),
}


class CheckoutResponseService:

    def __init__(
        self,
        repository: CheckoutRepository | None = None,
        database: Any | None = None,
    ) -> None:

        self.repository = (
            repository
            if repository is not None
            else get_checkout_repository()
        )

        self._database = database

    @property
    def database(self) -> Any:

        if self._database is not None:
            return self._database

        return get_database()

    # ==============================================
    # 1. OWNERSHIP VALIDATION
    # ==============================================

    @staticmethod
    def verify_owner(
        record: dict[str, Any],
        user_id: UUID,
    ) -> None:

        if record.get("user_id") != str(user_id):

            raise CheckoutResponseError(
                "Record ownership mismatch."
            )

    # ==============================================
    # 2. ORDER SUMMARY
    # ==============================================

    @staticmethod
    def serialize_summary(
        order: dict[str, Any],
    ) -> CheckoutCartSummary:

        return CheckoutCartSummary(
            subtotal=minor_to_money(
                order["subtotal_minor"]
            ),
            discount=minor_to_money(
                order["discount_minor"]
            ),
            couponDiscount=minor_to_money(
                order["coupon_discount_minor"]
            ),
            shippingFee=minor_to_money(
                order["shipping_fee_minor"]
            ),
            tax=minor_to_money(
                order["tax_minor"]
            ),
            total=minor_to_money(
                order["total_minor"]
            ),
            currency=order["currency"],
            itemCount=order["item_count"],
            totalQuantity=order["total_quantity"],
        )

    # ==============================================
    # 3. LOAD ORDER ITEMS
    # ==============================================

    async def load_order_items(
        self,
        order_id: UUID,
        user_id: UUID,
    ) -> list[dict[str, Any]]:

        records = await self.database.select(
            table="order_items",
            columns=(
                "id,order_id,user_id,product_id,"
                "variant_id,variant_name,quantity,"
                "unit_price_minor,total_price_minor,"
                "product_snapshot,created_at"
            ),
            filters={
                "order_id": f"eq.{order_id}",
                "user_id": f"eq.{user_id}",
            },
            order="created_at.asc,id.asc",
            limit=51,
        )

        if not isinstance(records, list):

            raise CheckoutResponseError(
                "Invalid order item collection."
            )

        if not 1 <= len(records) <= 50:

            raise CheckoutResponseError(
                "Invalid order item count."
            )

        return records

    # ==============================================
    # 4. SERIALIZE ORDER ITEMS
    # ==============================================

    def serialize_items(
        self,
        records: list[dict[str, Any]],
        order_id: UUID,
        user_id: UUID,
    ) -> list[dict[str, Any]]:

        items = []
        seen_products = set()

        for record in records:

            self.verify_owner(record, user_id)

            if record.get("order_id") != str(order_id):

                raise CheckoutResponseError(
                    "Order item identity mismatch."
                )

            product_id = record["product_id"]

            if product_id in seen_products:

                raise CheckoutResponseError(
                    "Duplicate order product."
                )

            seen_products.add(product_id)

            product = Product.model_validate(
                record["product_snapshot"]
            )

            if product.id != product_id:

                raise CheckoutResponseError(
                    "Product snapshot identity mismatch."
                )

            quantity = record["quantity"]
            unit_price = record["unit_price_minor"]
            total_price = record["total_price_minor"]

            if (
                type(quantity) is not int
                or not 1 <= quantity <= 10
                or type(unit_price) is not int
                or type(total_price) is not int
                or unit_price < 0
                or total_price != unit_price * quantity
            ):

                raise CheckoutResponseError(
                    "Order item accounting mismatch."
                )

            items.append({
                "id": str(UUID(record["id"])),
                "productId": product_id,
                "product": product.model_dump(
                    mode="json"
                ),
                "variantId": record["variant_id"],
                "variantName": record["variant_name"],
                "quantity": quantity,
                "unitPrice": minor_to_money(
                    unit_price
                ),
                "totalPrice": minor_to_money(
                    total_price
                ),
            })

        return items

    # ==============================================
    # 5. LOAD ORDER TIMELINE
    # ==============================================

    async def load_order_timeline(
        self,
        order_id: UUID,
        user_id: UUID,
    ) -> list[dict[str, Any]]:

        records = await self.database.select(
            table="order_timeline_events",
            columns=(
                "id,order_id,user_id,status,"
                "event_type,title,description,created_at"
            ),
            filters={
                "order_id": f"eq.{order_id}",
                "user_id": f"eq.{user_id}",
            },
            order="created_at.asc,id.asc",
            limit=250,
        )

        if not isinstance(records, list):

            raise CheckoutResponseError(
                "Invalid order timeline."
            )

        return records

    # ==============================================
    # 6. SERIALIZE CUSTOMER TIMELINE
    # ==============================================

    def serialize_timeline(
        self,
        records: list[dict[str, Any]],
        order_id: UUID,
        user_id: UUID,
    ) -> list[dict[str, Any]]:

        timeline = []

        public_events = {
            "order_confirmed": (
                "Order confirmed",
                "Your order has been confirmed.",
            ),
            "recovery_order_created": (
                "Order recovered",
                "Your interrupted order was restored.",
            ),
        }

        for record in records:

            self.verify_owner(record, user_id)

            if record.get("order_id") != str(order_id):

                raise CheckoutResponseError(
                    "Timeline ownership mismatch."
                )

            event_type = record["event_type"]

            if event_type not in public_events:
                continue

            title, description = public_events[event_type]

            timeline.append({
                "id": record["id"],
                "status": record["status"],
                "title": title,
                "description": description,
                "timestamp": record["created_at"],
            })

        return timeline

    # ==============================================
    # 7. SERIALIZE PAYMENT
    # ==============================================

    def serialize_payment(
        self,
        payment: dict[str, Any],
        order: dict[str, Any],
        user_id: UUID,
    ) -> dict[str, Any]:

        self.verify_owner(payment, user_id)

        if (
            payment.get("order_id") != order["id"]
            or payment.get("checkout_id")
            != order["checkout_id"]
            or payment.get("amount_minor")
            != order["total_minor"]
            or payment.get("currency") != order["currency"]
            or payment.get("is_simulated") is not True
            or payment.get("provider") != "autoheal_simulator"
        ):

            raise CheckoutResponseError(
                "Payment evidence mismatch."
            )

        return {
            "id": payment["id"],
            "orderId": order["id"],
            "method": payment["method"],
            "status": payment["status"],
            "amount": minor_to_money(
                payment["amount_minor"]
            ),
            "currency": payment["currency"],
            "transactionId": payment.get(
                "provider_transaction_id"
            ),
            "failureReason": (
                "Payment could not be completed."
                if payment["status"] == "failed"
                else None
            ),
            "createdAt": payment["created_at"],
            "updatedAt": payment["updated_at"],
            "paidAt": payment.get("paid_at"),
        }

    # ==============================================
    # 8. BUILD COMPLETE CUSTOMER ORDER
    # ==============================================

    async def serialize_order(
        self,
        order: dict[str, Any],
        payment: dict[str, Any],
        user_id: UUID,
    ) -> dict[str, Any]:

        self.verify_owner(order, user_id)

        order_id = UUID(order["id"])

        summary = self.serialize_summary(order)

        # AUTOHEAL_ORDER_PARALLEL_READ_V1
        item_records, timeline_records = await asyncio.gather(
            self.load_order_items(
                order_id,
                user_id,
            ),
            self.load_order_timeline(
                order_id,
                user_id,
            ),
        )

        # AUTOHEAL_ORDER_SNAPSHOT_V2
        from pydantic import ValidationError

        from app.services.catalog.catalog_service import (
            get_catalog_service,
        )

        catalog = get_catalog_service()

        enriched_records = []
        catalog_cache = {}

        required_snapshot_fields = {
            "id",
            "sku",
            "slug",
            "name",
            "brand",
            "price",
            "currency",
            "originalPrice",
        }

        for record in item_records:

            self.verify_owner(record, user_id)

            if record.get("order_id") != str(order_id):
                raise CheckoutResponseError(
                    "Order item identity mismatch."
                )

            snapshot = record.get("product_snapshot")

            if not isinstance(snapshot, dict):
                raise CheckoutResponseError(
                    "Invalid historical product snapshot."
                )

            if not required_snapshot_fields.issubset(
                snapshot
            ):
                raise CheckoutResponseError(
                    "Historical product information "
                    "is incomplete."
                )

            product_id = record["product_id"]

            if snapshot.get("id") != product_id:
                raise CheckoutResponseError(
                    "Product snapshot identity mismatch."
                )

            if snapshot.get("currency") != order["currency"]:
                raise CheckoutResponseError(
                    "Product snapshot currency mismatch."
                )

            try:
                Product.model_validate(snapshot)

                enriched_records.append(record)
                continue

            except ValidationError as error:

                issues = error.errors()

                if not all(
                    issue["type"] == "missing"
                    and len(issue["loc"]) == 1
                    for issue in issues
                ):
                    raise CheckoutResponseError(
                        "Historical product validation failed."
                    ) from None

            if product_id not in catalog_cache:

                live_product = await catalog.get_product_by_id(
                    product_id
                )

                if live_product is None:
                    raise CheckoutResponseError(
                        "Historical product catalog "
                        "information is unavailable."
                    )

                if live_product.id != product_id:
                    raise CheckoutResponseError(
                        "Catalog product identity mismatch."
                    )

                catalog_cache[product_id] = (
                    live_product.model_dump(mode="json")
                )

            # Current catalog data supplies missing fields.
            # Historical values always take precedence.

            merged_snapshot = {
                **catalog_cache[product_id],
                **snapshot,
            }

            try:
                validated_product = Product.model_validate(
                    merged_snapshot
                )

            except ValidationError:
                raise CheckoutResponseError(
                    "Enriched product validation failed."
                ) from None

            # Copy the record in memory.
            # Never modify the stored historical snapshot.

            enriched_record = dict(record)

            enriched_record["product_snapshot"] = (
                validated_product.model_dump(mode="json")
            )

            enriched_records.append(enriched_record)

        items = self.serialize_items(
            enriched_records,
            order_id,
            user_id,
        )

        if len(items) != summary.itemCount:

            raise CheckoutResponseError(
                "Order item count mismatch."
            )

        if sum(
            item["quantity"] for item in items
        ) != summary.totalQuantity:

            raise CheckoutResponseError(
                "Order quantity mismatch."
            )

        if sum(
            item["total_price_minor"]
            for item in item_records
        ) != order["subtotal_minor"]:

            raise CheckoutResponseError(
                "Order subtotal mismatch."
            )

        timeline = self.serialize_timeline(
            timeline_records,
            order_id,
            user_id,
        )

        if not timeline:

            raise CheckoutResponseError(
                "Customer order timeline is missing."
            )

        address = CheckoutShippingAddress.model_validate(
            order["shipping_address"]
        )

        if (
            address.userId is not None
            and address.userId != user_id
        ):

            raise CheckoutResponseError(
                "Shipping address ownership mismatch."
            )

        return {
            "id": order["id"],
            "orderNumber": order["order_number"],
            "userId": str(user_id),
            "cartId": order["cart_id"],
            "items": items,
            "summary": summary.model_dump(
                mode="json"
            ),
            "status": order["status"],
            "payment": self.serialize_payment(
                payment,
                order,
                user_id,
            ),
            "shippingAddress": address.model_dump(
                mode="json"
            ),
            "trackingNumber": order.get(
                "tracking_number"
            ),
            "trackingUrl": order.get(
                "tracking_url"
            ),
            "estimatedDelivery": order.get(
                "estimated_delivery"
            ),
            "timeline": timeline,
            "recoveryId": order.get("recovery_id"),
            "recoveryCount": order["recovery_count"],
            "customerNote": order.get("customer_note"),
            "cancellationReason": order.get(
                "cancellation_reason"
            ),
            "createdAt": order["created_at"],
            "updatedAt": order["updated_at"],
            "deliveredAt": order.get("delivered_at"),
        }

    # ==============================================
    # 9. VERIFY COMPLETED CHECKOUT
    # ==============================================

    async def load_completed_order(
        self,
        checkout: dict[str, Any],
        user_id: UUID,
    ) -> dict[str, Any]:

        checkout_id = UUID(checkout["id"])

        order = await self.repository.get_checkout_order(
            checkout_id,
            user_id,
        )

        payment = (
            await self.repository.get_checkout_payment(
                checkout_id,
                user_id,
            )
        )

        if order is None or payment is None:

            raise CheckoutResponseError(
                "Completed transaction evidence is missing."
            )

        if (
            checkout.get("workflow_stage") != "completed"
            or checkout.get("inventory_status") != "consumed"
            or checkout.get("order_id") != order["id"]
            or checkout.get("payment_id") != payment["id"]
            or checkout.get("expected_total_minor")
            != order["total_minor"]
            or checkout.get("authoritative_total_minor")
            != order["total_minor"]
            or checkout.get("payment_method")
            != payment["method"]
            or checkout.get("recovery_id")
            != order.get("recovery_id")
        ):

            raise CheckoutResponseError(
                "Completed checkout evidence mismatch."
            )

        if payment["method"] == "cash_on_delivery":

            if payment["status"] not in ("pending", "paid"):

                raise CheckoutResponseError(
                    "Invalid COD payment checkpoint."
                )

        elif payment["status"] != "paid":

            raise CheckoutResponseError(
                "Prepaid payment has not been verified."
            )

        return await self.serialize_order(
            order,
            payment,
            user_id,
        )

    # ==============================================
    # 10. BUILD PUBLIC CHECKOUT RESPONSE
    # ==============================================

    async def build_response(
        self,
        checkout: dict[str, Any],
        user_id: UUID,
    ) -> CheckoutExecutionResponse:

        self.verify_owner(checkout, user_id)

        status = checkout["status"]

        if status not in STATUS_MESSAGES:

            raise CheckoutResponseError(
                "Unknown checkout status."
            )

        order = None

        if status == "completed":

            order = await self.load_completed_order(
                checkout,
                user_id,
            )

        return CheckoutExecutionResponse(
            success=status == "completed",
            status=status,
            message=STATUS_MESSAGES[status],
            idempotencyKey=checkout["idempotency_key"],
            correlationId=checkout["correlation_id"],
            order=order,
            recoveryId=checkout.get("recovery_id"),
            incident=None,
            passport=None,
            customerActionRequired=checkout[
                "customer_action_required"
            ],
            updatedAt=checkout["updated_at"],
        )


# ==================================================
# 11. SHARED SERVICE INSTANCE
# ==================================================


checkout_response_service = CheckoutResponseService()


def get_checkout_response_service(
) -> CheckoutResponseService:

    return checkout_response_service