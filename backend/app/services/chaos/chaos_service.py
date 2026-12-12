from __future__ import annotations

from functools import lru_cache
from typing import Any
from uuid import UUID

from app.core.config import get_settings
from app.db.client import get_database

from app.schemas.chaos import (
    ArmChaosScenarioRequest,
    ChaosEngineStatus,
    ChaosInjectionResult,
    ChaosScenarioDefinition,
    FailureInjectionPoint,
    FailureScenario,
    FailureSeverity,
)


# ==================================================
# AUTOHEAL AI 3.0
# CONTROLLED CHAOS ENGINE
# ==================================================


class ChaosServiceError(RuntimeError):

    pass


class ChaosDisabledError(ChaosServiceError):

    pass


class ChaosIntegrityError(ChaosServiceError):

    pass


class SimulatedOrderCreationFailure(ChaosServiceError):

    failure_code = "SIMULATED_ORDER_CREATION_FAILURE"

    def __init__(
        self,
        injection_id: UUID,
        checkout_id: UUID,
    ) -> None:

        self.injection_id = injection_id

        self.checkout_id = checkout_id

        super().__init__(
            "Simulated payment succeeded, "
            "but order creation was interrupted."
        )


# ==================================================
# FAILURE SCENARIO REGISTRY
# ==================================================


SCENARIO_REGISTRY = (

    ChaosScenarioDefinition(
        scenario=(
            FailureScenario.PAYMENT_SUCCESS_ORDER_FAILURE
        ),
        name="Payment Success, Order Failure",
        description=(
            "Interrupt order creation after a "
            "successful simulated payment."
        ),
        injectionPoint=(
            FailureInjectionPoint.AFTER_PAYMENT
        ),
        severity=FailureSeverity.CRITICAL,
        expectedRecovery=(
            "Verify payment evidence and safely "
            "complete the missing order without "
            "capturing another payment."
        ),
        implemented=True,
    ),

    ChaosScenarioDefinition(
        scenario=(
            FailureScenario.PAYMENT_RESPONSE_TIMEOUT
        ),
        name="Payment Response Timeout",
        description=(
            "Simulate an uncertain payment response."
        ),
        injectionPoint=(
            FailureInjectionPoint.AFTER_PAYMENT
        ),
        severity=FailureSeverity.HIGH,
        expectedRecovery=(
            "Reconcile the payment ledger before "
            "performing any additional action."
        ),
        implemented=False,
    ),

    ChaosScenarioDefinition(
        scenario=(
            FailureScenario.ORDER_CREATION_TIMEOUT
        ),
        name="Order Creation Timeout",
        description=(
            "Simulate an uncertain order creation response."
        ),
        injectionPoint=(
            FailureInjectionPoint.AFTER_ORDER_CREATION
        ),
        severity=FailureSeverity.HIGH,
        expectedRecovery=(
            "Check whether the order already exists "
            "before attempting recovery."
        ),
        implemented=False,
    ),

    ChaosScenarioDefinition(
        scenario=(
            FailureScenario.INVENTORY_CONSUMPTION_FAILURE
        ),
        name="Inventory Consumption Failure",
        description=(
            "Simulate an interrupted inventory operation."
        ),
        injectionPoint=(
            FailureInjectionPoint.BEFORE_INVENTORY_CONSUMPTION
        ),
        severity=FailureSeverity.HIGH,
        expectedRecovery=(
            "Reconcile inventory reservations "
            "and verify stock integrity."
        ),
        implemented=False,
    ),

    ChaosScenarioDefinition(
        scenario=(
            FailureScenario.DUPLICATE_PAYMENT_CALLBACK
        ),
        name="Duplicate Payment Callback",
        description=(
            "Simulate repeated payment notifications."
        ),
        injectionPoint=(
            FailureInjectionPoint.AFTER_PAYMENT
        ),
        severity=FailureSeverity.CRITICAL,
        expectedRecovery=(
            "Deduplicate payment evidence and "
            "prevent repeated charges or orders."
        ),
        implemented=False,
    ),

    ChaosScenarioDefinition(
        scenario=(
            FailureScenario.WORKER_INTERRUPTION
        ),
        name="Worker Interruption",
        description=(
            "Simulate an interrupted checkout worker."
        ),
        injectionPoint=(
            FailureInjectionPoint.BEFORE_ORDER_CREATION
        ),
        severity=FailureSeverity.HIGH,
        expectedRecovery=(
            "Recover from the last verified "
            "durable workflow checkpoint."
        ),
        implemented=False,
    ),

    ChaosScenarioDefinition(
        scenario=(
            FailureScenario.DATABASE_TEMPORARY_UNAVAILABLE
        ),
        name="Temporary Database Unavailability",
        description=(
            "Simulate temporary database connectivity loss."
        ),
        injectionPoint=(
            FailureInjectionPoint.BEFORE_PAYMENT
        ),
        severity=FailureSeverity.HIGH,
        expectedRecovery=(
            "Wait for connectivity and reconcile "
            "the transaction before retrying."
        ),
        implemented=False,
    ),

)


