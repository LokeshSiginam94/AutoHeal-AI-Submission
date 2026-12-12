"""
AutoHeal AI
Customer Address Schemas

Request validation and response contracts
for customer delivery address management.

Aligned with PostgreSQL address constraints.
"""

from __future__ import annotations

import re

from typing import Literal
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
# ADDRESS CONSTANTS
# ============================================


AddressType = Literal[
    "home",
    "work",
    "other",
]


IndianState = Literal[
    "Andaman and Nicobar Islands",
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chandigarh",
    "Chhattisgarh",
    "Dadra and Nagar Haveli and Daman and Diu",
    "Delhi",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jammu and Kashmir",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Ladakh",
    "Lakshadweep",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Puducherry",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
]


from typing import get_args


SUPPORTED_INDIAN_STATES = frozenset(
    get_args(IndianState)
)

MAX_SAVED_ADDRESSES = 10

SUPPORTED_COUNTRY = "India"

MAX_FULL_NAME_LENGTH = 80

MAX_ADDRESS_LINE_LENGTH = 150

MAX_LANDMARK_LENGTH = 100

MAX_CITY_LENGTH = 80

MAX_EMAIL_LENGTH = 254


REQUIRED_ADDRESS_FIELDS = frozenset({
    "fullName",
    "phone",
    "addressLine1",
    "city",
    "state",
    "postalCode",
    "country",
    "type",
    "isDefault",
})


# ============================================
# VALIDATION HELPERS
# ============================================


def reject_control_characters(
    value: str,
) -> None:

    if any(
        ord(character) < 32
        or 127 <= ord(character) <= 159
        for character in value
    ):

        raise ValueError(
            "Control characters are not allowed."
        )


def normalize_text(value: str) -> str:

    reject_control_characters(value)

    return " ".join(value.split())


def normalize_name(value: str) -> str:

    value = normalize_text(value)

    if not 2 <= len(value) <= MAX_FULL_NAME_LENGTH:

        raise ValueError(
            "Full name must contain "
            "2 to 80 characters."
        )

    if not any(
        character.isalpha()
        for character in value
    ):

        raise ValueError(
            "Full name must contain letters."
        )

    return value


def normalize_phone(value: str) -> str:

    reject_control_characters(value)

    value = re.sub(
        r"[\s()-]",
        "",
        value,
    )

    if re.fullmatch(
        r"[6-9][0-9]{9}",
        value,
    ):

        value = "+91" + value

    elif re.fullmatch(
        r"91[6-9][0-9]{9}",
        value,
    ):

        value = "+" + value

    if not re.fullmatch(
        r"\+91[6-9][0-9]{9}",
        value,
    ):

        raise ValueError(
            "Enter a valid Indian mobile number."
        )

    return value


def normalize_email(
    value: str | None,
) -> str | None:

    if value is None:

        return None

    reject_control_characters(value)

    value = value.strip().lower()

    if not value:

        return None

    if len(value) > MAX_EMAIL_LENGTH:

        raise ValueError(
            "Email address is too long."
        )

    if not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+",
        value,
    ):

        raise ValueError(
            "Enter a valid email address."
        )

    return value


def normalize_postal_code(
    value: str,
) -> str:

    reject_control_characters(value)

    value = value.strip()

    if not re.fullmatch(
        r"[1-9][0-9]{5}",
        value,
    ):

        raise ValueError(
            "Enter a valid six-digit Indian PIN code."
        )

    return value


def normalize_country(
    value: str,
) -> str:

    reject_control_characters(value)

    if value.strip().casefold() != "india":

        raise ValueError(
            "Currently only Indian delivery "
            "addresses are supported."
        )

    return SUPPORTED_COUNTRY


def normalize_state(
    value: str,
) -> str:

    value = normalize_text(value)

    if value not in SUPPORTED_INDIAN_STATES:

        raise ValueError(
            "Select a valid Indian state "
            "or union territory."
        )

    return value


def normalize_city(
    value: str,
) -> str:

    value = normalize_text(value)

    if not 2 <= len(value) <= MAX_CITY_LENGTH:

        raise ValueError(
            "City must contain 2 to 80 characters."
        )

    if not any(
        character.isalpha()
        for character in value
    ):

        raise ValueError(
            "City must contain letters."
        )

    return value


