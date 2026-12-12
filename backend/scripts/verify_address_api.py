"""
AutoHeal AI
Live Customer Address API Verification

Tests authenticated address operations against
the running FastAPI backend and Supabase.

Only temporary test addresses are created.
Existing saved addresses are never deleted.
"""

from __future__ import annotations

from getpass import getpass
from uuid import uuid4

import httpx

from app.core.config import get_settings


# ============================================
# CONFIGURATION
# ============================================


BASE_URL = "http://127.0.0.1:8000/api/v1"

TEST_CUSTOMER_ID = (
    "63097960-7160-4ef8-9579-f8743e3a44ea"
)

ADDRESS_PATH = "/users/me/addresses"

TEST_MARKER = f"AH API Test {uuid4().hex[:12]}"

passed = 0


# ============================================
# VERIFICATION UTILITIES
# ============================================


def check(condition: bool, message: str) -> None:

    global passed

    if not condition:
        raise AssertionError(message)

    passed += 1

    print(f"[PASS {passed:02d}] {message}")


def require_status(
    response: httpx.Response,
    expected: int,
) -> None:

    if response.status_code != expected:

        try:
            body = response.json()
            code = body.get("code", "UNKNOWN")
        except ValueError:
            code = "NON_JSON_RESPONSE"

        raise AssertionError(
            f"{response.request.method} "
            f"{response.request.url.path}: "
            f"expected HTTP {expected}, "
            f"received HTTP {response.status_code}, "
            f"code={code}"
        )


def response_data(
    response: httpx.Response,
    expected: int = 200,
) -> dict:

    require_status(response, expected)

    body = response.json()

    assert body["success"] is True

    data = body["data"]

    assert isinstance(data, dict)

    return data


# ============================================
# TEST ADDRESS PAYLOAD
# ============================================


def build_address(
    number: int,
    is_default: bool = False,
) -> dict:

    return {
        "fullName": "AutoHeal Test Customer",
        "phone": "9876543210",
        "email": "test@example.com",
        "addressLine1": (
            f"{number} Test Building"
        ),
        "addressLine2": "Test Floor",
        "landmark": TEST_MARKER,
        "city": "Vijayawada",
        "state": "Andhra Pradesh",
        "postalCode": "520001",
        "country": "India",
        "type": "home",
        "isDefault": is_default,
    }


# ============================================
# SUPABASE AUTHENTICATION
# ============================================


def login() -> str:

    settings = get_settings()

    email = input(
        "Customer email: "
    ).strip()

    password = getpass(
        "Customer password: "
    )

    with httpx.Client(
        timeout=30,
        trust_env=False,
        follow_redirects=False,
    ) as client:

        response = client.post(
            (
                settings.supabase_url.rstrip("/")
                + "/auth/v1/token"
            ),
            params={
                "grant_type": "password",
            },
            headers={
                "apikey": (
                    settings.supabase_anon_key
                    .get_secret_value()
                ),
            },
            json={
                "email": email,
                "password": password,
            },
        )

    del password

    require_status(response, 200)

    body = response.json()

    assert body["user"]["id"] == TEST_CUSTOMER_ID, (
        "Use the designated development test account."
    )

    token = body.get("access_token")

    check(
        isinstance(token, str) and bool(token),
        "LIVE SUPABASE LOGIN VERIFIED",
    )

    return token


# ============================================
# ADDRESS BOOK HELPERS
# ============================================


def get_addresses(
    client: httpx.Client,
) -> dict:

    data = response_data(
        client.get(ADDRESS_PATH)
    )

    addresses = data["addresses"]

    assert isinstance(addresses, list)

    assert data["total"] == len(addresses)

    assert len(addresses) <= 10

    ids = [
        address["id"]
        for address in addresses
    ]

    assert len(ids) == len(set(ids))

    assert all(
        address["userId"] == TEST_CUSTOMER_ID
        for address in addresses
    )

    defaults = [
        address
        for address in addresses
        if address["isDefault"]
    ]

    if addresses:

        assert len(defaults) == 1

        assert (
            defaults[0]["id"]
            == data["defaultAddressId"]
        )

    else:

        assert defaults == []

        assert data["defaultAddressId"] is None

    return data


