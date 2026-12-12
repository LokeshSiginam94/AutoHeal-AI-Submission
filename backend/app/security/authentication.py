from __future__ import annotations

import re

from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

import certifi
import httpx

from fastapi import Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict

from app.core.config import get_settings
from app.core.logging import get_logger


# ============================================
# AUTOHEAL AI
# Supabase Authentication and Token Verification
# ============================================

settings = get_settings()

logger = get_logger("autoheal.authentication")


# ============================================
# AUTHENTICATION CONSTANTS
# ============================================

MAX_ACCESS_TOKEN_LENGTH = 16384

TOKEN_PATTERN = re.compile(
    r"^[A-Za-z0-9_-]+\."
    r"[A-Za-z0-9_-]+\."
    r"[A-Za-z0-9_-]+$"
)


# ============================================
# AUTHENTICATED IDENTITY MODEL
# ============================================

class AuthenticatedUser(BaseModel):

    model_config = ConfigDict(
        frozen=True,
        extra="forbid",
    )

    id: UUID

    email: str | None = None

    phone: str | None = None

    email_verified: bool = False

    phone_verified: bool = False

    is_anonymous: bool = False

    created_at: datetime | None = None

    last_sign_in_at: datetime | None = None


# ============================================
# AUTHENTICATION ERRORS
# ============================================

def unauthorized(
    message: str = (
        "Authentication is required."
    ),
) -> HTTPException:

    return HTTPException(
        status_code=401,
        detail=message,
        headers={
            "WWW-Authenticate": "Bearer",
        },
    )


def authentication_unavailable() -> HTTPException:

    return HTTPException(
        status_code=503,
        detail=(
            "Authentication service is "
            "temporarily unavailable."
        ),
    )


def forbidden(
    message: str = (
        "You do not have permission "
        "to perform this action."
    ),
) -> HTTPException:

    return HTTPException(
        status_code=403,
        detail=message,
    )


# ============================================
# ACCESS TOKEN FORMAT VALIDATION
# ============================================

def is_valid_access_token_format(
    token: str,
) -> bool:

    if not isinstance(token, str):

        return False

    if not token:

        return False

    if len(token) > MAX_ACCESS_TOKEN_LENGTH:

        return False

    return bool(
        TOKEN_PATTERN.fullmatch(token)
    )


# ============================================
# AUTHORIZATION HEADER EXTRACTION
# ============================================

def extract_bearer_token(
    authorization: str | None,
) -> str | None:

    if authorization is None:

        return None

    parts = authorization.split()

    if len(parts) != 2:

        raise unauthorized(
            "Invalid authorization header."
        )

    scheme, token = parts

    if scheme.lower() != "bearer":

        raise unauthorized(
            "Bearer authentication is required."
        )

    if not is_valid_access_token_format(
        token
    ):

        raise unauthorized(
            "Invalid access token."
        )

    return token


# ============================================
# REQUEST TOKEN EXTRACTION
# ============================================

def get_request_access_token(
    request: Request,
) -> str | None:

    authorization_headers = (
        request.headers.getlist(
            "authorization"
        )
    )

    if len(authorization_headers) > 1:

        raise unauthorized(
            "Multiple authorization headers "
            "are not permitted."
        )

    if not authorization_headers:

        return None

    return extract_bearer_token(
        authorization_headers[0]
    )


# ============================================
# SUPABASE USER RESPONSE MAPPING
# ============================================

def map_supabase_user(
    payload: dict[str, Any],
) -> AuthenticatedUser:

    return AuthenticatedUser(
        id=payload["id"],

        email=(
            payload.get("email")
            or None
        ),

        phone=(
            payload.get("phone")
            or None
        ),

        email_verified=bool(
            payload.get(
                "email_confirmed_at"
            )
        ),

        phone_verified=bool(
            payload.get(
                "phone_confirmed_at"
            )
        ),

        is_anonymous=bool(
            payload.get(
                "is_anonymous",
                False,
            )
        ),

        created_at=payload.get(
            "created_at"
        ),

        last_sign_in_at=payload.get(
            "last_sign_in_at"
        ),
    )


# ============================================
# SUPABASE TOKEN VERIFIER
# ============================================

