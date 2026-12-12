from __future__ import annotations

import getpass
import sys

from pathlib import Path

import httpx


# ============================================
# AUTOHEAL AI
# Live Customer API Verification
# ============================================

PROJECT_ROOT = Path(
    __file__
).resolve().parents[1]

if str(PROJECT_ROOT) not in sys.path:

    sys.path.insert(
        0,
        str(PROJECT_ROOT),
    )


from app.core.config import get_settings


settings = get_settings()

API_BASE_URL = (
    "http://127.0.0.1:8000/api/v1"
)

TEST_CUSTOMER_ID = (
    "63097960-7160-4ef8-9579-f8743e3a44ea"
)


# ============================================
# API RESPONSE VERIFICATION
# ============================================

def require_success(
    response: httpx.Response,
    operation: str,
) -> dict:

    assert response.status_code == 200, (
        f"{operation} failed: "
        f"HTTP {response.status_code}"
    )

    body = response.json()

    assert body.get("success") is True, (
        f"{operation} returned an unsuccessful response."
    )

    assert isinstance(
        body.get("data"),
        dict,
    ), (
        f"{operation} returned invalid data."
    )

    assert body.get("requestId"), (
        f"{operation} returned no request ID."
    )

    return body["data"]


# ============================================
# LIVE API VERIFICATION
# ============================================

