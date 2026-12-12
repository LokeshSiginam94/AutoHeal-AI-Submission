from __future__ import annotations

from enum import Enum
from typing import Any, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    AwareDatetime,
    model_validator,
)


# ==================================================
# AUTOHEAL AI 3.0
# AUTONOMOUS RECOVERY DATA CONTRACTS
# ==================================================


class RecoverySchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        validate_assignment=True,
        allow_inf_nan=False,
    )


# ==================================================
# 1. RECOVERY ENUMS
# ==================================================


class IncidentType(str, Enum):

    PAYMENT_SUCCESS_ORDER_MISSING = (
        "payment_success_order_missing"
    )

    PAYMENT_OUTCOME_UNKNOWN = (
        "payment_outcome_unknown"
    )

    ORDER_OUTCOME_UNKNOWN = (
        "order_outcome_unknown"
    )

    INVENTORY_INCONSISTENCY = (
        "inventory_inconsistency"
    )

    INTERRUPTED_CHECKOUT = (
        "interrupted_checkout"
    )

    UNKNOWN_FAILURE = "unknown_failure"


class IncidentSeverity(str, Enum):

    LOW = "low"

    MEDIUM = "medium"

    HIGH = "high"

    CRITICAL = "critical"


class RecoveryStatus(str, Enum):

    DETECTED = "detected"

    DIAGNOSING = "diagnosing"

    PLANNING = "planning"

    SIMULATING = "simulating"

    AWAITING_APPROVAL = "awaiting_approval"

    RECOVERING = "recovering"

    VERIFYING = "verifying"

    RESOLVED = "resolved"

    RETRY_SCHEDULED = "retry_scheduled"

    MANUAL_REVIEW = "manual_review"

    FAILED = "failed"


class RecoveryStage(str, Enum):

    DETECTION = "detection"

    EVIDENCE_COLLECTION = "evidence_collection"

    DIAGNOSIS = "diagnosis"

    PLANNING = "planning"

    SIMULATION = "simulation"

    GUARDIAN = "guardian"

    EXECUTION = "execution"

    VERIFICATION = "verification"

    COMPLETED = "completed"

    ESCALATION = "escalation"


class RecoveryAction(str, Enum):

    COMPLETE_MISSING_ORDER = (
        "complete_missing_order"
    )

    RECONCILE_TRANSACTION = (
        "reconcile_transaction"
    )

    VERIFY_EXISTING_ORDER = (
        "verify_existing_order"
    )

    ESCALATE_MANUAL_REVIEW = (
        "escalate_manual_review"
    )


class GuardianDecision(str, Enum):

    PENDING = "pending"

    APPROVED = "approved"

    REJECTED = "rejected"


class VerificationStatus(str, Enum):

    PENDING = "pending"

    PASSED = "passed"

    FAILED = "failed"


class DiagnosisSource(str, Enum):

    OPENAI_AGENT = "openai_agent"

    DETERMINISTIC_FALLBACK = (
        "deterministic_fallback"
    )


# ==================================================
# 2. RECOVERY INCIDENT
# ==================================================


class RecoveryIncident(RecoverySchema):

    id: UUID

    checkoutId: UUID

    userId: UUID

    correlationId: str = Field(
        min_length=1,
        max_length=200,
    )

    paymentId: UUID | None = None

    orderId: UUID | None = None

    injectionId: UUID | None = None

    incidentType: IncidentType

    severity: IncidentSeverity

    status: RecoveryStatus

    recoveryStage: RecoveryStage

    failureCode: str = Field(
        min_length=1,
        max_length=100,
    )

    failureMessage: str = Field(
        min_length=1,
        max_length=1000,
    )

    rootCause: str | None = None

    diagnosisConfidence: float | None = Field(
        default=None,
        ge=0,
        le=1,
    )

    proposedAction: RecoveryAction | None = None

    guardianDecision: GuardianDecision

    verificationStatus: VerificationStatus

    attemptCount: StrictInt = Field(
        ge=0,
        le=5,
    )

    maxAttempts: StrictInt = Field(
        ge=1,
        le=5,
    )

    customerActionRequired: StrictBool

    manualReviewRequired: StrictBool

    version: StrictInt = Field(ge=1)

    nextAttemptAt: AwareDatetime | None = None

    detectedAt: AwareDatetime

    recoveryStartedAt: AwareDatetime | None = None

    resolvedAt: AwareDatetime | None = None

    failedAt: AwareDatetime | None = None

    createdAt: AwareDatetime

    updatedAt: AwareDatetime

    isSimulated: Literal[True] = True

    realMoneyMoved: Literal[False] = False

    @model_validator(mode="after")
    def validate_incident(self):

        if self.attemptCount > self.maxAttempts:

            raise ValueError(
                "Recovery attempt limit exceeded."
            )

        if self.status == RecoveryStatus.RESOLVED:

            if (
                self.recoveryStage
                != RecoveryStage.COMPLETED

                or self.guardianDecision
                != GuardianDecision.APPROVED

                or self.verificationStatus
                != VerificationStatus.PASSED

                or self.orderId is None

                or self.paymentId is None

                or self.resolvedAt is None

                or self.failedAt is not None

                or self.manualReviewRequired

                or self.customerActionRequired

                or self.nextAttemptAt is not None
            ):

                raise ValueError(
                    "Resolved incident integrity failed."
                )

        return self


