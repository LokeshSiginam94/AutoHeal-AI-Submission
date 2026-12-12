from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.core.logging import get_logger
from app.core.responses import error_response


# ============================================
# AUTOHEAL AI
# Central Exception Handling Framework
# ============================================

# ============================================
# BASE APPLICATION EXCEPTION
# ============================================

class AppException(Exception):

    def __init__(
        self,
        message: str,
        code: str = "APPLICATION_ERROR",
        status_code: int = 400,
        details: dict[str, Any] | None = None,
        recoverable: bool = False,
        recovery_id: str | None = None,
        retry_after: int | None = None,
    ) -> None:

        if not 400 <= status_code <= 599:
            raise ValueError(
                "Invalid exception status code."
            )

        if retry_after is not None and retry_after < 0:
            raise ValueError(
                "Retry delay cannot be negative."
            )

        super().__init__(message)

        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details
        self.recoverable = recoverable
        self.recovery_id = recovery_id
        self.retry_after = retry_after


# ============================================
# CLIENT EXCEPTIONS
# ============================================

class BadRequestException(AppException):

    def __init__(
        self,
        message: str = "Invalid request.",
        code: str = "BAD_REQUEST",
        details: dict[str, Any] | None = None,
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=400,
            details=details,
        )


class AuthenticationException(AppException):

    def __init__(
        self,
        message: str = "Authentication is required.",
        code: str = "UNAUTHORIZED",
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=401,
        )


class AuthorizationException(AppException):

    def __init__(
        self,
        message: str = (
            "You do not have permission "
            "to perform this action."
        ),
        code: str = "FORBIDDEN",
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=403,
        )


class NotFoundException(AppException):

    def __init__(
        self,
        message: str = "Resource not found.",
        code: str = "RESOURCE_NOT_FOUND",
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=404,
        )


class ConflictException(AppException):

    def __init__(
        self,
        message: str = (
            "The request conflicts with "
            "the current resource state."
        ),
        code: str = "RESOURCE_CONFLICT",
        details: dict[str, Any] | None = None,
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=409,
            details=details,
        )


class ValidationException(AppException):

    def __init__(
        self,
        message: str = "Request validation failed.",
        code: str = "VALIDATION_ERROR",
        details: dict[str, Any] | None = None,
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=422,
            details=details,
        )


class RateLimitException(AppException):

    def __init__(
        self,
        message: str = (
            "Too many requests. Please try again later."
        ),
        retry_after: int = 60,
    ) -> None:

        super().__init__(
            message=message,
            code="RATE_LIMIT_EXCEEDED",
            status_code=429,
            retry_after=retry_after,
        )


# ============================================
# SERVER EXCEPTIONS
# ============================================

class InternalServerException(AppException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "An unexpected error occurred. "
                "Please try again later."
            ),
            code="INTERNAL_SERVER_ERROR",
            status_code=500,
        )


class DatabaseException(AppException):

    def __init__(
        self,
        retry_after: int | None = None,
    ) -> None:

        super().__init__(
            message=(
                "The database is temporarily unavailable."
            ),
            code="DATABASE_UNAVAILABLE",
            status_code=503,
            retry_after=retry_after,
        )


class ExternalServiceException(AppException):

    def __init__(
        self,
        message: str = (
            "A required service is temporarily unavailable."
        ),
        code: str = "EXTERNAL_SERVICE_UNAVAILABLE",
        retry_after: int | None = None,
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=503,
            retry_after=retry_after,
        )


class ServiceTimeoutException(AppException):

    def __init__(
        self,
        message: str = (
            "The service took too long to respond."
        ),
        code: str = "SERVICE_TIMEOUT",
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=504,
        )


# ============================================
# PRODUCT AND INVENTORY EXCEPTIONS
# ============================================

class ProductNotFoundException(NotFoundException):

    def __init__(self) -> None:

        super().__init__(
            message="The requested product was not found.",
            code="PRODUCT_NOT_FOUND",
        )


