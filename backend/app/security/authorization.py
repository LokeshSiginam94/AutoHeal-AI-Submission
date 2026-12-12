from __future__ import annotations

from enum import Enum
from typing import Annotated, Any
from uuid import UUID

import certifi
import httpx

from fastapi import Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict

from app.core.config import get_settings
from app.core.logging import get_logger

from app.security.authentication import (
    AuthenticatedUser,
    get_verified_current_user,
    forbidden,
)


# ============================================
# AUTOHEAL AI
# Database-Backed Authorization and RBAC
# ============================================

settings = get_settings()

logger = get_logger("autoheal.authorization")


# ============================================
# USER ROLES
# ============================================

class UserRole(str, Enum):

    CUSTOMER = "customer"

    ADMIN = "admin"

    OPERATOR = "operator"


# ============================================
# ACCOUNT STATUS
# ============================================

class AccountStatus(str, Enum):

    ACTIVE = "active"

    INACTIVE = "inactive"

    SUSPENDED = "suspended"


# ============================================
# APPLICATION PERMISSIONS
# ============================================

class Permission(str, Enum):

    CATALOG_READ = "catalog:read"

    CATALOG_MANAGE = "catalog:manage"

    PROFILE_READ_OWN = "profile:read_own"

    PROFILE_UPDATE_OWN = "profile:update_own"

    ADDRESS_MANAGE_OWN = "address:manage_own"

    CART_MANAGE_OWN = "cart:manage_own"

    CHECKOUT_CREATE = "checkout:create"

    ORDER_READ_OWN = "order:read_own"

    ORDER_CANCEL_OWN = "order:cancel_own"

    ORDER_READ_ALL = "order:read_all"

    ORDER_MANAGE = "order:manage"

    INVENTORY_READ = "inventory:read"

    INVENTORY_MANAGE = "inventory:manage"

    RECOVERY_READ_OWN = "recovery:read_own"

    RECOVERY_READ_ALL = "recovery:read_all"

    RECOVERY_MANAGE = "recovery:manage"

    RECOVERY_APPROVE = "recovery:approve"

    PASSPORT_READ_OWN = "passport:read_own"

    PASSPORT_READ_ALL = "passport:read_all"

    NOTIFICATION_READ_OWN = (
        "notification:read_own"
    )

    DASHBOARD_READ = "dashboard:read"

    METRICS_READ = "metrics:read"

    AUDIT_READ = "audit:read"

    CHAOS_EXECUTE = "chaos:execute"

    USER_MANAGE = "user:manage"

    SETTINGS_MANAGE = "settings:manage"


# ============================================
# ROLE PERMISSION DEFINITIONS
# ============================================

CUSTOMER_PERMISSIONS = frozenset({
    Permission.CATALOG_READ,

    Permission.PROFILE_READ_OWN,
    Permission.PROFILE_UPDATE_OWN,

    Permission.ADDRESS_MANAGE_OWN,

    Permission.CART_MANAGE_OWN,

    Permission.CHECKOUT_CREATE,

    Permission.ORDER_READ_OWN,
    Permission.ORDER_CANCEL_OWN,

    Permission.RECOVERY_READ_OWN,

    Permission.PASSPORT_READ_OWN,

    Permission.NOTIFICATION_READ_OWN,
})


OPERATOR_PERMISSIONS = frozenset({
    Permission.CATALOG_READ,

    Permission.PROFILE_READ_OWN,
    Permission.PROFILE_UPDATE_OWN,

    Permission.ORDER_READ_ALL,

    Permission.INVENTORY_READ,

    Permission.RECOVERY_READ_ALL,
    Permission.RECOVERY_MANAGE,

    Permission.PASSPORT_READ_ALL,

    Permission.DASHBOARD_READ,
    Permission.METRICS_READ,
    Permission.AUDIT_READ,

    Permission.NOTIFICATION_READ_OWN,
})


ADMIN_PERMISSIONS = frozenset(
    Permission
)