# ==================================================
# 3. RECOVERY EXECUTION CONTEXT
# ==================================================


class RecoveryExecutionContext(RecoverySchema):

    recoveryId: UUID

    checkoutId: UUID

    userId: UUID

    leaseToken: UUID

    leaseExpiresAt: AwareDatetime

    incidentVersion: StrictInt = Field(ge=1)

    checkoutVersion: StrictInt = Field(ge=1)

    attemptNumber: StrictInt = Field(
        ge=0,
        le=5,
    )


# ==================================================
# 4. EVIDENCE SNAPSHOT
# ==================================================


class RecoveryEvidenceSnapshot(RecoverySchema):

    recoveryId: UUID

    checkoutId: UUID

    userId: UUID

    correlationId: str = Field(
        min_length=1,
        max_length=200,
    )

    checkoutVersion: StrictInt = Field(ge=1)

    checkout: dict[str, Any]

    payment: dict[str, Any] | None = None

    paymentOperations: list[dict[str, Any]] = Field(
        default_factory=list,
        max_length=100,
    )

    paymentEvents: list[dict[str, Any]] = Field(
        default_factory=list,
        max_length=100,
    )

    orders: list[dict[str, Any]] = Field(
        default_factory=list,
        max_length=10,
    )

    reservations: list[dict[str, Any]] = Field(
        default_factory=list,
        max_length=50,
    )

    injection: dict[str, Any] | None = None

    collectedAt: AwareDatetime

    isSimulated: Literal[True] = True

    realMoneyMoved: Literal[False] = False


# ==================================================
# 5. AI DIAGNOSIS
# ==================================================


class RecoveryDiagnosis(RecoverySchema):

    incidentType: IncidentType

    rootCause: str = Field(
        min_length=1,
        max_length=1000,
    )

    summary: str = Field(
        min_length=1,
        max_length=2000,
    )

    confidence: float = Field(
        ge=0,
        le=1,
    )

    evidenceReferences: list[str] = Field(
        min_length=1,
        max_length=30,
    )

    recommendedAction: RecoveryAction

    requiresManualReview: StrictBool

    source: DiagnosisSource

    modelName: str | None = Field(
        default=None,
        max_length=100,
    )

    @model_validator(mode="after")
    def validate_diagnosis(self):

        if self.requiresManualReview:

            if (
                self.recommendedAction
                != RecoveryAction.ESCALATE_MANUAL_REVIEW
            ):

                raise ValueError(
                    "Manual review requires escalation."
                )

        return self


# ==================================================
# 6. RECOVERY PLAN
# ==================================================


class RecoveryPlan(RecoverySchema):

    recoveryId: UUID

    checkoutId: UUID

    action: RecoveryAction

    rationale: str = Field(
        min_length=1,
        max_length=2000,
    )

    preconditions: list[str] = Field(
        min_length=1,
        max_length=30,
    )

    steps: list[str] = Field(
        min_length=1,
        max_length=20,
    )

    expectedOutcome: str = Field(
        min_length=1,
        max_length=1000,
    )

    riskLevel: IncidentSeverity

    requiresSimulation: Literal[True] = True

    requiresGuardian: Literal[True] = True

    requiresVerification: Literal[True] = True

    newChargeAllowed: Literal[False] = False

    isSimulated: Literal[True] = True


