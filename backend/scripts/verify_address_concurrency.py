"""
AutoHeal AI
Live Customer Address Concurrency Verification

Development-only authenticated API tests.

Verifies concurrent address creation, capacity
enforcement, partial updates, default switching,
deletion races and profile synchronization.
"""

from __future__ import annotations

import asyncio

from getpass import getpass
from uuid import uuid4

import httpx

from app.core.config import get_settings


# ============================================
# CONFIGURATION
# ============================================


settings = get_settings()

BASE_URL = "http://127.0.0.1:8000/api/v1"

ADDRESS_PATH = "/users/me/addresses"

MAX_ADDRESSES = 10

TEST_MARKER = (
    "AH Concurrency " + uuid4().hex[:12]
)

passed_checks = 0


# ============================================
# TEST HELPERS
# ============================================


def passed(message: str) -> None:

    global passed_checks

    passed_checks += 1

    print(
        f"[PASS {passed_checks:02d}] {message}"
    )


def response_data(
    response: httpx.Response,
    expected_status: int = 200,
) -> dict:

    assert response.status_code == expected_status, (
        f"Expected HTTP {expected_status}, "
        f"received HTTP {response.status_code}."
    )

    body = response.json()

    assert isinstance(body, dict)

    assert body.get("success") is True

    data = body.get("data")

    assert isinstance(data, dict)

    return data


def verify_address_integrity(
    data: dict,
    expected_count: int,
) -> None:

    addresses = data["addresses"]

    assert isinstance(addresses, list)

    assert data["total"] == expected_count

    assert len(addresses) == expected_count

    ids = {
        address["id"]
        for address in addresses
    }

    assert len(ids) == expected_count

    defaults = [
        address
        for address in addresses
        if address["isDefault"] is True
    ]

    if expected_count == 0:

        assert len(defaults) == 0

        assert data["defaultAddressId"] is None

    else:

        assert len(defaults) == 1

        assert (
            defaults[0]["id"]
            == data["defaultAddressId"]
        )

        owners = {
            address["userId"]
            for address in addresses
        }

        assert len(owners) == 1


def make_address(
    number: int,
    is_default: bool = False,
) -> dict:

    return {
        "fullName": "AutoHeal Test Customer",
        "phone": "9876543210",
        "email": "test@example.com",
        "addressLine1": (
            f"{100 + number} Test Building"
        ),
        "addressLine2": "Test Street",
        "landmark": TEST_MARKER,
        "city": "Vijayawada",
        "state": "Andhra Pradesh",
        "postalCode": "520001",
        "country": "India",
        "type": "home",
        "isDefault": is_default,
    }


# ============================================
# AUTHENTICATION
# ============================================


async def login(
    client: httpx.AsyncClient,
    email: str,
    password: str,
) -> tuple[str, str]:

    response = await client.post(
        (
            settings.supabase_url.rstrip("/")
            + "/auth/v1/token"
        ),
        params={
            "grant_type": "password",
        },
        headers={
            "apikey": (
                settings
                .supabase_anon_key
                .get_secret_value()
            ),
        },
        json={
            "email": email,
            "password": password,
        },
    )

    assert response.status_code == 200, (
        "Supabase login failed. "
        f"HTTP {response.status_code}"
    )

    data = response.json()

    token = data.get("access_token")

    user_id = data.get("user", {}).get("id")

    assert isinstance(token, str) and token

    assert isinstance(user_id, str) and user_id

    return token, user_id


# ============================================
# ADDRESS API HELPERS
# ============================================


async def get_addresses(
    client: httpx.AsyncClient,
) -> dict:

    response = await client.get(
        ADDRESS_PATH
    )

    return response_data(response)


async def create_address(
    client: httpx.AsyncClient,
    number: int,
    is_default: bool = False,
) -> httpx.Response:

    return await client.post(
        ADDRESS_PATH,
        json=make_address(
            number,
            is_default,
        ),
    )


async def get_address(
    client: httpx.AsyncClient,
    address_id: str,
) -> dict:

    response = await client.get(
        f"{ADDRESS_PATH}/{address_id}"
    )

    return response_data(
        response
    )["address"]


async def set_default(
    client: httpx.AsyncClient,
    address_id: str,
) -> httpx.Response:

    return await client.patch(
        f"{ADDRESS_PATH}/{address_id}/default"
    )


