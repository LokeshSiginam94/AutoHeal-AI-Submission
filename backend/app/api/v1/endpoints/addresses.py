"""
AutoHeal AI
Customer Address API Endpoints

Authenticated REST API for customer delivery
address management and address validation.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    Request,
)

from app.core.responses import (
    success_response,
    created_response,
)

from app.security.authorization import (
    CustomerUser,
)

from app.schemas.address import (
    CreateAddressRequest,
    UpdateAddressRequest,
)

from app.services.customers.address_service import (
    AddressService,
    get_address_service,
)


# ============================================
# ROUTER CONFIGURATION
# ============================================


router = APIRouter(
    tags=["Customers"],
)


AddressServiceDependency = Annotated[
    AddressService,
    Depends(get_address_service),
]


# ============================================
# GET ALL CUSTOMER ADDRESSES
# ============================================


@router.get(
    "/users/me/addresses",
    summary="Get customer delivery addresses",
    description=(
        "Returns the authenticated customer's "
        "saved delivery addresses."
    ),
)
async def get_customer_addresses(
    request: Request,
    customer: CustomerUser,
    service: AddressServiceDependency,
):

    result = await service.get_addresses(
        customer
    )

    return success_response(
        request=request,
        message="Customer addresses retrieved successfully.",
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# CREATE CUSTOMER ADDRESS
# ============================================


@router.post(
    "/users/me/addresses",
    status_code=201,
    summary="Create customer delivery address",
    description=(
        "Creates a delivery address for the "
        "authenticated customer. A maximum of "
        "10 addresses can be saved."
    ),
)
async def create_customer_address(
    request: Request,
    payload: CreateAddressRequest,
    customer: CustomerUser,
    service: AddressServiceDependency,
):

    result = await service.create_address(
        customer,
        payload,
    )

    return created_response(
        request=request,
        message=result.message,
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# GET SINGLE CUSTOMER ADDRESS
# ============================================


@router.get(
    "/users/me/addresses/{address_id}",
    summary="Get customer address details",
    description=(
        "Retrieves a delivery address belonging "
        "to the authenticated customer."
    ),
)
async def get_customer_address(
    request: Request,
    address_id: UUID,
    customer: CustomerUser,
    service: AddressServiceDependency,
):

    result = await service.get_address(
        customer,
        address_id,
    )

    return success_response(
        request=request,
        message="Customer address retrieved successfully.",
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# UPDATE CUSTOMER ADDRESS
# ============================================


@router.patch(
    "/users/me/addresses/{address_id}",
    summary="Update customer delivery address",
    description=(
        "Updates only the supplied fields of "
        "an address owned by the authenticated "
        "customer."
    ),
)
async def update_customer_address(
    request: Request,
    address_id: UUID,
    payload: UpdateAddressRequest,
    customer: CustomerUser,
    service: AddressServiceDependency,
):

    result = await service.update_address(
        customer,
        address_id,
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
# DELETE CUSTOMER ADDRESS
# ============================================


@router.delete(
    "/users/me/addresses/{address_id}",
    summary="Delete customer delivery address",
    description=(
        "Deletes an address owned by the "
        "authenticated customer. If the default "
        "address is deleted, another saved "
        "address becomes the default automatically."
    ),
)
async def delete_customer_address(
    request: Request,
    address_id: UUID,
    customer: CustomerUser,
    service: AddressServiceDependency,
):

    result = await service.delete_address(
        customer,
        address_id,
    )

    return success_response(
        request=request,
        message=result.message,
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# SET DEFAULT CUSTOMER ADDRESS
# ============================================


@router.patch(
    "/users/me/addresses/{address_id}/default",
    summary="Set default delivery address",
    description=(
        "Atomically changes the authenticated "
        "customer's default delivery address."
    ),
)
async def set_default_customer_address(
    request: Request,
    address_id: UUID,
    customer: CustomerUser,
    service: AddressServiceDependency,
):

    result = await service.set_default_address(
        customer,
        address_id,
    )

    return success_response(
        request=request,
        message=result.message,
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# VALIDATE CUSTOMER DELIVERY ADDRESS
# ============================================


@router.post(
    "/addresses/validate",
    summary="Validate delivery address",
    description=(
        "Validates and normalizes an Indian "
        "delivery address without saving it. "
        "Does not verify physical deliverability."
    ),
)
async def validate_customer_address(
    request: Request,
    payload: CreateAddressRequest,
    customer: CustomerUser,
    service: AddressServiceDependency,
):

    result = await service.validate_address(
        customer,
        payload,
    )

    # Adapt the internal validation response
    # to the customer application's contract.

    issues = [
        {
            "field": field,
            "code": "INVALID_ADDRESS_FIELD",
            "message": message,
        }
        for field, message in result.errors.items()
    ]

    normalized_address = (
        result.normalizedAddress.model_dump(
            mode="json",
            exclude_none=True,
        )
        if result.normalizedAddress is not None
        else None
    )

    return success_response(
        request=request,
        message=result.message,
        data={
            "valid": result.valid,
            "message": result.message,
            "issues": issues,
            "normalizedAddress": normalized_address,
        },
    )


# ============================================
# MODULE EXPORTS
# ============================================


__all__ = [
    "router",
]