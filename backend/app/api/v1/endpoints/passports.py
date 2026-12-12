import logging
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse

from app.security.authorization import (
    CustomerUser,
    AdminUser,
)

from app.services.recovery.passport_service import (
    get_recovery_passport_service,
    PassportNotFoundError,
    PassportIntegrityError,
    PassportServiceError,
)


# ============================================================
# AUTOHEAL AI 3.0
# RECOVERY PASSPORT API
# ============================================================


logger = logging.getLogger("autoheal.passports")


router = APIRouter(
    tags=["Recovery Passports"],
)


# ============================================================
# RESPONSE AND ERROR HANDLING
# ============================================================


async def passport_response(operation):

    try:

        result = await operation

        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message": "Recovery Passport retrieved successfully.",
                "data": result.model_dump(mode="json"),
            },
            headers={
                "Cache-Control": "no-store",
                "Pragma": "no-cache",
            },
        )

    except PassportNotFoundError:

        raise HTTPException(
            status_code=404,
            detail="Recovery Passport not found.",
            headers={"Cache-Control": "no-store"},
        ) from None

    except PassportIntegrityError as error:

        # AUTOHEAL PASSPORT INTEGRITY DIAGNOSTIC
        # Backend-only logging.
        # Never bypass integrity verification.

        logger.error(
            "[AUTOHEAL PASSPORT INTEGRITY] %s",
            str(error),
        )

        raise HTTPException(
            status_code=409,
            detail="Recovery Passport integrity verification failed.",
            headers={"Cache-Control": "no-store"},
        ) from None

    except PassportServiceError:

        raise HTTPException(
            status_code=400,
            detail="Invalid Recovery Passport request.",
            headers={"Cache-Control": "no-store"},
        ) from None


# ============================================================
# CUSTOMER: LIST PASSPORTS
# ============================================================


@router.get(
    "/recovery/passports",
    summary="List customer Recovery Passports",
)
async def list_customer_passports(

    customer: CustomerUser,

    page: int = Query(
        default=1,
        ge=1,
    ),

    limit: int = Query(
        default=20,
        ge=1,
        le=100,
    ),

):

    service = get_recovery_passport_service()

    return await passport_response(

        service.list_customer_passports(
            user_id=customer.id,
            page=page,
            limit=limit,
        )

    )


# ============================================================
# CUSTOMER: PASSPORT DETAILS
# ============================================================


@router.get(
    "/recovery/passports/{passport_id}",
    summary="Get customer Recovery Passport",
)
async def get_customer_passport(

    passport_id: UUID,

    customer: CustomerUser,

):

    service = get_recovery_passport_service()

    return await passport_response(

        service.get_customer_passport(
            passport_id=passport_id,
            user_id=customer.id,
        )

    )


# ============================================================
# CUSTOMER: PASSPORT BY RECOVERY INCIDENT
# ============================================================


@router.get(
    "/recovery/incidents/{incident_id}/passport",
    summary="Get Passport by recovery incident",
)
async def get_passport_by_incident(

    incident_id: UUID,

    customer: CustomerUser,

):

    service = get_recovery_passport_service()

    return await passport_response(

        service.get_customer_passport(
            recovery_id=incident_id,
            user_id=customer.id,
        )

    )


# ============================================================
# CUSTOMER: PASSPORT BY ORDER
# ============================================================


@router.get(
    "/orders/{order_id}/recovery-passport",
    summary="Get Recovery Passport by order",
)
async def get_passport_by_order(

    order_id: UUID,

    customer: CustomerUser,

):

    service = get_recovery_passport_service()

    return await passport_response(

        service.get_customer_passport(
            order_id=order_id,
            user_id=customer.id,
        )

    )


# ============================================================
# CUSTOMER: VERIFY PASSPORT INTEGRITY
# ============================================================


@router.get(
    "/recovery/passports/{passport_id}/verify",
    summary="Verify Recovery Passport integrity",
)
async def verify_customer_passport(

    passport_id: UUID,

    customer: CustomerUser,

):

    service = get_recovery_passport_service()

    return await passport_response(

        service.verify_customer_passport(
            passport_id=passport_id,
            user_id=customer.id,
        )

    )


# ============================================================
# ADMIN: LIST ALL PASSPORTS
# ============================================================


@router.get(
    "/admin/recovery/passports",
    summary="List all Recovery Passports",
)
async def list_admin_passports(

    admin: AdminUser,

    page: int = Query(
        default=1,
        ge=1,
    ),

    limit: int = Query(
        default=20,
        ge=1,
        le=100,
    ),

):

    service = get_recovery_passport_service()

    return await passport_response(

        service.list_admin_passports(
            page=page,
            limit=limit,
        )

    )


# ============================================================
# ADMIN: FULL PASSPORT DETAILS
# ============================================================


@router.get(
    "/admin/recovery/passports/{passport_id}",
    summary="Get complete Recovery Passport evidence",
)
async def get_admin_passport(

    passport_id: UUID,

    admin: AdminUser,

):

    service = get_recovery_passport_service()

    return await passport_response(

        service.get_admin_passport(
            passport_id=passport_id,
        )

    )


# ============================================================
# ADMIN: PASSPORT BY RECOVERY INCIDENT
# ============================================================


@router.get(
    "/admin/recovery/incidents/{incident_id}/passport",
    summary="Get complete Passport by recovery incident",
)
async def get_admin_passport_by_incident(

    incident_id: UUID,

    admin: AdminUser,

):

    service = get_recovery_passport_service()

    return await passport_response(

        service.get_admin_passport(
            recovery_id=incident_id,
        )

    )