# ==================================================
# 7. DETERMINISTIC SIMULATION RESULT
# ==================================================


class RecoverySimulationResult(RecoverySchema):

    recoveryId: UUID

    checkoutId: UUID

    checkoutVersion: StrictInt = Field(ge=1)

    action: RecoveryAction

    passed: StrictBool

    checks: dict[str, StrictBool] = Field(
        min_length=1,
    )

    blockingReasons: list[str] = Field(
        default_factory=list,
        max_length=30,
    )

    projectedNewOrders: StrictInt = Field(
        ge=0,
        le=1,
    )

    projectedNewCharges: Literal[0] = 0

    policyVersion: str = "simulator-v1"

    evaluatedAt: AwareDatetime

    isSimulated: Literal[True] = True

    realMoneyMoved: Literal[False] = False

    @model_validator(mode="after")
    def validate_simulation(self):

        if self.passed:

            if not all(self.checks.values()):

                raise ValueError(
                    "Simulation contains failed checks."
                )

            if self.blockingReasons:

                raise ValueError(
                    "Passed simulation contains blockers."
                )

            if (
                self.action
                != RecoveryAction.COMPLETE_MISSING_ORDER

                or self.projectedNewOrders != 1
            ):

                raise ValueError(
                    "Unsupported successful simulation."
                )

        return self


# ==================================================
# 8. SAFETY GUARDIAN RESULT
# ==================================================


GUARDIAN_REQUIRED_CHECKS = frozenset({

    "supportedAction",

    "supportedIncident",

    "simulationPassed",

    "simulatedOnly",

    "checkoutEligible",

    "paymentVerified",

    "paymentOperationVerified",

    "paymentEventVerified",

    "noExistingOrder",

    "inventoryReservationsVerified",

})


class RecoveryGuardianResult(RecoverySchema):

    approved: StrictBool

    action: Literal["complete_missing_order"]

    recoveryId: UUID

    checkoutId: UUID

    checkoutVersion: StrictInt = Field(ge=1)

    incidentVersion: StrictInt = Field(ge=1)

    attemptNumber: StrictInt = Field(
        ge=1,
        le=5,
    )

    checks: dict[str, StrictBool | None]

    policyVersion: Literal["guardian-v1"]

    evaluatedAt: AwareDatetime

    expiresAt: AwareDatetime

    isSimulated: Literal[True]

    realMoneyMoved: Literal[False]

    newChargeAllowed: Literal[False]

    @model_validator(mode="after")
    def validate_guardian(self):

        if not GUARDIAN_REQUIRED_CHECKS.issubset(
            self.checks
        ):

            raise ValueError(
                "Mandatory guardian checks missing."
            )

        if self.approved:

            if not all(
                value is True
                for value in self.checks.values()
            ):

                raise ValueError(
                    "Invalid guardian approval."
                )

            if self.expiresAt <= self.evaluatedAt:

                raise ValueError(
                    "Guardian authorization expired."
                )

        return self


# ==================================================
# 9. INDEPENDENT VERIFICATION RESULT
# ==================================================


VERIFICATION_REQUIRED_CHECKS = frozenset({

    "checkoutCompleted",

    "singlePayment",

    "singleCapture",

    "paymentVerified",

    "singleOrder",

    "orderConfirmed",

    "paymentOrderLinked",

    "financialConsistency",

    "orderItemsVerified",

    "inventoryConsumed",

    "recoveryIdentityVerified",

    "guardianEvidenceVerified",

    "simulatedOnly",

})


class RecoveryVerificationResult(RecoverySchema):

    passed: StrictBool

    recoveryId: UUID

    checkoutId: UUID

    paymentId: UUID | None

    orderId: UUID | None

    checkoutVersion: StrictInt = Field(ge=1)

    incidentVersion: StrictInt = Field(ge=1)

    attemptNumber: StrictInt = Field(
        ge=1,
        le=5,
    )

    checks: dict[str, StrictBool | None]

    paymentCount: StrictInt = Field(ge=0)

    captureCount: StrictInt = Field(ge=0)

    orderCount: StrictInt = Field(ge=0)

    orderItemCount: StrictInt = Field(ge=0)

    consumedReservationCount: StrictInt = Field(
        ge=0,
    )

    policyVersion: Literal["verifier-v1"]

    verifiedAt: AwareDatetime

    isSimulated: Literal[True]

    realMoneyMoved: Literal[False]

    @model_validator(mode="after")
    def validate_verification(self):

        if not VERIFICATION_REQUIRED_CHECKS.issubset(
            self.checks
        ):

            raise ValueError(
                "Mandatory verification checks missing."
            )

        if self.passed:

            if not all(
                value is True
                for value in self.checks.values()
            ):

                raise ValueError(
                    "Verification contains failed checks."
                )

            if (
                self.paymentCount != 1

                or self.captureCount != 1

                or self.orderCount != 1

                or self.paymentId is None

                or self.orderId is None

                or self.orderItemCount < 1

                or self.consumedReservationCount
                != self.orderItemCount
            ):

                raise ValueError(
                    "Verification record counts invalid."
                )

        return self