def verify_customer_api() -> None:

    original_preferences = None

    restoration_required = False

    test_completed = False

    print()
    print("=" * 60)
    print("AUTOHEAL AI")
    print("LIVE CUSTOMER API VERIFICATION")
    print("=" * 60)
    print()

    with httpx.Client(
        timeout=30,
        trust_env=False,
        follow_redirects=False,
    ) as client:

        # ====================================
        # TEST 1: BACKEND READINESS
        # ====================================

        readiness = require_success(
            client.get(
                f"{API_BASE_URL}/ready"
            ),
            "Backend readiness",
        )

        assert readiness["status"] == "ready"

        assert readiness["checks"]["database"] is True

        print(
            "[PASS 01] BACKEND AND DATABASE READY"
        )

        # ====================================
        # TEST 2: LIVE SUPABASE LOGIN
        # ====================================

        email = input(
            "Customer email: "
        ).strip()

        password = getpass.getpass(
            "Customer password: "
        )

        try:

            login_response = client.post(

                settings.supabase_url.rstrip("/")
                + "/auth/v1/token",

                params={
                    "grant_type": "password"
                },

                headers={
                    "apikey": (
                        settings.supabase_anon_key
                        .get_secret_value()
                    )
                },

                json={
                    "email": email,
                    "password": password,
                },
            )

        finally:

            del password

        assert login_response.status_code == 200, (
            "Supabase login failed: "
            f"HTTP {login_response.status_code}"
        )

        login_data = login_response.json()

        access_token = login_data[
            "access_token"
        ]

        assert (
            login_data["user"]["id"]
            == TEST_CUSTOMER_ID
        ), (
            "Please use the designated "
            "development customer account."
        )

        headers = {
            "Authorization": (
                f"Bearer {access_token}"
            ),

            "X-Client-Name": (
                "autoheal-customer"
            ),
        }

        print(
            "[PASS 02] LIVE SUPABASE LOGIN VERIFIED"
        )

        # ====================================
        # TEST 3: AUTHENTICATED SESSION
        # ====================================

        session = require_success(

            client.get(
                f"{API_BASE_URL}/auth/session",
                headers=headers,
            ),

            "Authenticated session",
        )

        assert session["authenticated"] is True

        assert (
            session["user"]["id"]
            == TEST_CUSTOMER_ID
        )

        assert session["user"]["role"] == "customer"

        assert session["user"]["status"] == "active"

        assert session["user"]["emailVerified"] is True

        assert (
            session["authorization"]["isAdmin"]
            is False
        )

        print(
            "[PASS 03] AUTHENTICATED SESSION VERIFIED"
        )

        try:

            # ================================
            # TEST 4: CURRENT CUSTOMER ACCOUNT
            # ================================

            account = require_success(

                client.get(
                    f"{API_BASE_URL}/users/me",
                    headers=headers,
                ),

                "Current customer account",
            )

            account_user = account["user"]

            assert (
                account_user["id"]
                == TEST_CUSTOMER_ID
            )

            assert account_user["role"] == "customer"

            assert account_user["status"] == "active"

            assert account_user["emailVerified"] is True

            print(
                "[PASS 04] CURRENT CUSTOMER ACCOUNT VERIFIED"
            )

            # ================================
            # TEST 5: CUSTOMER PROFILE
            # ================================

            profile = require_success(

                client.get(
                    f"{API_BASE_URL}/users/me/profile",
                    headers=headers,
                ),

                "Customer profile",
            )

            original_profile = profile["user"]

            assert (
                original_profile["id"]
                == TEST_CUSTOMER_ID
            )

            assert isinstance(
                original_profile["addresses"],
                list,
            )

            assert (
                original_profile["preferences"]["currency"]
                == "INR"
            )

            print(
                "[PASS 05] CUSTOMER PROFILE VERIFIED"
            )

            # ================================
            # TEST 6: CUSTOMER PREFERENCES
            # ================================

            preferences = require_success(

                client.get(
                    f"{API_BASE_URL}/users/me/preferences",
                    headers=headers,
                ),

                "Customer preferences",
            )

            original_preferences = dict(
                preferences["preferences"]
            )

            assert len(original_preferences) == 7

            assert (
                original_preferences["currency"]
                == "INR"
            )

            print(
                "[PASS 06] CUSTOMER PREFERENCES VERIFIED"
            )

            # ================================
            # TEST 7: PROFILE UPDATE ENDPOINT
            # ================================
            #
            # Submit the existing full name.
            # This exercises the live write path
            # without intentionally changing
            # the customer's profile values.
            # ================================

            profile_update = require_success(

                client.patch(

                    f"{API_BASE_URL}/users/me/profile",

                    headers=headers,

                    json={
                        "fullName": (
                            original_profile["fullName"]
                        )
                    },
                ),

                "Customer profile update",
            )

            assert profile_update["success"] is True

            updated_user = profile_update["user"]

            assert (
                updated_user["id"]
                == TEST_CUSTOMER_ID
            )

            assert (
                updated_user["fullName"]
                == original_profile["fullName"]
            )

            assert updated_user["role"] == "customer"

            assert updated_user["status"] == "active"

            print(
                "[PASS 07] PROFILE UPDATE ENDPOINT VERIFIED"
            )

            # ================================
            # TEST 8: LIVE PREFERENCE UPDATE
            # ================================

            target_value = not (
                original_preferences["orderUpdates"]
            )

            restoration_required = True

            preference_update = require_success(

                client.patch(

                    f"{API_BASE_URL}/users/me/preferences",

                    headers=headers,

                    json={
                        "orderUpdates": target_value
                    },
                ),

                "Customer preference update",
            )

            assert preference_update["success"] is True

            assert (
                preference_update["preferences"]["orderUpdates"]
                == target_value
            )

            print(
                "[PASS 08] LIVE PREFERENCE UPDATE VERIFIED"
            )

            # ================================
            # TEST 9: DATABASE PERSISTENCE
            # ================================

            persisted = require_success(

                client.get(

                    f"{API_BASE_URL}/users/me/preferences",

                    headers=headers,
                ),

                "Preference persistence",
            )["preferences"]

            assert (
                persisted["orderUpdates"]
                == target_value
            )

            for field, value in (
                original_preferences.items()
            ):

                if field == "orderUpdates":

                    continue

                assert persisted[field] == value, (
                    f"Unexpected change to {field}"
                )

            print(
                "[PASS 09] PERSISTENCE AND FIELD INTEGRITY VERIFIED"
            )

            # ================================
            # TEST 10: INVALID TOKEN REJECTION
            # ================================

            invalid_token = client.get(

                f"{API_BASE_URL}/users/me",

                headers={
                    "Authorization": (
                        "Bearer invalid.token.value"
                    )
                },
            )

            assert invalid_token.status_code == 401

            print(
                "[PASS 10] INVALID TOKEN REJECTED"
            )

            # ================================
            # TEST 11: UNAUTHENTICATED WRITES
            # ================================

            for path, payload in (

                (
                    "/users/me/profile",
                    {
                        "fullName": (
                            original_profile["fullName"]
                        )
                    },
                ),

                (
                    "/users/me/preferences",
                    {
                        "orderUpdates": target_value
                    },
                ),
            ):

                response = client.patch(

                    f"{API_BASE_URL}{path}",

                    json=payload,
                )

                assert response.status_code == 401

            print(
                "[PASS 11] UNAUTHENTICATED WRITES REJECTED"
            )

            # ================================
            # TEST 12: PROTECTED FIELD REJECTION
            # ================================
            #
            # Use the existing role and status
            # to avoid unintended privilege changes
            # even if validation is defective.
            # ================================

            for payload in (

                {"role": "customer"},

                {"status": "active"},

                {"id": TEST_CUSTOMER_ID},
            ):

                response = client.patch(

                    f"{API_BASE_URL}/users/me/profile",

                    headers=headers,

                    json=payload,
                )

                assert response.status_code == 422, (
                    "Protected profile field was "
                    "not rejected as expected."
                )

            print(
                "[PASS 12] PROTECTED PROFILE FIELDS REJECTED"
            )

            # ================================
            # TEST 13: INVALID PROFILE PAYLOADS
            # ================================

            for payload in (

                {},

                {"fullName": None},

                {"fullName": "A"},
            ):

                response = client.patch(

                    f"{API_BASE_URL}/users/me/profile",

                    headers=headers,

                    json=payload,
                )

                assert response.status_code == 422

            print(
                "[PASS 13] INVALID PROFILE PAYLOADS REJECTED"
            )

            # ================================
            # TEST 14: INVALID PREFERENCES
            # ================================

            for payload in (

                {},

                {"orderUpdates": None},

                {"orderUpdates": "true"},

                {"currency": "USD"},

                {"unknownPreference": True},
            ):

                response = client.patch(

                    f"{API_BASE_URL}/users/me/preferences",

                    headers=headers,

                    json=payload,
                )

                assert response.status_code == 422

            print(
                "[PASS 14] INVALID PREFERENCES REJECTED"
            )

            # ================================
            # TEST 15: FINAL PROFILE INTEGRITY
            # ================================

            final_profile = require_success(

                client.get(

                    f"{API_BASE_URL}/users/me/profile",

                    headers=headers,
                ),

                "Final profile integrity",
            )["user"]

            for field in (

                "id",
                "email",
                "fullName",
                "phone",
                "avatarUrl",
                "role",
                "status",
                "emailVerified",
                "phoneVerified",
            ):

                assert (
                    final_profile[field]
                    == original_profile[field]
                ), (
                    f"Unexpected profile change: {field}"
                )

            print(
                "[PASS 15] CUSTOMER PROFILE INTEGRITY VERIFIED"
            )

            test_completed = True

        finally:

            # ================================
            # RESTORE ORIGINAL PREFERENCES
            # ================================

            if (
                restoration_required
                and original_preferences is not None
            ):

                print()
                print(
                    "Restoring original customer preferences..."
                )

                require_success(

                    client.patch(

                        f"{API_BASE_URL}/users/me/preferences",

                        headers=headers,

                        json={
                            "orderUpdates": (
                                original_preferences[
                                    "orderUpdates"
                                ]
                            )
                        },
                    ),

                    "Preference restoration",
                )

                restored = require_success(

                    client.get(

                        f"{API_BASE_URL}/users/me/preferences",

                        headers=headers,
                    ),

                    "Restored preferences",
                )["preferences"]

                assert (
                    restored == original_preferences
                ), (
                    "Original preferences could not "
                    "be fully verified."
                )

                print(
                    "[PASS 16] ORIGINAL PREFERENCES RESTORED"
                )

    if test_completed:

        print()
        print("=" * 60)
        print("ALL 16 CUSTOMER API CHECKS PASSED")
        print("LIVE AUTHENTICATED CUSTOMER API VERIFIED")
        print("PROFILE AND PREFERENCES API OPERATIONAL")
        print("ORIGINAL CUSTOMER PREFERENCES RESTORED")
        print("=" * 60)
        print()


# ============================================
# SCRIPT ENTRY POINT
# ============================================

if __name__ == "__main__":

    verify_customer_api()