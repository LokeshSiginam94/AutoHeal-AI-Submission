
from __future__ import annotations

import re

from dataclasses import dataclass
from typing import Final


INDIAN_POSTAL_CODE_PATTERN: Final = re.compile(
    r"^[1-9][0-9]{5}$"
)

LOCAL_DELIVERY_PREFIXES: Final = frozenset({
    "52",
    "53",
})

PRIORITY_DELIVERY_PREFIXES: Final = frozenset({
    "11",
    "40",
    "50",
    "56",
    "60",
    "70",
})

UNSERVICEABLE_PREFIXES: Final = frozenset(
    str(prefix)
    for prefix in range(90, 100)
)

LOCAL_DELIVERY_DAYS: Final = 2
PRIORITY_DELIVERY_DAYS: Final = 3
STANDARD_DELIVERY_DAYS: Final = 5

DELIVERY_POLICY_VERSION: Final = "demo-v1"


@dataclass(frozen=True, slots=True)
class DeliveryServiceabilityResult:

    postal_code: str
    serviceable: bool
    cash_on_delivery_available: bool
    estimated_delivery_days: int | None
    message: str

    def __post_init__(self) -> None:

        if not self.serviceable:

            if self.cash_on_delivery_available:
                raise ValueError(
                    "COD cannot be available for an "
                    "unserviceable postal code."
                )

            if self.estimated_delivery_days is not None:
                raise ValueError(
                    "Unserviceable postal codes cannot "
                    "have a delivery estimate."
                )

        else:

            if (
                type(self.estimated_delivery_days) is not int
                or self.estimated_delivery_days < 1
            ):
                raise ValueError(
                    "Serviceable postal codes require "
                    "a positive delivery estimate."
                )

    def to_response(self) -> dict:

        return {
            "postalCode": self.postal_code,
            "serviceable": self.serviceable,
            "cashOnDeliveryAvailable": (
                self.cash_on_delivery_available
            ),
            "estimatedDeliveryDays": (
                self.estimated_delivery_days
            ),
            "message": self.message,
        }


class ServiceabilityService:

    @staticmethod
    def normalize_postal_code(
        postal_code: str,
    ) -> str:

        if not isinstance(postal_code, str):
            raise ValueError(
                "Postal code must be a string."
            )

        normalized = postal_code.strip()

        if not INDIAN_POSTAL_CODE_PATTERN.fullmatch(
            normalized
        ):
            raise ValueError(
                "Please enter a valid six-digit "
                "Indian PIN code."
            )

        return normalized

    def check_serviceability(
        self,
        postal_code: str,
    ) -> DeliveryServiceabilityResult:

        normalized = self.normalize_postal_code(
            postal_code
        )

        prefix = normalized[:2]

        if prefix in UNSERVICEABLE_PREFIXES:

            return DeliveryServiceabilityResult(
                postal_code=normalized,
                serviceable=False,
                cash_on_delivery_available=False,
                estimated_delivery_days=None,
                message=(
                    "Delivery is currently unavailable "
                    "for this PIN code in demo mode."
                ),
            )

        if prefix in LOCAL_DELIVERY_PREFIXES:

            return DeliveryServiceabilityResult(
                postal_code=normalized,
                serviceable=True,
                cash_on_delivery_available=True,
                estimated_delivery_days=(
                    LOCAL_DELIVERY_DAYS
                ),
                message=(
                    "Delivery and cash on delivery "
                    "are available. Estimated delivery "
                    "within 2 days in demo mode."
                ),
            )

        if prefix in PRIORITY_DELIVERY_PREFIXES:

            return DeliveryServiceabilityResult(
                postal_code=normalized,
                serviceable=True,
                cash_on_delivery_available=True,
                estimated_delivery_days=(
                    PRIORITY_DELIVERY_DAYS
                ),
                message=(
                    "Delivery and cash on delivery "
                    "are available. Estimated delivery "
                    "within 3 days in demo mode."
                ),
            )

        return DeliveryServiceabilityResult(
            postal_code=normalized,
            serviceable=True,
            cash_on_delivery_available=False,
            estimated_delivery_days=(
                STANDARD_DELIVERY_DAYS
            ),
            message=(
                "Prepaid delivery is available. "
                "Cash on delivery is unavailable. "
                "Estimated delivery within 5 days "
                "in demo mode."
            ),
        )

    def is_serviceable(
        self,
        postal_code: str,
    ) -> bool:

        return self.check_serviceability(
            postal_code
        ).serviceable

    def is_cash_on_delivery_available(
        self,
        postal_code: str,
    ) -> bool:

        return self.check_serviceability(
            postal_code
        ).cash_on_delivery_available

    def get_estimated_delivery_days(
        self,
        postal_code: str,
    ) -> int | None:

        return self.check_serviceability(
            postal_code
        ).estimated_delivery_days

    @staticmethod
    def get_policy_configuration() -> dict:

        return {
            "version": DELIVERY_POLICY_VERSION,
            "mode": "demo",
            "country": "India",
            "realCourierIntegration": False,
            "localDeliveryDays": LOCAL_DELIVERY_DAYS,
            "priorityDeliveryDays": (
                PRIORITY_DELIVERY_DAYS
            ),
            "standardDeliveryDays": (
                STANDARD_DELIVERY_DAYS
            ),
            "localDeliveryPrefixes": sorted(
                LOCAL_DELIVERY_PREFIXES
            ),
            "priorityDeliveryPrefixes": sorted(
                PRIORITY_DELIVERY_PREFIXES
            ),
            "unserviceablePrefixes": sorted(
                UNSERVICEABLE_PREFIXES
            ),
        }


serviceability_service = ServiceabilityService()


def get_serviceability_service() -> ServiceabilityService:

    return serviceability_service


__all__ = [
    "DeliveryServiceabilityResult",
    "ServiceabilityService",
    "serviceability_service",
    "get_serviceability_service",
    "DELIVERY_POLICY_VERSION",
]
