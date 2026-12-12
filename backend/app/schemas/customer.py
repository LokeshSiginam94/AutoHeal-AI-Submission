from __future__ import annotations

import re

from datetime import datetime
from typing import Literal
from urllib.parse import urlsplit
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    field_validator,
    model_validator,
)


# ============================================
# AUTOHEAL AI
# Customer Profile Schemas
# ============================================

CustomerRole = Literal[
    "customer",
    "admin",
    "operator",
]

CustomerStatus = Literal[
    "active",
    "inactive",
    "suspended",
]

AddressType = Literal[
    "home",
    "work",
    "other",
]


# ============================================
# SHARED SCHEMA CONFIGURATION
# ============================================

class CustomerSchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
        populate_by_name=True,
    )


# ============================================
# CUSTOMER PREFERENCES
# ============================================

class CustomerPreferences(CustomerSchema):

    language: str = Field(
        default="en",
        min_length=2,
        max_length=16,
    )

    currency: Literal["INR"] = "INR"

    emailNotifications: StrictBool = True

    pushNotifications: StrictBool = True

    orderUpdates: StrictBool = True

    recoveryUpdates: StrictBool = True

    promotionalEmails: StrictBool = False


# ============================================
# UPDATE CUSTOMER PREFERENCES
# ============================================

