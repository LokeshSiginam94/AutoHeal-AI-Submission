from __future__ import annotations

import logging

from datetime import datetime, timezone
from functools import lru_cache
from uuid import UUID

from app.db.client import get_database

from app.repositories.recovery_repository import (
    get_recovery_repository,
)

from app.schemas.recovery import (
    RecoveryExecutionContext,
    RecoveryStage,
    GUARDIAN_REQUIRED_CHECKS,
    VERIFICATION_REQUIRED_CHECKS,
)

from app.services.recovery.incident_detector import (
    get_incident_detector,
)

from app.services.recovery.evidence_collector import (
    get_evidence_collector,
)

from app.services.recovery.diagnosis_agent import (
    get_diagnosis_agent,
)

from app.services.recovery.simulator import (
    get_recovery_simulator,
)


logger = logging.getLogger(__name__)


class RecoveryOrchestrationError(RuntimeError):
    pass


class RecoveryOrchestrator:

    LEASE_SECONDS = 180

    def __init__(self):

        self.repository = get_recovery_repository()
        self.detector = get_incident_detector()
        self.collector = get_evidence_collector()
        self.agent = get_diagnosis_agent()
        self.simulator = get_recovery_simulator()

    @property
    def database(self):
        return get_database()

    @staticmethod
    def now():
        return datetime.now(timezone.utc)

    @staticmethod
    def require(condition, message):

        if not condition:
            raise RecoveryOrchestrationError(message)

    async def load_incident(
        self,
        recovery_id,
        user_id,
    ):

        incident = await self.repository.get_incident(
            recovery_id,
            user_id,
        )

        self.require(
            incident is not None,
            "Recovery incident not found.",
        )

        return incident

    async def load_checkout(self, incident):

        checkout = await self.detector.load_checkout(
            incident.checkoutId,
            incident.userId,
        )

        self.require(
            checkout is not None,
            "Checkout not found.",
        )

        self.require(
            checkout.get("recovery_id")
            == str(incident.id),
            "Recovery identity mismatch.",
        )

        return checkout

    async def acquire_context(
        self,
        incident,
        checkout,
    ):

        result = await self.database.rpc(
            "acquire_checkout_lease",
            {
                "p_checkout_id": str(
                    incident.checkoutId
                ),
                "p_user_id": str(incident.userId),
                "p_expected_version": checkout["version"],
                "p_lease_seconds": self.LEASE_SECONDS,
            },
        )

        self.require(
            isinstance(result, dict),
            "Invalid lease response.",
        )

        if result.get("acquired") is not True:
            return None

        self.require(
            result.get("checkoutId")
            == str(incident.checkoutId)
            and result.get("userId")
            == str(incident.userId),
            "Lease identity mismatch.",
        )

        self.require(
            type(result.get("version")) is int
            and result["version"] > checkout["version"],
            "Invalid checkout lease version.",
        )

        return RecoveryExecutionContext(
            recoveryId=incident.id,
            checkoutId=incident.checkoutId,
            userId=incident.userId,
            leaseToken=result["leaseToken"],
            leaseExpiresAt=result["leaseExpiresAt"],
            incidentVersion=incident.version,
            checkoutVersion=result["version"],
            attemptNumber=incident.attemptCount,
        )

    async def advance(
        self,
        context,
        stage,
        data,
    ):

        target = RecoveryStage(stage)

        result = await self.repository.advance_stage(
            context,
            target,
            data,
        )

        self.require(
            result.get("success") is True
            and result.get("recoveryId")
            == str(context.recoveryId)
            and result.get("checkoutId")
            == str(context.checkoutId)
            and result.get("recoveryStage") == stage,
            "Recovery stage transition rejected.",
        )

        self.require(
            type(result.get("version")) is int
            and result["version"]
            > context.incidentVersion,
            "Incident version did not advance.",
        )

        values = context.model_dump()

        values["incidentVersion"] = result["version"]

        values["attemptNumber"] = result[
            "attemptCount"
        ]

        return RecoveryExecutionContext.model_validate(
            values
        )

    async def verify_completed(
        self,
        incident,
    ):

        result = (
            await self.repository.verify_and_resolve(
                incident.id,
                incident.userId,
                incident.version,
            )
        )

        self.require(
            result.recoveryId == incident.id
            and result.checkoutId == incident.checkoutId,
            "Verification identity mismatch.",
        )

        verified = (
            result.passed is True
            and result.paymentCount == 1
            and result.captureCount == 1
            and result.orderCount == 1
            and result.orderId is not None
            and result.paymentId is not None
            and all(
                result.checks.get(name) is True
                for name in VERIFICATION_REQUIRED_CHECKS
            )
        )

        return {
            "recoveryId": str(incident.id),
            "status": (
                "resolved"
                if verified
                else "verification_failed"
            ),
            "verified": verified,
            "verification": result.model_dump(
                mode="json"
            ),
        }

    async def schedule_retry(
        self,
        context,
        failure_code,
    ):

        incident = await self.load_incident(
            context.recoveryId,
            context.userId,
        )

        checkout = await self.load_checkout(
            incident
        )

        # An uncertain execution may already have
        # committed successfully. Verify before retrying.

        if checkout.get("status") == "completed":

            return await self.verify_completed(
                incident
            )

        # Never interfere with another worker's lease.

        if (
            checkout.get("lease_token")
            != str(context.leaseToken)
            or not self.detector.has_active_lease(
                checkout
            )
        ):

            return {
                "recoveryId": str(context.recoveryId),
                "status": "deferred",
                "reason": "lease_changed_or_expired",
            }

        result = await self.repository.schedule_retry(
            recovery_id=incident.id,
            user_id=incident.userId,
            expected_version=incident.version,
            expected_checkout_version=checkout["version"],
            failure_code=failure_code,
            checkout_lease_token=context.leaseToken,
        )

        return {
            "recoveryId": str(incident.id),
            "status": result.status.value,
            "retry": result.model_dump(mode="json"),
        }

    async def execute_authorized(
        self,
        context,
        guardian,
    ):

        self.require(
            guardian.approved is True,
            "Guardian approval required.",
        )

        self.require(
            guardian.recoveryId == context.recoveryId
            and guardian.checkoutId == context.checkoutId
            and guardian.checkoutVersion
            == context.checkoutVersion
            and guardian.attemptNumber
            == context.attemptNumber,
            "Guardian authorization identity mismatch.",
        )

        self.require(
            all(
                guardian.checks.get(name) is True
                for name in GUARDIAN_REQUIRED_CHECKS
            ),
            "Mandatory Guardian check failed.",
        )

        self.require(
            guardian.expiresAt > self.now()
            and context.leaseExpiresAt > self.now(),
            "Recovery authorization expired.",
        )

        self.require(
            guardian.isSimulated is True
            and guardian.realMoneyMoved is False
            and guardian.newChargeAllowed is False,
            "Unsafe recovery authorization.",
        )

        incident = await self.load_incident(
            context.recoveryId,
            context.userId,
        )

        checkout = await self.load_checkout(
            incident
        )

        self.require(
            incident.version == guardian.incidentVersion,
            "Guardian incident version changed.",
        )

        self.require(
            checkout["version"]
            == guardian.checkoutVersion
            and checkout.get("lease_token")
            == str(context.leaseToken),
            "Checkout authorization changed.",
        )

        self.require(
            self.detector.is_paid_checkpoint(
                checkout
            ),
            "Checkout is no longer eligible.",
        )

        self.require(
            await self.detector.verify_simulated_payment(
                checkout
            ),
            "Existing simulated payment is invalid.",
        )

        # This is the only order execution RPC.
        # No payment capture is performed.

        result = await self.database.rpc(
            "confirm_checkout_order",
            {
                "p_checkout_id": str(
                    context.checkoutId
                ),
                "p_user_id": str(context.userId),
                "p_lease_token": str(
                    context.leaseToken
                ),
                "p_expected_version":
                    context.checkoutVersion,
            },
        )

        self.require(
            isinstance(result, dict)
            and result.get("success") is True
            and result.get("checkoutId")
            == str(context.checkoutId)
            and result.get("recoveryId")
            == str(context.recoveryId)
            and result.get("status") == "completed"
            and result.get("newChargeCreated") is False
            and result.get("isSimulated") is True,
            "Order execution outcome requires verification.",
        )

        # Read the latest incident version after execution.

        incident = await self.load_incident(
            context.recoveryId,
            context.userId,
        )

        return await self.verify_completed(
            incident
        )

    async def recover(
        self,
        recovery_id: UUID,
        user_id: UUID,
        *,
        demo_mode: bool = False,
        real_payments_enabled: bool = True,
        ai_enabled: bool = False,
        api_key: str | None = None,
        model_name: str | None = None,
    ):

        # Fail closed unless explicitly running
        # the simulated recovery environment.

        self.require(
            demo_mode is True
            and real_payments_enabled is False,
            "Simulated recovery environment required.",
        )

        incident = await self.load_incident(
            recovery_id,
            user_id,
        )

        if incident.status.value == "resolved":

            return {
                "recoveryId": str(incident.id),
                "status": "resolved",
                "alreadyResolved": True,
            }

        if (
            incident.customerActionRequired
            or incident.manualReviewRequired
            or incident.status.value == "failed"
        ):

            return {
                "recoveryId": str(incident.id),
                "status": "blocked",
            }

        checkout = await self.load_checkout(
            incident
        )

        if checkout.get("status") == "completed":

            return await self.verify_completed(
                incident
            )

        if (
            incident.nextAttemptAt is not None
            and incident.nextAttemptAt > self.now()
        ):

            return {
                "recoveryId": str(incident.id),
                "status": "not_due",
            }

        if self.detector.has_active_lease(checkout):

            return {
                "recoveryId": str(incident.id),
                "status": "busy",
            }

        context = await self.acquire_context(
            incident,
            checkout,
        )

        if context is None:

            return {
                "recoveryId": str(incident.id),
                "status": "deferred",
            }

        try:

            # An interrupted intermediate attempt must
            # restart through the database retry mechanism.

            if incident.recoveryStage.value not in {
                "detection",
                "detected",
            }:

                return await self.schedule_retry(
                    context,
                    "RECOVERY_ATTEMPT_INTERRUPTED",
                )

            context = await self.advance(
                context,
                "evidence_collection",
                {},
            )

            evidence = await self.collector.collect(
                context
            )

            context = await self.advance(
                context,
                "diagnosis",
                evidence.model_dump(mode="json"),
            )

            diagnosis = await self.agent.diagnose(
                evidence,
                ai_enabled=ai_enabled,
                api_key=api_key,
                model_name=model_name,
            )

            context = await self.advance(
                context,
                "planning",
                diagnosis.model_dump(mode="json"),
            )

            plan = self.agent.build_plan(
                evidence,
                diagnosis,
            )

            context = await self.advance(
                context,
                "simulation",
                plan.model_dump(mode="json"),
            )

            simulation = self.simulator.simulate(
                context,
                evidence,
                diagnosis,
                plan,
            )

            context = await self.advance(
                context,
                "guardian",
                simulation.model_dump(mode="json"),
            )

            if simulation.passed is not True:

                return await self.schedule_retry(
                    context,
                    "RECOVERY_SIMULATION_REJECTED",
                )

            guardian = (
                await self.repository.evaluate_guardian(
                    context
                )
            )

            if guardian.approved is not True:

                # Guardian rejection is authoritative.
                # Do not execute or override its decision.

                return {
                    "recoveryId": str(context.recoveryId),
                    "status": "guardian_rejected",
                    "guardian": guardian.model_dump(
                        mode="json"
                    ),
                }

            return await self.execute_authorized(
                context,
                guardian,
            )

        except Exception as exc:

            logger.warning(
                "Recovery attempt interrupted: %s",
                type(exc).__name__,
            )

            try:

                return await self.schedule_retry(
                    context,
                    "RECOVERY_EXECUTION_INTERRUPTED",
                )

            except Exception as retry_error:

                logger.warning(
                    "Recovery reconciliation pending: %s",
                    type(retry_error).__name__,
                )

                return {
                    "recoveryId": str(context.recoveryId),
                    "status": "reconciliation_required",
                    "errorType": type(exc).__name__,
                }


@lru_cache(maxsize=1)
def get_recovery_orchestrator():

    return RecoveryOrchestrator()


__all__ = [
    "RecoveryOrchestrator",
    "RecoveryOrchestrationError",
    "get_recovery_orchestrator",
]