class SupabaseTokenVerifier:

    def __init__(
        self,
        transport: (
            httpx.AsyncBaseTransport | None
        ) = None,
    ) -> None:

        self.transport = transport

        self.auth_user_url = (
            settings.supabase_url.rstrip("/")
            + "/auth/v1/user"
        )

        self.timeout = (
            settings.supabase_timeout_seconds
        )

    # ========================================
    # VERIFY ACCESS TOKEN WITH SUPABASE
    # ========================================

    async def verify(
        self,
        access_token: str,
    ) -> AuthenticatedUser:

        if not is_valid_access_token_format(
            access_token
        ):

            raise unauthorized(
                "Invalid access token."
            )

        headers = {
            "apikey": (
                settings.supabase_anon_key
                .get_secret_value()
            ),

            "Authorization": (
                f"Bearer {access_token}"
            ),

            "Accept": "application/json",
        }

        try:

            async with httpx.AsyncClient(
                timeout=self.timeout,

                verify=certifi.where(),

                follow_redirects=False,

                trust_env=False,

                transport=self.transport,
            ) as client:

                response = await client.get(
                    self.auth_user_url,
                    headers=headers,
                )

        except httpx.TimeoutException:

            logger.warning(
                "authentication_service_timeout"
            )

            raise authentication_unavailable()

        except httpx.RequestError as error:

            logger.warning(
                "authentication_service_failed",
                exception_type=(
                    type(error).__name__
                ),
            )

            raise authentication_unavailable()

        # ====================================
        # INVALID OR EXPIRED TOKEN
        # ====================================

        if response.status_code in {
            400,
            401,
            403,
        }:

            logger.warning(
                "access_token_rejected",
                upstream_status=(
                    response.status_code
                ),
            )

            raise unauthorized(
                "Invalid or expired access token."
            )

        # ====================================
        # UPSTREAM SERVICE FAILURE
        # ====================================

        if response.status_code != 200:

            logger.warning(
                "authentication_upstream_error",
                upstream_status=(
                    response.status_code
                ),
            )

            raise authentication_unavailable()

        # ====================================
        # VALIDATE AUTHENTICATED USER
        # ====================================

        try:

            payload = response.json()

            if not isinstance(
                payload,
                dict,
            ):

                raise ValueError(
                    "Invalid user response."
                )

            user = map_supabase_user(
                payload
            )

        except (
            ValueError,
            TypeError,
            KeyError,
        ) as error:

            logger.error(
                "authentication_response_invalid",
                exception_type=(
                    type(error).__name__
                ),
            )

            raise authentication_unavailable()

        # ====================================
        # ANONYMOUS ACCOUNT PROTECTION
        # ====================================

        if user.is_anonymous:

            raise forbidden(
                "A registered customer "
                "account is required."
            )

        logger.debug(
            "access_token_verified"
        )

        return user


# ============================================
# SHARED TOKEN VERIFIER
# ============================================

token_verifier = SupabaseTokenVerifier()


# ============================================
# OPTIONAL AUTHENTICATION DEPENDENCY
# ============================================

async def get_optional_current_user(
    request: Request,
) -> AuthenticatedUser | None:

    access_token = get_request_access_token(
        request
    )

    if access_token is None:

        return None

    cached_user = getattr(
        request.state,
        "authenticated_user",
        None,
    )

    if isinstance(
        cached_user,
        AuthenticatedUser,
    ):

        return cached_user

    user = await token_verifier.verify(
        access_token
    )

    request.state.authenticated_user = user

    request.state.user_id = str(
        user.id
    )

    return user


# ============================================
# REQUIRED AUTHENTICATION DEPENDENCY
# ============================================

async def get_current_user(
    request: Request,
) -> AuthenticatedUser:

    user = await get_optional_current_user(
        request
    )

    if user is None:

        raise unauthorized()

    return user


# ============================================
# VERIFIED EMAIL DEPENDENCY
# ============================================

async def get_verified_current_user(
    user: Annotated[
        AuthenticatedUser,
        Depends(get_current_user),
    ],
) -> AuthenticatedUser:

    if not user.email_verified:

        raise forbidden(
            "Please verify your email "
            "address before continuing."
        )

    return user


# ============================================
# OWNERSHIP VALIDATION
# ============================================

def ensure_resource_owner(
    user: AuthenticatedUser,
    owner_id: UUID | str,
) -> None:

    try:

        resource_owner_id = UUID(
            str(owner_id)
        )

    except (
        ValueError,
        TypeError,
        AttributeError,
    ):

        raise forbidden()

    if user.id != resource_owner_id:

        raise forbidden()


# ============================================
# FASTAPI DEPENDENCY ALIASES
# ============================================

CurrentUser = Annotated[
    AuthenticatedUser,
    Depends(get_current_user),
]

OptionalCurrentUser = Annotated[
    AuthenticatedUser | None,
    Depends(get_optional_current_user),
]

VerifiedCurrentUser = Annotated[
    AuthenticatedUser,
    Depends(get_verified_current_user),
]


# ============================================
# SAFE AUTHENTICATION CONFIGURATION
# ============================================

def get_authentication_configuration() -> dict:

    return {
        "provider": "supabase",
        "authenticationType": "bearer",
        "verificationMode": "remote",
        "tlsVerification": True,
        "anonymousAccountsAllowed": False,
        "maxAccessTokenLength": (
            MAX_ACCESS_TOKEN_LENGTH
        ),
        "trustClientUserIdentity": False,
        "trustClientRole": False,
        "requestScopedIdentity": True,
    }