class ProductUnavailableException(ConflictException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "This product is currently unavailable."
            ),
            code="PRODUCT_UNAVAILABLE",
        )


class InsufficientStockException(ConflictException):

    def __init__(
        self,
        product_id: str,
        requested_quantity: int,
        available_quantity: int,
    ) -> None:

        super().__init__(
            message=(
                "The requested quantity exceeds "
                "available stock."
            ),
            code="INSUFFICIENT_STOCK",
            details={
                "productId": product_id,
                "requestedQuantity": requested_quantity,
                "availableQuantity": available_quantity,
            },
        )


class InventoryConflictException(ConflictException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "Inventory changed during this operation. "
                "Please refresh and try again."
            ),
            code="INVENTORY_CONFLICT",
        )


# ============================================
# CART AND CHECKOUT EXCEPTIONS
# ============================================

class CartNotFoundException(NotFoundException):

    def __init__(self) -> None:

        super().__init__(
            message="Shopping cart not found.",
            code="CART_NOT_FOUND",
        )


class EmptyCartException(BadRequestException):

    def __init__(self) -> None:

        super().__init__(
            message="Your shopping cart is empty.",
            code="EMPTY_CART",
        )


class InvalidCouponException(BadRequestException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "This coupon is invalid or unavailable."
            ),
            code="INVALID_COUPON",
        )


class PriceChangedException(ConflictException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "Product pricing has changed. "
                "Please review your updated cart."
            ),
            code="PRICE_CHANGED",
        )


class CheckoutConflictException(ConflictException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "A checkout transaction already exists "
                "or requires reconciliation."
            ),
            code="CHECKOUT_CONFLICT",
        )


class IdempotencyConflictException(ConflictException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "This transaction key has already been "
                "used for a different request."
            ),
            code="IDEMPOTENCY_CONFLICT",
        )


# ============================================
# PAYMENT EXCEPTIONS
# ============================================

class PaymentFailedException(AppException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "Payment could not be completed."
            ),
            code="PAYMENT_FAILED",
            status_code=402,
        )


class PaymentVerificationException(AppException):

    def __init__(
        self,
        recovery_id: str | None = None,
    ) -> None:

        super().__init__(
            message=(
                "Payment status could not be verified. "
                "Do not initiate another payment "
                "until reconciliation is complete."
            ),
            code="PAYMENT_VERIFICATION_FAILED",
            status_code=503,
            recoverable=True,
            recovery_id=recovery_id,
        )


class DuplicatePaymentException(ConflictException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "A payment transaction already exists "
                "for this request."
            ),
            code="DUPLICATE_PAYMENT",
        )


# ============================================
# ORDER EXCEPTIONS
# ============================================

class OrderNotFoundException(NotFoundException):

    def __init__(self) -> None:

        super().__init__(
            message="The requested order was not found.",
            code="ORDER_NOT_FOUND",
        )


class OrderStateException(ConflictException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "This operation is not permitted "
                "in the current order state."
            ),
            code="INVALID_ORDER_STATE",
        )


# ============================================
# AUTOHEAL RECOVERY EXCEPTIONS
# ============================================

class RecoverableWorkflowException(AppException):

    def __init__(
        self,
        message: str = (
            "A workflow issue requires recovery."
        ),
        code: str = "WORKFLOW_RECOVERY_REQUIRED",
        recovery_id: str | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:

        super().__init__(
            message=message,
            code=code,
            status_code=503,
            details=details,
            recoverable=True,
            recovery_id=recovery_id,
        )


class RecoveryNotFoundException(NotFoundException):

    def __init__(self) -> None:

        super().__init__(
            message="Recovery incident not found.",
            code="RECOVERY_NOT_FOUND",
        )


class RecoveryInProgressException(ConflictException):

    def __init__(
        self,
        recovery_id: str,
    ) -> None:

        super().__init__(
            message=(
                "Recovery is already in progress. "
                "Please check the existing recovery status."
            ),
            code="RECOVERY_IN_PROGRESS",
            details={
                "recoveryId": recovery_id,
            },
        )

        self.recoverable = True
        self.recovery_id = recovery_id


class GuardianRejectedException(AppException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "The proposed recovery action "
                "did not pass safety validation."
            ),
            code="GUARDIAN_REJECTED",
            status_code=409,
        )


