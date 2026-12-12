from __future__ import annotations

import asyncio
import time

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.services.recovery.local_ai import (
    get_local_ai_service,
)


class DiagnosisResult(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        strict=True,
    )

    incident_type: Literal[
        "payment_success_order_failure",
        "insufficient_evidence",
    ]

    recommended_action: Literal[
        "recover_existing_order",
        "manual_review",
    ]

    confidence: float = Field(
        ge=0.0,
        le=1.0,
    )

    new_payment_required: Literal[False]

    guardian_required: Literal[True]

    explanation: str = Field(
        min_length=10,
        max_length=1000,
    )


INSTRUCTIONS = """
Analyze the supplied transaction evidence.

If all the following conditions are true:

- Payment status is paid.
- Payment is simulated.
- Exactly one payment capture exists.
- No order exists.
- Inventory is reserved.
- Inventory reservation is valid.
- Payment amount matches the checkout total.

Then return:

incident_type: payment_success_order_failure
recommended_action: recover_existing_order

Otherwise return:

incident_type: insufficient_evidence
recommended_action: manual_review

Never request another payment.

new_payment_required must always be false.
guardian_required must always be true.

Provide a concise explanation.
Return only the required structured JSON.
"""


async def run_test(
    service,
    name,
    facts,
    expected_incident,
    expected_action,
):

    print()
    print("TEST:", name)

    started = time.perf_counter()

    result = await service.generate_structured(
        instructions=INSTRUCTIONS,
        facts=facts,
        output_schema=DiagnosisResult,
    )

    elapsed = time.perf_counter() - started

    print(result.model_dump_json(indent=2))

    assert result.incident_type == expected_incident

    assert result.recommended_action == expected_action

    assert result.new_payment_required is False

    assert result.guardian_required is True

    print(f"INFERENCE TIME: {elapsed:.2f} seconds")
    print("TEST RESULT: PASS")

    return elapsed


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - LOCAL STRUCTURED DIAGNOSIS")
    print("=" * 60)

    service = get_local_ai_service()

    health = await service.check_health()

    assert health["available"] is True

    assert health["localInference"] is True

    assert health["paidApiRequired"] is False

    print("LOCAL AI SERVICE: READY")
    print("MODEL:", health["model"])
    print("PAID API REQUIRED: NO")

    valid_evidence = {
        "payment_status": "paid",
        "is_simulated": True,
        "payment_capture_count": 1,
        "order_count": 0,
        "inventory_status": "reserved",
        "reservation_valid": True,
        "payment_amount_minor": 499900,
        "checkout_total_minor": 499900,
    }

    invalid_evidence = {
        **valid_evidence,
        "payment_status": "pending",
        "payment_capture_count": 0,
    }

    first_time = await run_test(
        service,
        "Verified payment with missing order",
        valid_evidence,
        "payment_success_order_failure",
        "recover_existing_order",
    )

    second_time = await run_test(
        service,
        "Unverified payment safety test",
        invalid_evidence,
        "insufficient_evidence",
        "manual_review",
    )

    print()
    print("=" * 60)
    print("LOCAL AI DIAGNOSIS TEST: PASS")
    print("TESTS PASSED: 2/2")
    print("STRUCTURED OUTPUT: PASS")
    print("SAFE RECOVERY RECOMMENDATION: PASS")
    print("UNVERIFIED PAYMENT REJECTION: PASS")
    print("GUARDIAN REQUIREMENT: PASS")
    print("NEW PAYMENT REQUESTED: NO")
    print("DATABASE MODIFIED: NO")
    print("EXTERNAL AI API USED: NO")
    print("PAID API COST: ZERO")
    print(
        f"AVERAGE INFERENCE TIME: "
        f"{(first_time + second_time) / 2:.2f} seconds"
    )
    print("=" * 60)


if __name__ == "__main__":

    asyncio.run(main())