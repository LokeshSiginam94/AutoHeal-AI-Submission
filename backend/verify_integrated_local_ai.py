from __future__ import annotations

import asyncio
import copy
import time

from datetime import datetime, timezone
from unittest.mock import patch
from uuid import uuid4

from app.schemas.recovery import (
    RecoveryAction,
    RecoveryEvidenceSnapshot,
)

from app.services.recovery.diagnosis_agent import (
    get_diagnosis_agent,
    LocalDiagnosisDecision,
)


def build_evidence():

    return RecoveryEvidenceSnapshot(
        recoveryId=uuid4(),
        checkoutId=uuid4(),
        userId=uuid4(),
        correlationId="local-ai-integration-test",
        checkoutVersion=1,

        checkout={
            "status": "recovering",
            "workflow_stage": "payment_confirmed",
            "payment_status": "paid",
            "inventory_status": "reserved",
            "customer_action_required": False,
            "order_id": None,
            "authoritative_total_minor": 499900,
            "expected_total_minor": 499900,
            "currency": "INR",
            "payment_method": "upi",
        },

        payment={
            "status": "paid",
            "is_simulated": True,
            "provider": "autoheal_simulator",
            "method": "upi",
            "provider_reference_present": True,
            "paid_at": datetime.now(
                timezone.utc
            ).isoformat(),
            "refunded_amount_minor": 0,
            "amount_minor": 499900,
            "currency": "INR",
            "order_id": None,
        },

        paymentOperations=[
            {
                "operation": "capture",
                "result_payload": {
                    "success": True,
                    "paymentStatus": "paid",
                    "isSimulated": True,
                    "realMoneyMoved": False,
                    "amountMinor": 499900,
                },
            }
        ],

        paymentEvents=[
            {
                "event_type": "payment_succeeded",
                "current_status": "paid",
                "amount_minor": 499900,
                "currency": "INR",
            }
        ],

        orders=[],

        reservations=[
            {
                "status": "reserved",
                "quantity": 1,
            }
        ],

        injection={
            "scenario": (
                "payment_success_order_failure"
            ),
            "status": "triggered",
            "is_simulated": True,
        },

        collectedAt=datetime.now(timezone.utc),
        isSimulated=True,
        realMoneyMoved=False,
    )


