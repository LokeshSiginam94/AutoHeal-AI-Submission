from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Generic, Literal, TypeVar

from fastapi import Request
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field


# ============================================
# AUTOHEAL AI
# Central API Response Framework
# ============================================

T = TypeVar("T")


# ============================================
# TIMESTAMP UTILITY
# ============================================

def utc_timestamp() -> str:

    return (
        datetime.now(timezone.utc)
        .isoformat(timespec="milliseconds")
        .replace("+00:00", "Z")
    )


# ============================================
# BASE RESPONSE MODEL
# ============================================

class ResponseModel(BaseModel):

    model_config = ConfigDict(
        populate_by_name=True,
        extra="forbid",
    )


# ============================================
# SUCCESS RESPONSE
# ============================================

class ApiResponse(ResponseModel, Generic[T]):

    success: Literal[True] = True

    message: str = "Request completed successfully."

    data: T

    request_id: str | None = Field(
        default=None,
        alias="requestId",
    )

    timestamp: str = Field(
        default_factory=utc_timestamp
    )


# ============================================
# ERROR RESPONSE
# ============================================

class ApiErrorResponse(ResponseModel):

    success: Literal[False] = False

    message: str

    code: str

    status_code: int = Field(
        alias="statusCode",
        ge=400,
        le=599,
    )

    request_id: str | None = Field(
        default=None,
        alias="requestId",
    )

    details: dict[str, Any] | None = None

    recoverable: bool = False

    recovery_id: str | None = Field(
        default=None,
        alias="recoveryId",
    )

    retry_after: int | None = Field(
        default=None,
        alias="retryAfter",
        ge=0,
    )

    timestamp: str = Field(
        default_factory=utc_timestamp
    )


# ============================================
# PAGINATED RESPONSE
# ============================================

class PaginatedResponse(
    ResponseModel,
    Generic[T],
):

    items: list[T]

    total: int = Field(ge=0)

    page: int = Field(ge=1)

    limit: int = Field(
        ge=1,
        le=100,
    )

    total_pages: int = Field(
        alias="totalPages",
        ge=0,
    )

    has_next_page: bool = Field(
        alias="hasNextPage",
    )

    has_previous_page: bool = Field(
        alias="hasPreviousPage",
    )


# ============================================
# REQUEST ID EXTRACTION
# ============================================

def resolve_request_id(
    request: Request | None = None,
    request_id: str | None = None,
) -> str | None:

    if request_id:
        return request_id

    if request is not None:

        value = getattr(
            request.state,
            "request_id",
            None,
        )

        if isinstance(value, str) and value:
            return value

    return None


# ============================================
# RESPONSE SERIALIZATION
# ============================================

def serialize_response(
    response: BaseModel,
) -> dict[str, Any]:

    return jsonable_encoder(
        response,
        by_alias=True,
        exclude_none=False,
    )


# ============================================
# RESPONSE HEADERS
# ============================================

def build_response_headers(
    request_id: str | None = None,
    retry_after: int | None = None,
) -> dict[str, str]:

    headers = {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
    }

    if request_id:

        headers["X-Request-ID"] = request_id

    if retry_after is not None:

        headers["Retry-After"] = str(
            retry_after
        )

    return headers


# ============================================
# SUCCESS RESPONSE FACTORY
# ============================================

def success_response(
    data: Any = None,
    message: str = "Request completed successfully.",
    status_code: int = 200,
    request: Request | None = None,
    request_id: str | None = None,
) -> JSONResponse:

    if status_code not in (
        200,
        201,
        202,
    ):
        raise ValueError(
            "Unsupported success response status."
        )

    resolved_id = resolve_request_id(
        request=request,
        request_id=request_id,
    )

    response = ApiResponse[Any](
        message=message,
        data=data,
        request_id=resolved_id,
    )

    return JSONResponse(
        status_code=status_code,
        content=serialize_response(response),
        headers=build_response_headers(
            request_id=resolved_id,
        ),
    )


# ============================================
# CREATED RESPONSE
# ============================================

def created_response(
    data: Any = None,
    message: str = "Resource created successfully.",
    request: Request | None = None,
    request_id: str | None = None,
) -> JSONResponse:

    return success_response(
        data=data,
        message=message,
        status_code=201,
        request=request,
        request_id=request_id,
    )