async def verify_profile_addresses(
    client: httpx.AsyncClient,
    user_id: str,
    addresses: dict,
) -> None:

    response = await client.get(
        "/users/me/profile"
    )

    profile = response_data(
        response
    )["user"]

    assert profile["id"] == user_id

    assert profile["role"] == "customer"

    assert len(
        profile["addresses"]
    ) == addresses["total"]

    profile_map = {
        address["id"]: address
        for address in profile["addresses"]
    }

    address_map = {
        address["id"]: address
        for address in addresses["addresses"]
    }

    assert profile_map == address_map


# ============================================
# TEST DATA CLEANUP
# ============================================


async def cleanup(
    client: httpx.AsyncClient,
) -> None:

    addresses = await get_addresses(
        client
    )

    test_addresses = [
        address
        for address in addresses["addresses"]
        if address.get("landmark") == TEST_MARKER
    ]

    for address in test_addresses:

        response = await client.delete(
            f"{ADDRESS_PATH}/{address['id']}"
        )

        assert response.status_code in {
            200,
            404,
        }, (
            "Temporary address cleanup failed. "
            f"HTTP {response.status_code}"
        )

    remaining = await get_addresses(
        client
    )

    assert not any(
        address.get("landmark") == TEST_MARKER
        for address in remaining["addresses"]
    )


# ============================================
# MAIN VERIFICATION
# ============================================


