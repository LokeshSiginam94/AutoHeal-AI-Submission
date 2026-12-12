from __future__ import annotations

import logging
import os

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from app.repositories.checkout_repository import (
    CheckoutRepository,
    get_checkout_repository,
)

from app.schemas.checkout import (
    CheckoutExecutionRequest,
    CheckoutLeaseRequest,
    CheckoutMutationRequest,
    CheckoutFailureRequest,
    CheckoutReconciliationRequest,
    validate_nonzero_uuid,
)

from app.services.checkout.pricing_service import (
    CheckoutPricingService,
    CheckoutQuoteRejectedError,
    get_checkout_pricing_service,
)

from app.services.chaos.chaos_service import (
    get_chaos_service,
    SimulatedOrderCreationFailure,
)


# ==================================================
# AUTOHEAL AI 3.0
# CHECKOUT ORCHESTRATION ENGINE
# ==================================================


logger = logging.getLogger(__name__)


CHECKOUT_LEASE_SECONDS = 120

TERMINAL_STATUSES = {
    "completed",
    "failed",
}

UNRESOLVED_STATUSES = {
    "recovering",
    "reconciliation_required",
}


# ==================================================
# 1. SERVICE EXCEPTIONS
# ==================================================


class CheckoutServiceError(RuntimeError):

    pass


class CheckoutIntegrityError(
    CheckoutServiceError
):

    pass


class CheckoutNotFoundError(
    CheckoutServiceError
):

    pass


class CheckoutOutcomeUnknownError(
    CheckoutServiceError
):

    pass


class CheckoutIdentityConflictError(
    CheckoutServiceError
):

    pass


# ==================================================
# 2. CHECKOUT ORCHESTRATION SERVICE
# ==================================================


