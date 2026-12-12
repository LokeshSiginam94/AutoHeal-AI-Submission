
from __future__ import annotations

import asyncio
import logging
import re
from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from app.db.client import get_database
from app.security.authorization import CustomerUser

from app.services.checkout.response_service import (
    CheckoutResponseError,
    get_checkout_response_service,
)


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/orders",
    tags=["Customer Orders"],
)

ORDER_STATUSES = {
    "pending",
    "confirmed",
    "processing",
    "packed",
    "shipped",
    "out_for_delivery",
    "delivered",
    "cancelled",
    "failed",
    "recovering",
    "refunded",
}


def response(data: Any) -> JSONResponse:

    return JSONResponse(
        status_code=200,
        content=jsonable_encoder({
            "success": True,
            "message": "Order information retrieved.",
            "data": data,
        }),
        headers={
            "Cache-Control": "no-store",
            "Pragma": "no-cache",
        },
    )


def not_found() -> HTTPException:

    return HTTPException(
        status_code=404,
        detail="Order not found.",
        headers={"Cache-Control": "no-store"},
    )


async def load_order_record(
    user_id: UUID,
    reference: str,
    by_number: bool = False,
) -> dict[str, Any]:

    database = get_database()

    field = (
        "order_number"
        if by_number
        else "id"
    )

    records = await database.select(
        table="orders",
        columns="*",
        filters={
            "user_id": f"eq.{user_id}",
            field: f"eq.{reference}",
        },
        limit=2,
    )

    if not records:
        raise not_found()

    if len(records) != 1:
        raise HTTPException(
            status_code=409,
            detail="Order identity conflict.",
        )

    record = records[0]

    if record.get("user_id") != str(user_id):
        raise not_found()

    if record.get(field) != reference:
        raise not_found()

    return record


async def serialize_customer_order(
    record: dict[str, Any],
    user_id: UUID,
) -> dict[str, Any]:

    database = get_database()

    payments = await database.select(
        table="payment_transactions",
        columns="*",
        filters={
            "user_id": f"eq.{user_id}",
            "checkout_id": (
                f"eq.{record['checkout_id']}"
            ),
            "order_id": f"eq.{record['id']}",
        },
        limit=2,
    )

    if len(payments) != 1:
        raise HTTPException(
            status_code=409,
            detail="Order payment evidence is incomplete.",
        )

    service = get_checkout_response_service()

    try:
        return await service.serialize_order(
            record,
            payments[0],
            user_id,
        )

    except (CheckoutResponseError, ValueError) as error:
        # Log only the exception category.
        # Do not expose customer records or payment data.
        logger.warning(
            "Customer order serialization rejected: %s",
            type(error).__name__,
        )

        raise HTTPException(
            status_code=409,
            detail=(
                "Order information requires verification. "
                "Please do not submit another payment."
            ),
        ) from None


async def get_customer_order(
    order_id: UUID,
    user_id: UUID,
) -> dict[str, Any]:

    record = await load_order_record(
        user_id,
        str(order_id),
    )

    return await serialize_customer_order(
        record,
        user_id,
    )


# ================================================
# 1. CUSTOMER ORDER HISTORY
# ================================================


@router.get("")
async def list_orders(
    customer: CustomerUser,
    page: int = Query(1, ge=1, le=10000),
    limit: int = Query(10, ge=1, le=100),
    status: str | None = Query(None),
    search: str | None = Query(
        None,
        max_length=100,
    ),
):

    user_id = UUID(str(customer.id))

    filters = {
        "user_id": f"eq.{user_id}",
    }

    if status is not None:

        if status not in ORDER_STATUSES:
            raise HTTPException(
                status_code=422,
                detail="Unsupported order status.",
            )

        filters["status"] = f"eq.{status}"

    if search and search.strip():

        normalized = search.strip()

        if not re.fullmatch(
            r"[A-Za-z0-9_-]{1,100}",
            normalized,
        ):
            raise HTTPException(
                status_code=422,
                detail=(
                    "Search using your order number."
                ),
            )

        filters["order_number"] = (
            f"ilike.*{normalized}*"
        )

    database = get_database()

    # AUTOHEAL_FINAL_ORDER_PERFORMANCE
    offset = (page - 1) * limit

    total, records = await asyncio.gather(
        database.count(
            table="orders",
            filters=filters,
        ),
        database.select(
            table="orders",
            columns="*",
            filters=filters,
            order="created_at.desc,id.desc",
            limit=limit,
            offset=offset,
        ),
    )

    # AUTOHEAL_ORDER_HISTORY_CONCURRENCY_V1
    # Process small groups to avoid excessive database load.
    # Preserve the original order and strict verification.
    orders = []
    concurrency = 4

    for start in range(0, len(records), concurrency):
        batch = records[start:start + concurrency]

        results = await asyncio.gather(
            *(
                serialize_customer_order(
                    record,
                    user_id,
                )
                for record in batch
            ),
            return_exceptions=True,
        )

        for result in results:
            if isinstance(result, BaseException):
                raise result

        orders.extend(results)

    total_pages = (
        (total + limit - 1) // limit
    )

    return response({
        "orders": orders,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages,
        "hasNextPage": page < total_pages,
    })


