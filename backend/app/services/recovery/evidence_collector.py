from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

from app.db.client import get_database

from app.repositories.recovery_repository import (
    get_recovery_repository,
)

from app.schemas.recovery import (
    RecoveryExecutionContext,
    RecoveryEvidenceSnapshot,
)


# ==================================================
# AUTOHEAL AI 3.0
# AUTHORITATIVE RECOVERY EVIDENCE COLLECTOR
# ==================================================


class EvidenceCollectorError(RuntimeError):
    pass


class EvidenceIntegrityError(EvidenceCollectorError):
    pass


class EvidenceCollector:

    CHECKOUT_COLUMNS = ",".join([

        "id",
        "user_id",
        "correlation_id",
        "status",
        "workflow_stage",
        "payment_method",
        "payment_status",
        "inventory_status",
        "currency",
        "expected_total_minor",
        "authoritative_total_minor",
        "payment_id",
        "order_id",
        "recovery_id",
        "customer_action_required",
        "failure_code",
        "version",
        "lease_token",
        "lease_expires_at",
        "created_at",
        "updated_at",

    ])

    PAYMENT_COLUMNS = ",".join([

        "id",
        "checkout_id",
        "user_id",
        "order_id",
        "method",
        "status",
        "amount_minor",
        "currency",
        "provider",
        "provider_transaction_id",
        "is_simulated",
        "refunded_amount_minor",
        "paid_at",
        "version",

    ])

    OPERATION_COLUMNS = ",".join([

        "id",
        "payment_id",
        "checkout_id",
        "user_id",
        "operation",
        "result_payload",

    ])

    PAYMENT_EVENT_COLUMNS = ",".join([

        "id",
        "payment_id",
        "checkout_id",
        "user_id",
        "event_type",
        "previous_status",
        "current_status",
        "amount_minor",
        "currency",

    ])

    ORDER_COLUMNS = ",".join([

        "id",
        "checkout_id",
        "user_id",
        "status",
        "total_minor",
        "currency",
        "recovery_id",
        "item_count",
        "total_quantity",
        "version",

    ])

    RESERVATION_COLUMNS = ",".join([

        "id",
        "checkout_id",
        "user_id",
        "product_id",
        "quantity",
        "status",
        "expires_at",
        "consumed_at",
        "released_at",

    ])

    INJECTION_COLUMNS = ",".join([

        "id",
        "checkout_id",
        "target_user_id",
        "scenario",
        "injection_point",
        "status",
        "triggered_at",
        "is_simulated",

    ])

    SAFE_OPERATION_RESULT_FIELDS = frozenset({

        "success",
        "paymentId",
        "checkoutId",
        "userId",
        "paymentStatus",
        "amountMinor",
        "currency",
        "isSimulated",
        "realMoneyMoved",
        "processedAt",

    })

    def __init__(
        self,
        database=None,
        repository=None,
    ):

        self._database = database

        self.repository = (
            repository
            if repository is not None
            else get_recovery_repository()
        )

    @property
    def database(self):

        if self._database is not None:

            return self._database

        return get_database()

    # ==============================================
    # 1. TIME VALIDATION
    # ==============================================

    @staticmethod
    def parse_timestamp(value: Any) -> datetime:

        if not isinstance(value, str):

            raise EvidenceIntegrityError(
                "Invalid evidence timestamp."
            )

        try:

            result = datetime.fromisoformat(
                value.replace("Z", "+00:00")
            )

        except ValueError:

            raise EvidenceIntegrityError(
                "Malformed evidence timestamp."
            ) from None

        if result.tzinfo is None:

            raise EvidenceIntegrityError(
                "Evidence timestamp requires timezone."
            )

        return result

    # ==============================================
    # 2. OWNERSHIP VALIDATION
    # ==============================================

    @staticmethod
    def verify_record_identity(
        record: dict[str, Any],
        context: RecoveryExecutionContext,
        owner_field: str = "user_id",
    ):

        if not isinstance(record, dict):

            raise EvidenceIntegrityError(
                "Invalid database evidence record."
            )

        if (

            record.get("checkout_id")
            != str(context.checkoutId)

            or record.get(owner_field)
            != str(context.userId)

        ):

            raise EvidenceIntegrityError(
                "Evidence ownership mismatch."
            )

    # ==============================================
    # 3. CHECKOUT CONTEXT VALIDATION
    # ==============================================

    def verify_checkout_context(
        self,
        checkout: dict[str, Any],
        context: RecoveryExecutionContext,
    ):

        if (

            checkout.get("id")
            != str(context.checkoutId)

            or checkout.get("user_id")
            != str(context.userId)

            or checkout.get("recovery_id")
            != str(context.recoveryId)

        ):

            raise EvidenceIntegrityError(
                "Checkout recovery identity mismatch."
            )

        if (

            type(checkout.get("version")) is not int

            or checkout["version"]
            != context.checkoutVersion

        ):

            raise EvidenceIntegrityError(
                "Checkout version changed."
            )

        if checkout.get(
            "lease_token"
        ) != str(context.leaseToken):

            raise EvidenceIntegrityError(
                "Recovery worker lease mismatch."
            )

        expires_at = self.parse_timestamp(
            checkout.get("lease_expires_at")
        )

        if (

            expires_at != context.leaseExpiresAt

            or expires_at <= datetime.now(timezone.utc)

        ):

            raise EvidenceIntegrityError(
                "Recovery worker lease expired."
            )

        if checkout.get("status") not in {

            "processing",
            "recovering",
            "reconciliation_required",

        }:

            raise EvidenceIntegrityError(
                "Checkout is not eligible for recovery."
            )

        if checkout.get(
            "customer_action_required"
        ) is not False:

            raise EvidenceIntegrityError(
                "Checkout requires customer action."
            )

    # ==============================================
    # 4. LOAD CHECKOUT
    # ==============================================

    async def load_checkout(
        self,
        context: RecoveryExecutionContext,
    ) -> dict[str, Any]:

        checkout = await self.database.select_one(

            "checkout_transactions",

            columns=self.CHECKOUT_COLUMNS,

            filters={

                "id": f"eq.{context.checkoutId}",

                "user_id": f"eq.{context.userId}",

            },

        )

        if checkout is None:

            raise EvidenceCollectorError(
                "Recovery checkout not found."
            )

        self.verify_checkout_context(
            checkout,
            context,
        )

        return checkout

    # ==============================================
    # 5. LOAD INCIDENT
    # ==============================================

    async def load_incident(
        self,
        context: RecoveryExecutionContext,
    ):

        incident = await self.repository.get_incident(

            context.recoveryId,

            context.userId,

        )

        if incident is None:

            raise EvidenceCollectorError(
                "Recovery incident not found."
            )

        if (

            incident.checkoutId
            != context.checkoutId

            or incident.version
            != context.incidentVersion

            or incident.attemptCount
            != context.attemptNumber

            or incident.manualReviewRequired

            or incident.customerActionRequired

        ):

            raise EvidenceIntegrityError(
                "Recovery incident context changed."
            )

        if incident.recoveryStage.value != (
            "evidence_collection"
        ):

            raise EvidenceIntegrityError(
                "Incident is not collecting evidence."
            )

        return incident

    # ==============================================
    # 6. LOAD PAYMENT EVIDENCE
    # ==============================================

    async def load_payment(
        self,
        context: RecoveryExecutionContext,
        checkout: dict[str, Any],
    ) -> dict[str, Any] | None:

        records = await self.database.select(

            "payment_transactions",

            columns=self.PAYMENT_COLUMNS,

            filters={

                "checkout_id":
                    f"eq.{context.checkoutId}",

                "user_id":
                    f"eq.{context.userId}",

            },

            limit=2,

        )

        if len(records) > 1:

            raise EvidenceIntegrityError(
                "Multiple payment records detected."
            )

        if not records:

            if checkout.get("payment_id") is not None:

                raise EvidenceIntegrityError(
                    "Referenced payment is missing."
                )

            return None

        payment = records[0]

        self.verify_record_identity(
            payment,
            context,
        )

        if payment.get("id") != checkout.get(
            "payment_id"
        ):

            raise EvidenceIntegrityError(
                "Payment reference mismatch."
            )

        if (

            payment.get("is_simulated") is not True

            or payment.get("provider")
            != "autoheal_simulator"

        ):

            raise EvidenceIntegrityError(
                "Non-simulated payment rejected."
            )

        # Provider reference is not needed by the AI.
        # Preserve only whether a reference exists.

        payment = dict(payment)

        reference = payment.pop(
            "provider_transaction_id",
            None,
        )

        payment["provider_reference_present"] = (

            isinstance(reference, str)

            and bool(reference.strip())

        )

        return payment

    # ==============================================
    # 7. BOUNDED EVIDENCE QUERIES
    # ==============================================

    async def load_records(
        self,
        table: str,
        columns: str,
        context: RecoveryExecutionContext,
        maximum: int,
    ) -> list[dict[str, Any]]:

        records = await self.database.select(

            table,

            columns=columns,

            filters={

                "checkout_id":
                    f"eq.{context.checkoutId}",

                "user_id":
                    f"eq.{context.userId}",

            },

            order="id.asc",

            limit=maximum + 1,

        )

        if len(records) > maximum:

            raise EvidenceIntegrityError(
                f"Evidence limit exceeded: {table}."
            )

        for record in records:

            self.verify_record_identity(
                record,
                context,
            )

        return records

    # ==============================================
    # 8. SANITIZE PAYMENT OPERATIONS
    # ==============================================

    def sanitize_operations(
        self,
        records: list[dict[str, Any]],
        payment: dict[str, Any] | None,
    ) -> list[dict[str, Any]]:

        sanitized = []

        for record in records:

            if (

                payment is None

                or record.get("payment_id")
                != payment.get("id")

            ):

                raise EvidenceIntegrityError(
                    "Payment operation identity mismatch."
                )

            result = record.get("result_payload")

            if not isinstance(result, dict):

                raise EvidenceIntegrityError(
                    "Invalid payment operation result."
                )

            safe_record = dict(record)

            safe_record["result_payload"] = {

                key: value

                for key, value in result.items()

                if key in self.SAFE_OPERATION_RESULT_FIELDS

                and (

                    value is None

                    or type(value) in (
                        str, int, bool
                    )

                )

            }

            sanitized.append(safe_record)

        return sanitized

    # ==============================================
    # 9. LOAD CHAOS INJECTION
    # ==============================================

    async def load_injection(
        self,
        context: RecoveryExecutionContext,
    ) -> dict[str, Any] | None:

        injection = await self.database.select_one(

            "chaos_injections",

            columns=self.INJECTION_COLUMNS,

            filters={

                "checkout_id":
                    f"eq.{context.checkoutId}",

                "target_user_id":
                    f"eq.{context.userId}",

                "status": "eq.triggered",

            },

        )

        if injection is None:

            return None

        self.verify_record_identity(

            injection,

            context,

            owner_field="target_user_id",

        )

        if injection.get("is_simulated") is not True:

            raise EvidenceIntegrityError(
                "Invalid chaos injection evidence."
            )

        return injection

    # ==============================================
    # 10. COLLECT AUTHORITATIVE EVIDENCE
    # ==============================================

    async def collect(
        self,
        context: RecoveryExecutionContext,
    ) -> RecoveryEvidenceSnapshot:

        incident = await self.load_incident(
            context
        )

        checkout = await self.load_checkout(
            context
        )

        if checkout.get("correlation_id") != (
            incident.correlationId
        ):

            raise EvidenceIntegrityError(
                "Correlation identity mismatch."
            )

        payment = await self.load_payment(
            context,
            checkout,
        )

        operations = await self.load_records(

            "payment_operations",

            self.OPERATION_COLUMNS,

            context,

            maximum=50,

        )

        operations = self.sanitize_operations(
            operations,
            payment,
        )

        payment_events = await self.load_records(

            "payment_events",

            self.PAYMENT_EVENT_COLUMNS,

            context,

            maximum=50,

        )

        for event in payment_events:

            if (

                payment is None

                or event.get("payment_id")
                != payment.get("id")

            ):

                raise EvidenceIntegrityError(
                    "Payment event identity mismatch."
                )

        orders = await self.load_records(

            "orders",

            self.ORDER_COLUMNS,

            context,

            maximum=2,

        )

        reservations = await self.load_records(

            "inventory_reservations",

            self.RESERVATION_COLUMNS,

            context,

            maximum=50,

        )

        injection = await self.load_injection(
            context
        )

        if incident.injectionId is not None:

            if (

                injection is None

                or injection.get("id")
                != str(incident.injectionId)

            ):

                raise EvidenceIntegrityError(
                    "Incident injection reference mismatch."
                )

        # Recheck versions after collecting evidence.
        # Never proceed using a stale worker lease.

        final_checkout = await self.load_checkout(
            context
        )

        final_incident = await self.load_incident(
            context
        )

        if final_checkout != checkout:

            raise EvidenceIntegrityError(
                "Checkout changed during collection."
            )

        if final_incident.version != incident.version:

            raise EvidenceIntegrityError(
                "Incident changed during collection."
            )

        # Never expose the execution lease token
        # to the diagnosis or planning agent.

        safe_checkout = dict(checkout)

        safe_checkout.pop(
            "lease_token",
            None,
        )

        return RecoveryEvidenceSnapshot(

            recoveryId=context.recoveryId,

            checkoutId=context.checkoutId,

            userId=context.userId,

            correlationId=incident.correlationId,

            checkoutVersion=context.checkoutVersion,

            checkout=safe_checkout,

            payment=payment,

            paymentOperations=operations,

            paymentEvents=payment_events,

            orders=orders,

            reservations=reservations,

            injection=injection,

            collectedAt=datetime.now(timezone.utc),

            isSimulated=True,

            realMoneyMoved=False,

        )


# ==================================================
# SINGLETON SERVICE
# ==================================================


@lru_cache(maxsize=1)
def get_evidence_collector() -> EvidenceCollector:

    return EvidenceCollector()


__all__ = [

    "EvidenceCollector",

    "EvidenceCollectorError",

    "EvidenceIntegrityError",

    "get_evidence_collector",

]