from __future__ import annotations

from typing import Any

from pydantic import ValidationError

from app.core.exceptions import (
    DatabaseException,
    ConflictException,
)

from app.core.logging import get_logger

from app.security.authorization import (
    AuthorizedUser,
    UserRole,
    Permission,
    ensure_role,
    ensure_permission,
)

from app.repositories.customer_repository import (
    CustomerRepository,
    customer_repository,
)

from app.repositories.address_repository import (
    AddressRepository,
    address_repository,
)

from app.schemas.customer import (
    CustomerProfile,
    CustomerAddressSummary,
    CustomerPreferences,
    CustomerProfileResponse,
    CustomerProfileUpdateResponse,
    CustomerPreferencesResponse,
    CustomerPreferencesUpdateResponse,
    UpdateCustomerProfileRequest,
    UpdateCustomerPreferencesRequest,
)


# ============================================
# AUTOHEAL AI
# Customer Profile Service
# ============================================


logger = get_logger(
    "autoheal.services.customers"
)


# ============================================
# CUSTOMER SERVICE
# ============================================


class CustomerService:

    def __init__(
        self,
        repository: CustomerRepository | None = None,
        address_repository_instance: AddressRepository | None = None,
    ) -> None:

        self.repository = (
            repository
            if repository is not None
            else customer_repository
        )

        self.address_repository = (
            address_repository_instance
            if address_repository_instance is not None
            else address_repository
        )

    # ========================================
    # CUSTOMER AUTHORIZATION
    # ========================================

    @staticmethod
    def authorize_customer(
        customer: AuthorizedUser,
        permission: Permission,
    ) -> None:

        ensure_role(
            customer,
            UserRole.CUSTOMER,
        )

        ensure_permission(
            customer,
            permission,
        )

    # ========================================
    # PROFILE AVAILABILITY
    # ========================================

    @staticmethod
    def require_profile(
        profile: dict[str, Any] | None,
    ) -> dict[str, Any]:

        if profile is None:

            raise ConflictException(
                message=(
                    "Your customer profile is "
                    "currently unavailable."
                ),
                code="CUSTOMER_PROFILE_UNAVAILABLE",
            )

        return profile

    # ========================================
    # CUSTOMER SAVED ADDRESSES
    # ========================================

    async def get_customer_addresses(
        self,
        customer: AuthorizedUser,
    ) -> list[CustomerAddressSummary]:

        self.authorize_customer(
            customer,
            Permission.ADDRESS_MANAGE_OWN,
        )

        result = await (
            self.address_repository.get_addresses(
                customer.id
            )
        )

        addresses: list[CustomerAddressSummary] = []

        try:

            for address in result.addresses:

                if address.userId != customer.id:

                    logger.error(
                        "customer_address_ownership_mismatch"
                    )

                    raise DatabaseException()

                summary = (
                    CustomerAddressSummary.model_validate(
                        address.model_dump(
                            mode="python"
                        )
                    )
                )

                addresses.append(summary)

            if len(addresses) != result.total:

                logger.error(
                    "customer_address_count_mismatch"
                )

                raise DatabaseException()

            return addresses

        except (
            ValidationError,
            TypeError,
            ValueError,
        ) as error:

            logger.error(
                "customer_address_mapping_failed",
                exception_type=type(error).__name__,
            )

            raise DatabaseException() from error

    # ========================================
    # DATABASE PROFILE MAPPING
    # ========================================

    def build_customer_profile(
        self,
        customer: AuthorizedUser,
        profile: dict[str, Any],
        addresses: list[CustomerAddressSummary],
    ) -> CustomerProfile:

        profile = (
            self.repository.verify_profile_identity(
                profile,
                customer.id,
            )
        )

        if (
            profile.get("role") != "customer"
            or profile.get("status") != "active"
        ):

            raise ConflictException(
                message=(
                    "Your customer account is "
                    "currently unavailable."
                ),
                code="CUSTOMER_ACCOUNT_UNAVAILABLE",
            )

        try:

            preferences = (
                CustomerPreferences.model_validate(
                    self.repository
                    .validate_stored_preferences(
                        profile.get("preferences")
                    )
                )
            )

            identity = customer.identity

            profile_phone = profile.get(
                "phone"
            )

            phone_verified = bool(
                identity.phone_verified
                and identity.phone
                and profile_phone
                and identity.phone == profile_phone
            )

            if any(
                address.userId != customer.id
                for address in addresses
            ):

                logger.error(
                    "customer_profile_address_ownership_mismatch"
                )

                raise DatabaseException()

            return CustomerProfile(
                id=customer.id,

                email=identity.email or "",

                fullName=profile["full_name"],

                phone=profile_phone,

                avatarUrl=profile.get(
                    "avatar_url"
                ),

                role=profile["role"],

                status=profile["status"],

                emailVerified=(
                    identity.email_verified
                ),

                phoneVerified=phone_verified,

                addresses=addresses,

                preferences=preferences,

                createdAt=profile[
                    "created_at"
                ],

                updatedAt=profile[
                    "updated_at"
                ],

                lastLoginAt=(
                    identity.last_sign_in_at
                ),
            )

        except (
            ValidationError,
            KeyError,
            TypeError,
            ValueError,
        ) as error:

            logger.error(
                "customer_profile_mapping_failed",
                exception_type=type(error).__name__,
            )

            raise DatabaseException() from error

    # ========================================
    # GET CUSTOMER PROFILE
    # ========================================

    async def get_profile(
        self,
        customer: AuthorizedUser,
    ) -> CustomerProfileResponse:

        self.authorize_customer(
            customer,
            Permission.PROFILE_READ_OWN,
        )

        profile = await (
            self.repository.get_profile(
                customer.id
            )
        )

        profile = self.require_profile(
            profile
        )

        addresses = await (
            self.get_customer_addresses(
                customer
            )
        )

        user = self.build_customer_profile(
            customer,
            profile,
            addresses,
        )

        return CustomerProfileResponse(
            user=user
        )

    # ========================================
    # GET CURRENT CUSTOMER ACCOUNT
    # ========================================

    async def get_current_customer(
        self,
        customer: AuthorizedUser,
    ) -> CustomerProfileResponse:

        return await self.get_profile(
            customer
        )

    # ========================================
    # UPDATE CUSTOMER PROFILE
    # ========================================

    async def update_profile(
        self,
        customer: AuthorizedUser,
        request: UpdateCustomerProfileRequest,
    ) -> CustomerProfileUpdateResponse:

        self.authorize_customer(
            customer,
            Permission.PROFILE_UPDATE_OWN,
        )

        addresses = await (
            self.get_customer_addresses(
                customer
            )
        )

        updated_profile = await (
            self.repository.update_profile(
                customer.id,
                request,
            )
        )

        user = self.build_customer_profile(
            customer,
            updated_profile,
            addresses,
        )

        logger.info(
            "customer_profile_service_updated",
            updated_fields=sorted(
                request.model_fields_set
            ),
        )

        return CustomerProfileUpdateResponse(
            success=True,

            message=(
                "Customer profile updated successfully."
            ),

            user=user,
        )

    # ========================================
    # GET CUSTOMER PREFERENCES
    # ========================================

    async def get_preferences(
        self,
        customer: AuthorizedUser,
    ) -> CustomerPreferencesResponse:

        self.authorize_customer(
            customer,
            Permission.PROFILE_READ_OWN,
        )

        preferences = await (
            self.repository.get_preferences(
                customer.id
            )
        )

        if preferences is None:

            raise ConflictException(
                message=(
                    "Your customer preferences "
                    "are currently unavailable."
                ),
                code="CUSTOMER_PREFERENCES_UNAVAILABLE",
            )

        try:

            validated_preferences = (
                CustomerPreferences.model_validate(
                    preferences
                )
            )

        except ValidationError as error:

            logger.error(
                "customer_preferences_mapping_failed"
            )

            raise DatabaseException() from error

        return CustomerPreferencesResponse(
            preferences=validated_preferences
        )

    # ========================================
    # UPDATE CUSTOMER PREFERENCES
    # ========================================

    async def update_preferences(
        self,
        customer: AuthorizedUser,
        request: UpdateCustomerPreferencesRequest,
    ) -> CustomerPreferencesUpdateResponse:

        self.authorize_customer(
            customer,
            Permission.PROFILE_UPDATE_OWN,
        )

        preferences = await (
            self.repository.update_preferences(
                customer.id,
                request,
            )
        )

        try:

            validated_preferences = (
                CustomerPreferences.model_validate(
                    preferences
                )
            )

        except ValidationError as error:

            logger.error(
                "updated_preferences_mapping_failed"
            )

            raise DatabaseException() from error

        logger.info(
            "customer_preferences_service_updated",
            updated_fields=sorted(
                request.model_fields_set
            ),
        )

        return CustomerPreferencesUpdateResponse(
            success=True,

            message=(
                "Customer preferences updated successfully."
            ),

            preferences=validated_preferences,
        )


# ============================================
# SHARED CUSTOMER SERVICE
# ============================================


customer_service = CustomerService()


# ============================================
# SERVICE DEPENDENCY
# ============================================


def get_customer_service() -> CustomerService:

    return customer_service


# ============================================
# PUBLIC EXPORTS
# ============================================


__all__ = [
    "CustomerService",
    "customer_service",
    "get_customer_service",
]