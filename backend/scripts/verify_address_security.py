
from __future__ import annotations

import asyncio
import sys

from getpass import getpass
from uuid import UUID, uuid4
from typing import Any

import httpx

from app.core.config import get_settings


settings = get_settings()

BASE_URL = "http://127.0.0.1:8000"

API_PREFIX = "/api/v1"

ADDRESS_PATH = f"{API_PREFIX}/users/me/addresses"

PROFILE_PATH = f"{API_PREFIX}/users/me/profile"

SESSION_PATH = f"{API_PREFIX}/auth/session"

SUPABASE_URL = str(
    settings.supabase_url
).rstrip("/")

SUPABASE_KEY = (
    settings.supabase_anon_key.get_secret_value()
)

CUSTOMER_A_EMAIL = "lwork0409@gmail.com"

CUSTOMER_B_EMAIL = "security-test@autoheal.example"

TIMEOUT = 30.0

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

    body = response.json()

    if not isinstance(body, dict):

        raise AssertionError(
            "Invalid response structure."
        )

    return body


def get_success_data(
    response: httpx.Response,
    expected_status: int = 200,
) -> dict[str, Any]:

    if response.status_code != expected_status:

        raise AssertionError(
            f"Expected HTTP {expected_status}, "
            f"received HTTP {response.status_code}."
        )

    body = get_json(response)

    if body.get("success") is not True:

        raise AssertionError(
            "Expected successful response."
        )

    data = body.get("data")

    if not isinstance(data, dict):

        raise AssertionError(
            "Missing response data."
        )

    return data


def auth_headers(
    token: str,
) -> dict[str, str]:

    return {
        "Authorization": f"Bearer {token}",
    }


def supabase_headers(
    token: str,
) -> dict[str, str]:

    return {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }


async def login_customer(
    client: httpx.AsyncClient,
    email: str,
    password: str,
) -> tuple[str, str]:

    response = await client.post(
        f"{SUPABASE_URL}/auth/v1/token",
        params={
            "grant_type": "password",
        },
        headers={
            "apikey": SUPABASE_KEY,
        },
        json={
            "email": email,
            "password": password,
        },
    )

    if response.status_code != 200:

        raise AssertionError(
            f"Customer login failed for {email}. "
            f"HTTP {response.status_code}."
        )

    body = get_json(response)

    token = body.get("access_token")

    user = body.get("user", {})

    user_id = user.get("id")

    if (
        not isinstance(token, str)
        or not token
        or not isinstance(user_id, str)
    ):

        raise AssertionError(
            "Invalid authentication response."
        )

    UUID(user_id)

    return token, user_id


async def get_address_book(
    client: httpx.AsyncClient,
    token: str,
) -> dict[str, Any]:

    response = await client.get(
        f"{BASE_URL}{ADDRESS_PATH}",
        headers=auth_headers(token),
    )

    return get_success_data(response)


async def create_test_address(
    client: httpx.AsyncClient,
    token: str,
    marker: str,
    customer_name: str,
) -> dict[str, Any]:

    payload = {
        "fullName": customer_name,
        "phone": "+919000000001",
        "addressLine1": "Test Building 101",
        "addressLine2": "Security Test Street",
        "landmark": marker,
        "city": "Vijayawada",
        "state": "Andhra Pradesh",
        "postalCode": "520001",
        "country": "India",
        "type": "home",
        "isDefault": True,
    }

    response = await client.post(
        f"{BASE_URL}{ADDRESS_PATH}",
        headers=auth_headers(token),
        json=payload,
    )

    data = get_success_data(
        response,
        expected_status=201,
    )

    address = data.get("address")

    if not isinstance(address, dict):

        raise AssertionError(
            "Created address is missing."
        )

    UUID(address["id"])

    return address


async def verify_customer_session(
    client: httpx.AsyncClient,
    token: str,
    expected_user_id: str,
) -> bool:

    response = await client.get(
        f"{BASE_URL}{SESSION_PATH}",
        headers=auth_headers(token),
    )

    data = get_success_data(response)

    user = data.get("user", {})

    authorization = data.get(
        "authorization",
        {},
    )

    return (
        data.get("authenticated") is True
        and user.get("id") == expected_user_id
        and user.get("role") == "customer"
        and user.get("status") == "active"
        and user.get("emailVerified") is True
        and authorization.get("isAdmin") is False
    )


def is_not_found(
    response: httpx.Response,
) -> bool:

    if response.status_code != 404:

        return False

    body = get_json(response)

    return body.get("success") is False


def is_permission_denied(
    response: httpx.Response,
) -> bool:

    if response.status_code not in (401, 403):

        return False

    body = get_json(response)

    return body.get("code") == "42501"


