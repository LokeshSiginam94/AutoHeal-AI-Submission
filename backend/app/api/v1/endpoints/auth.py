"""
AutoHeal AI - Authentication API

Supabase manages authentication credentials and token lifecycle.

FastAPI manages verified identities, account authorization,
session inspection and protected business operations.
"""

from fastapi import APIRouter, Request

from app.core.responses import success_response
from app.security.authentication import CurrentUser
from app.security.authorization import (
    authorization_service,
    ROLE_PERMISSIONS,
)

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


@router.get(
    "/session",
    summary="Verify authenticated session",
)
async def get_session(
    request: Request,
    user: CurrentUser,
):
    """
    Verify the supplied Supabase access token and retrieve
    the account's database-backed authorization profile.

    Access tokens and refresh tokens are never returned.
    """

    account = await authorization_service.authorize(user)

    permissions = sorted(
        permission.value
        for permission in ROLE_PERMISSIONS[account.role]
    )

    return success_response(
        request=request,
        message="Authenticated session verified successfully.",
        data={
            "authenticated": True,
            "user": {
                "id": str(user.id),
                "email": user.email or "",
                "role": account.role.value,
                "status": account.profile.status.value,
                "emailVerified": user.email_verified,
            },
            "authorization": {
                "role": account.role.value,
                "permissions": permissions,
                "isAdmin": account.is_admin,
            },
            "provider": "supabase",
        },
    )


@router.get(
    "/capabilities",
    summary="Get authentication capabilities",
)
async def get_authentication_capabilities(
    request: Request,
):
    """
    Public authentication capability information.

    Does not expose credentials, tokens, private account
    information or internal security configuration.
    """

    return success_response(
        request=request,
        message="Authentication capabilities retrieved successfully.",
        data={
            "provider": "supabase",
            "authenticationType": "bearer",
            "registrationSupported": True,
            "emailPasswordSupported": True,
            "emailVerificationRequired": True,
            "passwordRecoverySupported": True,
            "sessionRefreshSupported": True,
            "databaseBackedAuthorization": True,
            "anonymousAccountsAllowed": False,
            "credentialManagement": "supabase",
            "sessionVerificationEndpoint": "/api/v1/auth/session",
        },
    )