class UpdateCustomerPreferencesRequest(
    CustomerSchema
):

    language: str | None = Field(
        default=None,
        min_length=2,
        max_length=16,
    )

    currency: Literal["INR"] | None = None

    emailNotifications: StrictBool | None = None

    pushNotifications: StrictBool | None = None

    orderUpdates: StrictBool | None = None

    recoveryUpdates: StrictBool | None = None

    promotionalEmails: StrictBool | None = None

    @field_validator("language")
    @classmethod
    def validate_language(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:
            return value

        if not re.fullmatch(
            r"[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?",
            value,
        ):
            raise ValueError(
                "Invalid language identifier."
            )

        return value

    @model_validator(mode="after")
    def validate_update(
        self,
    ) -> UpdateCustomerPreferencesRequest:

        if not self.model_fields_set:
            raise ValueError(
                "At least one preference is required."
            )

        for field_name in self.model_fields_set:

            if getattr(self, field_name) is None:
                raise ValueError(
                    f"{field_name} cannot be null."
                )

        return self

    def to_database_update(self) -> dict:

        return self.model_dump(
            exclude_unset=True,
            exclude_none=True,
            mode="json",
        )


# ============================================
# CUSTOMER ADDRESS SUMMARY
# ============================================

class CustomerAddressSummary(CustomerSchema):

    id: UUID

    userId: UUID

    fullName: str

    phone: str

    email: str | None = None

    addressLine1: str

    addressLine2: str | None = None

    landmark: str | None = None

    city: str

    state: str

    postalCode: str

    country: str

    type: AddressType

    isDefault: bool = False


# ============================================
# CUSTOMER PROFILE RESPONSE
# ============================================

class CustomerProfile(CustomerSchema):

    id: UUID

    email: str

    fullName: str

    phone: str | None = None

    avatarUrl: str | None = None

    role: CustomerRole

    status: CustomerStatus

    emailVerified: bool = False

    phoneVerified: bool = False

    addresses: list[
        CustomerAddressSummary
    ] = Field(
        default_factory=list
    )

    preferences: CustomerPreferences = Field(
        default_factory=CustomerPreferences
    )

    createdAt: datetime

    updatedAt: datetime

    lastLoginAt: datetime | None = None


# ============================================
# UPDATE CUSTOMER PROFILE
# ============================================

class UpdateCustomerProfileRequest(
    CustomerSchema
):

    fullName: str | None = Field(
        default=None,
        min_length=2,
        max_length=100,
    )

    phone: str | None = Field(
        default=None,
        max_length=32,
    )

    avatarUrl: str | None = Field(
        default=None,
        max_length=2048,
    )

    # ========================================
    # FULL NAME VALIDATION
    # ========================================

    @field_validator("fullName")
    @classmethod
    def validate_full_name(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:
            return value

        normalized = " ".join(
            value.split()
        )

        if len(normalized) < 2:
            raise ValueError(
                "Full name must contain at least "
                "two characters."
            )

        if not any(
            character.isalpha()
            for character in normalized
        ):
            raise ValueError(
                "Full name must contain letters."
            )

        if any(
            ord(character) < 32
            or ord(character) == 127
            for character in normalized
        ):
            raise ValueError(
                "Full name contains invalid characters."
            )

        return normalized

    # ========================================
    # PHONE NUMBER VALIDATION
    # ========================================

    @field_validator("phone")
    @classmethod
    def validate_phone(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:
            return None

        if not value.strip():
            return None

        normalized = re.sub(
            r"[\s()\-]",
            "",
            value,
        )

        if re.fullmatch(
            r"[6-9][0-9]{9}",
            normalized,
        ):
            return f"+91{normalized}"

        if re.fullmatch(
            r"91[6-9][0-9]{9}",
            normalized,
        ):
            return f"+{normalized}"

        if re.fullmatch(
            r"\+91[6-9][0-9]{9}",
            normalized,
        ):
            return normalized

        if normalized.startswith("+91"):
            raise ValueError(
                "Enter a valid Indian mobile number."
            )

        if re.fullmatch(
            r"\+[1-9][0-9]{7,14}",
            normalized,
        ):
            return normalized

        raise ValueError(
            "Enter a valid phone number."
        )

    # ========================================
    # AVATAR URL VALIDATION
    # ========================================

    @field_validator("avatarUrl")
    @classmethod
    def validate_avatar_url(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:
            return None

        if not value.strip():
            return None

        if any(
            ord(character) < 32
            or ord(character) == 127
            or character.isspace()
            for character in value
        ):
            raise ValueError(
                "Invalid avatar URL."
            )

        try:

            parsed = urlsplit(value)

            if (
                parsed.scheme != "https"
                or not parsed.hostname
                or parsed.username is not None
                or parsed.password is not None
                or "\\" in value
            ):
                raise ValueError(
                    "Avatar URL must be a valid "
                    "HTTPS URL."
                )

            _ = parsed.port

        except ValueError as error:

            raise ValueError(
                "Avatar URL must be a valid HTTPS URL."
            ) from error

        return value

    # ========================================
    # PROFILE UPDATE VALIDATION
    # ========================================

    @model_validator(mode="after")
    def validate_update(
        self,
    ) -> UpdateCustomerProfileRequest:

        if not self.model_fields_set:
            raise ValueError(
                "At least one profile field is required."
            )

        if (
            "fullName" in self.model_fields_set
            and self.fullName is None
        ):
            raise ValueError(
                "Full name cannot be null."
            )

        return self

    # ========================================
    # DATABASE FIELD MAPPING
    # ========================================

    def to_database_update(self) -> dict:

        field_mapping = {
            "fullName": "full_name",
            "phone": "phone",
            "avatarUrl": "avatar_url",
        }

        submitted_fields = self.model_dump(
            exclude_unset=True,
            mode="json",
        )

        return {
            field_mapping[field_name]: value
            for field_name, value
            in submitted_fields.items()
        }


# ============================================
# PROFILE OPERATION RESPONSES
# ============================================

class CustomerProfileResponse(CustomerSchema):

    user: CustomerProfile


class CustomerProfileUpdateResponse(
    CustomerSchema
):

    success: Literal[True] = True

    message: str = (
        "Customer profile updated successfully."
    )

    user: CustomerProfile


class CustomerPreferencesResponse(
    CustomerSchema
):

    preferences: CustomerPreferences


class CustomerPreferencesUpdateResponse(
    CustomerSchema
):

    success: Literal[True] = True

    message: str = (
        "Customer preferences updated successfully."
    )

    preferences: CustomerPreferences


# ============================================
# PUBLIC EXPORTS
# ============================================

__all__ = [
    "CustomerRole",
    "CustomerStatus",
    "AddressType",
    "CustomerSchema",
    "CustomerPreferences",
    "UpdateCustomerPreferencesRequest",
    "CustomerAddressSummary",
    "CustomerProfile",
    "UpdateCustomerProfileRequest",
    "CustomerProfileResponse",
    "CustomerProfileUpdateResponse",
    "CustomerPreferencesResponse",
    "CustomerPreferencesUpdateResponse",
]