async def cleanup_test_addresses(
    client: httpx.AsyncClient,
    token: str,
    marker: str,
) -> None:

    book = await get_address_book(
        client,
        token,
    )

    addresses = book.get("addresses", [])

    for address in addresses:

        if address.get("landmark") != marker:

            continue

        address_id = address["id"]

        response = await client.delete(
            f"{BASE_URL}{ADDRESS_PATH}/{address_id}",
            headers=auth_headers(token),
        )

        if response.status_code not in (200, 404):

            raise AssertionError(
                "Test address cleanup failed. "
                f"HTTP {response.status_code}."
            )

    final_book = await get_address_book(
        client,
        token,
    )

    remaining = [
        address
        for address in final_book.get(
            "addresses",
            [],
        )
        if address.get("landmark") == marker
    ]

    if remaining:

        raise AssertionError(
            "Temporary test addresses remain."
        )


async def run_verification(
    password_a: str,
    password_b: str,
) -> None:

    suite = VerificationSuite()

    marker = (
        f"AH Security {uuid4().hex[:12]}"
    )

    print()
    print("=" * 60)
    print("AUTOHEAL AI")
    print("CROSS-ACCOUNT ADDRESS SECURITY VERIFICATION")
    print("=" * 60)
    print(f"Test marker: {marker}")
    print()

    async with httpx.AsyncClient(
        timeout=TIMEOUT,
        trust_env=False,
        follow_redirects=False,
    ) as client:

        # CHECK 01
        response = await client.get(
            f"{BASE_URL}{API_PREFIX}/ready"
        )

        ready = get_success_data(response)

        suite.check(
            ready.get("status") == "ready"
            and ready.get(
                "checks",
                {},
            ).get("database") is True,
            "BACKEND AND DATABASE READY",
        )

        # CHECK 02
        token_a, user_a = await login_customer(
            client,
            CUSTOMER_A_EMAIL,
            password_a,
        )

        suite.check(
            bool(token_a),
            "CUSTOMER A AUTHENTICATED",
        )

        # CHECK 03
        token_b, user_b = await login_customer(
            client,
            CUSTOMER_B_EMAIL,
            password_b,
        )

        suite.check(
            bool(token_b),
            "CUSTOMER B AUTHENTICATED",
        )

        # CHECK 04
        suite.check(
            user_a != user_b,
            "TWO DISTINCT CUSTOMER IDENTITIES VERIFIED",
        )

        # CHECK 05
        suite.check(
            await verify_customer_session(
                client,
                token_a,
                user_a,
            ),
            "CUSTOMER A AUTHORIZATION VERIFIED",
        )

        # CHECK 06
        suite.check(
            await verify_customer_session(
                client,
                token_b,
                user_b,
            ),
            "CUSTOMER B AUTHORIZATION VERIFIED",
        )

        # CHECK 07
        book_a = await get_address_book(
            client,
            token_a,
        )

        book_b = await get_address_book(
            client,
            token_b,
        )

        suite.check(
            book_a.get("total") == 0
            and book_b.get("total") == 0
            and book_a.get("addresses") == []
            and book_b.get("addresses") == [],
            "BOTH TEST ADDRESS BOOKS ARE EMPTY",
        )

        try:

            # CHECK 08
            address_a = await create_test_address(
                client,
                token_a,
                marker,
                "Security Customer A",
            )

            address_a_id = address_a["id"]

            suite.check(
                address_a.get("userId") == user_a
                and address_a.get("isDefault") is True,
                "CUSTOMER A ADDRESS CREATED CORRECTLY",
            )

            # CHECK 09
            address_b = await create_test_address(
                client,
                token_b,
                marker,
                "Security Customer B",
            )

            address_b_id = address_b["id"]

            suite.check(
                address_b.get("userId") == user_b
                and address_b.get("isDefault") is True
                and address_b_id != address_a_id,
                "CUSTOMER B ADDRESS CREATED CORRECTLY",
            )

            # CHECK 10
            book_a = await get_address_book(
                client,
                token_a,
            )

            suite.check(
                book_a.get("total") == 1
                and book_a.get("addresses") == [
                    address_a
                ]
                and book_a.get(
                    "defaultAddressId"
                ) == address_a_id,
                "CUSTOMER A LIST ISOLATION VERIFIED",
            )

            # CHECK 11
            book_b = await get_address_book(
                client,
                token_b,
            )

            suite.check(
                book_b.get("total") == 1
                and book_b.get("addresses") == [
                    address_b
                ]
                and book_b.get(
                    "defaultAddressId"
                ) == address_b_id,
                "CUSTOMER B LIST ISOLATION VERIFIED",
            )

            # CHECK 12
            response = await client.get(
                f"{BASE_URL}{ADDRESS_PATH}/{address_a_id}",
                headers=auth_headers(token_a),
            )

            suite.check(
                get_success_data(
                    response
                ).get("address") == address_a,
                "CUSTOMER A CAN READ OWN ADDRESS",
            )

            # CHECK 13
            response = await client.get(
                f"{BASE_URL}{ADDRESS_PATH}/{address_b_id}",
                headers=auth_headers(token_b),
            )

            suite.check(
                get_success_data(
                    response
                ).get("address") == address_b,
                "CUSTOMER B CAN READ OWN ADDRESS",
            )

            # CHECKS 14-21
            cross_account_cases = [
                (
                    token_b,
                    address_a_id,
                    "CUSTOMER B ACCESSING CUSTOMER A",
                ),
                (
                    token_a,
                    address_b_id,
                    "CUSTOMER A ACCESSING CUSTOMER B",
                ),
            ]

            for token, foreign_id, label in cross_account_cases:

                foreign_url = (
                    f"{BASE_URL}{ADDRESS_PATH}/{foreign_id}"
                )

                response = await client.get(
                    foreign_url,
                    headers=auth_headers(token),
                )

                suite.check(
                    is_not_found(response),
                    f"{label}: READ BLOCKED",
                )

                response = await client.patch(
                    foreign_url,
                    headers=auth_headers(token),
                    json={
                        "city": "Unauthorized City",
                    },
                )

                suite.check(
                    is_not_found(response),
                    f"{label}: UPDATE BLOCKED",
                )

                response = await client.patch(
                    f"{foreign_url}/default",
                    headers=auth_headers(token),
                )

                suite.check(
                    is_not_found(response),
                    f"{label}: DEFAULT CHANGE BLOCKED",
                )

                response = await client.delete(
                    foreign_url,
                    headers=auth_headers(token),
                )

                suite.check(
                    is_not_found(response),
                    f"{label}: DELETE BLOCKED",
                )

            # CHECK 22
            response = await client.get(
                f"{BASE_URL}{PROFILE_PATH}",
                headers=auth_headers(token_a),
            )

            profile_a = get_success_data(
                response
            ).get("user", {})

            profile_addresses_a = profile_a.get(
                "addresses",
                [],
            )

            suite.check(
                profile_a.get("id") == user_a
                and {
                    item["id"]
                    for item in profile_addresses_a
                } == {address_a_id},
                "CUSTOMER A PROFILE ADDRESS ISOLATION VERIFIED",
            )

            # CHECK 23
            response = await client.get(
                f"{BASE_URL}{PROFILE_PATH}",
                headers=auth_headers(token_b),
            )

            profile_b = get_success_data(
                response
            ).get("user", {})

            profile_addresses_b = profile_b.get(
                "addresses",
                [],
            )

            suite.check(
                profile_b.get("id") == user_b
                and {
                    item["id"]
                    for item in profile_addresses_b
                } == {address_b_id},
                "CUSTOMER B PROFILE ADDRESS ISOLATION VERIFIED",
            )

            rest_url = (
                f"{SUPABASE_URL}/rest/v1/addresses"
            )

            direct_headers = supabase_headers(
                token_b
            )

            foreign_filter = {
                "id": f"eq.{address_a_id}",
                "user_id": f"eq.{user_a}",
            }

            # CHECK 24
            response = await client.get(
                rest_url,
                headers=direct_headers,
                params={
                    "select": "id,user_id",
                    **foreign_filter,
                },
            )

            suite.check(
                is_permission_denied(response),
                "DIRECT SUPABASE ADDRESS READ BLOCKED",
            )

            # CHECK 25
            response = await client.patch(
                rest_url,
                headers=direct_headers,
                params=foreign_filter,
                json={
                    "city": "Unauthorized City",
                },
            )

            suite.check(
                is_permission_denied(response),
                "DIRECT SUPABASE ADDRESS UPDATE BLOCKED",
            )

            # CHECK 26
            response = await client.delete(
                rest_url,
                headers=direct_headers,
                params=foreign_filter,
            )

            suite.check(
                is_permission_denied(response),
                "DIRECT SUPABASE ADDRESS DELETE BLOCKED",
            )

            # CHECK 27
            rpc_cases = [
                (
                    "create_customer_address",
                    {
                        "p_customer_id": user_a,
                        "p_address": {
                            "fullName": "Security Customer A",
                            "phone": "+919000000001",
                            "addressLine1": "Test Building 102",
                            "landmark": marker,
                            "city": "Vijayawada",
                            "state": "Andhra Pradesh",
                            "postalCode": "520001",
                            "country": "India",
                            "type": "home",
                            "isDefault": False,
                        },
                    },
                ),
                (
                    "update_customer_address",
                    {
                        "p_customer_id": user_a,
                        "p_address_id": address_a_id,
                        "p_address": {
                            "city": "Unauthorized City",
                        },
                    },
                ),
                (
                    "set_default_customer_address",
                    {
                        "p_customer_id": user_a,
                        "p_address_id": address_a_id,
                    },
                ),
                (
                    "delete_customer_address",
                    {
                        "p_customer_id": user_a,
                        "p_address_id": address_a_id,
                    },
                ),
            ]

            for function_name, payload in rpc_cases:

                response = await client.post(
                    (
                        f"{SUPABASE_URL}/rest/v1/rpc/"
                        f"{function_name}"
                    ),
                    headers=direct_headers,
                    json=payload,
                )

                if not is_permission_denied(
                    response
                ):

                    raise AssertionError(
                        f"RPC permission protection failed: "
                        f"{function_name}. "
                        f"HTTP {response.status_code}."
                    )

                print(
                    f"    RPC BLOCKED: {function_name}",
                    flush=True,
                )

            suite.check(
                True,
                "ALL FOUR PRIVILEGED ADDRESS RPCS BLOCKED",
            )

            # CHECK 28
            final_book_a = await get_address_book(
                client,
                token_a,
            )

            final_book_b = await get_address_book(
                client,
                token_b,
            )

            suite.check(
                final_book_a == book_a
                and final_book_b == book_b,
                "BOTH ADDRESS BOOKS REMAIN COMPLETELY UNCHANGED",
            )

        finally:

            print()
            print("Cleaning temporary security test addresses...")

            cleanup_results = await asyncio.gather(
                cleanup_test_addresses(
                    client,
                    token_a,
                    marker,
                ),
                cleanup_test_addresses(
                    client,
                    token_b,
                    marker,
                ),
                return_exceptions=True,
            )

            cleanup_errors = [
                result
                for result in cleanup_results
                if isinstance(result, BaseException)
            ]

            if cleanup_errors:

                raise AssertionError(
                    "Cleanup failed. "
                    f"Inspect addresses with marker: {marker}"
                ) from cleanup_errors[0]

            print("Temporary address cleanup completed.")

        # CHECK 29
        final_book_a = await get_address_book(
            client,
            token_a,
        )

        final_book_b = await get_address_book(
            client,
            token_b,
        )

        suite.check(
            final_book_a.get("total") == 0
            and final_book_b.get("total") == 0
            and final_book_a.get("addresses") == []
            and final_book_b.get("addresses") == []
            and final_book_a.get(
                "defaultAddressId"
            ) is None
            and final_book_b.get(
                "defaultAddressId"
            ) is None,
            "BOTH CUSTOMER ADDRESS BOOKS RESTORED",
        )

        # CHECK 30
        response = await client.get(
            f"{BASE_URL}{API_PREFIX}/ready"
        )

        ready = get_success_data(response)

        suite.check(
            ready.get("status") == "ready"
            and ready.get(
                "checks",
                {},
            ).get("database") is True,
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
        "ADDRESS SECURITY CHECKS PASSED"
    )
    print("CROSS-ACCOUNT READ PROTECTION VERIFIED")
    print("CROSS-ACCOUNT UPDATE PROTECTION VERIFIED")
    print("CROSS-ACCOUNT DELETE PROTECTION VERIFIED")
    print("CROSS-ACCOUNT DEFAULT PROTECTION VERIFIED")
    print("CUSTOMER PROFILE ISOLATION VERIFIED")
    print("DIRECT SUPABASE ACCESS PROTECTION VERIFIED")
    print("PRIVILEGED RPC PROTECTION VERIFIED")
    print("TEMPORARY ADDRESS CLEANUP VERIFIED")
    print("=" * 60)


def main() -> int:

    print()
    print("AUTOHEAL AI SECURITY TEST")
    print()
    print(f"Customer A: {CUSTOMER_A_EMAIL}")
    print(f"Customer B: {CUSTOMER_B_EMAIL}")
    print()
    print("Passwords are hidden while typing.")
    print("Only use dedicated development test accounts.")
    print()

    try:

        confirmation = input(
            "Confirm both accounts are for testing "
            "(type YES): "
        ).strip()

        if confirmation != "YES":

            print("Verification cancelled.")

            return 1

        password_a = getpass(
            "Customer A password: "
        )

        password_b = getpass(
            "Customer B password: "
        )

        if not password_a or not password_b:

            print("Both passwords are required.")

            return 1

        asyncio.run(
            run_verification(
                password_a,
                password_b,
            )
        )

        return 0

    except KeyboardInterrupt:

        print()
        print("Verification interrupted.")

        return 130

    except Exception as exc:

        print()
        print("=" * 60)
        print("ADDRESS SECURITY VERIFICATION FAILED")
        print(f"Error type: {type(exc).__name__}")
        print(f"Error: {exc}")
        print("=" * 60)

        return 1


if __name__ == "__main__":

    sys.exit(main())
