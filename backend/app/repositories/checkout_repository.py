from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from app.db.client import get_database

from app.schemas.checkout import (
    CheckoutExecutionRequest,
    CheckoutLeaseRequest,
    CheckoutMutationRequest,
    CheckoutFailureRequest,
    validate_identifier,
    validate_nonzero_uuid,
)


# ==================================================
# AUTOHEAL AI 3.0
# CHECKOUT TRANSACTION REPOSITORY
# ==================================================


MAX_QUERY_LIMIT = 100


CHECKOUT_COLUMNS = (
    "id,"
    "user_id,"
    "idempotency_key,"
    "correlation_id,"
    "fingerprint,"
    "request_hash,"
    "status,"
    "workflow_stage,"
    "payment_method,"
    "payment_status,"
    "inventory_status,"
    "currency,"
    "expected_total_minor,"
    "authoritative_total_minor,"
    "coupon_code,"
    "customer_note,"
    "request_payload,"
    "shipping_address,"
    "pricing_summary,"
    "order_id,"
    "payment_id,"
    "recovery_id,"
    "attempt_count,"
    "recovery_count,"
    "customer_action_required,"
    "failure_code,"
    "failure_message,"
    "version,"
    "lease_expires_at,"
    "next_attempt_at,"
    "last_attempt_at,"
    "completed_at,"
    "failed_at,"
    "metadata,"
    "created_at,"
    "updated_at"
)


ACTIVE_CHECKOUT_STATUSES = (
    "processing",
    "recovering",
    "reconciliation_required",
)


# ==================================================
# 1. REPOSITORY EXCEPTIONS
# ==================================================


class CheckoutRepositoryError(RuntimeError):

    pass


class CheckoutRepositoryIntegrityError(
    CheckoutRepositoryError
):

    pass


# ==================================================
# 2. CHECKOUT REPOSITORY
# ==================================================