# ==================================================
# CHAOS SERVICE
# ==================================================


class ChaosService:

    def __init__(
        self,
        database=None,
    ) -> None:

        self._database = database


    @property
    def database(self):

        if self._database is not None:

            return self._database

        return get_database()


    # ==============================================
    # CONFIGURATION SAFETY
    # ==============================================

    @staticmethod
    def configuration() -> dict[str, bool]:

        settings = get_settings()

        fields = type(settings).model_fields

        def read_flag(predicate) -> bool:

            matches = [
                name
                for name in fields
                if predicate(name.lower())
                and type(
                    getattr(settings, name)
                ) is bool
            ]

            if len(matches) != 1:

                raise ChaosIntegrityError(
                    "Chaos safety configuration "
                    "could not be uniquely identified."
                )

            return getattr(
                settings,
                matches[0],
            )

        demo = read_flag(
            lambda name: "demo" in name
        )

        real_payments = read_flag(
            lambda name: (
                "real" in name
                and "payment" in name
            )
        )

        chaos = read_flag(
            lambda name: "chaos" in name
        )

        environment = getattr(
            settings,
            "app_env",
            None,
        )

        environment = getattr(
            environment,
            "value",
            environment,
        )

        safe_environment = environment in {
            "development",
            "testing",
            "staging",
        }

        return {
            "demoMode": demo,
            "realPaymentsEnabled": real_payments,
            "enabled": (
                demo
                and not real_payments
                and chaos
                and safe_environment
            ),
        }


    @classmethod
    def is_enabled(cls) -> bool:

        return cls.configuration()["enabled"]


    @classmethod
    def require_enabled(cls) -> None:

        if not cls.is_enabled():

            raise ChaosDisabledError(
                "Controlled failure injection "
                "is disabled."
            )


    # ==============================================
    # SCENARIO REGISTRY
    # ==============================================

    @staticmethod
    def get_scenarios(
    ) -> list[ChaosScenarioDefinition]:

        return [
            scenario.model_copy(deep=True)
            for scenario in SCENARIO_REGISTRY
        ]


    @staticmethod
    def get_scenario(
        scenario: FailureScenario,
    ) -> ChaosScenarioDefinition:

        for definition in SCENARIO_REGISTRY:

            if definition.scenario == scenario:

                return definition.model_copy(
                    deep=True
                )

        raise ChaosServiceError(
            "Unknown failure scenario."
        )


    # ==============================================
    # SAFE DATABASE RPC EXECUTION
    # ==============================================

    async def execute_rpc(
        self,
        function_name: str,
        arguments: dict[str, Any],
    ) -> dict[str, Any]:

        allowed_functions = {
            "arm_chaos_injection",
            "consume_chaos_injection",
            "cancel_chaos_injection",
            "expire_chaos_injections",
        }

        if function_name not in allowed_functions:

            raise ChaosIntegrityError(
                "Unsupported chaos operation."
            )

        result = await self.database.rpc(
            function_name,
            arguments,
        )

        if not isinstance(result, dict):

            raise ChaosIntegrityError(
                "Invalid chaos RPC response."
            )

        return result


    # ==============================================
    # ARM CONTROLLED FAILURE
    # ==============================================

    async def arm_injection(
        self,
        request: ArmChaosScenarioRequest,
        staff_id: UUID,
    ) -> dict[str, Any]:

        self.require_enabled()

        if not request.confirmation:

            raise ChaosServiceError(
                "Explicit confirmation is required."
            )

        definition = self.get_scenario(
            request.scenario
        )

        if not definition.implemented:

            raise ChaosServiceError(
                "This failure scenario is not enabled."
            )

        result = await self.execute_rpc(
            "arm_chaos_injection",
            {
                "p_staff_id": str(staff_id),
                "p_target_user_id": str(
                    request.targetUserId
                ),
                "p_scenario": request.scenario.value,
                "p_expires_in_seconds": (
                    request.expiresInSeconds
                ),
                "p_confirmation": True,
                "p_reason": request.reason,
            },
        )

        if (
            result.get("success") is not True
            or result.get("status") != "armed"
            or result.get("scenario")
                != request.scenario.value
            or result.get("injectionPoint")
                != definition.injectionPoint.value
            or result.get("targetUserId")
                != str(request.targetUserId)
            or result.get("armedBy")
                != str(staff_id)
            or result.get("isSimulated") is not True
            or result.get("realMoneyMoved") is not False
        ):

            raise ChaosIntegrityError(
                "Invalid injection arming response."
            )

        UUID(str(result["injectionId"]))

        return result


    # ==============================================
    # CONSUME SINGLE-USE INJECTION
    # ==============================================

    async def consume_after_payment(
        self,
        checkout_id: UUID,
        user_id: UUID,
        lease_token: UUID,
        expected_version: int,
    ) -> ChaosInjectionResult:

        if not self.is_enabled():

            return ChaosInjectionResult(
                injected=False,
                checkoutId=checkout_id,
                message="Chaos engine is disabled.",
            )

        if (
            type(expected_version) is not int
            or expected_version < 1
        ):

            raise ChaosIntegrityError(
                "Invalid checkout version."
            )

        result = await self.execute_rpc(
            "consume_chaos_injection",
            {
                "p_checkout_id": str(checkout_id),
                "p_user_id": str(user_id),
                "p_lease_token": str(lease_token),
                "p_expected_version": expected_version,
                "p_injection_point": "after_payment",
            },
        )

        parsed = ChaosInjectionResult.model_validate(
            result
        )

        if (
            parsed.checkoutId != checkout_id
            or parsed.isSimulated is not True
            or parsed.realMoneyMoved is not False
        ):

            raise ChaosIntegrityError(
                "Chaos response identity mismatch."
            )

        if parsed.injected:

            if (
                parsed.injectionId is None
                or parsed.scenario != (
                    FailureScenario
                    .PAYMENT_SUCCESS_ORDER_FAILURE
                )
                or parsed.requiresRecovery is not True
                or parsed.failureCode != (
                    "SIMULATED_ORDER_CREATION_FAILURE"
                )
            ):

                raise ChaosIntegrityError(
                    "Invalid triggered injection evidence."
                )

        elif (
            parsed.requiresRecovery
            or parsed.injectionId is not None
            or parsed.scenario is not None
            or parsed.failureCode is not None
        ):

            raise ChaosIntegrityError(
                "Unexpected inactive injection evidence."
            )

        return parsed


    # ==============================================
    # CHECKOUT FAILURE HOOK
    # ==============================================

    async def inject_after_payment(
        self,
        checkout_id: UUID,
        user_id: UUID,
        lease_token: UUID,
        expected_version: int,
    ) -> None:

        result = await self.consume_after_payment(
            checkout_id=checkout_id,
            user_id=user_id,
            lease_token=lease_token,
            expected_version=expected_version,
        )

        if result.injected:

            if result.injectionId is None:

                raise ChaosIntegrityError(
                    "Missing injection identifier."
                )

            raise SimulatedOrderCreationFailure(
                injection_id=result.injectionId,
                checkout_id=checkout_id,
            )


    # ==============================================
    # CANCEL CONTROLLED FAILURE
    # ==============================================

    async def cancel_injection(
        self,
        staff_id: UUID,
        injection_id: UUID,
    ) -> dict[str, Any]:

        result = await self.execute_rpc(
            "cancel_chaos_injection",
            {
                "p_staff_id": str(staff_id),
                "p_injection_id": str(injection_id),
            },
        )

        if (
            result.get("success") is not True
            or result.get("injectionId")
                != str(injection_id)
            or result.get("isSimulated") is not True
            or result.get("status") not in {
                "cancelled",
                "expired",
                "triggered",
            }
        ):

            raise ChaosIntegrityError(
                "Invalid cancellation response."
            )

        return result


    # ==============================================
    # EXPIRE UNUSED INJECTIONS
    # ==============================================

    async def expire_injections(self) -> int:

        result = await self.execute_rpc(
            "expire_chaos_injections",
            {},
        )

        count = result.get("expiredCount")

        if (
            result.get("success") is not True
            or type(count) is not int
            or count < 0
        ):

            raise ChaosIntegrityError(
                "Invalid expiration response."
            )

        return count


    # ==============================================
    # ENGINE STATUS
    # ==============================================

    async def get_status(self) -> ChaosEngineStatus:

        configuration = self.configuration()

        await self.expire_injections()

        active_count = await self.database.count(
            "chaos_injections",
            filters={
                "status": "eq.armed",
            },
        )

        triggered_count = await self.database.count(
            "chaos_injections",
            filters={
                "status": "eq.triggered",
            },
        )

        return ChaosEngineStatus(
            **configuration,
            availableScenarios=self.get_scenarios(),
            activeInjectionCount=active_count,
            totalTriggeredCount=triggered_count,
        )


# ==================================================
# SERVICE SINGLETON
# ==================================================


@lru_cache(maxsize=1)
def get_chaos_service() -> ChaosService:

    return ChaosService()


# ==================================================
# PUBLIC EXPORTS
# ==================================================


__all__ = [
    "ChaosService",
    "ChaosServiceError",
    "ChaosDisabledError",
    "ChaosIntegrityError",
    "SimulatedOrderCreationFailure",
    "get_chaos_service",
]