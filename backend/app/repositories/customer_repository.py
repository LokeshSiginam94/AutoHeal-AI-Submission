from __future__ import annotations

from typing import Any
from uuid import UUID

from pydantic import ValidationError

from app.core.exceptions import (
    DatabaseException,
    ConflictException,
)

from app.core.logging import get_logger

from app.db.client import (
    SupabaseDatabaseClient,
    database_client,
)

from app.schemas.customer import (
    CustomerPreferences,
    UpdateCustomerProfileRequest,
    UpdateCustomerPreferencesRequest,
)


# ============================================
# AUTOHEAL AI
# Customer Profile Repository
# Profile and Atomic Preference Operations
# ============================================

logger = get_logger(
    "autoheal.repositories.customer"
)


# ============================================
# DATABASE CONFIGURATION
# ============================================

PROFILE_TABLE = "profiles"

UPDATE_PREFERENCES_FUNCTION = (
    "update_customer_preferences"
)

PROFILE_COLUMNS = ",".join([
    "id",
    "email",
    "full_name",
    "phone",
    "avatar_url",
    "role",
    "status",
    "preferences",
    "created_at",
    "updated_at",
])

ALLOWED_PROFILE_UPDATE_FIELDS = frozenset({
    "full_name",
    "phone",
    "avatar_url",
})

ALLOWED_PREFERENCE_UPDATE_FIELDS = frozenset({
    "language",
    "currency",
    "emailNotifications",
    "pushNotifications",
    "orderUpdates",
    "recoveryUpdates",
    "promotionalEmails",
})


# ============================================
# CUSTOMER REPOSITORY
# ============================================

