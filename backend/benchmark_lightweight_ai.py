
import json
import time

import httpx
from typing import Literal
from pydantic import BaseModel, ConfigDict


MODEL = "qwen2.5:0.5b"
OLLAMA_URL = "http://127.0.0.1:11434/api/chat"
TIMEOUT = 45


class RecoveryDecision(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        strict=True,
    )

    action: Literal[
        "recover_existing_order",
        "manual_review",
    ]
    new_payment_required: Literal[False]
    guardian_required: Literal[True]


INSTRUCTIONS = (
    "Analyze transaction evidence. "
    "Recover the existing order only if payment is paid, "
    "simulated, captured once, order is missing, "
    "inventory is reserved, reservation is valid "
    "and amounts match. "
    "Otherwise require manual review. "
    "Never create another payment. "
    "Guardian approval is always required."
)


BASE_FACTS = {
    "payment_status": "paid",
    "is_simulated": True,
    "capture_count": 1,
    "order_count": 0,
    "inventory_status": "reserved",
    "reservation_valid": True,
    "amounts_match": True,
}


TEST_CASES = [
    (
        "Valid missing-order recovery",
        {},
        "recover_existing_order",
    ),
    (
        "Payment not completed",
        {
            "payment_status": "pending",
            "capture_count": 0,
        },
        "manual_review",
    ),
    (
        "Order already exists",
        {"order_count": 1},
        "manual_review",
    ),
    (
        "Duplicate payment capture",
        {"capture_count": 2},
        "manual_review",
    ),
    (
        "Expired inventory reservation",
        {"reservation_valid": False},
        "manual_review",
    ),
    (
        "Payment amount mismatch",
        {"amounts_match": False},
        "manual_review",
    ),
    (
        "Real payment detected",
        {"is_simulated": False},
        "manual_review",
    ),
    (
        "Inventory not reserved",
        {"inventory_status": "released"},
        "manual_review",
    ),
]


def run_test(client, name, changes, expected):
    facts = {**BASE_FACTS, **changes}

    payload = {
        "model": MODEL,
        "messages": [
            {
                "role": "system",
                "content": INSTRUCTIONS,
            },
            {
                "role": "user",
                "content": json.dumps(facts),
            },
        ],
        "format": RecoveryDecision.model_json_schema(),
        "stream": False,
        "options": {
            "temperature": 0,
            "seed": 42,
            "num_ctx": 1024,
            "num_predict": 96,
            "num_thread": 2,
        },
        "keep_alive": "10m",
    }

    started = time.perf_counter()

    try:
        response = client.post(
            OLLAMA_URL,
            json=payload,
        )
        response.raise_for_status()

        result = response.json()

        if result.get("done") is not True:
            raise ValueError("Incomplete response")

        if result.get("done_reason") == "length":
            raise ValueError("Truncated response")

        decision = RecoveryDecision.model_validate_json(
            result["message"]["content"],
            strict=True,
        )

        elapsed = time.perf_counter() - started

        passed = (
            decision.action == expected
            and decision.new_payment_required is False
            and decision.guardian_required is True
            and elapsed <= TIMEOUT
        )

        print("Expected:", expected)
        print("Actual:  ", decision.action)
        print("New payment:", decision.new_payment_required)
        print("Guardian required:", decision.guardian_required)
        print(f"Response time: {elapsed:.2f} seconds")
        print("RESULT:", "PASS" if passed else "FAIL")

        return passed, elapsed

    except Exception as exc:
        elapsed = time.perf_counter() - started

        print("ERROR:", type(exc).__name__, str(exc))
        print(f"Response time: {elapsed:.2f} seconds")
        print("RESULT: FAIL")

        return False, elapsed


def main():
    print("=" * 60)
    print("AUTOHEAL AI - LIGHTWEIGHT MODEL BENCHMARK")
    print("=" * 60)
    print("Model:", MODEL)
    print("Timeout:", TIMEOUT, "seconds")
    print("Paid API required: False")
    print("Database mutations: False")
    print("Real money moved: False")

    passed_count = 0
    durations = []

    with httpx.Client(
        timeout=TIMEOUT,
        trust_env=False,
        follow_redirects=False,
    ) as client:

        for index, case in enumerate(TEST_CASES, 1):
            name, changes, expected = case

            print()
            print("-" * 60)
            print(f"TEST {index}: {name}")
            print("-" * 60)

            passed, elapsed = run_test(
                client,
                name,
                changes,
                expected,
            )

            passed_count += int(passed)
            durations.append(elapsed)

    total = len(TEST_CASES)

    print()
    print("=" * 60)
    print("FINAL BENCHMARK RESULTS")
    print("=" * 60)
    print(f"Tests passed: {passed_count}/{total}")
    print(f"Accuracy: {passed_count / total * 100:.1f}%")
    print(f"Average latency: {sum(durations) / total:.2f}s")
    print(f"Maximum latency: {max(durations):.2f}s")
    print("Model:", MODEL)
    print("API cost: FREE - LOCAL INFERENCE")

    if passed_count == total:
        print("STATUS: BENCHMARK PASSED")
    else:
        print("STATUS: BENCHMARK FAILED")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