class CheckoutService:

    def __init__(
        self,
        repository: CheckoutRepository | None = None,
        pricing_service: CheckoutPricingService | None = None,
    ) -> None:

        self.repository = (
            repository
            if repository is not None
            else get_checkout_repository()
        )

        self.pricing_service = (
            pricing_service
            if pricing_service is not None
            else get_checkout_pricing_service()
        )


    # ==============================================
    # 3. INTERNAL IDENTITY VALIDATION
    # ==============================================


    @staticmethod
    def get_checkout_id(
        record: dict[str, Any],
    ) -> UUID:

        try:

            return validate_nonzero_uuid(
                UUID(str(record["id"]))
            )

        except (
            KeyError,
            ValueError,
            TypeError,
        ) as exc:

            raise CheckoutIntegrityError(
                "Invalid checkout identity."
            ) from exc


    @staticmethod
    def get_version(
        record: dict[str, Any],
    ) -> int:

        version = record.get("version")

        if (
            isinstance(version, bool)
            or not isinstance(version, int)
            or version < 1
        ):

            raise CheckoutIntegrityError(
                "Invalid checkout version."
            )

        return version


    @staticmethod
    def verify_request_identity(
        record: dict[str, Any],
        request: CheckoutExecutionRequest,
        user_id: UUID,
    ) -> None:

        if (
            record.get("user_id") != str(user_id)
            or record.get("idempotency_key")
            != request.idempotencyKey
            or record.get("correlation_id")
            != request.correlationId
            or record.get("fingerprint")
            != request.fingerprint
            or record.get("expected_total_minor")
            != request.expected_total_minor
            or record.get("payment_method")
            != request.paymentMethod
            or record.get("coupon_code")
            != request.couponCode
            or (record.get("customer_note") or "")
            != request.customerNote
        ):

            raise CheckoutIdentityConflictError(
                "Checkout request identity mismatch."
            )

        stored_payload = record.get(
            "request_payload"
        )

        if not isinstance(stored_payload, dict):

            raise CheckoutIntegrityError(
                "Stored checkout payload is invalid."
            )

        if stored_payload.get("currency") != request.currency:

            raise CheckoutIdentityConflictError(
                "Checkout currency mismatch."
            )

        stored_items = stored_payload.get("items")

        if not isinstance(stored_items, list):

            raise CheckoutIntegrityError(
                "Stored checkout items are invalid."
            )

        try:

            normalized_items = sorted(
                stored_items,
                key=lambda item: item["productId"],
            )

        except (
            KeyError,
            TypeError,
        ) as exc:

            raise CheckoutIntegrityError(
                "Stored checkout items are malformed."
            ) from exc

        if normalized_items != request.to_rpc_payload()["items"]:

            raise CheckoutIdentityConflictError(
                "Checkout item identity mismatch."
            )

        stored_address = record.get(
            "shipping_address"
        )

        if not isinstance(stored_address, dict):

            raise CheckoutIntegrityError(
                "Stored shipping address is invalid."
            )

        submitted_address = (
            request.shippingAddress.model_dump(
                mode="json"
            )
        )

        for field, value in submitted_address.items():

            if field in ("userId", "isDefault"):

                continue

            if stored_address.get(field) != value:

                raise CheckoutIdentityConflictError(
                    "Checkout shipping address mismatch."
                )


    # ==============================================
    # 4. LOAD DURABLE CHECKOUT STATE
    # ==============================================


    async def require_checkout(
        self,
        checkout_id: UUID,
        user_id: UUID,
    ) -> dict[str, Any]:

        record = await self.repository.get_checkout(
            checkout_id,
            user_id,
        )

        if record is None:

            raise CheckoutNotFoundError(
                "Checkout transaction was not found."
            )

        return record


    async def get_checkout_status(
        self,
        idempotency_key: str,
        user_id: UUID,
    ) -> dict[str, Any]:

        validate_nonzero_uuid(user_id)

        record = (
            await self.repository.get_checkout_by_key(
                idempotency_key,
                user_id,
            )
        )

        if record is None:

            raise CheckoutNotFoundError(
                "Checkout transaction was not found."
            )

        return record


    # ==============================================
    # 5. BUILD MUTATION REQUEST
    # ==============================================


    @staticmethod
    def build_mutation_request(
        checkout_id: UUID,
        user_id: UUID,
        lease_token: UUID,
        version: int,
    ) -> CheckoutMutationRequest:

        return CheckoutMutationRequest(

            checkoutId=checkout_id,

            userId=user_id,

            leaseToken=lease_token,

            expectedVersion=version,

        )


    # ==============================================
    # 6. VERIFY MUTATION RESPONSE
    # ==============================================


    @staticmethod
    def verify_mutation_result(
        result: dict[str, Any],
        previous_version: int,
        *,
        expected_stage: str | None = None,
        expected_inventory_status: str | None = None,
    ) -> int:

        if result.get("success") is not True:

            raise CheckoutIntegrityError(
                "Checkout mutation was not verified."
            )

        version = result.get("version")

        if (
            isinstance(version, bool)
            or not isinstance(version, int)
            or version <= previous_version
        ):

            raise CheckoutIntegrityError(
                "Checkout mutation version is invalid."
            )

        if (
            expected_stage is not None
            and result.get("workflowStage")
            != expected_stage
        ):

            raise CheckoutIntegrityError(
                "Unexpected checkout workflow stage."
            )

        if (
            expected_inventory_status is not None
            and result.get("inventoryStatus")
            != expected_inventory_status
        ):

            raise CheckoutIntegrityError(
                "Unexpected checkout inventory status."
            )

        return version


    # ==============================================
    # 7. REGISTER OR REUSE CHECKOUT
    # ==============================================


    async def register_or_reuse_checkout(
        self,
        request: CheckoutExecutionRequest,
        user_id: UUID,
    ) -> dict[str, Any]:

        existing = (
            await self.repository.get_checkout_by_key(
                request.idempotencyKey,
                user_id,
            )
        )

        if existing is not None:

            self.verify_request_identity(
                existing,
                request,
                user_id,
            )

            return existing

        validation = (
            await self.pricing_service.validate_checkout(
                request,
                user_id,
            )
        )

        if not validation.valid:

            raise CheckoutQuoteRejectedError(
                validation
            )

        try:

            result = (
                await self.repository.register_checkout(
                    request,
                    user_id,
                )
            )

            checkout_id = UUID(
                str(result["checkoutId"])
            )

        except Exception as exc:

            # A network failure may occur after
            # the registration transaction commits.

            try:

                existing = (
                    await self.repository.get_checkout_by_key(
                        request.idempotencyKey,
                        user_id,
                    )
                )

            except Exception as read_error:

                raise CheckoutOutcomeUnknownError(
                    "Checkout registration outcome is unknown."
                ) from read_error

            if existing is None:

                raise CheckoutOutcomeUnknownError(
                    "Checkout registration could not be verified."
                ) from exc

            self.verify_request_identity(
                existing,
                request,
                user_id,
            )

            return existing

        record = await self.require_checkout(
            checkout_id,
            user_id,
        )

        self.verify_request_identity(
            record,
            request,
            user_id,
        )

        return record


    # ==============================================
    # 8. ACQUIRE EXECUTION LEASE
    # ==============================================


    async def acquire_execution_lease(
        self,
        record: dict[str, Any],
        user_id: UUID,
    ) -> dict[str, Any]:

        checkout_id = self.get_checkout_id(
            record
        )

        version = self.get_version(
            record
        )

        result = await self.repository.acquire_lease(

            CheckoutLeaseRequest(

                checkoutId=checkout_id,

                userId=user_id,

                expectedVersion=version,

                leaseSeconds=CHECKOUT_LEASE_SECONDS,

            )

        )

        if result.get("acquired") is True:

            try:

                validate_nonzero_uuid(
                    UUID(str(result["leaseToken"]))
                )

            except (
                KeyError,
                ValueError,
                TypeError,
            ) as exc:

                raise CheckoutIntegrityError(
                    "Execution lease token is invalid."
                ) from exc

            lease_version = self.get_version(
                result
            )

            if lease_version <= version:

                raise CheckoutIntegrityError(
                    "Execution lease version did not advance."
                )

        return result


    # ==============================================
    # 9. VERIFY COMPLETED CHECKOUT EVIDENCE
    # ==============================================


    async def verify_completed_checkout(
        self,
        record: dict[str, Any],
        user_id: UUID,
    ) -> dict[str, Any]:

        checkout_id = self.get_checkout_id(
            record
        )

        if (
            record.get("status") != "completed"
            or record.get("workflow_stage") != "completed"
            or record.get("inventory_status") != "consumed"
            or record.get("authoritative_total_minor")
            != record.get("expected_total_minor")
            or not record.get("completed_at")
        ):

            raise CheckoutIntegrityError(
                "Completed checkout state is inconsistent."
            )

        payment = (
            await self.repository.get_checkout_payment(
                checkout_id,
                user_id,
            )
        )

        order = (
            await self.repository.get_checkout_order(
                checkout_id,
                user_id,
            )
        )

        if payment is None or order is None:

            raise CheckoutIntegrityError(
                "Completed checkout evidence is missing."
            )

        if (
            payment.get("id") != record.get("payment_id")
            or order.get("id") != record.get("order_id")
            or payment.get("order_id") != order.get("id")
            or payment.get("amount_minor")
            != record.get("expected_total_minor")
            or order.get("total_minor")
            != record.get("expected_total_minor")
            or payment.get("currency") != "INR"
            or order.get("currency") != "INR"
            or payment.get("method")
            != record.get("payment_method")
            or payment.get("is_simulated") is not True
        ):

            raise CheckoutIntegrityError(
                "Payment and order evidence mismatch."
            )

        # Orders may progress beyond confirmed
        # after the checkout has completed.

        if order.get("status") not in (
            "confirmed",
            "processing",
            "packed",
            "shipped",
            "out_for_delivery",
            "delivered",
        ):

            raise CheckoutIntegrityError(
                "Unexpected completed order status."
            )

        if payment.get("method") == "cash_on_delivery":

            if payment.get("status") not in (
                "pending",
                "paid",
            ):

                raise CheckoutIntegrityError(
                    "Invalid COD payment status."
                )

        elif payment.get("status") != "paid":

            raise CheckoutIntegrityError(
                "Prepaid checkout has no verified payment."
            )

        return record


    # ==============================================
    # 10. SAFE FAILURE HANDLING
    # ==============================================


    async def resolve_execution_failure(
        self,
        checkout_id: UUID,
        user_id: UUID,
        lease_token: UUID,
        known_version: int,
        failure_code: str,
    ) -> dict[str, Any]:

        try:

            current = await self.require_checkout(
                checkout_id,
                user_id,
            )

        except Exception as exc:

            raise CheckoutOutcomeUnknownError(
                "Checkout outcome requires reconciliation."
            ) from exc

        if current["status"] == "completed":

            return await self.verify_completed_checkout(
                current,
                user_id,
            )

        if current["status"] == "failed":

            return current

        if current["status"] in UNRESOLVED_STATUSES:

            return current

        current_version = self.get_version(
            current
        )

        # A newer version may indicate a committed
        # mutation or another execution owner.
        # Never compensate using a stale lease.

        if current_version != known_version:

            return current

        try:

            await self.repository.handle_failure(

                CheckoutFailureRequest(

                    checkoutId=checkout_id,

                    userId=user_id,

                    leaseToken=lease_token,

                    expectedVersion=known_version,

                    failureCode=failure_code,

                    failureMessage=(
                        "Checkout execution was interrupted. "
                        "The transaction state requires verification."
                    ),

                )

            )

        except Exception:

            # Do not repeat the mutation.
            # Read durable state instead.

            logger.warning(
                "Checkout failure handoff could not be verified."
            )

        try:

            current = await self.require_checkout(
                checkout_id,
                user_id,
            )

        except Exception as exc:

            raise CheckoutOutcomeUnknownError(
                "Checkout failure outcome is unknown."
            ) from exc

        if current["status"] == "completed":

            return await self.verify_completed_checkout(
                current,
                user_id,
            )

        return current


    # ==============================================
    # 11. EXECUTE NORMAL CHECKOUT WORKFLOW
    # ==============================================


    async def execute_checkout(
        self,
        request: CheckoutExecutionRequest,
        user_id: UUID,
    ) -> dict[str, Any]:

        validate_nonzero_uuid(user_id)

        request = (
            CheckoutExecutionRequest.model_validate(
                request.model_dump()
            )
        )

        record = await self.register_or_reuse_checkout(
            request,
            user_id,
        )

        checkout_id = self.get_checkout_id(
            record
        )

        if record["status"] == "completed":

            return await self.verify_completed_checkout(
                record,
                user_id,
            )

        if (
            record["status"] == "failed"
            or record["status"] in UNRESOLVED_STATUSES
        ):

            return record

        # Customer execution cannot bypass
        # recovery authorization.

        if record.get("workflow_stage") not in (
            "received",
            "validated",
            "inventory_reserved",
        ):

            return record

        try:

            lease = await self.acquire_execution_lease(
                record,
                user_id,
            )

        except Exception as exc:

            try:

                return await self.require_checkout(
                    checkout_id,
                    user_id,
                )

            except Exception as read_error:

                raise CheckoutOutcomeUnknownError(
                    "Checkout execution ownership is unknown."
                ) from read_error

        if lease.get("acquired") is not True:

            return await self.require_checkout(
                checkout_id,
                user_id,
            )

        lease_token = UUID(
            str(lease["leaseToken"])
        )

        version = self.get_version(
            lease
        )

        failure_code = "CHECKOUT_PREPARATION_INTERRUPTED"

        try:

            # --------------------------------------
            # STAGE A: PRICING + INVENTORY
            # --------------------------------------

            current = await self.require_checkout(
                checkout_id,
                user_id,
            )

            if (
                current.get("version") != version
                or current.get("status") != "processing"
            ):

                return current

            stage = current.get("workflow_stage")

            if stage in (
                "received",
                "validated",
            ):

                result = (
                    await self.repository.prepare_checkout(

                        self.build_mutation_request(
                            checkout_id,
                            user_id,
                            lease_token,
                            version,
                        )

                    )
                )

                version = self.verify_mutation_result(

                    result,

                    version,

                    expected_stage="inventory_reserved",

                    expected_inventory_status="reserved",

                )

            elif stage != "inventory_reserved":

                return current

            # --------------------------------------
            # STAGE B: SIMULATED PAYMENT
            # --------------------------------------

            failure_code = "PAYMENT_EXECUTION_INTERRUPTED"

            result = await self.repository.capture_payment(

                self.build_mutation_request(

                    checkout_id,

                    user_id,

                    lease_token,

                    version,

                )

            )

            version = self.verify_mutation_result(

                result,

                version,

                expected_stage="payment_confirmed",

            )

            expected_payment_status = (

                "pending"

                if request.paymentMethod == "cash_on_delivery"

                else "paid"

            )

            if (
                result.get("paymentStatus")
                != expected_payment_status
            ):

                raise CheckoutIntegrityError(
                    "Unexpected payment checkpoint."
                )

            payment_id = validate_nonzero_uuid(

                UUID(str(result["paymentId"]))

            )

            # Independently read the payment checkpoint
            # before allowing order confirmation.

            payment = (
                await self.repository.get_checkout_payment(
                    checkout_id,
                    user_id,
                )
            )

            if (
                payment is None
                or payment.get("id") != str(payment_id)
                or payment.get("status")
                != expected_payment_status
                or payment.get("amount_minor")
                != request.expected_total_minor
                or payment.get("method")
                != request.paymentMethod
                or payment.get("currency") != "INR"
                or payment.get("provider")
                != "autoheal_simulator"
                or payment.get("is_simulated") is not True
                or payment.get("refunded_amount_minor") != 0
                or payment.get("order_id") is not None
            ):

                raise CheckoutIntegrityError(
                    "Payment checkpoint verification failed."
                )

            if (
                expected_payment_status == "paid"
                and (
                    not payment.get("paid_at")
                    or not payment.get("provider_transaction_id")
                )
            ):

                raise CheckoutIntegrityError(
                    "Paid transaction evidence is incomplete."
                )

            # --------------------------------------
            # STAGE C: ATOMIC ORDER CONFIRMATION
            # --------------------------------------

            failure_code = "ORDER_CREATION_INTERRUPTED"

            # AUTOHEAL_CONTROLLED_FAILURE_HOOK
            chaos = get_chaos_service()
            # Consume an existing authorized injection first.
            await chaos.inject_after_payment(
                checkout_id=checkout_id,
                user_id=user_id,
                lease_token=lease_token,
                expected_version=version,
            )

            # Explicit process-local opt-in; never active in production.
            from app.core.config import get_settings
            from app.schemas.chaos import ArmChaosScenarioRequest

            settings = get_settings()
            demo_admin = (
                os.getenv("AUTOHEAL_DEMO_ADMIN_ID", "").strip()
                if os.getenv(
                    "AUTOHEAL_AUTO_INJECT", "true"
                ).strip().lower() == "true"
                else ""
            )
            if (
                demo_admin
                and settings.app_env == "development"
                and settings.enable_demo_mode
                and not settings.enable_real_payments
                and settings.enable_chaos_engine
                and expected_payment_status == "paid"
                and request.paymentMethod != "cash_on_delivery"
                and chaos.is_enabled()
            ):
                try:
                    await chaos.arm_injection(
                        ArmChaosScenarioRequest(
                            targetUserId=user_id,
                            scenario="payment_success_order_failure",
                            expiresInSeconds=60,
                            confirmation=True,
                            reason="Authorized local hackathon demo",
                        ),
                        UUID(demo_admin),
                    )
                except Exception as exc:
                    # A concurrent arm or uncertain RPC outcome must not
                    # fabricate a failure. Only verified consumption can.
                    logger.warning(
                        "Demo arming not confirmed: %s", type(exc).__name__
                    )
                await chaos.inject_after_payment(
                    checkout_id=checkout_id,
                    user_id=user_id,
                    lease_token=lease_token,
                    expected_version=version,
                )

            result = await self.repository.confirm_order(

                self.build_mutation_request(

                    checkout_id,

                    user_id,

                    lease_token,

                    version,

                )

            )

            version = self.verify_mutation_result(

                result,

                version,

                expected_inventory_status="consumed",

            )

            if result.get("paymentId") != str(payment_id):

                raise CheckoutIntegrityError(
                    "Order confirmation changed payment identity."
                )

            completed = await self.require_checkout(

                checkout_id,

                user_id,

            )

            return await self.verify_completed_checkout(

                completed,

                user_id,

            )

        except Exception as _autoheal_checkout_exception:

            logger.warning(

                "Checkout execution interrupted at %s",

                failure_code,

            )

            return await self.resolve_execution_failure(

                checkout_id,

                user_id,

                lease_token,

                version,

                (_autoheal_checkout_exception.failure_code if isinstance(_autoheal_checkout_exception, SimulatedOrderCreationFailure) else (failure_code)),

            )


    # ==============================================
    # 12. CUSTOMER RECONCILIATION
    # ==============================================


    async def reconcile_checkout(
        self,
        request: CheckoutReconciliationRequest,
        user_id: UUID,
    ) -> dict[str, Any]:

        record = await self.get_checkout_status(

            request.idempotencyKey,

            user_id,

        )

        if (
            record.get("correlation_id")
            != request.correlationId
        ):

            raise CheckoutIdentityConflictError(
                "Checkout correlation identity mismatch."
            )

        if record["status"] == "completed":

            return await self.verify_completed_checkout(

                record,

                user_id,

            )

        # Customer reconciliation is read-only.
        # It must never initiate a second payment
        # or bypass the recovery guardian.

        return record


# ==================================================
# 13. SHARED SERVICE INSTANCE
# ==================================================


checkout_service = CheckoutService()


def get_checkout_service() -> CheckoutService:

    return checkout_service