ROLE_PERMISSIONS = {
    UserRole.CUSTOMER: CUSTOMER_PERMISSIONS,

    UserRole.OPERATOR: OPERATOR_PERMISSIONS,

    UserRole.ADMIN: ADMIN_PERMISSIONS,
}


# ============================================
# DATABASE ACCOUNT MODEL
# ============================================

class AccountProfile(BaseModel):

    model_config = ConfigDict(
        frozen=True,
        extra="forbid",
    )

    id: UUID

    role: UserRole

    status: AccountStatus


# ============================================
# AUTHORIZED USER MODEL
# ============================================

class AuthorizedUser(BaseModel):

    model_config = ConfigDict(
        frozen=True,
        extra="forbid",
    )

    identity: AuthenticatedUser

    profile: AccountProfile

    @property
    def id(self) -> UUID:

        return self.identity.id

    @property
    def email(self) -> str | None:

        return self.identity.email

    @property
    def role(self) -> UserRole:

        return self.profile.role

    @property
    def status(self) -> AccountStatus:

        return self.profile.status

    @property
    def is_admin(self) -> bool:

        return self.role == UserRole.ADMIN

    @property
    def is_operator(self) -> bool:

        return self.role == UserRole.OPERATOR

    @property
    def is_customer(self) -> bool:

        return self.role == UserRole.CUSTOMER

    @property
    def permissions(
        self,
    ) -> frozenset[Permission]:

        if self.status != AccountStatus.ACTIVE:

            return frozenset()

        return ROLE_PERMISSIONS.get(
            self.role,
            frozenset(),
        )

    def has_permission(
        self,
        permission: Permission,
    ) -> bool:

        return permission in self.permissions

    def has_any_permission(
        self,
        *permissions: Permission,
    ) -> bool:

        return any(
            self.has_permission(permission)
            for permission in permissions
        )

    def has_all_permissions(
        self,
        *permissions: Permission,
    ) -> bool:

        return all(
            self.has_permission(permission)
            for permission in permissions
        )


# ============================================
# AUTHORIZATION ERRORS
# ============================================

def authorization_unavailable() -> HTTPException:

    return HTTPException(
        status_code=503,
        detail=(
            "Account authorization is "
            "temporarily unavailable."
        ),
    )


# ============================================
# ACCOUNT PROFILE VERIFICATION
# ============================================

class AccountAuthorizationService:

    def __init__(
        self,
        transport: (
            httpx.AsyncBaseTransport | None
        ) = None,
    ) -> None:

        self.transport = transport

        self.profile_url = (
            settings.supabase_url.rstrip("/")
            + "/rest/v1/profiles"
        )

        self.timeout = (
            settings.supabase_timeout_seconds
        )

    # ========================================
    # LOAD TRUSTED DATABASE PROFILE
    # ========================================

    async def get_profile(
        self,
        user_id: UUID,
    ) -> AccountProfile:

        headers = {
            "apikey": (
                settings.supabase_service_role_key
                .get_secret_value()
            ),

            "Accept": "application/json",

            "Accept-Profile": "public",
        }

        params = {
            "select": "id,role,status",

            "id": f"eq.{user_id}",

            "limit": "2",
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
                    self.profile_url,

                    headers=headers,

                    params=params,
                )

        except httpx.TimeoutException:

            logger.warning(
                "account_authorization_timeout"
            )

            raise authorization_unavailable()

        except httpx.RequestError as error:

            logger.warning(
                "account_authorization_failed",
                exception_type=(
                    type(error).__name__
                ),
            )

            raise authorization_unavailable()

        if response.status_code != 200:

            logger.error(
                "account_profile_lookup_failed",
                upstream_status=(
                    response.status_code
                ),
            )

            raise authorization_unavailable()

        # ====================================
        # VALIDATE DATABASE RESPONSE
        # ====================================

        try:

            rows = response.json()

            if not isinstance(rows, list):

                raise ValueError(
                    "Invalid profile response."
                )

            if not rows:

                raise forbidden(
                    "Your account profile "
                    "is unavailable."
                )

            if len(rows) != 1:

                raise ValueError(
                    "Unexpected profile count."
                )

            profile = AccountProfile.model_validate(
                rows[0]
            )

            if profile.id != user_id:

                raise ValueError(
                    "Profile identity mismatch."
                )

        except HTTPException:

            raise

        except (
            ValueError,
            TypeError,
            KeyError,
        ) as error:

            logger.error(
                "account_profile_response_invalid",
                exception_type=(
                    type(error).__name__
                ),
            )

            raise authorization_unavailable()

        return profile

    # ========================================
    # AUTHORIZE AUTHENTICATED ACCOUNT
    # ========================================

    async def authorize(
        self,
        identity: AuthenticatedUser,
    ) -> AuthorizedUser:

        if identity.is_anonymous:

            raise forbidden(
                "A registered account is required."
            )

        if not identity.email_verified:

            raise forbidden(
                "Email verification is required."
            )

        profile = await self.get_profile(
            identity.id
        )

        ensure_active_account(profile)

        user = AuthorizedUser(
            identity=identity,
            profile=profile,
        )

        logger.debug(
            "account_authorized",
            role=user.role.value,
        )

        return user


