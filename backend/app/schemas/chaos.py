from __future__ import annotations

from enum import Enum
from uuid import UUID

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
)


# ==================================================
# AUTOHEAL AI 3.0
# CHAOS ENGINEERING SCHEMAS
# ==================================================


class ChaosSchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        validate_assignment=True,
    )


# ==================================================
# FAILURE SCENARIOS
# ==================================================


class FailureScenario(str, Enum):

    PAYMENT_SUCCESS_ORDER_FAILURE = (
        "payment_success_order_failure"
    )

    PAYMENT_RESPONSE_TIMEOUT = (
        "payment_response_timeout"
    )

    ORDER_CREATION_TIMEOUT = (
        "order_creation_timeout"
    )

    INVENTORY_CONSUMPTION_FAILURE = (
        "inventory_consumption_failure"
    )

    DUPLICATE_PAYMENT_CALLBACK = (
        "duplicate_payment_callback"
    )

    WORKER_INTERRUPTION = (
        "worker_interruption"
    )

    DATABASE_TEMPORARY_UNAVAILABLE = (
        "database_temporary_unavailable"
    )


# ==================================================
# FAILURE INJECTION POINTS
# ==================================================


class FailureInjectionPoint(str, Enum):

    BEFORE_PAYMENT = "before_payment"

    AFTER_PAYMENT = "after_payment"

    BEFORE_ORDER_CREATION = (
        "before_order_creation"
    )

    AFTER_ORDER_CREATION = (
        "after_order_creation"
    )

    BEFORE_INVENTORY_CONSUMPTION = (
        "before_inventory_consumption"
    )

    BEFORE_RESPONSE = "before_response"


# ==================================================
# FAILURE SEVERITY
# ==================================================


class FailureSeverity(str, Enum):

    LOW = "low"

    MEDIUM = "medium"

    HIGH = "high"

    CRITICAL = "critical"


# ==================================================
# SCENARIO STATUS
# ==================================================


class ChaosScenarioStatus(str, Enum):

    ARMED = "armed"

    TRIGGERED = "triggered"

    EXPIRED = "expired"

    CANCELLED = "cancelled"


# ==================================================
# SCENARIO DEFINITION
# ==================================================


class ChaosScenarioDefinition(ChaosSchema):

    scenario: FailureScenario

    name: str = Field(
        min_length=1,
        max_length=150,
    )

    description: str = Field(
        min_length=1,
        max_length=1000,
    )

    injectionPoint: FailureInjectionPoint

    severity: FailureSeverity

    expectedRecovery: str = Field(
        min_length=1,
        max_length=1000,
    )

    implemented: StrictBool = False

    demoOnly: StrictBool = True


# ==================================================
# ARM FAILURE SCENARIO
# ==================================================


class ArmChaosScenarioRequest(ChaosSchema):

    scenario: FailureScenario

    targetUserId: UUID

    expiresInSeconds: int = Field(
        default=300,
        strict=True,
        ge=30,
        le=900,
    )

    confirmation: StrictBool

    reason: str = Field(
        default="Controlled demo failure",
        min_length=1,
        max_length=500,
    )


# ==================================================
# FAILURE INJECTION RECORD
# ==================================================


class ChaosInjectionRecord(ChaosSchema):

    id: UUID

    scenario: FailureScenario

    injectionPoint: FailureInjectionPoint

    status: ChaosScenarioStatus

    targetUserId: UUID

    armedBy: UUID

    checkoutId: UUID | None = None

    correlationId: str | None = Field(
        default=None,
        max_length=200,
    )

    reason: str

    createdAt: AwareDatetime

    expiresAt: AwareDatetime

    triggeredAt: AwareDatetime | None = None

    cancelledAt: AwareDatetime | None = None


# ==================================================
# FAILURE INJECTION RESULT
# ==================================================


class ChaosInjectionResult(ChaosSchema):

    injected: StrictBool

    injectionId: UUID | None = None

    scenario: FailureScenario | None = None

    checkoutId: UUID

    failureCode: str | None = Field(
        default=None,
        max_length=100,
    )

    message: str = Field(
        min_length=1,
        max_length=1000,
    )

    requiresRecovery: StrictBool = False

    isSimulated: StrictBool = True

    realMoneyMoved: StrictBool = False


# ==================================================
# CHAOS ENGINE STATUS
# ==================================================


class ChaosEngineStatus(ChaosSchema):

    enabled: StrictBool

    demoMode: StrictBool

    realPaymentsEnabled: StrictBool

    availableScenarios: list[
        ChaosScenarioDefinition
    ]

    activeInjectionCount: int = Field(
        ge=0,
        strict=True,
    )

    totalTriggeredCount: int = Field(
        ge=0,
        strict=True,
    )


# ==================================================
# PUBLIC EXPORTS
# ==================================================


__all__ = [
    "FailureScenario",
    "FailureInjectionPoint",
    "FailureSeverity",
    "ChaosScenarioStatus",
    "ChaosScenarioDefinition",
    "ArmChaosScenarioRequest",
    "ChaosInjectionRecord",
    "ChaosInjectionResult",
    "ChaosEngineStatus",
]