class RecoverySimulationException(AppException):

    def __init__(self) -> None:

        super().__init__(
            message=(
                "The recovery plan did not "
                "pass simulation checks."
            ),
            code="RECOVERY_SIMULATION_FAILED",
            status_code=409,
        )


class RecoveryVerificationException(AppException):

    def __init__(
        self,
        recovery_id: str | None = None,
    ) -> None:

        super().__init__(
            message=(
                "Recovery verification did not complete "
                "successfully. Further review is required."
            ),
            code="RECOVERY_VERIFICATION_FAILED",
            status_code=503,
            recoverable=True,
            recovery_id=recovery_id,
        )


class RecoveryEscalationException(AppException):

    def __init__(
        self,
        recovery_id: str | None = None,
    ) -> None:

        super().__init__(
            message=(
                "This incident requires additional review."
            ),
            code="RECOVERY_ESCALATED",
            status_code=503,
            recovery_id=recovery_id,
        )


# ============================================
# HTTP ERROR MAPPING
# ============================================

HTTP_ERROR_MAP = {
    400: (
        "BAD_REQUEST",
        "Invalid request.",
    ),
    401: (
        "UNAUTHORIZED",
        "Authentication is required.",
    ),
    402: (
        "PAYMENT_REQUIRED",
        "Payment could not be completed.",
    ),
    403: (
        "FORBIDDEN",
        "Access denied.",
    ),
    404: (
        "RESOURCE_NOT_FOUND",
        "The requested resource was not found.",
    ),
    405: (
        "METHOD_NOT_ALLOWED",
        "This request method is not supported.",
    ),
    409: (
        "RESOURCE_CONFLICT",
        "The request conflicts with the resource state.",
    ),
    413: (
        "REQUEST_TOO_LARGE",
        "The request exceeds the allowed size.",
    ),
    415: (
        "UNSUPPORTED_MEDIA_TYPE",
        "The request format is not supported.",
    ),
    422: (
        "VALIDATION_ERROR",
        "Request validation failed.",
    ),
    429: (
        "RATE_LIMIT_EXCEEDED",
        "Too many requests. Please try again later.",
    ),
    500: (
        "INTERNAL_SERVER_ERROR",
        "An unexpected error occurred.",
    ),
    502: (
        "BAD_GATEWAY",
        "An upstream service returned an invalid response.",
    ),
    503: (
        "SERVICE_UNAVAILABLE",
        "The service is temporarily unavailable.",
    ),
    504: (
        "SERVICE_TIMEOUT",
        "The service took too long to respond.",
    ),
}


# ============================================
# SAFE REQUEST METADATA
# ============================================

def get_request_metadata(
    request: Request,
) -> dict[str, Any]:

    route = request.scope.get("route")

    route_path = getattr(
        route,
        "path",
        "unmatched_route",
    )

    return {
        "request_id": getattr(
            request.state,
            "request_id",
            None,
        ),
        "method": request.method,
        "route": route_path,
    }


# ============================================
# APPLICATION EXCEPTION HANDLER
# ============================================