# ============================================
# BASE SCHEMA
# ============================================


class AddressSchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
        populate_by_name=True,
    )


# ============================================
# SHARED ADDRESS FIELD VALIDATION
# ============================================


class AddressValidationSchema(AddressSchema):

    @field_validator(
        "fullName",
        "phone",
        "email",
        "addressLine1",
        "addressLine2",
        "landmark",
        "city",
        "state",
        "postalCode",
        "country",
        mode="before",
        check_fields=False,
    )
    @classmethod
    def validate_raw_text(
        cls,
        value,
    ):

        if value is None:

            return None

        if not isinstance(value, str):

            raise ValueError(
                "Address text fields must be strings."
            )

        reject_control_characters(value)

        return value

    @field_validator(
        "fullName",
        check_fields=False,
    )
    @classmethod
    def validate_full_name(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:

            return None

        return normalize_name(value)

    @field_validator(
        "phone",
        check_fields=False,
    )
    @classmethod
    def validate_phone(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:

            return None

        return normalize_phone(value)

    @field_validator(
        "email",
        check_fields=False,
    )
    @classmethod
    def validate_email(
        cls,
        value: str | None,
    ) -> str | None:

        return normalize_email(value)

    @field_validator(
        "addressLine1",
        check_fields=False,
    )
    @classmethod
    def validate_address_line_one(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:

            return None

        value = normalize_text(value)

        if not 5 <= len(value) <= MAX_ADDRESS_LINE_LENGTH:

            raise ValueError(
                "Address line 1 must contain "
                "5 to 150 characters."
            )

        return value

    @field_validator(
        "addressLine2",
        check_fields=False,
    )
    @classmethod
    def validate_address_line_two(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:

            return None

        value = normalize_text(value)

        if len(value) > MAX_ADDRESS_LINE_LENGTH:

            raise ValueError(
                "Address line 2 cannot exceed "
                "150 characters."
            )

        return value or None

    @field_validator(
        "landmark",
        check_fields=False,
    )
    @classmethod
    def validate_landmark(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:

            return None

        value = normalize_text(value)

        if len(value) > MAX_LANDMARK_LENGTH:

            raise ValueError(
                "Landmark cannot exceed "
                "100 characters."
            )

        return value or None

    @field_validator(
        "city",
        check_fields=False,
    )
    @classmethod
    def validate_city(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:

            return None

        return normalize_city(value)

    @field_validator(
        "state",
        mode="before",
        check_fields=False,
    )
    @classmethod
    def validate_state(
        cls,
        value,
    ):

        if value is None:

            return None

        if not isinstance(value, str):

            raise ValueError(
                "State must be a string."
            )

        return normalize_state(value)

    @field_validator(
        "postalCode",
        check_fields=False,
    )
    @classmethod
    def validate_postal_code(
        cls,
        value: str | None,
    ) -> str | None:

        if value is None:

            return None

        return normalize_postal_code(value)

    @field_validator(
        "country",
        mode="before",
        check_fields=False,
    )
    @classmethod
    def validate_country(
        cls,
        value,
    ):

        if value is None:

            return None

        if not isinstance(value, str):

            raise ValueError(
                "Country must be a string."
            )

        return normalize_country(value)


# ============================================
# CREATE ADDRESS REQUEST
# ============================================


class CreateAddressRequest(
    AddressValidationSchema
):

    fullName: str = Field(
        min_length=2,
        max_length=MAX_FULL_NAME_LENGTH,
    )

    phone: str = Field(
        min_length=10,
        max_length=32,
    )

    email: str | None = Field(
        default=None,
        max_length=MAX_EMAIL_LENGTH,
    )

    addressLine1: str = Field(
        min_length=5,
        max_length=MAX_ADDRESS_LINE_LENGTH,
    )

    addressLine2: str | None = Field(
        default=None,
        max_length=MAX_ADDRESS_LINE_LENGTH,
    )

    landmark: str | None = Field(
        default=None,
        max_length=MAX_LANDMARK_LENGTH,
    )

    city: str = Field(
        min_length=2,
        max_length=MAX_CITY_LENGTH,
    )

    state: IndianState

    postalCode: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^[1-9][0-9]{5}$",
    )

    country: Literal["India"] = SUPPORTED_COUNTRY

    type: AddressType = "home"

    isDefault: StrictBool = False

    def to_database_payload(self) -> dict:

        return self.model_dump(
            mode="json",
            exclude_none=True,
        )


# ============================================
# UPDATE ADDRESS REQUEST
# ============================================


class UpdateAddressRequest(
    AddressValidationSchema
):

    fullName: str | None = Field(
        default=None,
        min_length=2,
        max_length=MAX_FULL_NAME_LENGTH,
    )

    phone: str | None = Field(
        default=None,
        min_length=10,
        max_length=32,
    )

    email: str | None = Field(
        default=None,
        max_length=MAX_EMAIL_LENGTH,
    )

    addressLine1: str | None = Field(
        default=None,
        min_length=5,
        max_length=MAX_ADDRESS_LINE_LENGTH,
    )

    addressLine2: str | None = Field(
        default=None,
        max_length=MAX_ADDRESS_LINE_LENGTH,
    )

    landmark: str | None = Field(
        default=None,
        max_length=MAX_LANDMARK_LENGTH,
    )

    city: str | None = Field(
        default=None,
        min_length=2,
        max_length=MAX_CITY_LENGTH,
    )

    state: IndianState | None = None

    postalCode: str | None = Field(
        default=None,
        min_length=6,
        max_length=6,
        pattern=r"^[1-9][0-9]{5}$",
    )

    country: Literal["India"] | None = None

    type: AddressType | None = None

    isDefault: StrictBool | None = None

    @model_validator(mode="after")
    def validate_update(
        self,
    ) -> UpdateAddressRequest:

        if not self.model_fields_set:

            raise ValueError(
                "At least one address field "
                "must be provided."
            )

        for field in self.model_fields_set:

            if (
                field in REQUIRED_ADDRESS_FIELDS
                and getattr(self, field) is None
            ):

                raise ValueError(
                    f"{field} cannot be null."
                )

        return self

    def to_database_payload(self) -> dict:

        return self.model_dump(
            mode="json",
            exclude_unset=True,
        )


# ============================================
# CUSTOMER ADDRESS RESPONSE MODEL
# ============================================


class CustomerAddress(AddressSchema):

    id: UUID

    userId: UUID

    fullName: str = Field(
        min_length=2,
        max_length=MAX_FULL_NAME_LENGTH,
    )

    phone: str = Field(
        pattern=r"^\+91[6-9][0-9]{9}$",
    )

    email: str | None = Field(
        default=None,
        max_length=MAX_EMAIL_LENGTH,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    )

    addressLine1: str = Field(
        min_length=5,
        max_length=MAX_ADDRESS_LINE_LENGTH,
    )

    addressLine2: str | None = Field(
        default=None,
        min_length=1,
        max_length=MAX_ADDRESS_LINE_LENGTH,
    )

    landmark: str | None = Field(
        default=None,
        min_length=1,
        max_length=MAX_LANDMARK_LENGTH,
    )

    city: str = Field(
        min_length=2,
        max_length=MAX_CITY_LENGTH,
    )

    state: IndianState

    postalCode: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^[1-9][0-9]{5}$",
    )

    country: Literal["India"]

    type: AddressType

    isDefault: StrictBool

    @field_validator(
        "id",
        "userId",
    )
    @classmethod
    def validate_identity(
        cls,
        value: UUID,
    ) -> UUID:

        if value.int == 0:

            raise ValueError(
                "Invalid address identity."
            )

        return value

    @field_validator(
        "fullName",
        "phone",
        "email",
        "addressLine1",
        "addressLine2",
        "landmark",
        "city",
        "state",
        "postalCode",
        "country",
        mode="before",
    )
    @classmethod
    def validate_stored_text(
        cls,
        value,
    ):

        if value is None:

            return None

        if not isinstance(value, str):

            raise ValueError(
                "Invalid stored address field."
            )

        reject_control_characters(value)

        if value != value.strip():

            raise ValueError(
                "Stored address fields must be trimmed."
            )

        return value

    @field_validator("email")
    @classmethod
    def validate_stored_email(
        cls,
        value: str | None,
    ) -> str | None:

        if value is not None:

            if value != normalize_email(value):

                raise ValueError(
                    "Invalid stored email normalization."
                )

        return value


# ============================================
# ADDRESS LIST RESPONSE
# ============================================


class AddressListResponse(AddressSchema):

    addresses: list[CustomerAddress] = Field(
        max_length=MAX_SAVED_ADDRESSES,
    )

    total: int = Field(
        ge=0,
        le=MAX_SAVED_ADDRESSES,
    )

    defaultAddressId: UUID | None = None

    @model_validator(mode="after")
    def validate_address_list(
        self,
    ) -> AddressListResponse:

        if self.total != len(self.addresses):

            raise ValueError(
                "Address count mismatch."
            )

        address_ids = {
            address.id
            for address in self.addresses
        }

        if len(address_ids) != self.total:

            raise ValueError(
                "Duplicate address identities."
            )

        owner_ids = {
            address.userId
            for address in self.addresses
        }

        if len(owner_ids) > 1:

            raise ValueError(
                "Address ownership mismatch."
            )

        defaults = [
            address
            for address in self.addresses
            if address.isDefault
        ]

        if not self.addresses:

            if self.defaultAddressId is not None:

                raise ValueError(
                    "Empty address book cannot "
                    "contain a default address."
                )

        else:

            if len(defaults) != 1:

                raise ValueError(
                    "Exactly one default address "
                    "is required."
                )

            if defaults[0].id != self.defaultAddressId:

                raise ValueError(
                    "Default address identity mismatch."
                )

        return self


# ============================================
# SINGLE ADDRESS RESPONSE
# ============================================


class AddressResponse(AddressSchema):

    address: CustomerAddress


# ============================================
# ADDRESS MUTATION RESPONSE
# ============================================


class AddressMutationResponse(AddressSchema):

    success: Literal[True] = True

    message: str

    address: CustomerAddress


# ============================================
# ADDRESS DELETION RESPONSE
# ============================================


class AddressDeleteResponse(AddressSchema):

    success: Literal[True] = True

    message: str

    deletedAddressId: UUID

    defaultAddressId: UUID | None = None

    remainingAddressCount: int = Field(
        ge=0,
        le=MAX_SAVED_ADDRESSES,
    )

    @model_validator(mode="after")
    def validate_deletion(
        self,
    ) -> AddressDeleteResponse:

        if self.deletedAddressId.int == 0:

            raise ValueError(
                "Invalid deleted address identity."
            )

        if self.defaultAddressId is not None:

            if self.defaultAddressId.int == 0:

                raise ValueError(
                    "Invalid default address identity."
                )

        if self.remainingAddressCount == 0:

            if self.defaultAddressId is not None:

                raise ValueError(
                    "No default address should remain."
                )

        else:

            if self.defaultAddressId is None:

                raise ValueError(
                    "Remaining addresses require "
                    "a default address."
                )

            if (
                self.defaultAddressId
                == self.deletedAddressId
            ):

                raise ValueError(
                    "Deleted address cannot remain default."
                )

        return self


# ============================================
# ADDRESS VALIDATION RESPONSE
# ============================================


class AddressValidationResponse(AddressSchema):

    valid: StrictBool

    message: str

    normalizedAddress: CreateAddressRequest | None = None

    errors: dict[str, str] = Field(
        default_factory=dict,
    )


# ============================================
# MODULE EXPORTS
# ============================================


__all__ = [
    "AddressType",
    "IndianState",
    "MAX_SAVED_ADDRESSES",
    "SUPPORTED_COUNTRY",
    "SUPPORTED_INDIAN_STATES",
    "MAX_FULL_NAME_LENGTH",
    "MAX_ADDRESS_LINE_LENGTH",
    "MAX_LANDMARK_LENGTH",
    "MAX_CITY_LENGTH",
    "MAX_EMAIL_LENGTH",
    "CreateAddressRequest",
    "UpdateAddressRequest",
    "CustomerAddress",
    "AddressListResponse",
    "AddressResponse",
    "AddressMutationResponse",
    "AddressDeleteResponse",
    "AddressValidationResponse",
]