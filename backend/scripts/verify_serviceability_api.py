
from __future__ import annotations

import asyncio
import sys

from datetime import datetime
from typing import Any

import httpx


BASE_URL = "http://127.0.0.1:8000"

API_PREFIX = "/api/v1"

SERVICEABILITY_PATH = (
    f"{API_PREFIX}/addresses/serviceability"
)

READY_PATH = f"{API_PREFIX}/ready"

REQUEST_TIMEOUT = 30.0

EXPECTED_RESPONSE_FIELDS = {
    "postalCode",
    "serviceable",
    "cashOnDeliveryAvailable",
    "estimatedDeliveryDays",
    "message",
}

EXPECTED_CHECKS = 30


class VerificationSuite:

    def __init__(self) -> None:

        self.passed = 0

    def check(
        self,
        condition: bool,
        description: str,
    ) -> None:

        if not condition:
            raise AssertionError(description)

        self.passed += 1

        print(
            f"[PASS {self.passed:02d}] "
            f"{description}",
            flush=True,
        )


def get_json(
    response: httpx.Response,
) -> dict[str, Any]:

    try:

        body = response.json()

    except ValueError as exc:

        raise AssertionError(
            "Backend returned invalid JSON."
        ) from exc

    if not isinstance(body, dict):

        raise AssertionError(
            "Backend returned an invalid response."
        )

    return body


def verify_request_metadata(
    response: httpx.Response,
    body: dict[str, Any],
) -> bool:

    request_id = response.headers.get(
        "x-request-id"
    )

    correlation_id = response.headers.get(
        "x-correlation-id"
    )

    timestamp = body.get("timestamp")

    if not isinstance(timestamp, str):
        return False

    try:

        parsed_timestamp = datetime.fromisoformat(
            timestamp.replace("Z", "+00:00")
        )

    except ValueError:

        return False

    return bool(
        request_id
        and request_id.startswith("req-")
        and body.get("requestId") == request_id
        and correlation_id
        and parsed_timestamp.tzinfo is not None
    )


def verify_delivery_response(
    response: httpx.Response,
    postal_code: str,
    serviceable: bool,
    cod_available: bool,
    delivery_days: int | None,
) -> dict[str, Any]:

    if response.status_code != 200:

        raise AssertionError(
            f"Expected HTTP 200 for {postal_code}, "
            f"received {response.status_code}."
        )

    body = get_json(response)

    if body.get("success") is not True:

        raise AssertionError(
            "Successful response envelope expected."
        )

    data = body.get("data")

    if not isinstance(data, dict):

        raise AssertionError(
            "Missing delivery response data."
        )

    if set(data) != EXPECTED_RESPONSE_FIELDS:

        raise AssertionError(
            "Unexpected serviceability response fields."
        )

    if data["postalCode"] != postal_code:

        raise AssertionError(
            "Postal code response mismatch."
        )

    if data["serviceable"] is not serviceable:

        raise AssertionError(
            "Delivery availability mismatch."
        )

    if (
        data["cashOnDeliveryAvailable"]
        is not cod_available
    ):

        raise AssertionError(
            "Cash on delivery availability mismatch."
        )

    actual_days = data["estimatedDeliveryDays"]

    if delivery_days is None:

        if actual_days is not None:

            raise AssertionError(
                "Unavailable delivery returned an estimate."
            )

    else:

        if (
            type(actual_days) is not int
            or actual_days != delivery_days
        ):

            raise AssertionError(
                "Estimated delivery duration mismatch."
            )

    message = data["message"]

    if (
        not isinstance(message, str)
        or not message.strip()
        or "demo mode" not in message.lower()
    ):

        raise AssertionError(
            "Missing customer-facing demo delivery message."
        )

    if body.get("message") != message:

        raise AssertionError(
            "Response envelope message mismatch."
        )

    if not verify_request_metadata(
        response,
        body,
    ):

        raise AssertionError(
            "Request metadata verification failed."
        )

    return data


async def check_postal_code(
    client: httpx.AsyncClient,
    postal_code: str,
) -> httpx.Response:

    return await client.get(
        SERVICEABILITY_PATH,
        params={
            "postalCode": postal_code,
        },
    )


