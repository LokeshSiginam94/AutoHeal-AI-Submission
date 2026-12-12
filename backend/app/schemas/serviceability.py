
from __future__ import annotations

import re

from typing import Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    field_validator,
    model_validator,
)


POSTAL_CODE_PATTERN = r"^[1-9][0-9]{5}$"

MIN_DELIVERY_DAYS = 1
MAX_DELIVERY_DAYS = 30
MAX_MESSAGE_LENGTH = 300


class ServiceabilitySchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
        populate_by_name=True,
        frozen=True,
    )


class AddressServiceabilityRequest(
    ServiceabilitySchema
):

    postalCode: str = Field(
        ...,
        strict=True,
        min_length=6,
        max_length=6,
        pattern=POSTAL_CODE_PATTERN,
        description=(
            "Six-digit Indian delivery PIN code."
        ),
        examples=["520001"],
    )

    @field_validator(
        "postalCode",
        mode="before",
    )
    @classmethod
    def validate_postal_code(
        cls,
        value: object,
    ) -> str:

        if not isinstance(value, str):
            raise ValueError(
                "Postal code must be a string."
            )

        normalized = value.strip()

        if not re.fullmatch(
            POSTAL_CODE_PATTERN,
            normalized,
        ):
            raise ValueError(
                "Please enter a valid six-digit "
                "Indian PIN code."
            )

        return normalized


class AddressServiceabilityResponse(
    ServiceabilitySchema
):

    postalCode: str = Field(
        ...,
        strict=True,
        min_length=6,
        max_length=6,
        pattern=POSTAL_CODE_PATTERN,
        description="Validated Indian PIN code.",
        examples=["520001"],
    )

    serviceable: StrictBool = Field(
        ...,
        description=(
            "Whether delivery is available "
            "under the simulated delivery policy."
        ),
    )

    cashOnDeliveryAvailable: StrictBool = Field(
        ...,
        description=(
            "Whether cash on delivery is "
            "available for this PIN code."
        ),
    )

    estimatedDeliveryDays: StrictInt | None = Field(
        ...,
        ge=MIN_DELIVERY_DAYS,
        le=MAX_DELIVERY_DAYS,
        description=(
            "Estimated demo delivery duration. "
            "Null when delivery is unavailable."
        ),
    )

    message: str = Field(
        ...,
        strict=True,
        min_length=1,
        max_length=MAX_MESSAGE_LENGTH,
        description=(
            "Customer-facing delivery "
            "availability message."
        ),
    )

    @field_validator("message")
    @classmethod
    def validate_message(
        cls,
        value: str,
    ) -> str:

        if any(
            ord(character) < 32
            or ord(character) == 127
            for character in value
        ):
            raise ValueError(
                "Delivery message contains "
                "invalid control characters."
            )

        return value

    @model_validator(mode="after")
    def validate_delivery_consistency(
        self,
    ) -> Self:

        if not self.serviceable:

            if self.cashOnDeliveryAvailable:
                raise ValueError(
                    "Cash on delivery cannot be "
                    "available when delivery "
                    "is unavailable."
                )

            if self.estimatedDeliveryDays is not None:
                raise ValueError(
                    "Unavailable delivery must not "
                    "include an estimated duration."
                )

        elif self.estimatedDeliveryDays is None:

            raise ValueError(
                "Available delivery requires "
                "an estimated delivery duration."
            )

        return self


__all__ = [
    "ServiceabilitySchema",
    "AddressServiceabilityRequest",
    "AddressServiceabilityResponse",
    "POSTAL_CODE_PATTERN",
    "MIN_DELIVERY_DAYS",
    "MAX_DELIVERY_DAYS",
    "MAX_MESSAGE_LENGTH",
]
