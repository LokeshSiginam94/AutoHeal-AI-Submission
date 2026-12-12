from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

from app.schemas.recovery import (
    IncidentType,
    RecoveryAction,
    RecoveryDiagnosis,
    RecoveryEvidenceSnapshot,
    RecoveryExecutionContext,
    RecoveryPlan,
    RecoverySimulationResult,
)

from app.services.recovery.diagnosis_agent import (
    get_diagnosis_agent,
)


# ==================================================
# AUTOHEAL AI 3.0
# DETERMINISTIC RECOVERY SIMULATOR
# ==================================================


class RecoverySimulatorError(RuntimeError):
    pass


class RecoverySimulator:

    POLICY_VERSION = "simulator-v1"

    MAX_EVIDENCE_AGE_SECONDS = 90

    MINIMUM_LEASE_REMAINING_SECONDS = 10

    MINIMUM_RESERVATION_REMAINING_SECONDS = 10

    def __init__(self, diagnosis_agent=None):

        self.diagnosis_agent = (
            diagnosis_agent
            if diagnosis_agent is not None
            else get_diagnosis_agent()
        )

    # ==============================================
    # 1. TIMESTAMP VALIDATION
    # ==============================================

    @staticmethod
    def parse_timestamp(
        value: Any,
    ) -> datetime | None:

        if not isinstance(value, str):
            return None

        try:

            result = datetime.fromisoformat(
                value.replace("Z", "+00:00")
            )

        except ValueError:
            return None

        if result.tzinfo is None:
            return None

        return result

    # ==============================================
    # 2. RECOVERY IDENTITY CHECK
    # ==============================================

    @staticmethod
    def verify_identity(
        context: RecoveryExecutionContext,
        evidence: RecoveryEvidenceSnapshot,
        plan: RecoveryPlan,
    ) -> bool:

        checkout = evidence.checkout

        return (

            context.recoveryId
            == evidence.recoveryId
            == plan.recoveryId

            and context.checkoutId
            == evidence.checkoutId
            == plan.checkoutId

            and context.userId
            == evidence.userId

            and context.checkoutVersion
            == evidence.checkoutVersion

            and checkout.get("id")
            == str(context.checkoutId)

            and checkout.get("user_id")
            == str(context.userId)

            and checkout.get("recovery_id")
            == str(context.recoveryId)

            and checkout.get("correlation_id")
            == evidence.correlationId

            and checkout.get("version")
            == context.checkoutVersion

        )

    # ==============================================
    # 3. EVIDENCE FRESHNESS
    # ==============================================

    def verify_evidence_freshness(
        self,
        evidence: RecoveryEvidenceSnapshot,
        now: datetime,
    ) -> bool:

        age = (
            now - evidence.collectedAt
        ).total_seconds()

        return (
            0 <= age <= self.MAX_EVIDENCE_AGE_SECONDS
        )

    # ==============================================
    # 4. EXECUTION LEASE VALIDATION
    # ==============================================

    def verify_lease(
        self,
        context: RecoveryExecutionContext,
        evidence: RecoveryEvidenceSnapshot,
        now: datetime,
    ) -> bool:

        recorded_expiry = self.parse_timestamp(
            evidence.checkout.get("lease_expires_at")
        )

        if recorded_expiry is None:
            return False

        if recorded_expiry != context.leaseExpiresAt:
            return False

        remaining = (
            recorded_expiry - now
        ).total_seconds()

        return (

            remaining
            >= self.MINIMUM_LEASE_REMAINING_SECONDS

            and context.attemptNumber >= 1

        )

    # ==============================================
    # 5. PAYMENT IDENTITY VALIDATION
    # ==============================================

    @staticmethod
    def verify_payment_identity(
        evidence: RecoveryEvidenceSnapshot,
    ) -> bool:

        payment = evidence.payment

        if not payment:
            return False

        return (

            payment.get("id") is not None

            and payment.get("id")
            == evidence.checkout.get("payment_id")

            and payment.get("checkout_id")
            == str(evidence.checkoutId)

            and payment.get("user_id")
            == str(evidence.userId)

            and payment.get("order_id") is None

        )

    # ==============================================
    # 6. PAYMENT CAPTURE EVIDENCE
    # ==============================================

    @staticmethod
    def verify_capture(
        evidence: RecoveryEvidenceSnapshot,
    ) -> bool:

        payment = evidence.payment

        if not payment:
            return False

        captures = [

            operation

            for operation in evidence.paymentOperations

            if operation.get("operation") == "capture"

        ]

        if len(captures) != 1:
            return False

        capture = captures[0]

        result = capture.get("result_payload")

        if not isinstance(result, dict):
            return False

        return (

            capture.get("payment_id")
            == payment.get("id")

            and capture.get("checkout_id")
            == str(evidence.checkoutId)

            and capture.get("user_id")
            == str(evidence.userId)

            and result.get("success") is True

            and result.get("paymentId")
            == payment.get("id")

            and result.get("checkoutId")
            == str(evidence.checkoutId)

            and result.get("userId")
            == str(evidence.userId)

            and result.get("paymentStatus")
            == "paid"

            and type(result.get("amountMinor")) is int

            and result.get("amountMinor")
            == payment.get("amount_minor")

            and result.get("currency")
            == payment.get("currency")

            and result.get("isSimulated") is True

            and result.get("realMoneyMoved") is False

        )

    # ==============================================
    # 7. PAYMENT EVENT EVIDENCE
    # ==============================================

    @staticmethod
    def verify_payment_events(
        evidence: RecoveryEvidenceSnapshot,
    ) -> bool:

        payment = evidence.payment

        if not payment:
            return False

        successful_events = [

            event

            for event in evidence.paymentEvents

            if event.get("event_type")
            == "payment_succeeded"

        ]

        if len(successful_events) != 1:
            return False

        event = successful_events[0]

        return (

            event.get("payment_id")
            == payment.get("id")

            and event.get("checkout_id")
            == str(evidence.checkoutId)

            and event.get("user_id")
            == str(evidence.userId)

            and event.get("current_status")
            == "paid"

            and type(event.get("amount_minor")) is int

            and event.get("amount_minor")
            == payment.get("amount_minor")

            and event.get("currency")
            == payment.get("currency")

        )

    # ==============================================
    # 8. INVENTORY RESERVATION VALIDATION
    # ==============================================

    def verify_reservations(
        self,
        evidence: RecoveryEvidenceSnapshot,
        now: datetime,
    ) -> bool:

        reservations = evidence.reservations

        if not 1 <= len(reservations) <= 50:
            return False

        product_ids = set()

        reservation_ids = set()

        for reservation in reservations:

            product_id = reservation.get(
                "product_id"
            )

            reservation_id = reservation.get("id")

            quantity = reservation.get("quantity")

            if (

                not isinstance(product_id, str)

                or not product_id.strip()

                or product_id in product_ids

                or not isinstance(reservation_id, str)

                or not reservation_id.strip()

                or reservation_id in reservation_ids

                or type(quantity) is not int

                or not 1 <= quantity <= 10

                or reservation.get("checkout_id")
                != str(evidence.checkoutId)

                or reservation.get("user_id")
                != str(evidence.userId)

                or reservation.get("status")
                != "reserved"

                or reservation.get("consumed_at")
                is not None

                or reservation.get("released_at")
                is not None

            ):

                return False

            expiry = self.parse_timestamp(
                reservation.get("expires_at")
            )

            if expiry is None:
                return False

            remaining = (
                expiry - now
            ).total_seconds()

            if (

                remaining
                < self.MINIMUM_RESERVATION_REMAINING_SECONDS

            ):

                return False

            product_ids.add(product_id)

            reservation_ids.add(reservation_id)

        return True

    # ==============================================
    # 9. FINANCIAL CONSISTENCY
    # ==============================================

    @staticmethod
    def verify_financial_consistency(
        evidence: RecoveryEvidenceSnapshot,
    ) -> bool:

        checkout = evidence.checkout

        payment = evidence.payment

        if not payment:
            return False

        expected = checkout.get(
            "expected_total_minor"
        )

        authoritative = checkout.get(
            "authoritative_total_minor"
        )

        paid = payment.get("amount_minor")

        refunded = payment.get(
            "refunded_amount_minor"
        )

        return (

            type(expected) is int

            and type(authoritative) is int

            and type(paid) is int

            and type(refunded) is int

            and expected > 0

            and expected == authoritative == paid

            and refunded == 0

            and checkout.get("currency")
            == payment.get("currency")
            == "INR"

        )

    # ==============================================
    # 10. CHAOS EVIDENCE VALIDATION
    # ==============================================

    @staticmethod
    def verify_injection(
        evidence: RecoveryEvidenceSnapshot,
    ) -> bool:

        injection = evidence.injection

        if injection is None:
            return True

        return (

            injection.get("checkout_id")
            == str(evidence.checkoutId)

            and injection.get("target_user_id")
            == str(evidence.userId)

            and injection.get("status")
            == "triggered"

            and injection.get("scenario")
            == "payment_success_order_failure"

            and injection.get("injection_point")
            == "after_payment"

            and injection.get("is_simulated") is True

        )

    # ==============================================
    # 11. SIMULATE RECOVERY PLAN
    # ==============================================

    def simulate(
        self,
        context: RecoveryExecutionContext,
        evidence: RecoveryEvidenceSnapshot,
        diagnosis: RecoveryDiagnosis,
        plan: RecoveryPlan,
    ) -> RecoverySimulationResult:

        now = datetime.now(timezone.utc)

        facts = self.diagnosis_agent.build_agent_input(
            evidence
        )

        checks = {

            "recoveryIdentityVerified": (
                self.verify_identity(
                    context,
                    evidence,
                    plan,
                )
            ),

            "supportedIncident": (
                diagnosis.incidentType
                == IncidentType
                .PAYMENT_SUCCESS_ORDER_MISSING
            ),

            "supportedAction": (

                plan.action
                == RecoveryAction.COMPLETE_MISSING_ORDER

                and diagnosis.recommendedAction
                == plan.action

            ),

            "diagnosisConfidenceAccepted": (

                diagnosis.confidence
                >= self.diagnosis_agent.MINIMUM_CONFIDENCE

                and not diagnosis.requiresManualReview

            ),

            "evidenceFresh": (
                self.verify_evidence_freshness(
                    evidence,
                    now,
                )
            ),

            "leaseValid": (
                self.verify_lease(
                    context,
                    evidence,
                    now,
                )
            ),

            "checkoutEligible": (
                self.diagnosis_agent.supports_missing_order(
                    facts
                )
            ),

            "simulatedOnly": (

                evidence.isSimulated is True

                and evidence.realMoneyMoved is False

                and plan.isSimulated is True

                and facts["payment"]["simulated"]

            ),

            "paymentIdentityVerified": (
                self.verify_payment_identity(
                    evidence
                )
            ),

            "singleCaptureVerified": (
                self.verify_capture(evidence)
            ),

            "paymentEventVerified": (
                self.verify_payment_events(evidence)
            ),

            "noExistingOrder": (

                len(evidence.orders) == 0

                and evidence.checkout.get("order_id")
                is None

                and evidence.payment is not None

                and evidence.payment.get("order_id")
                is None

            ),

            "financialConsistency": (
                self.verify_financial_consistency(
                    evidence
                )
            ),

            "inventoryReservationsVerified": (
                self.verify_reservations(
                    evidence,
                    now,
                )
            ),

            "injectionEvidenceVerified": (
                self.verify_injection(evidence)
            ),

            "mandatorySafetyGates": (

                plan.requiresSimulation is True

                and plan.requiresGuardian is True

                and plan.requiresVerification is True

                and plan.newChargeAllowed is False

            ),

        }

        blocking_reasons = [

            name

            for name, passed in checks.items()

            if passed is not True

        ]

        passed = not blocking_reasons

        return RecoverySimulationResult(

            recoveryId=context.recoveryId,

            checkoutId=context.checkoutId,

            checkoutVersion=context.checkoutVersion,

            action=plan.action,

            passed=passed,

            checks=checks,

            blockingReasons=blocking_reasons,

            projectedNewOrders=1 if passed else 0,

            projectedNewCharges=0,

            policyVersion=self.POLICY_VERSION,

            evaluatedAt=now,

            isSimulated=True,

            realMoneyMoved=False,

        )


# ==================================================
# SINGLETON SERVICE
# ==================================================


@lru_cache(maxsize=1)
def get_recovery_simulator() -> RecoverySimulator:

    return RecoverySimulator()


__all__ = [

    "RecoverySimulator",

    "RecoverySimulatorError",

    "get_recovery_simulator",

]