async def run_verification() -> None:

    suite = VerificationSuite()

    print()
    print("=" * 60)
    print("AUTOHEAL AI")
    print("LIVE DELIVERY SERVICEABILITY VERIFICATION")
    print("=" * 60)
    print()

    async with httpx.AsyncClient(
        base_url=BASE_URL,
        timeout=REQUEST_TIMEOUT,
        trust_env=False,
        follow_redirects=False,
    ) as client:

        # CHECK 01
        ready = await client.get(
            READY_PATH
        )

        ready_body = get_json(ready)

        ready_data = ready_body.get(
            "data",
            {},
        )

        ready_checks = ready_data.get(
            "checks",
            {},
        )

        suite.check(
            ready.status_code == 200
            and ready_body.get("success") is True
            and ready_data.get("status") == "ready"
            and ready_checks.get("application") is True
            and ready_checks.get("database") is True,
            "BACKEND AND DATABASE READY",
        )

        # CHECK 02
        local = await check_postal_code(
            client,
            "520001",
        )

        local_data = verify_delivery_response(
            local,
            "520001",
            True,
            True,
            2,
        )

        suite.check(
            True,
            "PUBLIC SERVICEABILITY ENDPOINT VERIFIED",
        )

        # CHECK 03
        suite.check(
            local_data["estimatedDeliveryDays"] == 2,
            "LOCAL DELIVERY POLICY VERIFIED",
        )

        # CHECK 04
        response = await check_postal_code(
            client,
            "530001",
        )

        verify_delivery_response(
            response,
            "530001",
            True,
            True,
            2,
        )

        suite.check(
            True,
            "SECOND LOCAL DELIVERY PREFIX VERIFIED",
        )

        # CHECK 05
        priority_codes = [
            "110001",
            "400001",
            "500001",
            "560001",
            "600001",
            "700001",
        ]

        for postal_code in priority_codes:

            response = await check_postal_code(
                client,
                postal_code,
            )

            verify_delivery_response(
                response,
                postal_code,
                True,
                True,
                3,
            )

        suite.check(
            True,
            "ALL SIX PRIORITY DELIVERY PREFIXES VERIFIED",
        )

        # CHECK 06
        response = await check_postal_code(
            client,
            "380001",
        )

        verify_delivery_response(
            response,
            "380001",
            True,
            False,
            5,
        )

        suite.check(
            True,
            "STANDARD PREPAID DELIVERY VERIFIED",
        )

        # CHECK 07
        response = await check_postal_code(
            client,
            "999999",
        )

        verify_delivery_response(
            response,
            "999999",
            False,
            False,
            None,
        )

        suite.check(
            True,
            "UNSERVICEABLE DELIVERY POLICY VERIFIED",
        )

        # CHECK 08
        for prefix in range(90, 100):

            postal_code = f"{prefix}0001"

            response = await check_postal_code(
                client,
                postal_code,
            )

            verify_delivery_response(
                response,
                postal_code,
                False,
                False,
                None,
            )

        suite.check(
            True,
            "ALL TEN UNSERVICEABLE PREFIXES VERIFIED",
        )

        # CHECK 09
        response = await check_postal_code(
            client,
            " 520001 ",
        )

        normalized_data = verify_delivery_response(
            response,
            "520001",
            True,
            True,
            2,
        )

        suite.check(
            normalized_data == local_data,
            "POSTAL CODE NORMALIZATION VERIFIED",
        )

        # CHECK 10
        suite.check(
            set(local_data) == EXPECTED_RESPONSE_FIELDS,
            "EXACT FRONTEND RESPONSE CONTRACT VERIFIED",
        )

        # CHECK 11
        suite.check(
            verify_request_metadata(
                local,
                get_json(local),
            ),
            "REQUEST IDENTIFIER AND TIMESTAMP VERIFIED",
        )

        # CHECK 12
        suite.check(
            local.headers.get(
                "cache-control"
            ) == "no-store"
            and local.headers.get(
                "x-content-type-options"
            ) == "nosniff"
            and local.headers.get(
                "x-frame-options"
            ) == "DENY",
            "RESPONSE SECURITY HEADERS VERIFIED",
        )

        # CHECKS 13-23
        invalid_cases = [
            (
                {},
                "MISSING POSTAL CODE",
            ),
            (
                {"postalCode": ""},
                "EMPTY POSTAL CODE",
            ),
            (
                {"postalCode": "12345"},
                "FIVE-DIGIT POSTAL CODE",
            ),
            (
                {"postalCode": "1234567"},
                "SEVEN-DIGIT POSTAL CODE",
            ),
            (
                {"postalCode": "020001"},
                "LEADING ZERO POSTAL CODE",
            ),
            (
                {"postalCode": "ABCDEF"},
                "ALPHABETIC POSTAL CODE",
            ),
            (
                {"postalCode": "52000A"},
                "ALPHANUMERIC POSTAL CODE",
            ),
            (
                {"postalCode": "52 001"},
                "INTERNAL WHITESPACE POSTAL CODE",
            ),
            (
                {"postalCode": "-52001"},
                "NEGATIVE POSTAL CODE",
            ),
            (
                {"postalCode": "５２０００１"},
                "NON-ASCII POSTAL CODE",
            ),
            (
                {
                    "postalCode": "520001",
                    "unexpected": "true",
                },
                "UNEXPECTED QUERY PARAMETER",
            ),
        ]

        for params, description in invalid_cases:

            response = await client.get(
                SERVICEABILITY_PATH,
                params=params,
            )

            body = get_json(response)

            suite.check(
                response.status_code == 422
                and body.get("success") is False
                and body.get("code") == "VALIDATION_ERROR"
                and body.get("statusCode") == 422
                and body.get("recoverable") is False
                and verify_request_metadata(
                    response,
                    body,
                ),
                f"{description} CORRECTLY REJECTED",
            )

        # CHECK 24
        response = await client.post(
            SERVICEABILITY_PATH,
            json={
                "postalCode": "520001",
            },
        )

        suite.check(
            response.status_code == 405,
            "UNSUPPORTED HTTP METHOD REJECTED",
        )

        # CHECK 25
        response = await client.get(
            SERVICEABILITY_PATH,
            params={
                "postalCode": "520001",
            },
            headers={
                "Origin": "http://localhost:8081",
            },
        )

        verify_delivery_response(
            response,
            "520001",
            True,
            True,
            2,
        )

        suite.check(
            response.headers.get(
                "access-control-allow-origin"
            ) == "http://localhost:8081",
            "CUSTOMER FRONTEND CORS VERIFIED",
        )

        # CHECK 26
        response = await client.get(
            SERVICEABILITY_PATH,
            params={
                "postalCode": "520001",
            },
            headers={
                "Origin": "https://untrusted.example",
            },
        )

        suite.check(
            response.status_code == 200
            and response.headers.get(
                "access-control-allow-origin"
            ) is None,
            "UNTRUSTED ORIGIN NOT GRANTED CORS ACCESS",
        )

        # CHECK 27
        repeated_responses = await asyncio.gather(
            *[
                check_postal_code(
                    client,
                    "520001",
                )
                for _ in range(10)
            ]
        )

        repeated_data = [
            verify_delivery_response(
                response,
                "520001",
                True,
                True,
                2,
            )
            for response in repeated_responses
        ]

        suite.check(
            all(
                data == local_data
                for data in repeated_data
            ),
            "TEN CONCURRENT IDENTICAL REQUESTS CONSISTENT",
        )

        # CHECK 28
        concurrent_cases = [
            ("520001", True, True, 2),
            ("500001", True, True, 3),
            ("380001", True, False, 5),
            ("999999", False, False, None),
        ] * 3

        concurrent_responses = await asyncio.gather(
            *[
                check_postal_code(
                    client,
                    case[0],
                )
                for case in concurrent_cases
            ]
        )

        for response, case in zip(
            concurrent_responses,
            concurrent_cases,
            strict=True,
        ):

            verify_delivery_response(
                response,
                *case,
            )

        suite.check(
            True,
            "TWELVE MIXED CONCURRENT REQUESTS VERIFIED",
        )

        # CHECK 29
        response = await client.get(
            f"{API_PREFIX}/users/me/addresses"
        )

        suite.check(
            response.status_code == 401,
            "CUSTOMER ADDRESS AUTHENTICATION PRESERVED",
        )

        # CHECK 30
        final_ready = await client.get(
            READY_PATH
        )

        final_body = get_json(
            final_ready
        )

        suite.check(
            final_ready.status_code == 200
            and final_body.get(
                "success"
            ) is True
            and final_body.get(
                "data",
                {},
            ).get("status") == "ready",
            "FINAL BACKEND READINESS VERIFIED",
        )

    if suite.passed != EXPECTED_CHECKS:

        raise AssertionError(
            f"Expected {EXPECTED_CHECKS} checks, "
            f"completed {suite.passed}."
        )

    print()
    print("=" * 60)
    print(
        f"ALL {suite.passed} "
        "SERVICEABILITY API CHECKS PASSED"
    )
    print("LIVE DELIVERY SERVICEABILITY VERIFIED")
    print("ALL DEMO DELIVERY POLICIES VERIFIED")
    print("INVALID QUERY PROTECTION VERIFIED")
    print("FRONTEND RESPONSE CONTRACT VERIFIED")
    print("CONCURRENT REQUEST CONSISTENCY VERIFIED")
    print("CUSTOMER ADDRESS SECURITY PRESERVED")
    print("NO CUSTOMER DATA MODIFIED")
    print("=" * 60)


def main() -> int:

    try:

        asyncio.run(
            run_verification()
        )

        return 0

    except KeyboardInterrupt:

        print()
        print("Verification interrupted.")

        return 130

    except Exception as exc:

        print()
        print("=" * 60)
        print("SERVICEABILITY VERIFICATION FAILED")
        print(f"Error type: {type(exc).__name__}")
        print(f"Error: {exc}")
        print("=" * 60)

        return 1


if __name__ == "__main__":

    sys.exit(main())
