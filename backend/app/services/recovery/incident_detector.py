from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from typing import Any
from uuid import UUID

from app.db.client import get_database

from app.repositories.recovery_repository import (
    get_recovery_repository,
)

from app.schemas.recovery import RecoveryIncident


# ==================================================
# AUTOHEAL AI 3.0
# AUTOMATIC RECOVERY INCIDENT DETECTOR
# ==================================================


class IncidentDetectorError(RuntimeError):
    pass


class IncidentDetectorIntegrityError(
    IncidentDetectorError
):
    pass


class IncidentDetector:

    CHECKOUT_COLUMNS = ",".join([
        "id",
        "user_id",
        "correlation_id",
        "status",
        "workflow_stage",
        "payment_method",
        "payment_status",
        "inventory_status",
        "payment_id",
        "order_id",
        "recovery_id",
        "expected_total_minor",
        "authoritative_total_minor",
        "customer_action_required",
        "failure_code",
        "lease_token",
        "lease_expires_at",
        "next_attempt_at",
        "version",
        "updated_at",
    ])

    ACTIVE_CHECKOUT_STATUSES = frozenset({
        "processing",
        "recovering",
        "reconciliation_required",
    })

    TERMINAL_INCIDENT_STATUSES = frozenset({
        "resolved",
        "failed",
        "manual_review",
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
    # 1. VALIDATION UTILITIES
    # ==============================================

    @staticmethod
    def utc_now() -> datetime:

        return datetime.now(timezone.utc)

    @staticmethod
    def validate_uuid(value: Any) -> UUID:

        try:
            result = UUID(str(value))

        except (
            ValueError,
            TypeError,
            AttributeError,
        ):

            raise IncidentDetectorIntegrityError(
                "Invalid transaction identifier."
            ) from None

        if result.int == 0:

            raise IncidentDetectorIntegrityError(
                "Empty transaction identifier."
            )

        return result

    @staticmethod
    def validate_version(value: Any) -> int:

        if type(value) is not int or value < 1:

            raise IncidentDetectorIntegrityError(
                "Invalid checkout version."
            )

        return value

    @staticmethod
    def parse_timestamp(
        value: Any,
    ) -> datetime:

        if not isinstance(value, str):

            raise IncidentDetectorIntegrityError(
                "Invalid checkout timestamp."
            )

        try:

            result = datetime.fromisoformat(
                value.replace("Z", "+00:00")
            )

        except ValueError:

            raise IncidentDetectorIntegrityError(
                "Malformed checkout timestamp."
            ) from None

        if result.tzinfo is None:

            raise IncidentDetectorIntegrityError(
                "Checkout timestamp requires timezone."
            )

        return result

    @staticmethod
    def validate_limit(limit: int) -> int:

        if type(limit) is not int:

            raise IncidentDetectorError(
                "Invalid detection limit."
            )

        if not 1 <= limit <= 100:

            raise IncidentDetectorError(
                "Detection limit must be between 1 and 100."
            )

        return limit

    # ==============================================
    # 2. CHECKOUT IDENTITY
    # ==============================================

    def verify_checkout_identity(
        self,
        checkout: dict[str, Any],
        checkout_id: UUID,
        user_id: UUID,
    ):

        if not isinstance(checkout, dict):

            raise IncidentDetectorIntegrityError(
                "Invalid checkout record."
            )

        if (
            checkout.get("id") != str(checkout_id)

            or checkout.get("user_id") != str(user_id)
        ):

            raise IncidentDetectorIntegrityError(
                "Checkout ownership mismatch."
            )

        self.validate_version(
            checkout.get("version")
        )

    # ==============================================
    # 3. LEASE AND SCHEDULE VALIDATION
    # ==============================================

    def has_active_lease(
        self,
        checkout: dict[str, Any],
    ) -> bool:

        token = checkout.get("lease_token")

        expires_at = checkout.get(
            "lease_expires_at"
        )

        if token is None and expires_at is None:
            return False

        if token is None or expires_at is None:

            raise IncidentDetectorIntegrityError(
                "Inconsistent checkout lease."
            )

        self.validate_uuid(token)

        return (
            self.parse_timestamp(expires_at)
            > self.utc_now()
        )

    def is_due(
        self,
        checkout: dict[str, Any],
    ) -> bool:

        next_attempt = checkout.get(
            "next_attempt_at"
        )

        if next_attempt is None:
            return True

        return (
            self.parse_timestamp(next_attempt)
            <= self.utc_now()
        )

    # ==============================================
    # 4. LOAD AUTHORITATIVE CHECKOUT
    # ==============================================

    async def load_checkout(
        self,
        checkout_id: UUID,
        user_id: UUID,
    ) -> dict[str, Any] | None:

        checkout_id = self.validate_uuid(
            checkout_id
        )

        user_id = self.validate_uuid(user_id)

        record = await self.database.select_one(
            "checkout_transactions",
            columns=self.CHECKOUT_COLUMNS,
            filters={
                "id": f"eq.{checkout_id}",
                "user_id": f"eq.{user_id}",
            },
        )

        if record is None:
            return None

        self.verify_checkout_identity(
            record,
            checkout_id,
            user_id,
        )

        return record

    # ==============================================
    # 5. FIND RECOVERY CANDIDATES
    # ==============================================

    async def list_candidates(
        self,
        limit: int = 20,
    ) -> list[dict[str, Any]]:

        limit = self.validate_limit(limit)

        now = self.utc_now().isoformat()

        queries = [

            # Failed checkout with scheduled recovery.

            {
                "status": (
                    "in.(recovering,"
                    "reconciliation_required)"
                ),
                "next_attempt_at": f"lte.{now}",
                "customer_action_required": "eq.false",
            },

            # Interrupted checkout with expired lease.

            {
                "status": "eq.processing",
                "lease_expires_at": f"lte.{now}",
                "customer_action_required": "eq.false",
            },

            # Payment confirmed, but no active lease.

            {
                "status": "eq.processing",
                "workflow_stage": "eq.payment_confirmed",
                "lease_token": "is.null",
                "customer_action_required": "eq.false",
            },

        ]

        candidates = {}

        for filters in queries:

            records = await self.database.select(
                "checkout_transactions",
                columns=self.CHECKOUT_COLUMNS,
                filters=filters,
                order="updated_at.asc,id.asc",
                limit=limit,
            )

            for record in records:

                checkout_id = self.validate_uuid(
                    record.get("id")
                )

                user_id = self.validate_uuid(
                    record.get("user_id")
                )

                self.verify_checkout_identity(
                    record,
                    checkout_id,
                    user_id,
                )

                if self.has_active_lease(record):
                    continue

                if not self.is_due(record):
                    continue

                candidates[str(checkout_id)] = record

        ordered = sorted(
            candidates.values(),
            key=lambda record: (
                self.parse_timestamp(
                    record["updated_at"]
                ),
                record["id"],
            ),
        )

        return ordered[:limit]

    # ==============================================
    # 6. IDENTIFY SUPPORTED PAID CHECKPOINT
    # ==============================================

    def is_paid_checkpoint(
        self,
        checkout: dict[str, Any],
    ) -> bool:

        expected_total = checkout.get(
            "expected_total_minor"
        )

        authoritative_total = checkout.get(
            "authoritative_total_minor"
        )

        return (

            checkout.get("status")
            in self.ACTIVE_CHECKOUT_STATUSES

            and checkout.get("workflow_stage")
            == "payment_confirmed"

            and checkout.get("payment_status")
            == "paid"

            and checkout.get("payment_method")
            in {
                "upi",
                "card",
                "net_banking",
                "wallet",
            }

            and checkout.get("inventory_status")
            == "reserved"

            and checkout.get("payment_id")
            is not None

            and checkout.get("order_id")
            is None

            and checkout.get("customer_action_required")
            is False

            and type(expected_total) is int

            and type(authoritative_total) is int

            and expected_total > 0

            and authoritative_total == expected_total

        )

    # ==============================================
    # 7. CHECK SIMULATED PAYMENT
    # ==============================================

    async def verify_simulated_payment(
        self,
        checkout: dict[str, Any],
    ) -> bool:

        payment_id = checkout.get("payment_id")

        if payment_id is None:
            return False

        payment_id = self.validate_uuid(
            payment_id
        )

        payment = await self.database.select_one(
            "payment_transactions",
            columns=(
                "id,checkout_id,user_id,order_id,"
                "status,method,provider,is_simulated,"
                "amount_minor,currency,paid_at,"
                "refunded_amount_minor,"
                "provider_transaction_id"
            ),
            filters={
                "id": f"eq.{payment_id}",
                "checkout_id": f"eq.{checkout['id']}",
                "user_id": f"eq.{checkout['user_id']}",
            },
        )

        if payment is None:
            return False

        reference = payment.get(
            "provider_transaction_id"
        )

        return (

            payment.get("id") == str(payment_id)

            and payment.get("checkout_id")
            == checkout["id"]

            and payment.get("user_id")
            == checkout["user_id"]

            and payment.get("order_id") is None

            and payment.get("status") == "paid"

            and payment.get("method")
            == checkout.get("payment_method")

            and payment.get("provider")
            == "autoheal_simulator"

            and payment.get("is_simulated") is True

            and payment.get("refunded_amount_minor")
            == 0

            and payment.get("paid_at") is not None

            and payment.get("amount_minor")
            == checkout.get("authoritative_total_minor")

            and payment.get("currency") == "INR"

            and isinstance(reference, str)

            and bool(reference.strip())

        )

    # ==============================================
    # 8. RECOVER INTERRUPTED CHECKOUT
    # ==============================================

    async def recover_interrupted_checkout(
        self,
        checkout: dict[str, Any],
    ) -> dict[str, Any]:

        checkout_id = self.validate_uuid(
            checkout.get("id")
        )

        user_id = self.validate_uuid(
            checkout.get("user_id")
        )

        if checkout.get("status") != "processing":
            return checkout

        if self.has_active_lease(checkout):
            return checkout

        if not self.is_paid_checkpoint(checkout):
            return checkout

        if not await self.verify_simulated_payment(
            checkout
        ):
            return checkout

        # Obtain an exclusive checkout lease.
        # The database performs the atomic version check.

        lease = await self.database.rpc(
            "acquire_checkout_lease",
            {
                "p_checkout_id": str(checkout_id),
                "p_user_id": str(user_id),
                "p_expected_version":
                    self.validate_version(
                        checkout.get("version")
                    ),
                "p_lease_seconds": 120,
            },
        )

        if not isinstance(lease, dict):

            raise IncidentDetectorIntegrityError(
                "Invalid checkout lease response."
            )

        if lease.get("checkoutId") != str(
            checkout_id
        ):

            raise IncidentDetectorIntegrityError(
                "Checkout lease identity mismatch."
            )

        acquired = lease.get("acquired")

        if type(acquired) is not bool:

            raise IncidentDetectorIntegrityError(
                "Invalid lease acquisition result."
            )

        if not acquired:

            current = await self.load_checkout(
                checkout_id,
                user_id,
            )

            if current is None:

                raise IncidentDetectorError(
                    "Checkout disappeared."
                )

            return current

        lease_token = self.validate_uuid(
            lease.get("leaseToken")
        )

        lease_version = self.validate_version(
            lease.get("version")
        )

        if lease_version <= checkout["version"]:

            raise IncidentDetectorIntegrityError(
                "Checkout lease version did not advance."
            )

        current = await self.load_checkout(
            checkout_id,
            user_id,
        )

        if current is None:

            raise IncidentDetectorError(
                "Leased checkout not found."
            )

        if (

            current.get("lease_token")
            != str(lease_token)

            or current.get("version")
            != lease_version

            or not self.has_active_lease(current)

            or not self.is_paid_checkpoint(current)

        ):

            raise IncidentDetectorIntegrityError(
                "Interrupted checkout context changed."
            )

        # Preserve controlled chaos failure identity
        # when a worker stopped immediately after injection.

        injection = await self.database.select_one(
            "chaos_injections",
            columns=(
                "id,checkout_id,target_user_id,"
                "scenario,status,is_simulated"
            ),
            filters={
                "checkout_id": f"eq.{checkout_id}",
                "target_user_id": f"eq.{user_id}",
                "status": "eq.triggered",
            },
        )

        failure_code = "WORKER_INTERRUPTED"

        if injection is not None:

            if (

                injection.get("checkout_id")
                != str(checkout_id)

                or injection.get("target_user_id")
                != str(user_id)

                or injection.get("is_simulated")
                is not True

                or injection.get("status")
                != "triggered"

            ):

                raise IncidentDetectorIntegrityError(
                    "Invalid interruption evidence."
                )

            if injection.get("scenario") == (
                "payment_success_order_failure"
            ):

                failure_code = (
                    "SIMULATED_ORDER_CREATION_FAILURE"
                )

        # Never capture payment or create an order here.
        # Only transition the checkout into recovery.

        result = await self.database.rpc(
            "handle_checkout_failure",
            {
                "p_checkout_id": str(checkout_id),
                "p_user_id": str(user_id),
                "p_lease_token": str(lease_token),
                "p_expected_version": lease_version,
                "p_failure_code": failure_code,
                "p_failure_message": (
                    "Interrupted paid checkout detected. "
                    "Recovery investigation required."
                ),
            },
        )

        if (

            not isinstance(result, dict)

            or result.get("success") is not True

            or result.get("checkoutId")
            != str(checkout_id)

        ):

            raise IncidentDetectorIntegrityError(
                "Invalid interruption transition."
            )

        updated = await self.load_checkout(
            checkout_id,
            user_id,
        )

        if updated is None:

            raise IncidentDetectorError(
                "Updated checkout not found."
            )

        return updated

    # ==============================================
    # 9. REGISTER RECOVERY INCIDENT
    # ==============================================

    async def register_incident(
        self,
        checkout_id: UUID,
        user_id: UUID,
    ) -> RecoveryIncident | None:

        checkout_id = self.validate_uuid(
            checkout_id
        )

        user_id = self.validate_uuid(user_id)

        existing = (
            await self.repository.get_incident_by_checkout(
                checkout_id,
                user_id,
            )
        )

        if existing is not None:
            return existing

        checkout = await self.load_checkout(
            checkout_id,
            user_id,
        )

        if checkout is None:
            return None

        if checkout.get("status") not in {
            "recovering",
            "reconciliation_required",
        }:
            return None

        if self.has_active_lease(checkout):
            return None

        if checkout.get(
            "customer_action_required"
        ) is not False:
            return None

        if checkout.get("order_id") is not None:
            return None

        if checkout.get("recovery_id") is None:
            return None

        # Exact database signature confirmed by SQL 077.

        result = await self.database.rpc(
            "register_recovery_incident",
            {
                "p_checkout_id": str(checkout_id),
                "p_user_id": str(user_id),
            },
        )

        if not isinstance(result, dict):

            raise IncidentDetectorIntegrityError(
                "Invalid incident registration response."
            )

        if result.get("success") is not True:

            raise IncidentDetectorIntegrityError(
                "Incident registration not confirmed."
            )

        # Read the persisted record instead of relying
        # on an assumed RPC response structure.

        incident = (
            await self.repository.get_incident_by_checkout(
                checkout_id,
                user_id,
            )
        )

        if incident is None:

            raise IncidentDetectorIntegrityError(
                "Registered incident is missing."
            )

        updated = await self.load_checkout(
            checkout_id,
            user_id,
        )

        if updated is None:

            raise IncidentDetectorIntegrityError(
                "Registered checkout is missing."
            )

        if (

            incident.checkoutId != checkout_id

            or incident.userId != user_id

            or str(incident.id)
            != updated.get("recovery_id")

            or incident.correlationId
            != updated.get("correlation_id")

        ):

            raise IncidentDetectorIntegrityError(
                "Registered incident identity mismatch."
            )

        return incident

    # ==============================================
    # 10. DETECT SINGLE TRANSACTION
    # ==============================================

    async def detect_checkout(
        self,
        checkout_id: UUID,
        user_id: UUID,
    ) -> RecoveryIncident | None:

        checkout_id = self.validate_uuid(
            checkout_id
        )

        user_id = self.validate_uuid(user_id)

        existing = (
            await self.repository.get_incident_by_checkout(
                checkout_id,
                user_id,
            )
        )

        if existing is not None:
            return existing

        checkout = await self.load_checkout(
            checkout_id,
            user_id,
        )

        if checkout is None:
            return None

        if checkout.get("status") not in (
            self.ACTIVE_CHECKOUT_STATUSES
        ):
            return None

        if checkout.get(
            "customer_action_required"
        ) is not False:
            return None

        if self.has_active_lease(checkout):
            return None

        if not self.is_due(checkout):
            return None

        if checkout.get("status") == "processing":

            checkout = (
                await self.recover_interrupted_checkout(
                    checkout
                )
            )

        if checkout.get("status") not in {
            "recovering",
            "reconciliation_required",
        }:
            return None

        return await self.register_incident(
            checkout_id,
            user_id,
        )

    # ==============================================
    # 11. WORKER DETECTION CYCLE
    # ==============================================

    async def detect_pending_incidents(
        self,
        limit: int = 20,
    ) -> dict[str, Any]:

        candidates = await self.list_candidates(
            limit=limit
        )

        incidents = []

        errors = []

        skipped = 0

        for checkout in candidates:

            checkout_id = self.validate_uuid(
                checkout["id"]
            )

            user_id = self.validate_uuid(
                checkout["user_id"]
            )

            try:

                incident = await self.detect_checkout(
                    checkout_id,
                    user_id,
                )

                if incident is None:

                    skipped += 1

                    continue

                if incident.status.value in (
                    self.TERMINAL_INCIDENT_STATUSES
                ):

                    skipped += 1

                    continue

                incidents.append(incident)

            except Exception as exc:

                # Isolate individual transaction errors.
                # Never expose database credentials,
                # exception bodies or customer details.

                errors.append({
                    "checkoutId": str(checkout_id),
                    "errorType": type(exc).__name__,
                })

        return {

            "scannedCount": len(candidates),

            "incidentCount": len(incidents),

            "skippedCount": skipped,

            "errorCount": len(errors),

            "incidents": incidents,

            "errors": errors,

            "completedAt": self.utc_now().isoformat(),

        }


# ==================================================
# SINGLETON SERVICE
# ==================================================


@lru_cache(maxsize=1)
def get_incident_detector() -> IncidentDetector:

    return IncidentDetector()


__all__ = [

    "IncidentDetector",

    "IncidentDetectorError",

    "IncidentDetectorIntegrityError",

    "get_incident_detector",

]