class CheckoutRepository:

    def __init__(
        self,
        database: Any | None = None,
    ) -> None:

        self._database = database


    @property
    def database(self) -> Any:

        if self._database is not None:

            return self._database

        return get_database()


    # ==============================================
    # 3. INPUT VALIDATION
    # ==============================================


    @staticmethod
    def validate_uuid(
        value: UUID | str,
    ) -> UUID:

        if isinstance(value, UUID):

            result = value

        else:

            result = UUID(str(value))

        return validate_nonzero_uuid(result)


    @staticmethod
    def validate_limit(
        limit: int,
    ) -> int:

        if (
            isinstance(limit, bool)
            or not isinstance(limit, int)
            or not 1 <= limit <= MAX_QUERY_LIMIT
        ):

            raise ValueError(
                "Invalid checkout query limit."
            )

        return limit


    @staticmethod
    def validate_offset(
        offset: int,
    ) -> int:

        if (
            isinstance(offset, bool)
            or not isinstance(offset, int)
            or offset < 0
        ):

            raise ValueError(
                "Invalid checkout query offset."
            )

        return offset


    @staticmethod
    def validate_key(
        key: str,
    ) -> str:

        import re

        value = validate_identifier(
            key,
            maximum_length=200,
        )

        if not re.fullmatch(
            r"[A-Za-z0-9_-]+",
            value,
        ):

            raise ValueError(
                "Invalid checkout idempotency key."
            )

        return value


    # ==============================================
    # 4. RPC RESPONSE PROTECTION
    # ==============================================


    @staticmethod
    def validate_rpc_response(
        result: Any,
        *,
        checkout_id: UUID | None = None,
        user_id: UUID | None = None,
    ) -> dict[str, Any]:

        if not isinstance(result, dict):

            raise CheckoutRepositoryIntegrityError(
                "Checkout RPC returned an invalid response."
            )

        if not result:

            raise CheckoutRepositoryIntegrityError(
                "Checkout RPC returned an empty response."
            )

        if checkout_id is not None:

            if result.get("checkoutId") != str(
                checkout_id
            ):

                raise CheckoutRepositoryIntegrityError(
                    "Checkout RPC identity mismatch."
                )

        if user_id is not None:

            returned_user = result.get("userId")

            if (
                returned_user is not None
                and returned_user != str(user_id)
            ):

                raise CheckoutRepositoryIntegrityError(
                    "Checkout RPC ownership mismatch."
                )

        return result


    async def execute_rpc(
        self,
        function_name: str,
        arguments: dict[str, Any],
        *,
        checkout_id: UUID | None = None,
        user_id: UUID | None = None,
    ) -> dict[str, Any]:

        # Never automatically retry mutation RPCs.
        # An interrupted response may represent
        # an already committed database transaction.

        result = await self.database.rpc(
            function_name=function_name,
            arguments=arguments,
        )

        return self.validate_rpc_response(
            result,
            checkout_id=checkout_id,
            user_id=user_id,
        )


    # ==============================================
    # 5. REGISTER CHECKOUT
    # ==============================================


    async def register_checkout(
        self,
        request: CheckoutExecutionRequest,
        user_id: UUID,
    ) -> dict[str, Any]:

        validated_user_id = self.validate_uuid(
            user_id
        )

        validated_request = (
            CheckoutExecutionRequest.model_validate(
                request.model_dump()
            )
        )

        result = await self.execute_rpc(
            function_name=(
                "register_checkout_transaction"
            ),
            arguments=(
                validated_request
                .to_registration_arguments(
                    validated_user_id
                )
            ),
            user_id=validated_user_id,
        )

        if result.get("success") is not True:

            raise CheckoutRepositoryIntegrityError(
                "Checkout registration was not verified."
            )

        self.validate_uuid(
            result.get("checkoutId")
        )

        if result.get(
            "idempotencyKey"
        ) != validated_request.idempotencyKey:

            raise CheckoutRepositoryIntegrityError(
                "Checkout registration key mismatch."
            )

        if result.get(
            "correlationId"
        ) != validated_request.correlationId:

            raise CheckoutRepositoryIntegrityError(
                "Checkout correlation identity mismatch."
            )

        return result


    # ==============================================
    # 6. ACQUIRE EXECUTION LEASE
    # ==============================================


    async def acquire_lease(
        self,
        request: CheckoutLeaseRequest,
    ) -> dict[str, Any]:

        validated = (
            CheckoutLeaseRequest.model_validate(
                request.model_dump()
            )
        )

        self.validate_uuid(
            validated.checkoutId
        )

        self.validate_uuid(
            validated.userId
        )

        result = await self.execute_rpc(
            function_name="acquire_checkout_lease",
            arguments=validated.to_rpc_arguments(),
            checkout_id=validated.checkoutId,
            user_id=validated.userId,
        )

        acquired = result.get("acquired")

        if not isinstance(acquired, bool):

            raise CheckoutRepositoryIntegrityError(
                "Invalid execution lease result."
            )

        if acquired:

            self.validate_uuid(
                result.get("leaseToken")
            )

        elif result.get("leaseToken") is not None:

            raise CheckoutRepositoryIntegrityError(
                "Rejected lease returned an execution token."
            )

        return result


    # ==============================================
    # 7. PREPARE CHECKOUT
    # ==============================================


    async def prepare_checkout(
        self,
        request: CheckoutMutationRequest,
    ) -> dict[str, Any]:

        validated = (
            CheckoutMutationRequest.model_validate(
                request.model_dump()
            )
        )

        return await self.execute_rpc(
            function_name=(
                "prepare_checkout_transaction"
            ),
            arguments=validated.to_rpc_arguments(),
            checkout_id=validated.checkoutId,
            user_id=validated.userId,
        )


    # ==============================================
    # 8. CAPTURE SIMULATED PAYMENT
    # ==============================================


    async def capture_payment(
        self,
        request: CheckoutMutationRequest,
    ) -> dict[str, Any]:

        validated = (
            CheckoutMutationRequest.model_validate(
                request.model_dump()
            )
        )

        return await self.execute_rpc(
            function_name=(
                "capture_checkout_payment"
            ),
            arguments=validated.to_rpc_arguments(),
            checkout_id=validated.checkoutId,
            user_id=validated.userId,
        )


    # ==============================================
    # 9. CONFIRM ORDER ATOMICALLY
    # ==============================================


    async def confirm_order(
        self,
        request: CheckoutMutationRequest,
    ) -> dict[str, Any]:

        validated = (
            CheckoutMutationRequest.model_validate(
                request.model_dump()
            )
        )

        result = await self.execute_rpc(
            function_name="confirm_checkout_order",
            arguments=validated.to_rpc_arguments(),
            checkout_id=validated.checkoutId,
            user_id=validated.userId,
        )

        if result.get("success") is not True:

            raise CheckoutRepositoryIntegrityError(
                "Order confirmation was not verified."
            )

        if result.get("status") != "completed":

            raise CheckoutRepositoryIntegrityError(
                "Unexpected order confirmation status."
            )

        if result.get("inventoryStatus") != "consumed":

            raise CheckoutRepositoryIntegrityError(
                "Confirmed order inventory is inconsistent."
            )

        if result.get("newChargeCreated") is not False:

            raise CheckoutRepositoryIntegrityError(
                "Unexpected payment mutation during confirmation."
            )

        self.validate_uuid(
            result.get("orderId")
        )

        self.validate_uuid(
            result.get("paymentId")
        )

        return result


    # ==============================================
    # 10. FAILURE HANDLING
    # ==============================================


    async def handle_failure(
        self,
        request: CheckoutFailureRequest,
    ) -> dict[str, Any]:

        validated = (
            CheckoutFailureRequest.model_validate(
                request.model_dump()
            )
        )

        result = await self.execute_rpc(
            function_name="handle_checkout_failure",
            arguments=validated.to_rpc_arguments(),
            checkout_id=validated.checkoutId,
            user_id=validated.userId,
        )

        if result.get("success") is not True:

            raise CheckoutRepositoryIntegrityError(
                "Checkout failure handling was not verified."
            )

        if result.get("status") not in (
            "failed",
            "completed",
            "recovering",
            "reconciliation_required",
        ):

            raise CheckoutRepositoryIntegrityError(
                "Unexpected checkout failure outcome."
            )

        return result


    # ==============================================
    # 11. VALIDATE DATABASE CHECKOUT RECORD
    # ==============================================


    @staticmethod
    def verify_checkout_record(
        record: Any,
        *,
        user_id: UUID | None = None,
        checkout_id: UUID | None = None,
    ) -> dict[str, Any]:

        if not isinstance(record, dict):

            raise CheckoutRepositoryIntegrityError(
                "Invalid checkout database record."
            )

        if (
            user_id is not None
            and record.get("user_id") != str(user_id)
        ):

            raise CheckoutRepositoryIntegrityError(
                "Checkout record ownership mismatch."
            )

        if (
            checkout_id is not None
            and record.get("id") != str(checkout_id)
        ):

            raise CheckoutRepositoryIntegrityError(
                "Checkout record identity mismatch."
            )

        if record.get("status") not in (
            "processing",
            "completed",
            "recovering",
            "failed",
            "reconciliation_required",
        ):

            raise CheckoutRepositoryIntegrityError(
                "Unknown checkout transaction status."
            )

        version = record.get("version")

        if (
            isinstance(version, bool)
            or not isinstance(version, int)
            or version < 1
        ):

            raise CheckoutRepositoryIntegrityError(
                "Invalid checkout transaction version."
            )

        return record


    # ==============================================
    # 12. GET CHECKOUT BY ID
    # ==============================================


    async def get_checkout(
        self,
        checkout_id: UUID,
        user_id: UUID,
    ) -> dict[str, Any] | None:

        checkout_id = self.validate_uuid(
            checkout_id
        )

        user_id = self.validate_uuid(
            user_id
        )

        record = await self.database.select_one(
            table="checkout_transactions",
            columns=CHECKOUT_COLUMNS,
            filters={
                "id": f"eq.{checkout_id}",
                "user_id": f"eq.{user_id}",
            },
        )

        if record is None:

            return None

        return self.verify_checkout_record(
            record,
            user_id=user_id,
            checkout_id=checkout_id,
        )


    # ==============================================
    # 13. GET CHECKOUT BY IDEMPOTENCY KEY
    # ==============================================


    async def get_checkout_by_key(
        self,
        idempotency_key: str,
        user_id: UUID,
    ) -> dict[str, Any] | None:

        key = self.validate_key(
            idempotency_key
        )

        user_id = self.validate_uuid(
            user_id
        )

        record = await self.database.select_one(
            table="checkout_transactions",
            columns=CHECKOUT_COLUMNS,
            filters={
                "idempotency_key": f"eq.{key}",
                "user_id": f"eq.{user_id}",
            },
        )

        if record is None:

            return None

        record = self.verify_checkout_record(
            record,
            user_id=user_id,
        )

        if record.get("idempotency_key") != key:

            raise CheckoutRepositoryIntegrityError(
                "Stored checkout key mismatch."
            )

        return record


    # ==============================================
    # 14. GET ACTIVE CUSTOMER CHECKOUT
    # ==============================================


    async def get_active_checkout(
        self,
        user_id: UUID,
    ) -> dict[str, Any] | None:

        user_id = self.validate_uuid(
            user_id
        )

        record = await self.database.select_one(
            table="checkout_transactions",
            columns=CHECKOUT_COLUMNS,
            filters={
                "user_id": f"eq.{user_id}",
                "status": (
                    "in.(processing,recovering,"
                    "reconciliation_required)"
                ),
            },
        )

        if record is None:

            return None

        record = self.verify_checkout_record(
            record,
            user_id=user_id,
        )

        if record["status"] not in (
            ACTIVE_CHECKOUT_STATUSES
        ):

            raise CheckoutRepositoryIntegrityError(
                "Unexpected active checkout status."
            )

        return record


    # ==============================================
    # 15. LIST CUSTOMER CHECKOUT HISTORY
    # ==============================================


    async def list_customer_checkouts(
        self,
        user_id: UUID,
        *,
        limit: int = 20,
        offset: int = 0,
    ) -> list[dict[str, Any]]:

        user_id = self.validate_uuid(
            user_id
        )

        limit = self.validate_limit(limit)

        offset = self.validate_offset(offset)

        records = await self.database.select(
            table="checkout_transactions",
            columns=CHECKOUT_COLUMNS,
            filters={
                "user_id": f"eq.{user_id}",
            },
            order="created_at.desc,id.desc",
            limit=limit,
            offset=offset,
        )

        if not isinstance(records, list):

            raise CheckoutRepositoryIntegrityError(
                "Invalid checkout history response."
            )

        return [
            self.verify_checkout_record(
                record,
                user_id=user_id,
            )
            for record in records
        ]


    # ==============================================
    # 16. DISCOVER SCHEDULED RECOVERY CANDIDATES
    # ==============================================


    async def list_due_recovery_checkouts(
        self,
        *,
        limit: int = 20,
    ) -> list[dict[str, Any]]:

        limit = self.validate_limit(limit)

        now = datetime.now(
            timezone.utc
        ).isoformat()

        records = await self.database.select(
            table="checkout_transactions",
            columns=CHECKOUT_COLUMNS,
            filters={
                "status": (
                    "in.(recovering,"
                    "reconciliation_required)"
                ),
                "next_attempt_at": f"lte.{now}",
                "customer_action_required": "eq.false",
            },
            order="next_attempt_at.asc,id.asc",
            limit=limit,
        )

        if not isinstance(records, list):

            raise CheckoutRepositoryIntegrityError(
                "Invalid recovery candidate response."
            )

        # Discovery is not authorization.
        # Workers must acquire a valid lease before
        # attempting any mutation.

        return [
            self.verify_checkout_record(record)
            for record in records
        ]


    # ==============================================
    # 17. DISCOVER INTERRUPTED CHECKOUTS
    # ==============================================


    async def list_interrupted_checkouts(
        self,
        *,
        limit: int = 20,
    ) -> list[dict[str, Any]]:

        limit = self.validate_limit(limit)

        now = datetime.now(
            timezone.utc
        ).isoformat()

        records = await self.database.select(
            table="checkout_transactions",
            columns=CHECKOUT_COLUMNS,
            filters={
                "status": "eq.processing",
                "lease_expires_at": f"lte.{now}",
                "customer_action_required": "eq.false",
            },
            order="lease_expires_at.asc,id.asc",
            limit=limit,
        )

        if not isinstance(records, list):

            raise CheckoutRepositoryIntegrityError(
                "Invalid interrupted checkout response."
            )

        return [
            self.verify_checkout_record(record)
            for record in records
        ]


    # ==============================================
    # 18. GET EXISTING PAYMENT EVIDENCE
    # ==============================================


    async def get_checkout_payment(
        self,
        checkout_id: UUID,
        user_id: UUID,
    ) -> dict[str, Any] | None:

        checkout_id = self.validate_uuid(
            checkout_id
        )

        user_id = self.validate_uuid(
            user_id
        )

        record = await self.database.select_one(
            table="payment_transactions",
            columns=(
                "id,"
                "checkout_id,"
                "user_id,"
                "order_id,"
                "method,"
                "status,"
                "amount_minor,"
                "currency,"
                "provider,"
                "provider_transaction_id,"
                "is_simulated,"
                "refunded_amount_minor,"
                "paid_at,"
                "version,"
                "created_at,"
                "updated_at"
            ),
            filters={
                "checkout_id": f"eq.{checkout_id}",
                "user_id": f"eq.{user_id}",
            },
        )

        if record is None:

            return None

        if (
            not isinstance(record, dict)
            or record.get("checkout_id")
            != str(checkout_id)
            or record.get("user_id")
            != str(user_id)
        ):

            raise CheckoutRepositoryIntegrityError(
                "Payment evidence identity mismatch."
            )

        return record


    # ==============================================
    # 19. GET EXISTING ORDER EVIDENCE
    # ==============================================


    async def get_checkout_order(
        self,
        checkout_id: UUID,
        user_id: UUID,
    ) -> dict[str, Any] | None:

        checkout_id = self.validate_uuid(
            checkout_id
        )

        user_id = self.validate_uuid(
            user_id
        )

        record = await self.database.select_one(
            table="orders",
            columns="*",
            filters={
                "checkout_id": f"eq.{checkout_id}",
                "user_id": f"eq.{user_id}",
            },
        )

        if record is None:

            return None

        if (
            not isinstance(record, dict)
            or record.get("checkout_id")
            != str(checkout_id)
            or record.get("user_id")
            != str(user_id)
        ):

            raise CheckoutRepositoryIntegrityError(
                "Order evidence identity mismatch."
            )

        return record


# ==================================================
# 20. SHARED REPOSITORY INSTANCE
# ==================================================


checkout_repository = CheckoutRepository()


def get_checkout_repository() -> CheckoutRepository:

    return checkout_repository