# ============================================
# ACCEPTED RESPONSE
# ============================================

def accepted_response(
    data: Any = None,
    message: str = "Request accepted for processing.",
    request: Request | None = None,
    request_id: str | None = None,
) -> JSONResponse:

    return success_response(
        data=data,
        message=message,
        status_code=202,
        request=request,
        request_id=request_id,
    )


# ============================================
# ERROR RESPONSE FACTORY
# ============================================

def error_response(
    message: str,
    code: str,
    status_code: int = 400,
    details: dict[str, Any] | None = None,
    recoverable: bool = False,
    recovery_id: str | None = None,
    retry_after: int | None = None,
    request: Request | None = None,
    request_id: str | None = None,
) -> JSONResponse:

    resolved_id = resolve_request_id(
        request=request,
        request_id=request_id,
    )

    response = ApiErrorResponse(
        message=message,
        code=code,
        status_code=status_code,
        request_id=resolved_id,
        details=details,
        recoverable=recoverable,
        recovery_id=recovery_id,
        retry_after=retry_after,
    )

    return JSONResponse(
        status_code=status_code,
        content=serialize_response(response),
        headers=build_response_headers(
            request_id=resolved_id,
            retry_after=retry_after,
        ),
    )


# ============================================
# PAGINATION DATA BUILDER
# ============================================

def build_pagination(
    items: list[T],
    total: int,
    page: int = 1,
    limit: int = 20,
) -> PaginatedResponse[T]:

    if total < 0:

        raise ValueError(
            "Total cannot be negative."
        )

    if page < 1:

        raise ValueError(
            "Page must be at least 1."
        )

    if not 1 <= limit <= 100:

        raise ValueError(
            "Limit must be between 1 and 100."
        )

    if len(items) > limit:

        raise ValueError(
            "Item count exceeds page limit."
        )

    if len(items) > total:

        raise ValueError(
            "Item count exceeds total records."
        )

    offset = (page - 1) * limit

    remaining = max(
        total - offset,
        0,
    )

    if len(items) > remaining:

        raise ValueError(
            "Item count exceeds remaining records."
        )

    total_pages = (
        (total + limit - 1) // limit
        if total > 0
        else 0
    )

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages,
        has_next_page=page < total_pages,
        has_previous_page=(
            page > 1 and total_pages > 0
        ),
    )


# ============================================
# PAGINATED RESPONSE FACTORY
# ============================================

def paginated_response(
    items: list[T],
    total: int,
    page: int = 1,
    limit: int = 20,
    message: str = "Records retrieved successfully.",
    request: Request | None = None,
    request_id: str | None = None,
) -> JSONResponse:

    pagination = build_pagination(
        items=items,
        total=total,
        page=page,
        limit=limit,
    )

    return success_response(
        data=pagination,
        message=message,
        request=request,
        request_id=request_id,
    )


# ============================================
# RECOVERY ACCEPTED RESPONSE
# ============================================

def recovery_accepted_response(
    recovery_id: str,
    message: str = (
        "An issue was detected. "
        "Recovery is in progress."
    ),
    data: dict[str, Any] | None = None,
    request: Request | None = None,
    request_id: str | None = None,
) -> JSONResponse:

    if not recovery_id.strip():

        raise ValueError(
            "Recovery ID is required."
        )

    payload = {
        **(data or {}),
        "status": "recovering",
        "recoveryId": recovery_id,
    }

    return accepted_response(
        data=payload,
        message=message,
        request=request,
        request_id=request_id,
    )


# ============================================
# RECOVERABLE ERROR RESPONSE
# ============================================

def recoverable_error_response(
    message: str,
    code: str,
    recovery_id: str | None = None,
    status_code: int = 503,
    retry_after: int | None = None,
    details: dict[str, Any] | None = None,
    request: Request | None = None,
    request_id: str | None = None,
) -> JSONResponse:

    return error_response(
        message=message,
        code=code,
        status_code=status_code,
        details=details,
        recoverable=True,
        recovery_id=recovery_id,
        retry_after=retry_after,
        request=request,
        request_id=request_id,
    )