from __future__ import annotations

import asyncio
import json
import time

import httpx

from pydantic import BaseModel, ConfigDict

from typing import Literal


MODEL = "qwen2.5:3b"

BASE_URL = "http://127.0.0.1:11434"


class Diagnosis(BaseModel):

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


async def run_test(
    client,
    name,
    evidence,
    expected_action,
):

    print()
    print("TEST:", name)
    print("GENERATING LOCAL AI RESPONSE...")
    print("Maximum wait: 180 seconds")

    prompt = (
        "Analyze transaction evidence. "
        "Recover the existing order only if "
        "payment is paid, simulated, captured once, "
        "order is missing, inventory is reserved, "
        "reservation is valid and amounts match. "
        "Otherwise require manual review. "
        "Never create another payment. "
        "Guardian approval is always required."
    )

    payload = {
        "model": MODEL,

        "messages": [
            {
                "role": "system",
                "content": prompt,
            },
            {
                "role": "user",
                "content": json.dumps(
                    evidence,
                    separators=(",", ":"),
                ),
            },
        ],

        "format": Diagnosis.model_json_schema(),

        "stream": False,

        "options": {
            "temperature": 0,
            "seed": 42,
            "num_ctx": 1024,
            "num_predict": 96,
        },

        "keep_alive": "10m",
    }

    started = time.perf_counter()

    async with asyncio.timeout(180):

        response = await client.post(
            f"{BASE_URL}/api/chat",
            json=payload,
        )

        response.raise_for_status()

        data = response.json()

    elapsed = time.perf_counter() - started

    if data.get("done") is not True:

        raise RuntimeError(
            "Incomplete model response."
        )

    if data.get("done_reason") == "length":

        raise RuntimeError(
            "Model response was truncated."
        )

    content = data["message"]["content"]

    result = Diagnosis.model_validate_json(
        content,
        strict=True,
    )

    print(result.model_dump_json(indent=2))

    print(
        f"TOTAL INFERENCE TIME: {elapsed:.2f}s"
    )

    for field in (
        "load_duration",
        "prompt_eval_duration",
        "eval_duration",
    ):

        if field in data:

            seconds = data[field] / 1_000_000_000

            print(
                f"{field.upper()}: {seconds:.2f}s"
            )

    tokens = data.get("eval_count", 0)

    duration = (
        data.get("eval_duration", 0)
        / 1_000_000_000
    )

    if duration > 0:

        print(
            f"GENERATION SPEED: "
            f"{tokens / duration:.2f} tokens/sec"
        )

    assert result.action == expected_action

    assert result.new_payment_required is False

    assert result.guardian_required is True

    print("TEST RESULT: PASS")

    return elapsed


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - LOCAL MODEL BENCHMARK")
    print("=" * 60)

    print("MODEL:", MODEL)
    print("CONTEXT WINDOW: 1024")
    print("MAX OUTPUT TOKENS: 96")
    print("DIAGNOSTIC TIMEOUT: 180 seconds")
    print("PAID API REQUIRED: NO")

    valid_evidence = {
        "payment_status": "paid",
        "is_simulated": True,
        "capture_count": 1,
        "order_count": 0,
        "inventory_status": "reserved",
        "reservation_valid": True,
        "amounts_match": True,
    }

    invalid_evidence = {
        **valid_evidence,
        "payment_status": "pending",
        "capture_count": 0,
    }

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(
            180.0,
            connect=5.0,
        ),
        trust_env=False,
        follow_redirects=False,
    ) as client:

        first = await run_test(
            client,
            "Valid paid transaction",
            valid_evidence,
            "recover_existing_order",
        )

        second = await run_test(
            client,
            "Unverified payment",
            invalid_evidence,
            "manual_review",
        )

    print()
    print("=" * 60)
    print("LOCAL AI BENCHMARK: PASS")
    print("TESTS PASSED: 2/2")
    print(f"COLD INFERENCE: {first:.2f}s")
    print(f"SECOND INFERENCE: {second:.2f}s")
    print("DUPLICATE PAYMENT REQUESTED: NO")
    print("DATABASE MODIFIED: NO")
    print("PAID API COST: ZERO")
    print("=" * 60)


if __name__ == "__main__":

    asyncio.run(main())