def get_address(
    client: httpx.Client,
    address_id: str,
) -> dict:

    return response_data(
        client.get(
            f"{ADDRESS_PATH}/{address_id}"
        )
    )["address"]


def create_address(
    client: httpx.Client,
    payload: dict,
) -> dict:

    data = response_data(
        client.post(
            ADDRESS_PATH,
            json=payload,
        ),
        expected=201,
    )

    assert data["success"] is True

    address = data["address"]

    assert address["userId"] == TEST_CUSTOMER_ID

    assert address["landmark"] == TEST_MARKER

    return address


def verify_profile_addresses(
    client: httpx.Client,
) -> None:

    book = get_addresses(client)

    expected = {
        address["id"]: address
        for address in book["addresses"]
    }

    for path in (
        "/users/me",
        "/users/me/profile",
    ):

        profile = response_data(
            client.get(path)
        )["user"]

        assert profile["id"] == TEST_CUSTOMER_ID

        actual = {
            address["id"]: address
            for address in profile["addresses"]
        }

        assert actual == expected


# ============================================
# CLEANUP
# ============================================


def cleanup(
    client: httpx.Client,
) -> None:

    print()
    print("Cleaning temporary test addresses...")

    book = get_addresses(client)

    for address in book["addresses"]:

        if address.get("landmark") != TEST_MARKER:
            continue

        response = client.delete(
            f"{ADDRESS_PATH}/{address['id']}"
        )

        require_status(response, 200)

    final_book = get_addresses(client)

    assert not any(
        address.get("landmark") == TEST_MARKER
        for address in final_book["addresses"]
    )

    check(
        final_book["total"] == 0,
        "TEMPORARY ADDRESSES CLEANED UP",
    )

    verify_profile_addresses(client)

    check(
        True,
        "FINAL PROFILE ADDRESS STATE VERIFIED",
    )


# ============================================
# LIVE API VERIFICATION
# ============================================