async def app_exception_handler(
    request: Request,
    exc: AppException,
) -> JSONResponse:

    logger = get_logger(
        "autoheal.exceptions"
    )

    log_data = {
        **get_request_metadata(request),
        "error_code": exc.code,
        "status_code": exc.status_code,
        "exception_type": type(exc).__name__,
        "recoverable": exc.recoverable,
        "recovery_id": exc.recovery_id,
    }

    if exc.status_code >= 500:

        logger.error(
            "application_exception",
            **log_data,
        )

    else:

        logger.warning(
            "application_exception",
            **log_data,
        )

    response = error_response(
        message=exc.message,
        code=exc.code,
        status_code=exc.status_code,
        details=exc.details,
        recoverable=exc.recoverable,
        recovery_id=exc.recovery_id,
        retry_after=exc.retry_after,
        request=request,
    )

    if exc.status_code == 401:

        response.headers[
            "WWW-Authenticate"
        ] = "Bearer"

    return response


# ============================================
# REQUEST VALIDATION HANDLER
# ============================================

async def validation_exception_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:

    logger = get_logger(
        "autoheal.validation"
    )

    errors = []

    for error in exc.errors()[:50]:

        location = error.get(
            "loc",
            (),
        )

        source = (
            str(location[0])
            if location
            else "request"
        )

        field = ".".join(
            str(part)
            for part in location[1:]
        )

        error_type = str(
            error.get(
                "type",
                "validation_error",
            )
        )

        errors.append({
            "source": source,
            "field": field,
            "type": error_type,
            "message": "Invalid or missing value.",
        })

    logger.warning(
        "request_validation_failed",
        **get_request_metadata(request),
        error_count=len(exc.errors()),
    )

    return error_response(
        message=(
            "Please check the submitted information."
        ),
        code="VALIDATION_ERROR",
        status_code=422,
        details={
            "errors": errors,
            "errorCount": len(exc.errors()),
        },
        request=request,
    )


# ============================================
# STANDARD HTTP EXCEPTION HANDLER
# ============================================

async def http_exception_handler(
    request: Request,
    exc: HTTPException,
) -> JSONResponse:

    logger = get_logger(
        "autoheal.http"
    )

    status_code = exc.status_code

    if not 400 <= status_code <= 599:

        status_code = 500

    code, message = HTTP_ERROR_MAP.get(
        status_code,
        (
            "HTTP_ERROR",
            "The request could not be completed.",
        ),
    )

    log_data = {
        **get_request_metadata(request),
        "status_code": status_code,
        "error_code": code,
    }

    if status_code >= 500:

        logger.error(
            "http_exception",
            **log_data,
        )

    else:

        logger.warning(
            "http_exception",
            **log_data,
        )

    response = error_response(
        message=message,
        code=code,
        status_code=status_code,
        request=request,
    )

    allowed_headers = {
        "www-authenticate",
        "retry-after",
        "allow",
    }

    for name, value in (
        exc.headers or {}
    ).items():

        if name.lower() in allowed_headers:

            response.headers[name] = value

    if (
        status_code == 401
        and "WWW-Authenticate"
        not in response.headers
    ):

        response.headers[
            "WWW-Authenticate"
        ] = "Bearer"

    return response


# ============================================
# UNEXPECTED EXCEPTION HANDLER
# ============================================

async def unhandled_exception_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:

    logger = get_logger(
        "autoheal.unhandled"
    )

    logger.error(
        "unhandled_exception",
        **get_request_metadata(request),
        exception_type=type(exc).__name__,
        status_code=500,
        error_code="INTERNAL_SERVER_ERROR",
    )

    return error_response(
        message=(
            "An unexpected error occurred. "
            "Please try again later."
        ),
        code="INTERNAL_SERVER_ERROR",
        status_code=500,
        request=request,
    )


# ============================================
# REGISTER ALL EXCEPTION HANDLERS
# ============================================

def register_exception_handlers(
    app: FastAPI,
) -> None:

    app.add_exception_handler(
        AppException,
        app_exception_handler,
    )

    app.add_exception_handler(
        RequestValidationError,
        validation_exception_handler,
    )

    app.add_exception_handler(
        HTTPException,
        http_exception_handler,
    )

    app.add_exception_handler(
        Exception,
        unhandled_exception_handler,
    )