
























import asyncio
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from pydantic import ValidationError

from app.db.client import (
    initialize_database,
    close_database,
    get_database,
)

from app.schemas.recovery import (
    RecoveryGuardianResult,
    GUARDIAN_REQUIRED_CHECKS,
)


passed = 0
failed = 0


def check(name, condition):

    global passed, failed

    if condition:
        passed += 1
        print("[PASS]", name)
    else:
        failed += 1
        print("[FAIL]", name)


def expect_rejection(name, payload):

    try:
        RecoveryGuardianResult.model_validate(
            payload
        )

    except ValidationError:
        check(name, True)

    else:
        check(name, False)


async def main():

    await initialize_database()

    try:

        db = get_database()

        print("=" * 60)
        print("AUTOHEAL SAFETY GUARDIAN ACCEPTANCE")
        print("=" * 60)

        records = await db.select(
            "recovery_incidents",
            columns=(
                "id,checkout_id,user_id,"
                "status,guardian_decision,"
                "guardian_result,"
                "verification_status,"
                "is_simulated,real_money_moved"
            ),
            filters={
                "status": "eq.resolved",
                "guardian_decision": "eq.approved",
                "verification_status": "eq.passed",
                "is_simulated": "eq.true",
                "real_money_moved": "eq.false",
            },
            order="resolved_at.desc",
            limit=1,
        )

        if not records:
            raise RuntimeError(
                "No verified recovery fixture found."
            )

        incident = records[0]

        original = incident["guardian_result"]

        guardian = (
            RecoveryGuardianResult.model_validate(
                original
            )
        )

        check(
            "Existing Guardian approval is valid",
            guardian.approved is True,
        )

        check(
            "Recovery identity matches",
            str(guardian.recoveryId)
            == incident["id"],
        )

        check(
            "Checkout identity matches",
            str(guardian.checkoutId)
            == incident["checkout_id"],
        )

        check(
            "All mandatory Guardian checks passed",
            all(
                guardian.checks.get(name) is True
                for name in GUARDIAN_REQUIRED_CHECKS
            ),
        )

        check(
            "Simulated transaction only",
            guardian.isSimulated is True,
        )

        check(
            "Real money movement prohibited",
            guardian.realMoneyMoved is False,
        )

        check(
            "New charges prohibited",
            guardian.newChargeAllowed is False,
        )

        check(
            "Deterministic Guardian policy",
            guardian.policyVersion == "guardian-v1",
        )

        print()
        print("UNSAFE APPROVAL REJECTION TESTS")
        print("-" * 60)

        for name in sorted(
            GUARDIAN_REQUIRED_CHECKS
        ):

            payload = deepcopy(original)

            payload["checks"][name] = False

            expect_rejection(
                f"Reject failed check: {name}",
                payload,
            )

        for name in sorted(
            GUARDIAN_REQUIRED_CHECKS
        ):

            payload = deepcopy(original)

            del payload["checks"][name]

            expect_rejection(
                f"Reject missing check: {name}",
                payload,
            )

        payload = deepcopy(original)
        payload["newChargeAllowed"] = True

        expect_rejection(
            "Reject new charge authorization",
            payload,
        )

        payload = deepcopy(original)
        payload["realMoneyMoved"] = True

        expect_rejection(
            "Reject real money movement",
            payload,
        )

        payload = deepcopy(original)
        payload["isSimulated"] = False

        expect_rejection(
            "Reject non-simulated transaction",
            payload,
        )

        payload = deepcopy(original)
        payload["action"] = "capture_payment"

        expect_rejection(
            "Reject unsupported payment action",
            payload,
        )

        payload = deepcopy(original)
        payload["action"] = "refund_payment"

        expect_rejection(
            "Reject unauthorized refund action",
            payload,
        )

        payload = deepcopy(original)
        payload["policyVersion"] = "unknown-policy"

        expect_rejection(
            "Reject unsupported Guardian policy",
            payload,
        )

        payload = deepcopy(original)
        payload["checkoutVersion"] = 0

        expect_rejection(
            "Reject invalid checkout version",
            payload,
        )

        payload = deepcopy(original)
        payload["incidentVersion"] = 0

        expect_rejection(
            "Reject invalid incident version",
            payload,
        )

        payload = deepcopy(original)
        payload["attemptNumber"] = 999

        expect_rejection(
            "Reject excessive recovery attempt",
            payload,
        )

        payload = deepcopy(original)
        payload["approved"] = "true"

        expect_rejection(
            "Reject non-boolean approval",
            payload,
        )

        payload = deepcopy(original)
        payload["recoveryId"] = "invalid-uuid"

        expect_rejection(
            "Reject malformed recovery identity",
            payload,
        )

        payload = deepcopy(original)

        payload["expiresAt"] = (
            guardian.evaluatedAt
            - timedelta(seconds=1)
        ).isoformat()

        expect_rejection(
            "Reject invalid authorization time window",
            payload,
        )

        payload = deepcopy(original)
        payload["checks"]["paymentVerified"] = None

        expect_rejection(
            "Reject unknown payment verification",
            payload,
        )

        payload = deepcopy(original)
        payload["checks"]["simulationPassed"] = "true"

        expect_rejection(
            "Reject non-boolean simulation result",
            payload,
        )

        payload = deepcopy(original)
        payload["approved"] = False
        payload["checks"]["paymentVerified"] = False

        denied = (
            RecoveryGuardianResult.model_validate(
                payload
            )
        )

        check(
            "Explicit rejection remains rejected",
            denied.approved is False,
        )

        print()
        print("PERSISTENT GUARDIAN EVIDENCE")
        print("-" * 60)

        evidence = await db.select(
            "recovery_evidence",
            columns=(
                "id,evidence_payload,"
                "evidence_hash,is_simulated"
            ),
            filters={
                "recovery_id": (
                    f"eq.{incident['id']}"
                ),
                "user_id": (
                    f"eq.{incident['user_id']}"
                ),
                "evidence_type": (
                    "eq.guardian_decision"
                ),
                "evidence_source": (
                    "eq.safety_guardian"
                ),
                "attempt_number": (
                    f"eq.{guardian.attemptNumber}"
                ),
            },
            limit=10,
        )

        check(
            "Exactly one Guardian evidence record",
            len(evidence) == 1,
        )

        check(
            "Persistent evidence matches approval",
            len(evidence) == 1
            and evidence[0]["evidence_payload"]
            == original,
        )

        check(
            "Guardian evidence is simulated",
            len(evidence) == 1
            and evidence[0]["is_simulated"]
            is True,
        )

        check(
            "Guardian evidence hash present",
            len(evidence) == 1
            and len(
                evidence[0].get(
                    "evidence_hash", ""
                )
            ) == 64,
        )

        print("=" * 60)
        print("PASSED:", passed)
        print("FAILED:", failed)
        print("TOTAL:", passed + failed)
        print("DATABASE RECORDS MODIFIED: NO")
        print("PAYMENTS CREATED: NO")
        print("RECOVERY EXECUTED: NO")
        print("=" * 60)

        if failed:
            raise SystemExit(1)

        print("GUARDIAN SCHEMA ACCEPTANCE: PASS")

    finally:

        await close_database()


if __name__ == "__main__":
    asyncio.run(main())
