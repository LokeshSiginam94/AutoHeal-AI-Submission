from __future__ import annotations

import logging

from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    HTTPException,
    Path,
    Request,
)

from fastapi.responses import JSONResponse

from app.schemas.checkout import (
    CheckoutPayload,
    CheckoutExecutionRequest,
    CheckoutReconciliationRequest,
    CheckoutExecutionResponse,
)

from app.services.checkout.pricing_service import (
    CheckoutQuoteRejectedError,
    get_checkout_pricing_service,
)

from app.services.checkout.checkout_service import (
    CheckoutNotFoundError,
    CheckoutIdentityConflictError,
    CheckoutOutcomeUnknownError,
    get_checkout_service,
)

from app.services.checkout.response_service import (
    get_checkout_response_service,
)

from app.security.authorization import CustomerUser

from app.core.responses import success_response


# ==================================================
# AUTOHEAL AI 3.0
# CUSTOMER CHECKOUT API
# ==================================================


logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/checkout",
    tags=["Checkout"],
)


TransactionKey = Annotated[
    str,
    Path(
        min_length=1,
        max_length=200,
        pattern=r"^[A-Za-z0-9_-]+$",
    ),
]


# ==================================================
# 1. RESPONSE PROTECTION
# ==================================================


def protect_response(
    response: JSONResponse,
) -> JSONResponse:

    response.headers["Cache-Control"] = (
        "no-store, private"
    )

    response.headers["Pragma"] = "no-cache"

    return response


def public_response(
    request: Request,
    data,
    message: str,
    status_code: int = 200,
) -> JSONResponse:

    if hasattr(data, "model_dump"):

        data = data.model_dump(
            mode="json"
        )

    response = success_response(
        data=data,
        message=message,
        status_code=status_code,
        request=request,
    )

    return protect_response(response)


def unavailable_error() -> HTTPException:

    return HTTPException(
        status_code=503,
        detail=(
            "Checkout verification is temporarily "
            "unavailable. Please try checking "
            "your transaction status again."
        ),
        headers={
            "Cache-Control": "no-store",
        },
    )


def not_found_error() -> HTTPException:

    return HTTPException(
        status_code=404,
        detail="Checkout transaction was not found.",
        headers={
            "Cache-Control": "no-store",
        },
    )


def conflict_error() -> HTTPException:

    return HTTPException(
        status_code=409,
        detail=(
            "Checkout transaction identity conflict. "
            "Verify the existing transaction."
        ),
        headers={
            "Cache-Control": "no-store",
        },
    )


# ==================================================
# 2. UNKNOWN TRANSACTION OUTCOME
# ==================================================


def unknown_outcome(
    idempotency_key: str,
    correlation_id: str,
) -> CheckoutExecutionResponse:

    return CheckoutExecutionResponse(
        success=False,
        status="reconciliation_required",
        message=(
            "Your transaction outcome could not "
            "be verified. Please do not pay again. "
            "Check your transaction status."
        ),
        idempotencyKey=idempotency_key,
        correlationId=correlation_id,
        order=None,
        recoveryId=None,
        incident=None,
        passport=None,
        customerActionRequired=False,
        updatedAt=datetime.now(timezone.utc),
    )


# ==================================================
# 3. AUTHENTICATED CUSTOMER IDENTITY
# ==================================================


def customer_id(
    customer: CustomerUser,
) -> UUID:

    return UUID(str(customer.id))


# ==================================================
# 4. VALIDATE CHECKOUT
# ==================================================


@router.post("/validate")
async def validate_checkout(
    payload: CheckoutPayload,
    request: Request,
    customer: CustomerUser,
):

    user_id = customer_id(customer)

    service = get_checkout_pricing_service()

    try:

        result = await service.validate_checkout(
            payload,
            user_id,
        )

    except Exception:

        logger.warning(
            "Checkout validation unavailable."
        )

        raise unavailable_error()

    return public_response(
        request=request,
        data=result,
        message=result.message,
    )


# ==================================================
# 5. GENERATE CHECKOUT QUOTE
# ==================================================