# ================================================
# 2. ORDER BY NUMBER
# ================================================


@router.get("/number/{order_number}")
@router.get("/by-number/{order_number}")
async def order_by_number(
    order_number: str,
    customer: CustomerUser,
):

    if not re.fullmatch(
        r"[A-Za-z0-9_-]{1,100}",
        order_number,
    ):
        raise not_found()

    user_id = UUID(str(customer.id))

    record = await load_order_record(
        user_id,
        order_number,
        by_number=True,
    )

    order = await serialize_customer_order(
        record,
        user_id,
    )

    return response(order)


# ================================================
# 3. ORDER DETAILS
# ================================================


@router.get("/{order_id}")
async def order_details(
    order_id: UUID,
    customer: CustomerUser,
):

    order = await get_customer_order(
        order_id,
        UUID(str(customer.id)),
    )

    return response(order)


# ================================================
# 4. LIVE ORDER STATUS
# ================================================


@router.get("/{order_id}/status")
async def order_status(
    order_id: UUID,
    customer: CustomerUser,
):

    order = await get_customer_order(
        order_id,
        UUID(str(customer.id)),
    )

    return response({
        "orderId": order["id"],
        "status": order["status"],
        "paymentStatus": (
            order["payment"]["status"]
        ),
        "recoveryId": order["recoveryId"],
        "updatedAt": order["updatedAt"],
    })


# ================================================
# 5. ORDER TIMELINE
# ================================================


@router.get("/{order_id}/timeline")
async def order_timeline(
    order_id: UUID,
    customer: CustomerUser,
):

    order = await get_customer_order(
        order_id,
        UUID(str(customer.id)),
    )

    return response(order["timeline"])


# ================================================
# 6. DELIVERY TRACKING
# ================================================


@router.get("/{order_id}/tracking")
async def order_tracking(
    order_id: UUID,
    customer: CustomerUser,
):

    order = await get_customer_order(
        order_id,
        UUID(str(customer.id)),
    )

    return response({
        "orderId": order["id"],
        "orderNumber": order["orderNumber"],
        "status": order["status"],
        "trackingNumber": order["trackingNumber"],
        "trackingUrl": order["trackingUrl"],
        "estimatedDelivery": (
            order["estimatedDelivery"]
        ),
        "deliveredAt": order["deliveredAt"],
        "timeline": order["timeline"],
        "updatedAt": order["updatedAt"],
    })


# ================================================
# 7. PAYMENT INFORMATION
# ================================================


@router.get("/{order_id}/payment")
async def order_payment(
    order_id: UUID,
    customer: CustomerUser,
):

    order = await get_customer_order(
        order_id,
        UUID(str(customer.id)),
    )

    return response(order["payment"])


# ================================================
# 8. ORDER RECOVERY INFORMATION
# ================================================


@router.get("/{order_id}/recovery")
async def order_recovery(
    order_id: UUID,
    customer: CustomerUser,
):

    user_id = UUID(str(customer.id))

    order = await get_customer_order(
        order_id,
        user_id,
    )

    recovery_id = order["recoveryId"]

    if not recovery_id:
        return response(None)

    database = get_database()

    records = await database.select(
        table="recovery_incidents",
        columns=(
            "id,user_id,order_id,status,"
            "verification_status,"
            "customer_action_required,"
            "is_simulated,real_money_moved,"
            "updated_at"
        ),
        filters={
            "id": f"eq.{recovery_id}",
            "user_id": f"eq.{user_id}",
            "order_id": f"eq.{order_id}",
        },
        limit=2,
    )

    if len(records) != 1:
        raise HTTPException(
            status_code=409,
            detail="Recovery evidence is incomplete.",
        )

    incident = records[0]

    if (
        incident["is_simulated"] is not True
        or incident["real_money_moved"] is not False
    ):
        raise HTTPException(
            status_code=409,
            detail="Recovery safety validation failed.",
        )

    resolved = (
        incident["status"] == "resolved"
        and incident["verification_status"] == "passed"
    )

    return response({
        "orderId": order["id"],
        "recoveryId": recovery_id,
        "previousStatus": "recovering",
        "currentStatus": order["status"],
        "paymentStatus": order["payment"]["status"],
        "customerActionRequired": (
            incident["customer_action_required"]
        ),
        "message": (
            "Your recovered order has been verified."
            if resolved
            else "Your order recovery requires verification."
        ),
        "updatedAt": incident["updated_at"],
    })
