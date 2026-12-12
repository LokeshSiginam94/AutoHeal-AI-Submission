from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from typing import Any
from uuid import UUID

from app.db.client import get_database

from app.schemas.recovery import (
    RecoveryIncident,
    RecoveryExecutionContext,
    RecoveryStage,
    RecoveryGuardianResult,
    RecoveryVerificationResult,
    RecoveryRetryResult,
)


# ==================================================
# AUTOHEAL AI 3.0
# RECOVERY DATABASE REPOSITORY
# ==================================================


class RecoveryRepositoryError(RuntimeError):
    pass


class RecoveryRepositoryIntegrityError(
    RecoveryRepositoryError
):
    pass


class RecoveryRepository:

    RPC_ALLOWLIST = frozenset({

        "append_recovery_event",

        "append_recovery_evidence",

        "advance_recovery_stage",

        "evaluate_recovery_guardian",

        "verify_and_resolve_recovery",

        "schedule_recovery_retry",

    })

    INCIDENT_COLUMNS = {

        "id": "id",

        "checkout_id": "checkoutId",

        "user_id": "userId",

        "correlation_id": "correlationId",

        "payment_id": "paymentId",

        "order_id": "orderId",

        "injection_id": "injectionId",

        "incident_type": "incidentType",

        "severity": "severity",

        "status": "status",

        "recovery_stage": "recoveryStage",

        "failure_code": "failureCode",

        "failure_message": "failureMessage",

        "root_cause": "rootCause",

        "diagnosis_confidence": "diagnosisConfidence",

        "proposed_action": "proposedAction",

        "guardian_decision": "guardianDecision",

        "verification_status": "verificationStatus",

        "attempt_count": "attemptCount",

        "max_attempts": "maxAttempts",

        "customer_action_required": (
            "customerActionRequired"
        ),

        "manual_review_required": (
            "manualReviewRequired"
        ),

        "version": "version",

        "next_attempt_at": "nextAttemptAt",

        "detected_at": "detectedAt",

        "recovery_started_at": "recoveryStartedAt",

        "resolved_at": "resolvedAt",

        "failed_at": "failedAt",

        "created_at": "createdAt",

        "updated_at": "updatedAt",

        "is_simulated": "isSimulated",

        "real_money_moved": "realMoneyMoved",

    }

    def __init__(self, database=None):

        self._database = database

    @property
    def database(self):

        if self._database is not None:

            return self._database

        return get_database()

    # ==============================================
    # 1. VALIDATION UTILITIES
    # ==============================================

    @staticmethod
    def validate_uuid(value: UUID | str) -> str:

        try:

            result = UUID(str(value))

        except (ValueError, TypeError, AttributeError):

            raise RecoveryRepositoryError(
                "Invalid recovery identifier."
            ) from None

        if result.int == 0:

            raise RecoveryRepositoryError(
                "Empty UUID is not allowed."
            )

        return str(result)

    @staticmethod
    def validate_version(value: int) -> int:

        if type(value) is not int or value < 1:

            raise RecoveryRepositoryError(
                "Invalid record version."
            )

        return value

    @staticmethod
    def validate_limit(limit: int) -> int:

        if type(limit) is not int:

            raise RecoveryRepositoryError(
                "Invalid query limit."
            )

        if not 1 <= limit <= 100:

            raise RecoveryRepositoryError(
                "Query limit must be between 1 and 100."
            )

        return limit

    @staticmethod
    def validate_offset(offset: int) -> int:

        if type(offset) is not int or offset < 0:

            raise RecoveryRepositoryError(
                "Invalid query offset."
            )

        return offset

    @staticmethod
    def utc_now() -> str:

        return datetime.now(
            timezone.utc
        ).isoformat()

    @staticmethod
    def verify_simulated_result(
        result: dict[str, Any],
    ):

        if (
            result.get("isSimulated") is not True

            or result.get("realMoneyMoved") is not False
        ):

            raise RecoveryRepositoryIntegrityError(
                "Unsafe recovery execution result."
            )

    # ==============================================
    # 2. INCIDENT RECORD MAPPING
    # ==============================================

    def map_incident(
        self,
        record: dict[str, Any],
    ) -> RecoveryIncident:

        if not isinstance(record, dict):

            raise RecoveryRepositoryIntegrityError(
                "Invalid recovery incident record."
            )

        if (
            record.get("is_simulated") is not True

            or record.get("real_money_moved") is not False
        ):

            raise RecoveryRepositoryIntegrityError(
                "Non-simulated incident rejected."
            )

        mapped = {

            target: record[source]

            for source, target
            in self.INCIDENT_COLUMNS.items()

            if source in record

        }

        try:

            return RecoveryIncident.model_validate(
                mapped
            )

        except Exception as exc:

            raise RecoveryRepositoryIntegrityError(
                "Recovery incident schema mismatch."
            ) from exc

    def verify_incident_identity(
        self,
        record: dict[str, Any],
        recovery_id: UUID | str | None = None,
        user_id: UUID | str | None = None,
        checkout_id: UUID | str | None = None,
    ):

        expected = {

            "id": recovery_id,

            "user_id": user_id,

            "checkout_id": checkout_id,

        }

        for field, value in expected.items():

            if value is None:

                continue

            if record.get(field) != self.validate_uuid(
                value
            ):

                raise RecoveryRepositoryIntegrityError(
                    f"Recovery identity mismatch: {field}."
                )

    # ==============================================
    # 3. CONTROLLED RPC EXECUTION
    # ==============================================

    async def execute_rpc(
        self,
        function_name: str,
        arguments: dict[str, Any],
        recovery_id: UUID | str,
    ) -> dict[str, Any]:

        if function_name not in self.RPC_ALLOWLIST:

            raise RecoveryRepositoryError(
                "Recovery RPC is not authorized."
            )

        # Mutating RPCs are never automatically retried.

        result = await self.database.rpc(
            function_name,
            arguments,
        )

        if not isinstance(result, dict):

            raise RecoveryRepositoryIntegrityError(
                "Invalid recovery RPC response."
            )

        if result.get("success") is not True:

            raise RecoveryRepositoryIntegrityError(
                "Recovery RPC did not confirm success."
            )

        if result.get(
            "recoveryId"
        ) != self.validate_uuid(recovery_id):

            raise RecoveryRepositoryIntegrityError(
                "Recovery RPC identity mismatch."
            )

        return result

    def verify_version_advanced(
        self,
        result: dict[str, Any],
        previous_version: int,
    ):

        version = self.validate_version(
            result.get("version")
        )

        if version != previous_version + 1:

            raise RecoveryRepositoryIntegrityError(
                "Unexpected incident version transition."
            )

    # ==============================================
    # 4. INCIDENT RETRIEVAL
    # ==============================================

    async def get_incident_record(
        self,
        recovery_id: UUID | str,
        user_id: UUID | str,
    ) -> dict[str, Any] | None:

        recovery_id = self.validate_uuid(recovery_id)

        user_id = self.validate_uuid(user_id)

        record = await self.database.select_one(

            "recovery_incidents",

            filters={

                "id": f"eq.{recovery_id}",

                "user_id": f"eq.{user_id}",

            },

        )

        if record is None:

            return None

        self.verify_incident_identity(
            record,
            recovery_id=recovery_id,
            user_id=user_id,
        )

        self.map_incident(record)

        return record

    async def get_incident(
        self,
        recovery_id: UUID | str,
        user_id: UUID | str,
    ) -> RecoveryIncident | None:

        record = await self.get_incident_record(
            recovery_id,
            user_id,
        )

        if record is None:

            return None

        return self.map_incident(record)

    async def get_incident_by_checkout(
        self,
        checkout_id: UUID | str,
        user_id: UUID | str,
    ) -> RecoveryIncident | None:

        checkout_id = self.validate_uuid(checkout_id)

        user_id = self.validate_uuid(user_id)

        record = await self.database.select_one(

            "recovery_incidents",

            filters={

                "checkout_id": f"eq.{checkout_id}",

                "user_id": f"eq.{user_id}",

            },

        )

        if record is None:

            return None

        self.verify_incident_identity(
            record,
            checkout_id=checkout_id,
            user_id=user_id,
        )

        return self.map_incident(record)

    async def list_customer_incidents(
        self,
        user_id: UUID | str,
        limit: int = 20,
        offset: int = 0,
    ) -> list[RecoveryIncident]:

        user_id = self.validate_uuid(user_id)

        records = await self.database.select(

            "recovery_incidents",

            filters={

                "user_id": f"eq.{user_id}",

            },

            order="created_at.desc,id.desc",

            limit=self.validate_limit(limit),

            offset=self.validate_offset(offset),

        )

        incidents = []

        for record in records:

            self.verify_incident_identity(
                record,
                user_id=user_id,
            )

            incidents.append(
                self.map_incident(record)
            )

        return incidents

    # ==============================================
    # 5. WORKER RECOVERY QUERIES
    # ==============================================

    async def list_due_incidents(
        self,
        limit: int = 20,
    ) -> list[RecoveryIncident]:

        records = await self.database.select(

            "recovery_incidents",

            filters={

                "status": (
                    "in.(detected,retry_scheduled)"
                ),

                "recovery_stage": "eq.detection",

                "next_attempt_at": (
                    f"lte.{self.utc_now()}"
                ),

                "manual_review_required": "eq.false",

                "customer_action_required": "eq.false",

            },

            order="next_attempt_at.asc,id.asc",

            limit=self.validate_limit(limit),

        )

        return [

            self.map_incident(record)

            for record in records

        ]

    async def list_active_incidents(
        self,
        limit: int = 100,
        offset: int = 0,
    ) -> list[RecoveryIncident]:

        records = await self.database.select(

            "recovery_incidents",

            filters={

                "status": (
                    "in.(diagnosing,planning,simulating,"
                    "awaiting_approval,recovering,verifying)"
                ),

            },

            order="updated_at.asc,id.asc",

            limit=self.validate_limit(limit),

            offset=self.validate_offset(offset),

        )

        return [

            self.map_incident(record)

            for record in records

        ]

    # ==============================================
    # 6. ATOMIC EVENT STORAGE
    # ==============================================

    async def append_event(
        self,
        recovery_id: UUID,
        user_id: UUID,
        idempotency_key: str,
        event_type: str,
        recovery_stage: RecoveryStage,
        event_source: str,
        severity: str,
        title: str,
        description: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:

        result = await self.execute_rpc(

            "append_recovery_event",

            {

                "p_recovery_id":
                    self.validate_uuid(recovery_id),

                "p_user_id":
                    self.validate_uuid(user_id),

                "p_idempotency_key":
                    idempotency_key,

                "p_event_type":
                    event_type,

                "p_recovery_stage":
                    RecoveryStage(recovery_stage).value,

                "p_event_source":
                    event_source,

                "p_severity":
                    severity,

                "p_title":
                    title,

                "p_description":
                    description,

                "p_customer_visible":
                    False,

                "p_metadata":
                    metadata or {},

            },

            recovery_id,

        )

        self.validate_uuid(result.get("eventId"))

        sequence = result.get("sequenceNumber")

        if type(sequence) is not int or sequence < 1:

            raise RecoveryRepositoryIntegrityError(
                "Invalid recovery event sequence."
            )

        return result

    # ==============================================
    # 7. HASHED EVIDENCE STORAGE
    # ==============================================

    async def append_evidence(
        self,
        recovery_id: UUID,
        user_id: UUID,
        idempotency_key: str,
        evidence_type: str,
        evidence_source: str,
        evidence_payload: dict[str, Any],
        event_id: UUID | None = None,
    ) -> dict[str, Any]:

        result = await self.execute_rpc(

            "append_recovery_evidence",

            {

                "p_recovery_id":
                    self.validate_uuid(recovery_id),

                "p_user_id":
                    self.validate_uuid(user_id),

                "p_event_id":
                    self.validate_uuid(event_id)
                    if event_id is not None
                    else None,

                "p_idempotency_key":
                    idempotency_key,

                "p_evidence_type":
                    evidence_type,

                "p_evidence_source":
                    evidence_source,

                "p_evidence_payload":
                    evidence_payload,

            },

            recovery_id,

        )

        self.validate_uuid(
            result.get("evidenceId")
        )

        evidence_hash = result.get("evidenceHash")

        if (

            not isinstance(evidence_hash, str)

            or len(evidence_hash) != 64

            or any(
                c not in "0123456789abcdef"
                for c in evidence_hash
            )

        ):

            raise RecoveryRepositoryIntegrityError(
                "Invalid SHA-256 evidence digest."
            )

        return result

    # ==============================================
    # 8. RECOVERY LIFECYCLE TRANSITIONS
    # ==============================================

    async def advance_stage(
        self,
        context: RecoveryExecutionContext,
        target_stage: RecoveryStage,
        stage_data: dict[str, Any],
    ) -> dict[str, Any]:

        target_stage = RecoveryStage(target_stage)

        result = await self.execute_rpc(

            "advance_recovery_stage",

            {

                "p_recovery_id":
                    str(context.recoveryId),

                "p_user_id":
                    str(context.userId),

                "p_expected_version":
                    context.incidentVersion,

                "p_checkout_lease_token":
                    str(context.leaseToken),

                "p_target_stage":
                    target_stage.value,

                "p_stage_data":
                    stage_data,

            },

            context.recoveryId,

        )

        self.verify_simulated_result(result)

        self.verify_version_advanced(
            result,
            context.incidentVersion,
        )

        if (

            result.get("checkoutId")
            != str(context.checkoutId)

            or result.get("recoveryStage")
            != target_stage.value

            or result.get("executionAuthorized")
            is not False

        ):

            raise RecoveryRepositoryIntegrityError(
                "Invalid recovery stage transition."
            )

        return result

    # ==============================================
    # 9. DETERMINISTIC SAFETY GUARDIAN
    # ==============================================

    async def evaluate_guardian(
        self,
        context: RecoveryExecutionContext,
    ) -> RecoveryGuardianResult:

        result = await self.execute_rpc(

            "evaluate_recovery_guardian",

            {

                "p_recovery_id":
                    str(context.recoveryId),

                "p_user_id":
                    str(context.userId),

                "p_expected_version":
                    context.incidentVersion,

                "p_checkout_lease_token":
                    str(context.leaseToken),

                "p_expected_checkout_version":
                    context.checkoutVersion,

            },

            context.recoveryId,

        )

        self.verify_simulated_result(result)

        self.verify_version_advanced(
            result,
            context.incidentVersion,
        )

        guardian = RecoveryGuardianResult.model_validate(
            result.get("guardianResult")
        )

        if (

            guardian.recoveryId != context.recoveryId

            or guardian.checkoutId != context.checkoutId

            or guardian.checkoutVersion
            != context.checkoutVersion

            or guardian.incidentVersion
            != context.incidentVersion + 1

            or guardian.attemptNumber
            != context.attemptNumber

            or guardian.approved
            is not result.get("approved")

        ):

            raise RecoveryRepositoryIntegrityError(
                "Guardian authorization identity mismatch."
            )

        expected_decision = (

            "approved"

            if guardian.approved

            else "rejected"

        )

        expected_stage = (

            "execution"

            if guardian.approved

            else "escalation"

        )

        if (

            result.get("guardianDecision")
            != expected_decision

            or result.get("recoveryStage")
            != expected_stage

        ):

            raise RecoveryRepositoryIntegrityError(
                "Guardian lifecycle mismatch."
            )

        return guardian

    # ==============================================
    # 10. INDEPENDENT VERIFICATION
    # ==============================================

    async def verify_and_resolve(
        self,
        recovery_id: UUID,
        user_id: UUID,
        expected_version: int,
    ) -> RecoveryVerificationResult:

        result = await self.execute_rpc(

            "verify_and_resolve_recovery",

            {

                "p_recovery_id":
                    self.validate_uuid(recovery_id),

                "p_user_id":
                    self.validate_uuid(user_id),

                "p_expected_version":
                    self.validate_version(
                        expected_version
                    ),

            },

            recovery_id,

        )

        self.verify_simulated_result(result)

        verification = (
            RecoveryVerificationResult.model_validate(
                result.get("verificationResult")
            )
        )

        if (

            str(verification.recoveryId)
            != self.validate_uuid(recovery_id)

            or str(verification.checkoutId)
            != result.get("checkoutId")

            or verification.passed
            is not result.get("verified")

            or verification.incidentVersion
            != result.get("version")

        ):

            raise RecoveryRepositoryIntegrityError(
                "Verification result identity mismatch."
            )

        replayed = result.get("replayed")

        if type(replayed) is not bool:

            raise RecoveryRepositoryIntegrityError(
                "Invalid verification replay indicator."
            )

        if not replayed:

            self.verify_version_advanced(
                result,
                expected_version,
            )

        expected_status = (

            "resolved"

            if verification.passed

            else "manual_review"

        )

        if result.get("status") != expected_status:

            raise RecoveryRepositoryIntegrityError(
                "Verification lifecycle mismatch."
            )

        return verification

    # ==============================================
    # 11. RETRY AND ESCALATION
    # ==============================================

    async def schedule_retry(
        self,
        recovery_id: UUID,
        user_id: UUID,
        expected_version: int,
        expected_checkout_version: int,
        failure_code: str,
        checkout_lease_token: UUID | None = None,
    ) -> RecoveryRetryResult:

        result = await self.execute_rpc(

            "schedule_recovery_retry",

            {

                "p_recovery_id":
                    self.validate_uuid(recovery_id),

                "p_user_id":
                    self.validate_uuid(user_id),

                "p_expected_version":
                    self.validate_version(
                        expected_version
                    ),

                "p_expected_checkout_version":
                    self.validate_version(
                        expected_checkout_version
                    ),

                "p_checkout_lease_token":
                    self.validate_uuid(
                        checkout_lease_token
                    )
                    if checkout_lease_token is not None
                    else None,

                "p_failure_code":
                    failure_code,

            },

            recovery_id,

        )

        self.verify_simulated_result(result)

        self.verify_version_advanced(
            result,
            expected_version,
        )

        retry = RecoveryRetryResult.model_validate(
            result
        )

        if (

            retry.checkoutVersion
            != expected_checkout_version + 1

        ):

            raise RecoveryRepositoryIntegrityError(
                "Unexpected checkout retry version."
            )

        return retry

    # ==============================================
    # 12. RECOVERY EVENT RETRIEVAL
    # ==============================================

    async def list_recovery_events(
        self,
        recovery_id: UUID,
        user_id: UUID,
        customer_only: bool = True,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        recovery_id = self.validate_uuid(recovery_id)

        user_id = self.validate_uuid(user_id)

        filters = {

            "recovery_id": f"eq.{recovery_id}",

            "user_id": f"eq.{user_id}",

        }

        if customer_only:

            filters["customer_visible"] = "eq.true"

        records = await self.database.select(

            "recovery_events",

            filters=filters,

            order="sequence_number.asc",

            limit=self.validate_limit(limit),

            offset=self.validate_offset(offset),

        )

        previous_sequence = 0

        for record in records:

            if (

                record.get("recovery_id") != recovery_id

                or record.get("user_id") != user_id

                or record.get("is_simulated") is not True

                or (
                    customer_only

                    and record.get("customer_visible")
                    is not True
                )

            ):

                raise RecoveryRepositoryIntegrityError(
                    "Recovery event ownership mismatch."
                )

            sequence = record.get("sequence_number")

            if (

                type(sequence) is not int

                or sequence <= previous_sequence

            ):

                raise RecoveryRepositoryIntegrityError(
                    "Recovery event sequence mismatch."
                )

            previous_sequence = sequence

        return records

    # ==============================================
    # 13. INTERNAL EVIDENCE RETRIEVAL
    # ==============================================

    async def list_recovery_evidence(
        self,
        recovery_id: UUID,
        user_id: UUID,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        recovery_id = self.validate_uuid(recovery_id)

        user_id = self.validate_uuid(user_id)

        records = await self.database.select(

            "recovery_evidence",

            filters={

                "recovery_id": f"eq.{recovery_id}",

                "user_id": f"eq.{user_id}",

            },

            order="created_at.asc,id.asc",

            limit=self.validate_limit(limit),

            offset=self.validate_offset(offset),

        )

        for record in records:

            if (

                record.get("recovery_id") != recovery_id

                or record.get("user_id") != user_id

                or record.get("is_simulated") is not True

            ):

                raise RecoveryRepositoryIntegrityError(
                    "Recovery evidence ownership mismatch."
                )

        return records


# ==================================================
# SINGLETON REPOSITORY
# ==================================================


@lru_cache(maxsize=1)
def get_recovery_repository() -> RecoveryRepository:

    return RecoveryRepository()


__all__ = [

    "RecoveryRepository",

    "RecoveryRepositoryError",

    "RecoveryRepositoryIntegrityError",

    "get_recovery_repository",

]