@router.post("/quote")
async def create_checkout_quote(
    payload: CheckoutPayload,
    request: Request,
    customer: CustomerUser,
):

    user_id = customer_id(customer)

    service = get_checkout_pricing_service()

    try:

        result = await service.create_quote(
            payload,
            user_id,
        )

    except CheckoutQuoteRejectedError as exc:

        raise HTTPException(
            status_code=409,
            detail=exc.validation.message,
            headers={
                "Cache-Control": "no-store",
            },
        )

    except Exception:

        logger.warning(
            "Checkout quote unavailable."
        )

        raise unavailable_error()

    return public_response(
        request=request,
        data=result,
        message="Checkout quote generated.",
    )


# ==================================================
# 6. EXECUTE CHECKOUT
# ==================================================


@router.post("/execute")
async def execute_checkout(
    payload: CheckoutExecutionRequest,
    request: Request,
    customer: CustomerUser,
):

    # AUTOHEAL_DEMO_EXECUTION_GUARD
    from app.core.config import get_settings as checkout_settings
    from fastapi import HTTPException as CheckoutHTTPException

    _settings = checkout_settings()

    if not _settings.enable_demo_mode or _settings.enable_real_payments:
        raise CheckoutHTTPException(
            status_code=503,
            detail="Simulated checkout is unavailable.",
        )

    user_id = customer_id(customer)

    service = get_checkout_service()

    serializer = get_checkout_response_service()

    try:

        record = await service.execute_checkout(
            payload,
            user_id,
        )

        result = await serializer.build_response(
            record,
            user_id,
        )

    except CheckoutQuoteRejectedError:

        # A pricing rejection must not be interpreted
        # as evidence of a successful payment.

        raise HTTPException(
            status_code=409,
            detail=(
                "Checkout details require review. "
                "Verify the transaction before retrying."
            ),
            headers={
                "Cache-Control": "no-store",
            },
        )

    except CheckoutIdentityConflictError:

        raise conflict_error()

    except CheckoutOutcomeUnknownError:

        result = unknown_outcome(
            payload.idempotencyKey,
            payload.correlationId,
        )

    except Exception:

        # Never expose internal database errors.
        # Never automatically repeat a payment.

        logger.warning(
            "Checkout execution outcome unverified."
        )

        result = unknown_outcome(
            payload.idempotencyKey,
            payload.correlationId,
        )

    status_code = (
        200
        if result.status in ("completed", "failed")
        else 202
    )

    return public_response(
        request=request,
        data=result,
        message=result.message,
        status_code=status_code,
    )


# ==================================================
# 7. GET CHECKOUT TRANSACTION STATUS
# ==================================================


@router.get("/transactions/{idempotency_key}")
async def get_checkout_status(
    idempotency_key: TransactionKey,
    request: Request,
    customer: CustomerUser,
):

    user_id = customer_id(customer)

    service = get_checkout_service()

    serializer = get_checkout_response_service()

    try:

        record = await service.get_checkout_status(
            idempotency_key,
            user_id,
        )

        result = await serializer.build_response(
            record,
            user_id,
        )

    except CheckoutNotFoundError:

        raise not_found_error()

    except Exception:

        logger.warning(
            "Checkout status verification unavailable."
        )

        raise unavailable_error()

    return public_response(
        request=request,
        data=result,
        message=result.message,
    )


# ==================================================
# 8. RECONCILE CHECKOUT TRANSACTION
# ==================================================


@router.post(
    "/transactions/{idempotency_key}/reconcile"
)
async def reconcile_checkout(
    idempotency_key: TransactionKey,
    payload: CheckoutReconciliationRequest,
    request: Request,
    customer: CustomerUser,
):

    user_id = customer_id(customer)

    if idempotency_key != payload.idempotencyKey:

        raise conflict_error()

    service = get_checkout_service()

    serializer = get_checkout_response_service()

    try:

        record = await service.reconcile_checkout(
            payload,
            user_id,
        )

        result = await serializer.build_response(
            record,
            user_id,
        )

    except CheckoutNotFoundError:

        raise not_found_error()

    except CheckoutIdentityConflictError:

        raise conflict_error()

    except Exception:

        logger.warning(
            "Checkout reconciliation unavailable."
        )

        result = unknown_outcome(
            payload.idempotencyKey,
            payload.correlationId,
        )

    return public_response(
        request=request,
        data=result,
        message=result.message,
    )