def run_tests(
    client: httpx.Client,
) -> None:

    # ----------------------------------------
    # AUTHENTICATED SESSION
    # ----------------------------------------

    session = response_data(
        client.get("/auth/session")
    )

    check(
        session["authenticated"] is True
        and session["user"]["id"]
        == TEST_CUSTOMER_ID
        and session["user"]["role"] == "customer",
        "AUTHENTICATED CUSTOMER SESSION VERIFIED",
    )

    # ----------------------------------------
    # INITIAL ADDRESS BOOK
    # ----------------------------------------

    initial = get_addresses(client)

    check(
        initial["total"] == 0,
        "EMPTY DEVELOPMENT ADDRESS BOOK VERIFIED",
    )

    try:

        # ------------------------------------
        # ADDRESS FORMAT VALIDATION
        # ------------------------------------

        validation = response_data(
            client.post(
                "/addresses/validate",
                json=build_address(101),
            )
        )

        check(
            validation["valid"] is True,
            "ADDRESS FORMAT VALIDATION VERIFIED",
        )

        check(
            validation["normalizedAddress"]["phone"]
            == "+919876543210",
            "INDIAN PHONE NORMALIZATION VERIFIED",
        )

        check(
            get_addresses(client)["total"] == 0,
            "VALIDATION DOES NOT CREATE AN ADDRESS",
        )

        # ------------------------------------
        # CREATE FIRST ADDRESS
        # ------------------------------------

        first = create_address(
            client,
            build_address(101),
        )

        first_id = first["id"]

        check(
            first["isDefault"] is True,
            "FIRST ADDRESS AUTOMATICALLY DEFAULT",
        )

        check(
            first["phone"] == "+919876543210",
            "NORMALIZED PHONE PERSISTED",
        )

        # ------------------------------------
        # CREATE SECOND ADDRESS
        # ------------------------------------

        second_payload = build_address(202)

        second_payload["type"] = "work"

        second = create_address(
            client,
            second_payload,
        )

        second_id = second["id"]

        check(
            first_id != second_id
            and second["isDefault"] is False,
            "SECOND ADDRESS CREATED SUCCESSFULLY",
        )

        book = get_addresses(client)

        check(
            book["total"] == 2
            and book["defaultAddressId"] == first_id,
            "ADDRESS LIST AND DEFAULT INTEGRITY VERIFIED",
        )

        # ------------------------------------
        # ADDRESS DETAILS
        # ------------------------------------

        detail = get_address(
            client,
            first_id,
        )

        check(
            detail == first,
            "ADDRESS DETAILS VERIFIED",
        )

        # ------------------------------------
        # PARTIAL ADDRESS UPDATE
        # ------------------------------------

        updated = response_data(
            client.patch(
                f"{ADDRESS_PATH}/{second_id}",
                json={
                    "city": "Hyderabad",
                    "state": "Telangana",
                    "postalCode": "500001",
                },
            )
        )["address"]

        check(
            updated["city"] == "Hyderabad"
            and updated["state"] == "Telangana"
            and updated["postalCode"] == "500001",
            "PARTIAL ADDRESS UPDATE VERIFIED",
        )

        check(
            updated["fullName"] == second["fullName"]
            and updated["phone"] == second["phone"]
            and updated["addressLine1"]
            == second["addressLine1"]
            and updated["landmark"] == TEST_MARKER,
            "UNRELATED ADDRESS FIELDS PRESERVED",
        )

        # ------------------------------------
        # CLEAR OPTIONAL FIELDS
        # ------------------------------------

        cleared = response_data(
            client.patch(
                f"{ADDRESS_PATH}/{second_id}",
                json={
                    "email": None,
                    "addressLine2": None,
                },
            )
        )["address"]

        check(
            cleared["email"] is None
            and cleared["addressLine2"] is None,
            "OPTIONAL ADDRESS FIELDS CLEARED",
        )

        persisted = get_address(
            client,
            second_id,
        )

        check(
            persisted == cleared,
            "ADDRESS UPDATE PERSISTENCE VERIFIED",
        )

        # ------------------------------------
        # CHANGE DEFAULT ADDRESS
        # ------------------------------------

        default_result = response_data(
            client.patch(
                f"{ADDRESS_PATH}/{second_id}/default"
            )
        )["address"]

        check(
            default_result["id"] == second_id
            and default_result["isDefault"] is True,
            "DEFAULT ADDRESS SWITCH VERIFIED",
        )

        book = get_addresses(client)

        check(
            book["defaultAddressId"] == second_id
            and sum(
                address["isDefault"]
                for address in book["addresses"]
            ) == 1,
            "EXACTLY ONE DEFAULT ADDRESS VERIFIED",
        )

        # ------------------------------------
        # REPEAT DEFAULT OPERATION
        # ------------------------------------

        repeated = response_data(
            client.patch(
                f"{ADDRESS_PATH}/{second_id}/default"
            )
        )["address"]

        check(
            repeated == default_result,
            "REPEATED DEFAULT OPERATION VERIFIED",
        )

        # ------------------------------------
        # PROFILE SYNCHRONIZATION
        # ------------------------------------

        verify_profile_addresses(client)

        check(
            True,
            "LIVE PROFILE ADDRESS SYNCHRONIZATION VERIFIED",
        )

        # ------------------------------------
        # PROTECTED FIELD REJECTION
        # ------------------------------------

        protected_fields = [
            {"id": str(uuid4())},
            {"userId": str(uuid4())},
            {"user_id": str(uuid4())},
            {"created_at": "2026-01-01"},
        ]

        for payload in protected_fields:

            response = client.patch(
                f"{ADDRESS_PATH}/{second_id}",
                json=payload,
            )

            require_status(response, 422)

        check(
            True,
            "PROTECTED ADDRESS FIELDS REJECTED",
        )

        # ------------------------------------
        # INVALID ADDRESS PAYLOADS
        # ------------------------------------

        invalid_payloads = [
            {},
            {"fullName": None},
            {"fullName": "A" * 81},
            {"phone": "12345"},
            {"postalCode": "123"},
            {"state": "Invalid State"},
            {"country": "USA"},
            {"addressLine1": "A" * 151},
            {"landmark": "A" * 101},
            {"isDefault": "true"},
        ]

        for payload in invalid_payloads:

            response = client.patch(
                f"{ADDRESS_PATH}/{second_id}",
                json=payload,
            )

            require_status(response, 422)

        check(
            True,
            "ALL TEN INVALID ADDRESS PAYLOADS REJECTED",
        )

        check(
            get_address(client, second_id)
            == default_result,
            "REJECTED UPDATES DID NOT MODIFY ADDRESS",
        )

        # ------------------------------------
        # MISSING ADDRESS PROTECTION
        # ------------------------------------

        missing_id = str(uuid4())

        missing_path = (
            f"{ADDRESS_PATH}/{missing_id}"
        )

        require_status(
            client.get(missing_path),
            404,
        )

        require_status(
            client.patch(
                missing_path,
                json={"city": "Hyderabad"},
            ),
            404,
        )

        require_status(
            client.delete(missing_path),
            404,
        )

        require_status(
            client.patch(
                f"{missing_path}/default"
            ),
            404,
        )

        check(
            True,
            "ALL MISSING ADDRESS OPERATIONS REJECTED",
        )

        # ------------------------------------
        # INVALID ADDRESS ID
        # ------------------------------------

        require_status(
            client.get(
                f"{ADDRESS_PATH}/invalid-id"
            ),
            422,
        )

        require_status(
            client.get(
                f"{ADDRESS_PATH}/"
                "00000000-0000-0000-0000-000000000000"
            ),
            422,
        )

        check(
            True,
            "INVALID ADDRESS IDENTITIES REJECTED",
        )

        # ------------------------------------
        # UNAUTHENTICATED ACCESS
        # ------------------------------------

        with httpx.Client(
            base_url=BASE_URL,
            timeout=30,
            trust_env=False,
        ) as anonymous:

            requests = [
                ("GET", ADDRESS_PATH, None),
                (
                    "POST",
                    ADDRESS_PATH,
                    build_address(303),
                ),
                (
                    "GET",
                    f"{ADDRESS_PATH}/{first_id}",
                    None,
                ),
                (
                    "PATCH",
                    f"{ADDRESS_PATH}/{first_id}",
                    {"city": "Hyderabad"},
                ),
                (
                    "DELETE",
                    f"{ADDRESS_PATH}/{first_id}",
                    None,
                ),
                (
                    "PATCH",
                    f"{ADDRESS_PATH}/{first_id}/default",
                    None,
                ),
                (
                    "POST",
                    "/addresses/validate",
                    build_address(303),
                ),
            ]

            for method, path, payload in requests:

                response = anonymous.request(
                    method,
                    path,
                    json=payload,
                )

                require_status(response, 401)

        check(
            True,
            "ALL SEVEN UNAUTHENTICATED OPERATIONS BLOCKED",
        )

        # ------------------------------------
        # INVALID ACCESS TOKEN
        # ------------------------------------

        require_status(
            client.get(
                ADDRESS_PATH,
                headers={
                    "Authorization": "Bearer invalid-token"
                },
            ),
            401,
        )

        check(
            True,
            "INVALID ACCESS TOKEN REJECTED",
        )

        # ------------------------------------
        # MAXIMUM ADDRESS CAPACITY
        # ------------------------------------

        for number in range(301, 309):

            create_address(
                client,
                build_address(number),
            )

        book = get_addresses(client)

        check(
            book["total"] == 10,
            "MAXIMUM TEN SAVED ADDRESSES VERIFIED",
        )

        overflow = client.post(
            ADDRESS_PATH,
            json=build_address(999),
        )

        require_status(
            overflow,
            409,
        )

        check(
            overflow.json()["code"]
            == "ADDRESS_LIMIT_REACHED",
            "ELEVENTH ADDRESS CORRECTLY REJECTED",
        )

        check(
            get_addresses(client)["total"] == 10,
            "ADDRESS CAPACITY INTEGRITY PRESERVED",
        )

        # ------------------------------------
        # REMOVE EXTRA TEST ADDRESSES
        # ------------------------------------

        book = get_addresses(client)

        for address in book["addresses"]:

            if address["id"] in {
                first_id,
                second_id,
            }:
                continue

            assert (
                address["landmark"]
                == TEST_MARKER
            )

            require_status(
                client.delete(
                    f"{ADDRESS_PATH}/{address['id']}"
                ),
                200,
            )

        check(
            get_addresses(client)["total"] == 2,
            "NONDEFAULT ADDRESS DELETION VERIFIED",
        )

        # ------------------------------------
        # DELETE DEFAULT ADDRESS
        # ------------------------------------

        deleted = response_data(
            client.delete(
                f"{ADDRESS_PATH}/{second_id}"
            )
        )

        check(
            deleted["success"] is True
            and deleted["deletedAddressId"] == second_id
            and deleted["remainingAddressCount"] == 1
            and deleted["defaultAddressId"] == first_id,
            "DEFAULT ADDRESS DELETION AND REASSIGNMENT VERIFIED",
        )

        check(
            get_address(client, first_id)["isDefault"]
            is True,
            "REMAINING ADDRESS AUTOMATICALLY PROMOTED",
        )

        require_status(
            client.get(
                f"{ADDRESS_PATH}/{second_id}"
            ),
            404,
        )

        check(
            True,
            "DELETED ADDRESS NO LONGER ACCESSIBLE",
        )

        verify_profile_addresses(client)

        check(
            True,
            "PROFILE SYNCHRONIZED AFTER ADDRESS DELETION",
        )

        # ------------------------------------
        # DELETE LAST ADDRESS
        # ------------------------------------

        last_deleted = response_data(
            client.delete(
                f"{ADDRESS_PATH}/{first_id}"
            )
        )

        check(
            last_deleted["deletedAddressId"] == first_id
            and last_deleted["remainingAddressCount"] == 0
            and last_deleted["defaultAddressId"] is None,
            "LAST ADDRESS DELETION VERIFIED",
        )

        final_book = get_addresses(client)

        check(
            final_book["addresses"] == []
            and final_book["total"] == 0
            and final_book["defaultAddressId"] is None,
            "EMPTY ADDRESS BOOK INTEGRITY VERIFIED",
        )

    finally:

        cleanup(client)