class CustomerRepository:

    def __init__(
        self,
        database: SupabaseDatabaseClient | None = None,
    ) -> None:

        self.database = (
            database
            if database is not None
            else database_client
        )

    # ========================================
    # VALIDATE CUSTOMER IDENTITY
    # ========================================

    @staticmethod
    def normalize_customer_id(
        customer_id: UUID | str,
    ) -> UUID:

        try:

            normalized = UUID(
                str(customer_id)
            )

        except (
            ValueError,
            TypeError,
            AttributeError,
        ) as error:

            raise ValueError(
                "Invalid customer identifier."
            ) from error

        if normalized.int == 0:

            raise ValueError(
                "Invalid customer identifier."
            )

        return normalized

    # ========================================
    # BUILD OWNERSHIP FILTER
    # ========================================

    @classmethod
    def build_customer_filter(
        cls,
        customer_id: UUID | str,
        *,
        active_only: bool = True,
    ) -> dict[str, str]:

        normalized_id = (
            cls.normalize_customer_id(
                customer_id
            )
        )

        filters = {
            "id": f"eq.{normalized_id}",
            "role": "eq.customer",
        }

        if active_only:

            filters["status"] = "eq.active"

        return filters

    # ========================================
    # VERIFY RETURNED PROFILE
    # ========================================

    @classmethod
    def verify_profile_identity(
        cls,
        profile: dict[str, Any],
        customer_id: UUID | str,
    ) -> dict[str, Any]:

        expected_id = (
            cls.normalize_customer_id(
                customer_id
            )
        )

        if not isinstance(profile, dict):

            raise DatabaseException()

        try:

            returned_id = UUID(
                str(profile["id"])
            )

        except (
            KeyError,
            ValueError,
            TypeError,
        ) as error:

            raise DatabaseException() from error

        if returned_id != expected_id:

            logger.error(
                "customer_profile_identity_mismatch"
            )

            raise DatabaseException()

        return profile

    # ========================================
    # GET CUSTOMER PROFILE
    # ========================================

    async def get_profile(
        self,
        customer_id: UUID | str,
    ) -> dict[str, Any] | None:

        normalized_id = (
            self.normalize_customer_id(
                customer_id
            )
        )

        profile = await self.database.select_one(
            table=PROFILE_TABLE,

            columns=PROFILE_COLUMNS,

            filters=self.build_customer_filter(
                normalized_id
            ),
        )

        if profile is None:

            return None

        profile = self.verify_profile_identity(
            profile,
            normalized_id,
        )

        if (
            profile.get("status") != "active"
            or profile.get("role") != "customer"
        ):

            return None

        return profile

    # ========================================
    # CHECK PROFILE EXISTENCE
    # ========================================

    async def profile_exists(
        self,
        customer_id: UUID | str,
    ) -> bool:

        profile = await self.get_profile(
            customer_id
        )

        return profile is not None

    # ========================================
    # VALIDATE PROFILE UPDATE FIELDS
    # ========================================

    @staticmethod
    def validate_profile_update_fields(
        updates: dict[str, Any],
    ) -> dict[str, Any]:

        if not isinstance(updates, dict):

            raise ValueError(
                "Profile updates must be an object."
            )

        if not updates:

            raise ValueError(
                "Profile updates cannot be empty."
            )

        submitted_fields = set(
            updates.keys()
        )

        unauthorized_fields = (
            submitted_fields
            - ALLOWED_PROFILE_UPDATE_FIELDS
        )

        if unauthorized_fields:

            raise ValueError(
                "Protected profile fields "
                "cannot be modified."
            )

        return dict(updates)

    # ========================================
    # UPDATE CUSTOMER PROFILE
    # ========================================

    async def update_profile(
        self,
        customer_id: UUID | str,
        request: UpdateCustomerProfileRequest,
    ) -> dict[str, Any]:

        normalized_id = (
            self.normalize_customer_id(
                customer_id
            )
        )

        if not isinstance(
            request,
            UpdateCustomerProfileRequest,
        ):

            raise TypeError(
                "A validated profile update "
                "request is required."
            )

        updates = (
            self.validate_profile_update_fields(
                request.to_database_update()
            )
        )

        reverse_mapping = {
            "full_name": "fullName",
            "phone": "phone",
            "avatar_url": "avatarUrl",
        }

        validated_request = (
            UpdateCustomerProfileRequest.model_validate(
                {
                    reverse_mapping[key]: value
                    for key, value in updates.items()
                }
            )
        )

        updates = (
            validated_request.to_database_update()
        )

        result = await self.database.update(
            table=PROFILE_TABLE,

            data=updates,

            filters=self.build_customer_filter(
                normalized_id
            ),
        )

        if not isinstance(result, list):

            raise DatabaseException()

        if len(result) == 0:

            raise ConflictException(
                message=(
                    "The customer profile is unavailable "
                    "or no longer active."
                ),
                code="CUSTOMER_PROFILE_UNAVAILABLE",
            )

        if len(result) != 1:

            logger.error(
                "unexpected_customer_update_count",
                affected_rows=len(result),
            )

            raise DatabaseException()

        profile = self.verify_profile_identity(
            result[0],
            normalized_id,
        )

        if (
            profile.get("status") != "active"
            or profile.get("role") != "customer"
        ):

            raise ConflictException(
                message=(
                    "The customer account is no longer "
                    "available."
                ),
                code="CUSTOMER_ACCOUNT_UNAVAILABLE",
            )

        logger.info(
            "customer_profile_updated",
            updated_fields=sorted(
                updates.keys()
            ),
        )

        return profile

    # ========================================
    # VALIDATE STORED PREFERENCES
    # ========================================

    @staticmethod
    def validate_stored_preferences(
        preferences: Any,
    ) -> dict[str, Any]:

        if not isinstance(
            preferences,
            dict,
        ):

            logger.error(
                "invalid_customer_preferences"
            )

            raise DatabaseException()

        try:

            validated = (
                CustomerPreferences.model_validate(
                    preferences
                )
            )

        except ValidationError as error:

            logger.error(
                "customer_preferences_schema_mismatch"
            )

            raise DatabaseException() from error

        return validated.model_dump(
            mode="json"
        )

    # ========================================
    # GET CUSTOMER PREFERENCES
    # ========================================

    async def get_preferences(
        self,
        customer_id: UUID | str,
    ) -> dict[str, Any] | None:

        profile = await self.get_profile(
            customer_id
        )

        if profile is None:

            return None

        return self.validate_stored_preferences(
            profile.get("preferences")
        )

    # ========================================
    # VALIDATE PREFERENCE UPDATE FIELDS
    # ========================================

    @staticmethod
    def validate_preference_update_fields(
        updates: dict[str, Any],
    ) -> dict[str, Any]:

        if not isinstance(updates, dict):

            raise ValueError(
                "Preference updates must be an object."
            )

        if not updates:

            raise ValueError(
                "Preference updates cannot be empty."
            )

        submitted_fields = set(
            updates.keys()
        )

        unauthorized_fields = (
            submitted_fields
            - ALLOWED_PREFERENCE_UPDATE_FIELDS
        )

        if unauthorized_fields:

            raise ValueError(
                "Unsupported customer preference."
            )

        validated = (
            UpdateCustomerPreferencesRequest
            .model_validate(updates)
        )

        return validated.to_database_update()

    # ========================================
    # ATOMIC CUSTOMER PREFERENCES UPDATE
    # ========================================

    async def update_preferences(
        self,
        customer_id: UUID | str,
        request: UpdateCustomerPreferencesRequest,
    ) -> dict[str, Any]:

        normalized_id = (
            self.normalize_customer_id(
                customer_id
            )
        )

        if not isinstance(
            request,
            UpdateCustomerPreferencesRequest,
        ):

            raise TypeError(
                "A validated preference update "
                "request is required."
            )

        updates = (
            self.validate_preference_update_fields(
                request.to_database_update()
            )
        )

        # The PostgreSQL function performs the
        # active-customer check and atomic JSONB
        # merge in a single database operation.
        #
        # Do not replace this with a read-modify-
        # write operation in Python.

        result = await self.database.rpc(
            function_name=(
                UPDATE_PREFERENCES_FUNCTION
            ),

            arguments={
                "p_customer_id": str(
                    normalized_id
                ),

                "p_preferences": updates,
            },
        )

        preferences = (
            self.validate_stored_preferences(
                result
            )
        )

        # Verify that the database returned
        # the requested preference values.

        for field_name, expected_value in (
            updates.items()
        ):

            if (
                field_name not in preferences
                or preferences[field_name]
                    != expected_value
            ):

                logger.error(
                    "customer_preference_verification_failed",
                    preference_field=field_name,
                )

                raise DatabaseException()

        logger.info(
            "customer_preferences_updated",
            updated_fields=sorted(
                updates.keys()
            ),
        )

        return preferences


# ============================================
# SHARED REPOSITORY INSTANCE
# ============================================

customer_repository = CustomerRepository()


# ============================================
# REPOSITORY DEPENDENCY
# ============================================

def get_customer_repository() -> CustomerRepository:

    return customer_repository


# ============================================
# PUBLIC EXPORTS
# ============================================

__all__ = [
    "PROFILE_TABLE",
    "PROFILE_COLUMNS",
    "UPDATE_PREFERENCES_FUNCTION",
    "ALLOWED_PROFILE_UPDATE_FIELDS",
    "ALLOWED_PREFERENCE_UPDATE_FIELDS",
    "CustomerRepository",
    "customer_repository",
    "get_customer_repository",
]