async def main() -> None:

    print()

    print("=" * 60)

    print("AUTOHEAL AI")

    print(
        "LIVE ADDRESS CONCURRENCY VERIFICATION"
    )

    print("=" * 60)

    print()

    environment = getattr(
        settings.app_env,
        "value",
        settings.app_env,
    )

    assert environment in {
        "development",
        "testing",
    }, (
        "This script is restricted to "
        "development and testing environments."
    )

    async with httpx.AsyncClient(
        timeout=30.0,
        trust_env=False,
        follow_redirects=False,
    ) as auth_client:

        readiness = await auth_client.get(
            BASE_URL + "/ready"
        )

        readiness_data = response_data(
            readiness
        )

        assert (
            readiness_data["checks"]["application"]
            is True
        )

        assert (
            readiness_data["checks"]["database"]
            is True
        )

        passed(
            "BACKEND AND DATABASE READY"
        )

        email = input(
            "Customer email: "
        ).strip()

        password = getpass(
            "Customer password: "
        )

        token, user_id = await login(
            auth_client,
            email,
            password,
        )

        del password

        passed(
            "LIVE SUPABASE LOGIN VERIFIED"
        )

    async with httpx.AsyncClient(
        base_url=BASE_URL + "/",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
            "X-Client-Name": "autoheal-test",
        },
        timeout=httpx.Timeout(
            60.0,
            connect=10.0,
        ),
        limits=httpx.Limits(
            max_connections=20,
            max_keepalive_connections=10,
        ),
        trust_env=False,
        follow_redirects=False,
    ) as client:

        # ====================================
        # VERIFY CUSTOMER SESSION
        # ====================================

        session = response_data(
            await client.get(
                "/auth/session"
            )
        )

        assert session["authenticated"] is True

        assert session["user"]["id"] == user_id

        assert session["user"]["role"] == "customer"

        assert session["user"]["status"] == "active"

        passed(
            "AUTHENTICATED CUSTOMER SESSION VERIFIED"
        )

        # ====================================
        # SAFE DEVELOPMENT PRECONDITION
        # ====================================

        initial = await get_addresses(
            client
        )

        assert initial["total"] == 0, (
            "Use an empty development address book. "
            "Existing customer addresses will not "
            "be deleted by this test."
        )

        verify_address_integrity(
            initial,
            0,
        )

        passed(
            "EMPTY DEVELOPMENT ADDRESS BOOK VERIFIED"
        )

        print(
            "Temporary test marker:",
            TEST_MARKER,
        )

        try:

            # ================================
            # CONCURRENT FIRST ADDRESS CREATION
            # ================================

            responses = await asyncio.gather(
                *[
                    create_address(
                        client,
                        number,
                        is_default=True,
                    )
                    for number in range(4)
                ]
            )

            for response in responses:

                data = response_data(
                    response,
                    201,
                )

                assert (
                    data["address"]["userId"]
                    == user_id
                )

            passed(
                "FOUR CONCURRENT ADDRESS CREATIONS VERIFIED"
            )

            current = await get_addresses(
                client
            )

            verify_address_integrity(
                current,
                4,
            )

            passed(
                "EXACTLY ONE DEFAULT AFTER CONCURRENT CREATION"
            )

            assert all(
                address["userId"] == user_id
                for address in current["addresses"]
            )

            passed(
                "CONCURRENT ADDRESS OWNERSHIP VERIFIED"
            )

            # ================================
            # CONCURRENT PARTIAL UPDATES
            # ================================

            target_id = current[
                "addresses"
            ][0]["id"]

            responses = await asyncio.gather(
                client.patch(
                    f"{ADDRESS_PATH}/{target_id}",
                    json={
                        "addressLine2": (
                            "Concurrent Street"
                        ),
                    },
                ),
                client.patch(
                    f"{ADDRESS_PATH}/{target_id}",
                    json={
                        "city": "Guntur",
                    },
                ),
            )

            for response in responses:

                response_data(response)

            passed(
                "SIMULTANEOUS PARTIAL UPDATES ACCEPTED"
            )

            updated = await get_address(
                client,
                target_id,
            )

            assert (
                updated["addressLine2"]
                == "Concurrent Street"
            )

            assert updated["city"] == "Guntur"

            passed(
                "NO LOST UPDATES DETECTED"
            )

            assert (
                updated["landmark"]
                == TEST_MARKER
            )

            assert (
                updated["phone"]
                == "+919876543210"
            )

            assert updated["userId"] == user_id

            passed(
                "UNRELATED ADDRESS FIELDS PRESERVED"
            )

            # ================================
            # CONCURRENT DEFAULT SWITCHING
            # ================================

            address_ids = [
                address["id"]
                for address in current["addresses"]
            ]

            responses = await asyncio.gather(
                *[
                    set_default(
                        client,
                        address_id,
                    )
                    for address_id in address_ids
                ]
            )

            for response in responses:

                response_data(response)

            passed(
                "FOUR CONCURRENT DEFAULT SWITCHES VERIFIED"
            )

            current = await get_addresses(
                client
            )

            verify_address_integrity(
                current,
                4,
            )

            passed(
                "DEFAULT ADDRESS UNIQUENESS PRESERVED"
            )

            # ================================
            # CONCURRENT CAPACITY ENFORCEMENT
            # ================================

            responses = await asyncio.gather(
                *[
                    create_address(
                        client,
                        number,
                    )
                    for number in range(10, 18)
                ]
            )

            successful = [
                response
                for response in responses
                if response.status_code == 201
            ]

            conflicts = [
                response
                for response in responses
                if response.status_code == 409
            ]

            print(
                "Concurrent capacity statuses:",
                [
                    response.status_code
                    for response in responses
                ],
            )

            assert len(successful) == 6, (
                "Exactly six remaining address "
                "slots should be available."
            )

            assert len(conflicts) == 2, (
                "Exactly two excess requests "
                "should receive HTTP 409."
            )

            passed(
                "SIX CONCURRENT CREATIONS ACCEPTED"
            )

            passed(
                "TWO EXCESS CREATIONS REJECTED WITH HTTP 409"
            )

            for response in conflicts:

                body = response.json()

                assert body.get("success") is False

                error = body.get("error")

                code = body.get("code")

                if isinstance(error, dict):

                    code = error.get(
                        "code",
                        code,
                    )

                if code is None:

                    code = body.get("errorCode")

                assert code == (
                    "ADDRESS_LIMIT_REACHED"
                ), (
                    "Unexpected capacity error code: "
                    f"{code}"
                )

            passed(
                "ADDRESS_LIMIT_REACHED ERROR CODE VERIFIED"
            )

            current = await get_addresses(
                client
            )

            verify_address_integrity(
                current,
                MAX_ADDRESSES,
            )

            passed(
                "MAXIMUM TEN ADDRESS CAPACITY PRESERVED"
            )

            assert all(
                address["userId"] == user_id
                for address in current["addresses"]
            )

            passed(
                "ALL CONCURRENT ADDRESS OWNERS VERIFIED"
            )

            await verify_profile_addresses(
                client,
                user_id,
                current,
            )

            passed(
                "PROFILE SYNCHRONIZED AFTER CONCURRENT WRITES"
            )

            # ================================
            # CONCURRENT DELETION RACE
            # ================================

            nondefault = next(
                address
                for address in current["addresses"]
                if not address["isDefault"]
            )

            target_id = nondefault["id"]

            responses = await asyncio.gather(
                client.delete(
                    f"{ADDRESS_PATH}/{target_id}"
                ),
                client.delete(
                    f"{ADDRESS_PATH}/{target_id}"
                ),
            )

            statuses = sorted(
                response.status_code
                for response in responses
            )

            print(
                "Concurrent deletion statuses:",
                statuses,
            )

            assert statuses == [
                200,
                404,
            ], (
                "Concurrent deletion must produce "
                "one success and one not-found response."
            )

            passed(
                "CONCURRENT DELETION RACE HANDLED CORRECTLY"
            )

            current = await get_addresses(
                client
            )

            verify_address_integrity(
                current,
                9,
            )

            passed(
                "ADDRESS COUNT PRESERVED AFTER DELETION RACE"
            )

            # ================================
            # UPDATE AND DELETE RACE
            # ================================

            target = next(
                address
                for address in current["addresses"]
                if not address["isDefault"]
            )

            target_id = target["id"]

            update_response, delete_response = (
                await asyncio.gather(
                    client.patch(
                        f"{ADDRESS_PATH}/{target_id}",
                        json={
                            "city": "Guntur",
                        },
                    ),
                    client.delete(
                        f"{ADDRESS_PATH}/{target_id}"
                    ),
                )
            )

            assert (
                update_response.status_code
                in {200, 404}
            )

            assert (
                delete_response.status_code
                == 200
            )

            passed(
                "CONCURRENT UPDATE AND DELETE HANDLED"
            )

            current = await get_addresses(
                client
            )

            verify_address_integrity(
                current,
                8,
            )

            assert not any(
                address["id"] == target_id
                for address in current["addresses"]
            )

            passed(
                "DELETED ADDRESS NOT RESURRECTED"
            )

            # ================================
            # DEFAULT DELETION AND SWITCH RACE
            # ================================

            old_default_id = current[
                "defaultAddressId"
            ]

            new_default = next(
                address
                for address in current["addresses"]
                if not address["isDefault"]
            )

            new_default_id = new_default["id"]

            delete_response, switch_response = (
                await asyncio.gather(
                    client.delete(
                        f"{ADDRESS_PATH}/{old_default_id}"
                    ),
                    set_default(
                        client,
                        new_default_id,
                    ),
                )
            )

            response_data(
                delete_response
            )

            response_data(
                switch_response
            )

            passed(
                "CONCURRENT DEFAULT DELETION AND SWITCH VERIFIED"
            )

            current = await get_addresses(
                client
            )

            verify_address_integrity(
                current,
                7,
            )

            assert (
                current["defaultAddressId"]
                == new_default_id
            )

            passed(
                "CORRECT DEFAULT PRESERVED AFTER RACE"
            )

            await verify_profile_addresses(
                client,
                user_id,
                current,
            )

            passed(
                "FINAL CONCURRENT PROFILE SYNCHRONIZATION VERIFIED"
            )

        finally:

            print()

            print(
                "Cleaning temporary test addresses..."
            )

            await cleanup(
                client
            )

            passed(
                "TEMPORARY TEST ADDRESSES REMOVED"
            )

            final_addresses = await get_addresses(
                client
            )

            verify_address_integrity(
                final_addresses,
                0,
            )

            passed(
                "EMPTY ADDRESS BOOK RESTORED"
            )

            await verify_profile_addresses(
                client,
                user_id,
                final_addresses,
            )

            passed(
                "FINAL CUSTOMER PROFILE INTEGRITY VERIFIED"
            )

    print()

    print("=" * 60)

    print(
        f"ALL {passed_checks} CONCURRENCY CHECKS PASSED"
    )

    print(
        "LIVE CONCURRENT ADDRESS API VERIFIED"
    )

    print(
        "ADDRESS CAPACITY ENFORCEMENT VERIFIED"
    )

    print(
        "DEFAULT ADDRESS INTEGRITY VERIFIED"
    )

    print(
        "NO LOST UPDATES DETECTED"
    )

    print(
        "TEMPORARY TEST ADDRESSES REMOVED"
    )

    print("=" * 60)

    print()


# ============================================
# ENTRY POINT
# ============================================


if __name__ == "__main__":

    asyncio.run(main())