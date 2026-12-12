
from __future__ import annotations

from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    Query,
    Request,
)

from app.core.responses import success_response

from app.schemas.serviceability import (
    AddressServiceabilityRequest,
    AddressServiceabilityResponse,
)

from app.services.customers.serviceability_service import (
    ServiceabilityService,
    get_serviceability_service,
)


router = APIRouter(
    tags=["Customers"],
)


ServiceabilityServiceDependency = Annotated[
    ServiceabilityService,
    Depends(get_serviceability_service),
]


ServiceabilityQuery = Annotated[
    AddressServiceabilityRequest,
    Query(),
]


@router.get(
    "/addresses/serviceability",
    summary="Check delivery serviceability",
    description=(
        "Checks delivery availability, cash on delivery "
        "eligibility, and estimated delivery duration "
        "for a six-digit Indian PIN code using the "
        "deterministic AutoHeal demo delivery policy. "
        "This endpoint does not verify real courier "
        "coverage or postal code existence."
    ),
    status_code=200,
)
async def check_address_serviceability(
    request: Request,
    query: ServiceabilityQuery,
    service: ServiceabilityServiceDependency,
):

    result = service.check_serviceability(
        query.postalCode
    )

    response = (
        AddressServiceabilityResponse.model_validate(
            result.to_response()
        )
    )

    return success_response(
        request=request,
        message=response.message,
        data=response.model_dump(
            mode="json"
        ),
    )


__all__ = [
    "router",
]