# ==================================================
# 10. RECOVERY EVENT
# ==================================================


class RecoveryEvent(RecoverySchema):

    id: UUID

    recoveryId: UUID

    sequenceNumber: StrictInt = Field(ge=1)

    eventType: str = Field(
        min_length=1,
        max_length=100,
    )

    recoveryStage: RecoveryStage

    eventSource: str = Field(
        min_length=1,
        max_length=100,
    )

    severity: Literal[
        "info",
        "success",
        "warning",
        "error",
        "critical",
    ]

    title: str = Field(
        min_length=1,
        max_length=150,
    )

    description: str = Field(
        min_length=1,
        max_length=2000,
    )

    customerVisible: StrictBool

    attemptNumber: StrictInt = Field(
        ge=0,
        le=5,
    )

    metadata: dict[str, Any] = Field(
        default_factory=dict,
    )

    createdAt: AwareDatetime

    isSimulated: Literal[True] = True


# ==================================================
# 11. RECOVERY RETRY RESULT
# ==================================================


class RecoveryRetryResult(RecoverySchema):

    success: Literal[True]

    recoveryId: UUID

    checkoutId: UUID

    status: RecoveryStatus

    recoveryStage: RecoveryStage

    retryScheduled: StrictBool

    manualReviewRequired: StrictBool

    attemptCount: StrictInt = Field(
        ge=0,
        le=5,
    )

    maxAttempts: StrictInt = Field(
        ge=1,
        le=5,
    )

    nextAttemptAt: AwareDatetime | None

    delaySeconds: StrictInt | None = Field(
        ge=1,
        le=60,
    )

    version: StrictInt = Field(ge=1)

    checkoutVersion: StrictInt = Field(ge=1)

    executionAuthorized: Literal[False]

    isSimulated: Literal[True]

    realMoneyMoved: Literal[False]

    @model_validator(mode="after")
    def validate_retry(self):

        if self.attemptCount > self.maxAttempts:

            raise ValueError(
                "Retry attempt count invalid."
            )

        if self.retryScheduled:

            if (
                self.status
                != RecoveryStatus.RETRY_SCHEDULED

                or self.recoveryStage
                != RecoveryStage.DETECTION

                or self.nextAttemptAt is None

                or self.delaySeconds is None

                or self.manualReviewRequired

                or self.attemptCount >= self.maxAttempts
            ):

                raise ValueError(
                    "Invalid scheduled retry."
                )

        else:

            if (
                self.status
                != RecoveryStatus.MANUAL_REVIEW

                or self.recoveryStage
                != RecoveryStage.ESCALATION

                or not self.manualReviewRequired

                or self.nextAttemptAt is not None

                or self.delaySeconds is not None
            ):

                raise ValueError(
                    "Invalid recovery escalation."
                )

        return self


# ==================================================
# PUBLIC EXPORTS
# ==================================================


__all__ = [

    "RecoverySchema",

    "IncidentType",

    "IncidentSeverity",

    "RecoveryStatus",

    "RecoveryStage",

    "RecoveryAction",

    "GuardianDecision",

    "VerificationStatus",

    "DiagnosisSource",

    "RecoveryIncident",

    "RecoveryExecutionContext",

    "RecoveryEvidenceSnapshot",

    "RecoveryDiagnosis",

    "RecoveryPlan",

    "RecoverySimulationResult",

    "RecoveryGuardianResult",

    "RecoveryVerificationResult",

    "RecoveryEvent",

    "RecoveryRetryResult",

    "GUARDIAN_REQUIRED_CHECKS",

    "VERIFICATION_REQUIRED_CHECKS",

]