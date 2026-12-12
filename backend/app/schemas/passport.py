
from datetime import datetime
from enum import Enum
from typing import Any, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# ============================================================
# AUTOHEAL AI 3.0
# RECOVERY PASSPORT SCHEMAS
# ============================================================


class PassportStatus(str, Enum):

    VERIFIED = "verified"


class PassportBaseModel(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        populate_by_name=True,
        str_strip_whitespace=True,
        allow_inf_nan=False,
    )


# ============================================================
# TIMELINE
# ============================================================


class PassportTimelineEvent(PassportBaseModel):

    id: UUID

    sequenceNumber: int = Field(ge=1)

    eventType: str = Field(min_length=1)

    stage: str = Field(min_length=1)

    source: str = Field(min_length=1)

    severity: str = Field(min_length=1)

    title: str = Field(min_length=1)

    description: str | None = None

    customerVisible: bool

    attemptNumber: int = Field(ge=0)

    timestamp: datetime


class CustomerPassportTimelineEvent(PassportBaseModel):

    id: UUID

    title: str

    description: str | None = None

    stage: str

    timestamp: datetime


# ============================================================
# EVIDENCE REFERENCES
# ============================================================


class PassportEvidenceReference(PassportBaseModel):

    id: UUID

    eventId: UUID | None = None

    type: str = Field(min_length=1)

    source: str = Field(min_length=1)

    hash: str = Field(
        pattern=r"^[a-f0-9]{64}$"
    )

    schemaVersion: int = Field(ge=1)

    attemptNumber: int = Field(ge=0)

    collectedAt: datetime


# ============================================================
# FINANCIAL SAFETY
# ============================================================


class PassportFinancialIntegrity(PassportBaseModel):

    currency: Literal["INR"] = "INR"

    recoveredAmountMinor: int = Field(gt=0)

    paymentCount: Literal[1]

    captureCount: Literal[1]

    orderCount: Literal[1]

    originalPaymentPreserved: Literal[True]

    additionalPaymentCreated: Literal[False]

    isSimulated: Literal[True]

    realMoneyMoved: Literal[False]


# ============================================================
# PASSPORT INTEGRITY
# ============================================================


class PassportIntegrity(PassportBaseModel):

    algorithm: Literal["SHA-256"] = "SHA-256"

    contentHash: str = Field(
        pattern=r"^[a-f0-9]{64}$"
    )

    integrityVerified: bool


# ============================================================
# VERIFICATION SUMMARY
# ============================================================


class PassportVerificationSummary(PassportBaseModel):

    guardianApproved: Literal[True]

    independentVerificationPassed: Literal[True]

    inventoryConsumed: Literal[True]

    checks: dict[str, Literal[True]] = Field(
        min_length=13
    )

    verifiedAt: datetime


# ============================================================
# COMMON PASSPORT SUMMARY
# ============================================================


class PassportSummary(PassportBaseModel):

    id: UUID

    passportNumber: str = Field(
        pattern=r"^AHP-[A-F0-9]{32}$"
    )

    recoveryId: UUID

    checkoutId: UUID

    orderId: UUID

    status: PassportStatus

    incidentType: str = Field(min_length=1)

    schemaVersion: Literal[1] = 1

    recoveryDurationMs: int = Field(ge=0)

    customerSummary: str = Field(
        min_length=1,
        max_length=2000,
    )

    financialIntegrity: PassportFinancialIntegrity

    integrity: PassportIntegrity

    verifiedAt: datetime

    createdAt: datetime

    isSimulated: Literal[True]

    realMoneyMoved: Literal[False]

    @model_validator(mode="after")
    def validate_timestamps(self):

        if (
            self.verifiedAt.utcoffset() is None
            or self.createdAt.utcoffset() is None
        ):
            raise ValueError(
                "Passport timestamps must include timezone"
            )

        if self.createdAt < self.verifiedAt:
            raise ValueError(
                "Passport cannot predate verification"
            )

        return self


# ============================================================
# CUSTOMER PASSPORT
# ============================================================


class CustomerRecoveryPassport(PassportSummary):

    verification: PassportVerificationSummary

    timeline: list[
        CustomerPassportTimelineEvent
    ] = Field(default_factory=list)


# ============================================================
# ADMIN PASSPORT
# ============================================================


class AdminRecoveryPassport(PassportSummary):

    userId: UUID

    paymentId: UUID

    incidentVersion: int = Field(ge=1)

    rootCause: str = Field(min_length=1)

    diagnosis: dict[str, Any]

    recoveryPlan: dict[str, Any]

    simulation: dict[str, Any]

    guardian: dict[str, Any]

    execution: dict[str, Any]

    verification: dict[str, Any]

    timeline: list[
        PassportTimelineEvent
    ] = Field(min_length=1)

    evidenceReferences: list[
        PassportEvidenceReference
    ] = Field(min_length=2)


# ============================================================
# GENERATION RESPONSE
# ============================================================


class PassportGenerationResult(PassportBaseModel):

    success: Literal[True]

    passportId: UUID

    passportNumber: str = Field(
        pattern=r"^AHP-[A-F0-9]{32}$"
    )

    recoveryId: UUID

    orderId: UUID | None = None

    status: PassportStatus

    contentHash: str = Field(
        pattern=r"^[a-f0-9]{64}$"
    )

    hashAlgorithm: Literal["SHA-256"] = "SHA-256"

    replayed: bool

    isSimulated: Literal[True]

    realMoneyMoved: Literal[False]


# ============================================================
# PASSPORT LIST RESPONSES
# ============================================================


class PassportListResponse(PassportBaseModel):

    passports: list[PassportSummary]

    total: int = Field(ge=0)

    page: int = Field(ge=1)

    limit: int = Field(ge=1, le=100)

    totalPages: int = Field(ge=0)

    hasNextPage: bool


# ============================================================
# INTEGRITY VERIFICATION RESPONSE
# ============================================================


class PassportIntegrityResponse(PassportBaseModel):

    passportId: UUID

    passportNumber: str

    recoveryId: UUID

    integrityVerified: bool

    algorithm: Literal["SHA-256"]

    contentHash: str = Field(
        pattern=r"^[a-f0-9]{64}$"
    )

    checkedAt: datetime

    isSimulated: Literal[True]

    realMoneyMoved: Literal[False]