# ============================================
# MAIN ENTRY POINT
# ============================================


def main() -> None:

    print()
    print("=" * 60)
    print("AUTOHEAL AI")
    print("LIVE CUSTOMER ADDRESS API VERIFICATION")
    print("=" * 60)
    print()

    with httpx.Client(
        base_url=BASE_URL,
        timeout=30,
        trust_env=False,
        follow_redirects=False,
    ) as client:

        readiness = response_data(
            client.get("/ready")
        )

        check(
            readiness["checks"]["application"] is True
            and readiness["checks"]["database"] is True,
            "BACKEND AND DATABASE READY",
        )

    token = login()

    with httpx.Client(
        base_url=BASE_URL,
        timeout=30,
        trust_env=False,
        follow_redirects=False,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
            "X-Client-Name": "autoheal-address-verifier",
        },
    ) as client:

        run_tests(client)

    print()
    print("=" * 60)
    print(f"ALL {passed} ADDRESS API CHECKS PASSED")
    print("LIVE AUTHENTICATED ADDRESS API VERIFIED")
    print("ADDRESS CRUD OPERATIONS VERIFIED")
    print("PROFILE SYNCHRONIZATION VERIFIED")
    print("TEMPORARY TEST ADDRESSES REMOVED")
    print("=" * 60)
    print()


if __name__ == "__main__":

    main()