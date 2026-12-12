from __future__ import annotations

import logging

from uuid import UUID

from fastapi import (
    APIRouter,
    HTTPException,
    Request,
)

from app.core.responses import success_response

from app.security.authorization import AdminUser

from app.schemas.chaos import (
    ArmChaosScenarioRequest,
)

from app.services.chaos.chaos_service import (
    ChaosDisabledError,
    ChaosIntegrityError,
    ChaosServiceError,
    get_chaos_service,
)


# ==================================================
# AUTOHEAL AI 3.0
# ADMIN CHAOS CONTROL API
# ==================================================


logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/admin/chaos",
    tags=["Admin Chaos Engineering"],
)


# ==================================================
# SAFE ERROR HANDLING
# ==================================================


def unavailable_error() -> HTTPException:

    return HTTPException(
        status_code=503,
        detail=(
            "The chaos control operation could not "
            "be verified. Refresh the current state "
            "before attempting another operation."
        ),
    )


def log_operation_error(
    operation: str,
    exception: Exception,
) -> None:

    logger.warning(
        "Chaos operation %s failed: %s",
        operation,
        type(exception).__name__,
    )


# ==================================================
# 1. CHAOS ENGINE STATUS
# ==================================================


@router.get(
    "/status",
    summary="Get chaos engine status",
)
async def get_chaos_status(
    request: Request,
    admin: AdminUser,
):

    service = get_chaos_service()

    try:

        result = await service.get_status()

        return success_response(
            data=result.model_dump(
                mode="json"
            ),
            message=(
                "Chaos engine status retrieved."
            ),
            request=request,
        )

    except Exception as exc:

        log_operation_error(
            "status",
            exc,
        )

        raise unavailable_error() from exc


# ==================================================
# 2. AVAILABLE FAILURE SCENARIOS
# ==================================================


@router.get(
    "/scenarios",
    summary="List controlled failure scenarios",
)
async def get_chaos_scenarios(
    request: Request,
    admin: AdminUser,
):

    service = get_chaos_service()

    try:

        scenarios = service.get_scenarios()

        return success_response(
            data={
                "scenarios": [
                    scenario.model_dump(
                        mode="json"
                    )
                    for scenario in scenarios
                ],
                "total": len(scenarios),
                "implemented": sum(
                    scenario.implemented
                    for scenario in scenarios
                ),
                "configuration": (
                    service.configuration()
                ),
            },
            message=(
                "Failure scenarios retrieved."
            ),
            request=request,
        )

    except Exception as exc:

        log_operation_error(
            "scenarios",
            exc,
        )

        raise unavailable_error() from exc


# ==================================================
# 3. ARM CONTROLLED FAILURE
# ==================================================


@router.post(
    "/arm",
    summary="Arm a controlled simulated failure",
    status_code=201,
)
async def arm_chaos_injection(
    payload: ArmChaosScenarioRequest,
    request: Request,
    admin: AdminUser,
):

    service = get_chaos_service()

    try:

        result = await service.arm_injection(
            request=payload,
            staff_id=admin.id,
        )

        return success_response(
            data=result,
            message=(
                "Controlled failure successfully armed."
            ),
            status_code=201,
            request=request,
        )

    except ChaosDisabledError as exc:

        raise HTTPException(
            status_code=403,
            detail=(
                "Controlled failure injection "
                "is disabled."
            ),
        ) from exc

    except ChaosIntegrityError as exc:

        log_operation_error(
            "arm_integrity",
            exc,
        )

        raise unavailable_error() from exc

    except ChaosServiceError as exc:

        raise HTTPException(
            status_code=422,
            detail=(
                "The failure scenario or confirmation "
                "is invalid."
            ),
        ) from exc

    except Exception as exc:

        log_operation_error(
            "arm",
            exc,
        )

        raise unavailable_error() from exc


# ==================================================
# 4. CANCEL CONTROLLED FAILURE
# ==================================================


@router.post(
    "/injections/{injection_id}/cancel",
    summary="Cancel an armed failure injection",
)
async def cancel_chaos_injection(
    injection_id: UUID,
    request: Request,
    admin: AdminUser,
):

    service = get_chaos_service()

    try:

        result = await service.cancel_injection(
            staff_id=admin.id,
            injection_id=injection_id,
        )

        return success_response(
            data=result,
            message=(
                "Failure injection state verified."
            ),
            request=request,
        )

    except Exception as exc:

        log_operation_error(
            "cancel",
            exc,
        )

        raise unavailable_error() from exc


# ==================================================
# 5. EXPIRE UNUSED INJECTIONS
# ==================================================


@router.post(
    "/expire",
    summary="Expire unused failure injections",
)
async def expire_chaos_injections(
    request: Request,
    admin: AdminUser,
):

    service = get_chaos_service()

    try:

        expired_count = (
            await service.expire_injections()
        )

        return success_response(
            data={
                "expiredCount": expired_count,
            },
            message=(
                "Expired failure injections processed."
            ),
            request=request,
        )

    except Exception as exc:

        log_operation_error(
            "expire",
            exc,
        )

        raise unavailable_error() from exc


# ==================================================
# PUBLIC EXPORTS
# ==================================================


__all__ = [
    "router",
]