# ============================================
# ACCOUNT STATUS PROTECTION
# ============================================

def ensure_active_account(
    profile: AccountProfile,
) -> None:

    if profile.status == AccountStatus.SUSPENDED:

        logger.warning(
            "suspended_account_access_rejected"
        )

        raise forbidden(
            "Your account is suspended."
        )

    if profile.status != AccountStatus.ACTIVE:

        logger.warning(
            "inactive_account_access_rejected"
        )

        raise forbidden(
            "Your account is inactive."
        )


# ============================================
# SHARED AUTHORIZATION SERVICE
# ============================================

authorization_service = (
    AccountAuthorizationService()
)


# ============================================
# AUTHORIZED USER DEPENDENCY
# ============================================

async def get_authorized_user(
    request: Request,

    identity: Annotated[
        AuthenticatedUser,
        Depends(get_verified_current_user),
    ],
) -> AuthorizedUser:

    cached_user = getattr(
        request.state,
        "authorized_user",
        None,
    )

    if (
        isinstance(
            cached_user,
            AuthorizedUser,
        )
        and cached_user.id == identity.id
    ):

        ensure_active_account(
            cached_user.profile
        )

        return cached_user

    user = await (
        authorization_service.authorize(
            identity
        )
    )

    request.state.authorized_user = user

    request.state.user_id = str(user.id)

    request.state.user_role = user.role.value

    return user


# ============================================
# ROLE VALIDATION
# ============================================

def ensure_role(
    user: AuthorizedUser,
    *allowed_roles: UserRole,
) -> None:

    ensure_active_account(user.profile)

    if not allowed_roles:

        raise ValueError(
            "At least one role is required."
        )

    if user.role not in allowed_roles:

        logger.warning(
            "role_access_denied",
            role=user.role.value,
        )

        raise forbidden()


# ============================================
# PERMISSION VALIDATION
# ============================================

def ensure_permission(
    user: AuthorizedUser,
    permission: Permission,
) -> None:

    ensure_active_account(user.profile)

    if not user.has_permission(permission):

        logger.warning(
            "permission_access_denied",
            role=user.role.value,
            permission=permission.value,
        )

        raise forbidden()


def ensure_permissions(
    user: AuthorizedUser,
    *permissions: Permission,
) -> None:

    ensure_active_account(user.profile)

    if not permissions:

        raise ValueError(
            "At least one permission is required."
        )

    for permission in permissions:

        ensure_permission(
            user,
            permission,
        )


# ============================================
# ROLE DEPENDENCY FACTORY
# ============================================

def require_roles(
    *allowed_roles: UserRole,
):

    if not allowed_roles:

        raise ValueError(
            "At least one role is required."
        )

    async def dependency(
        user: Annotated[
            AuthorizedUser,
            Depends(get_authorized_user),
        ],
    ) -> AuthorizedUser:

        ensure_role(
            user,
            *allowed_roles,
        )

        return user

    return dependency


# ============================================
# PERMISSION DEPENDENCY FACTORY
# ============================================