def print_result(result):

    print(
        result.model_dump_json(indent=2)
    )


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - INTEGRATED DIAGNOSIS TEST")
    print("=" * 60)

    agent = get_diagnosis_agent()

    evidence = build_evidence()

    facts = agent.build_agent_input(evidence)

    assert agent.supports_missing_order(facts)

    passed = 0

    # TEST 1: Deterministic baseline

    print()
    print("TEST 1: Deterministic baseline")

    baseline = await agent.diagnose(
        evidence,
        ai_enabled=False,
    )

    assert (
        baseline.recommendedAction
        == RecoveryAction.COMPLETE_MISSING_ORDER
    )

    assert baseline.requiresManualReview is False

    passed += 1

    print("RESULT: PASS")

    # TEST 2: Actual local AI inference

    print()
    print("TEST 2: Actual Ollama inference")
    print("Please wait up to 45 seconds...")

    started = time.perf_counter()

    result = await agent.diagnose(
        evidence,
        ai_enabled=True,
        api_key=None,
        model_name="qwen2.5:3b",
    )

    elapsed = time.perf_counter() - started

    print_result(result)

    assert (
        result.recommendedAction
        == RecoveryAction.COMPLETE_MISSING_ORDER
    )

    assert result.requiresManualReview is False

    assert (
        "Local Ollama AI also recommended"
        in result.summary
    ), "Actual AI success was not confirmed."

    passed += 1

    print(f"INFERENCE TIME: {elapsed:.2f}s")
    print("ACTUAL LOCAL AI RESPONSE: VERIFIED")
    print("RESULT: PASS")

    # TEST 3: Unverified payment rejection

    print()
    print("TEST 3: Unverified payment rejection")

    unsafe = copy.deepcopy(evidence)

    unsafe.payment["status"] = "pending"

    with patch.object(
        agent,
        "run_local_agent",
    ) as local_call:

        result = await agent.diagnose(
            unsafe,
            ai_enabled=True,
        )

        local_call.assert_not_called()

    assert result.requiresManualReview is True

    assert (
        result.recommendedAction
        == RecoveryAction.ESCALATE_MANUAL_REVIEW
    )

    passed += 1

    print("UNSAFE TRANSACTION BLOCKED: YES")
    print("AI CALL SKIPPED: YES")
    print("RESULT: PASS")

    # TEST 4: Existing order protection

    print()
    print("TEST 4: Duplicate order protection")

    duplicate = copy.deepcopy(evidence)

    duplicate.orders.append(
        {"id": str(uuid4())}
    )

    with patch.object(
        agent,
        "run_local_agent",
    ) as local_call:

        result = await agent.diagnose(
            duplicate,
            ai_enabled=True,
        )

        local_call.assert_not_called()

    assert result.requiresManualReview is True

    assert (
        result.recommendedAction
        == RecoveryAction.ESCALATE_MANUAL_REVIEW
    )

    passed += 1

    print("DUPLICATE ORDER BLOCKED: YES")
    print("RESULT: PASS")

    # TEST 5: AI unavailable fallback

    print()
    print("TEST 5: AI unavailable fallback")

    with patch.object(
        agent,
        "run_local_agent",
        side_effect=TimeoutError(
            "Controlled test timeout"
        ),
    ):

        result = await agent.diagnose(
            evidence,
            ai_enabled=True,
        )

    assert result == baseline

    passed += 1

    print("DETERMINISTIC FALLBACK: VERIFIED")
    print("RESULT: PASS")

    # TEST 6: AI manual review decision

    print()
    print("TEST 6: AI manual review decision")

    manual_decision = LocalDiagnosisDecision(
        action="manual_review",
        new_payment_required=False,
        guardian_required=True,
    )

    with patch.object(
        agent,
        "run_local_agent",
        return_value=manual_decision,
    ):

        result = await agent.diagnose(
            evidence,
            ai_enabled=True,
        )

    assert result.requiresManualReview is True

    assert (
        result.recommendedAction
        == RecoveryAction.ESCALATE_MANUAL_REVIEW
    )

    plan = agent.build_plan(
        evidence,
        result,
    )

    assert (
        plan.action
        == RecoveryAction.ESCALATE_MANUAL_REVIEW
    )

    passed += 1

    print("AI MANUAL REVIEW HONORED: YES")
    print("AUTOMATIC RECOVERY BLOCKED: YES")
    print("RESULT: PASS")

    # TEST 7: Recovery plan integrity

    print()
    print("TEST 7: Recovery plan integrity")

    plan = agent.build_plan(
        evidence,
        baseline,
    )

    assert (
        plan.action
        == RecoveryAction.COMPLETE_MISSING_ORDER
    )

    assert any(
        "guardian" in item.lower()
        for item in plan.preconditions
    )

    assert any(
        "verification" in item.lower()
        for item in plan.steps
    )

    passed += 1

    print("SAFETY GUARDIAN REQUIRED: YES")
    print("INDEPENDENT VERIFICATION REQUIRED: YES")
    print("RESULT: PASS")

    print()
    print("=" * 60)
    print("INTEGRATED LOCAL AI TEST: PASS")
    print(f"TESTS PASSED: {passed}/7")
    print("ACTUAL OLLAMA INFERENCE: VERIFIED")
    print("DETERMINISTIC FALLBACK: VERIFIED")
    print("UNSAFE TRANSACTION REJECTION: VERIFIED")
    print("MANUAL REVIEW DECISION: VERIFIED")
    print("RECOVERY PLAN SAFETY: VERIFIED")
    print("DATABASE MODIFIED: NO")
    print("REAL MONEY MOVED: NO")
    print("PAID API COST: ZERO")
    print("=" * 60)


if __name__ == "__main__":

    asyncio.run(main())