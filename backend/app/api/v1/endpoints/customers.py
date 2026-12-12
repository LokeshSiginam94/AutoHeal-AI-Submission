from __future__ import annotations

from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    Request,
)

from fastapi.responses import JSONResponse

from app.core.responses import (
    success_response,
)

from app.security.authorization import (
    CustomerUser,
)

from app.schemas.customer import (
    UpdateCustomerProfileRequest,
    UpdateCustomerPreferencesRequest,
)

from app.services.customers.customer_service import (
    CustomerService,
    get_customer_service,
)


# ============================================
# AUTOHEAL AI
# Customer Profile API Endpoints
# ============================================

router = APIRouter(
    prefix="/users",
    tags=["Customers"],
)


# ============================================
# CUSTOMER SERVICE DEPENDENCY
# ============================================

CustomerServiceDependency = Annotated[
    CustomerService,
    Depends(get_customer_service),
]


# ============================================
# GET CURRENT CUSTOMER ACCOUNT
# ============================================

@router.get(
    "/me",
    summary="Get current customer account",
    description=(
        "Returns the authenticated customer's "
        "account and profile information."
    ),
    responses={
        401: {
            "description": "Authentication required"
        },
        403: {
            "description": "Customer access denied"
        },
        409: {
            "description": "Customer profile unavailable"
        },
        503: {
            "description": "Service unavailable"
        },
    },
)
async def get_current_customer(
    request: Request,
    customer: CustomerUser,
    service: CustomerServiceDependency,
) -> JSONResponse:

    result = await service.get_current_customer(
        customer
    )

    return success_response(
        request=request,

        message=(
            "Customer account retrieved successfully."
        ),

        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# GET CUSTOMER PROFILE
# ============================================

@router.get(
    "/me/profile",
    summary="Get customer profile",
    description=(
        "Retrieves the authenticated customer's "
        "profile, preferences and account information."
    ),
    responses={
        401: {
            "description": "Authentication required"
        },
        403: {
            "description": "Customer access denied"
        },
        409: {
            "description": "Customer profile unavailable"
        },
        503: {
            "description": "Service unavailable"
        },
    },
)
async def get_customer_profile(
    request: Request,
    customer: CustomerUser,
    service: CustomerServiceDependency,
) -> JSONResponse:

    result = await service.get_profile(
        customer
    )

    return success_response(
        request=request,

        message=(
            "Customer profile retrieved successfully."
        ),

        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# UPDATE CUSTOMER PROFILE
# ============================================

@router.patch(
    "/me/profile",
    summary="Update customer profile",
    description=(
        "Updates permitted profile fields belonging "
        "to the authenticated customer. Account role, "
        "status, email and identity fields cannot "
        "be modified through this endpoint."
    ),
    responses={
        401: {
            "description": "Authentication required"
        },
        403: {
            "description": "Customer access denied"
        },
        409: {
            "description": "Customer profile unavailable"
        },
        422: {
            "description": "Invalid profile update"
        },
        503: {
            "description": "Service unavailable"
        },
    },
)
async def update_customer_profile(
    request: Request,
    payload: UpdateCustomerProfileRequest,
    customer: CustomerUser,
    service: CustomerServiceDependency,
) -> JSONResponse:

    result = await service.update_profile(
        customer,
        payload,
    )

    return success_response(
        request=request,

        message=result.message,

        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# GET CUSTOMER PREFERENCES
# ============================================

@router.get(
    "/me/preferences",
    summary="Get customer preferences",
    description=(
        "Returns language, currency and notification "
        "preferences for the authenticated customer."
    ),
    responses={
        401: {
            "description": "Authentication required"
        },
        403: {
            "description": "Customer access denied"
        },
        409: {
            "description": "Customer preferences unavailable"
        },
        503: {
            "description": "Service unavailable"
        },
    },
)
async def get_customer_preferences(
    request: Request,
    customer: CustomerUser,
    service: CustomerServiceDependency,
) -> JSONResponse:

    result = await service.get_preferences(
        customer
    )

    return success_response(
        request=request,

        message=(
            "Customer preferences retrieved successfully."
        ),

        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# UPDATE CUSTOMER PREFERENCES
# ============================================

@router.patch(
    "/me/preferences",
    summary="Update customer preferences",
    description=(
        "Atomically updates submitted preference fields "
        "while preserving unrelated customer preferences."
    ),
    responses={
        401: {
            "description": "Authentication required"
        },
        403: {
            "description": "Customer access denied"
        },
        409: {
            "description": "Customer preferences unavailable"
        },
        422: {
            "description": "Invalid preference update"
        },
        503: {
            "description": "Service unavailable"
        },
    },
)
async def update_customer_preferences(
    request: Request,
    payload: UpdateCustomerPreferencesRequest,
    customer: CustomerUser,
    service: CustomerServiceDependency,
) -> JSONResponse:

    result = await service.update_preferences(
        customer,
        payload,
    )

    return success_response(
        request=request,

        message=result.message,

        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# PUBLIC EXPORTS
# ============================================

__all__ = [
    "router",
]