def require_permissions(
    *permissions: Permission,
):

    if not permissions:

        raise ValueError(
            "At least one permission is required."
        )

    async def dependency(
        user: Annotated[
            AuthorizedUser,
            Depends(get_authorized_user),
        ],
    ) -> AuthorizedUser:

        ensure_permissions(
            user,
            *permissions,
        )

        return user

    return dependency


# ============================================
# CUSTOMER ACCESS
# ============================================

async def get_customer_user(
    user: Annotated[
        AuthorizedUser,
        Depends(get_authorized_user),
    ],
) -> AuthorizedUser:

    ensure_role(
        user,
        UserRole.CUSTOMER,
    )

    return user


# ============================================
# ADMIN ACCESS
# ============================================

async def get_admin_user(
    user: Annotated[
        AuthorizedUser,
        Depends(get_authorized_user),
    ],
) -> AuthorizedUser:

    ensure_role(
        user,
        UserRole.ADMIN,
    )

    return user


# ============================================
# OPERATIONAL STAFF ACCESS
# ============================================

async def get_staff_user(
    user: Annotated[
        AuthorizedUser,
        Depends(get_authorized_user),
    ],
) -> AuthorizedUser:

    ensure_role(
        user,
        UserRole.ADMIN,
        UserRole.OPERATOR,
    )

    return user


# ============================================
# RESOURCE OWNERSHIP PROTECTION
# ============================================

def ensure_authorized_owner(
    user: AuthorizedUser,

    owner_id: UUID | str,

    own_permission: Permission,

    elevated_permission: (
        Permission | None
    ) = None,
) -> None:

    ensure_active_account(user.profile)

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

    if user.id == resource_owner_id:

        ensure_permission(
            user,
            own_permission,
        )

        return

    if (
        elevated_permission is not None
        and user.role in {
            UserRole.ADMIN,
            UserRole.OPERATOR,
        }
        and user.has_permission(
            elevated_permission
        )
    ):

        return

    logger.warning(
        "resource_ownership_access_denied",
        role=user.role.value,
    )

    raise forbidden()


# ============================================
# CHAOS ENGINE AUTHORIZATION
# ============================================

async def get_chaos_authorized_user(
    user: Annotated[
        AuthorizedUser,
        Depends(get_admin_user),
    ],
) -> AuthorizedUser:

    ensure_permission(
        user,
        Permission.CHAOS_EXECUTE,
    )

    if (
        settings.is_production

        or not settings.enable_demo_mode

        or not settings.enable_chaos_engine
    ):

        raise forbidden(
            "Chaos engineering is disabled."
        )

    return user


# ============================================
# FASTAPI DEPENDENCY ALIASES
# ============================================

ActiveUser = Annotated[
    AuthorizedUser,
    Depends(get_authorized_user),
]

CustomerUser = Annotated[
    AuthorizedUser,
    Depends(get_customer_user),
]

AdminUser = Annotated[
    AuthorizedUser,
    Depends(get_admin_user),
]

StaffUser = Annotated[
    AuthorizedUser,
    Depends(get_staff_user),
]

ChaosAuthorizedUser = Annotated[
    AuthorizedUser,
    Depends(get_chaos_authorized_user),
]


# ============================================
# SAFE AUTHORIZATION CONFIGURATION
# ============================================

def get_authorization_configuration() -> dict[
    str,
    Any,
]:

    return {
        "authorizationType": "RBAC",

        "roleSource": "public.profiles",

        "roles": [
            role.value
            for role in UserRole
        ],

        "accountStatuses": [
            status.value
            for status in AccountStatus
        ],

        "totalPermissions": len(Permission),

        "rolePermissionCounts": {
            role.value: len(permissions)

            for role, permissions
            in ROLE_PERMISSIONS.items()
        },

        "trustClientRole": False,

        "databaseBackedRoles": True,

        "suspendedAccountProtection": True,

        "inactiveAccountProtection": True,

        "emailVerificationRequired": True,

        "resourceOwnershipProtection": True,

        "chaosProductionProtection": True,

        "requestScopedAuthorization": True,
    }