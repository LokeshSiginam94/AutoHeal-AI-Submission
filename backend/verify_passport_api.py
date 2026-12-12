
from getpass import getpass
from uuid import uuid4

import httpx

from app.core.config import get_settings


# ============================================================
# AUTOHEAL AI 3.0
# LIVE PASSPORT API VERIFICATION
# ============================================================


BASE_URL = "http://127.0.0.1:8000/api/v1"

PASSPORT_ID = "e513edbf-73a2-4ecc-9203-932c695f9911"

RECOVERY_ID = "d42e1030-1c6f-4fdf-8cf5-f8dbcafd80b8"

ORDER_ID = "786aa038-ff07-4dd7-972d-c8a1277a7755"

USER_ID = "63097960-7160-4ef8-9579-f8743e3a44ea"

CUSTOMER_EMAIL = "lwork0409@gmail.com"


def authenticate(client, email, password):

    settings = get_settings()

    response = client.post(
        str(settings.supabase_url).rstrip("/")
        + "/auth/v1/token",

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

    if response.status_code != 200:

        raise RuntimeError(
            f"Authentication failed: HTTP "
            f"{response.status_code}"
        )

    payload = response.json()

    token = payload.get("access_token")
    user_id = payload.get("user", {}).get("id")

    assert token, "Access token missing"
    assert user_id, "Authenticated user ID missing"

    return token, user_id


def get_success(response):

    assert response.status_code == 200, (
        f"Expected HTTP 200, received "
        f"{response.status_code}: "
        f"{response.text[:300]}"
    )

    payload = response.json()

    assert payload.get("success") is True
    assert "data" in payload

    assert "no-store" in response.headers.get(
        "cache-control",
        "",
    ).lower(), "Private response caching is enabled"

    return payload["data"]


def validate_customer_passport(data):

    assert data["id"] == PASSPORT_ID
    assert data["recoveryId"] == RECOVERY_ID
    assert data["orderId"] == ORDER_ID

    assert data["status"] == "verified"

    assert data["isSimulated"] is True
    assert data["realMoneyMoved"] is False

    financial = data["financialIntegrity"]

    assert financial["paymentCount"] == 1
    assert financial["captureCount"] == 1
    assert financial["orderCount"] == 1

    assert financial["recoveredAmountMinor"] == 499900

    assert financial["originalPaymentPreserved"] is True
    assert financial["additionalPaymentCreated"] is False

    assert data["integrity"]["integrityVerified"] is True

    assert (
        data["verification"]["guardianApproved"]
        is True
    )

    assert (
        data["verification"]["independentVerificationPassed"]
        is True
    )

    forbidden = {
        "userId",
        "paymentId",
        "rootCause",
        "diagnosis",
        "recoveryPlan",
        "simulation",
        "guardian",
        "execution",
        "evidenceReferences",
        "incidentVersion",
    }

    assert not forbidden.intersection(data), (
        "Internal recovery evidence exposed"
    )


def main():

    print("=" * 60)
    print("AUTOHEAL AI - LIVE PASSPORT API TEST")
    print("=" * 60)

    passed = 0

    with httpx.Client(
        timeout=60,
        trust_env=False,
        follow_redirects=False,
    ) as client:

        # ====================================================
        # SERVER CONNECTIVITY
        # ====================================================

        health = client.get(
            BASE_URL + "/health"
        )

        assert health.status_code == 200, (
            "Backend server is unavailable"
        )

        print("\nBackend connectivity: PASS")

        # ====================================================
        # AUTHENTICATION
        # ====================================================

        password = getpass(
            "\nEnter demo customer password: "
        )

        token, user_id = authenticate(
            client,
            CUSTOMER_EMAIL,
            password,
        )

        del password

        assert user_id == USER_ID, (
            "Authenticated account does not match demo owner"
        )

        headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
        }

        print("Customer authentication: PASS")

        # ====================================================
        # TEST 1: CUSTOMER PASSPORT LIST
        # ====================================================

        print("\nTEST 1: Customer Passport list")

        response = client.get(
            BASE_URL + "/recovery/passports",
            headers=headers,
            params={"page": 1, "limit": 100},
        )

        data = get_success(response)

        assert data["total"] >= 1

        assert any(
            item["id"] == PASSPORT_ID
            for item in data["passports"]
        )

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 2: PASSPORT DETAILS
        # ====================================================

        print("\nTEST 2: Passport details")

        response = client.get(
            BASE_URL
            + f"/recovery/passports/{PASSPORT_ID}",
            headers=headers,
        )

        data = get_success(response)

        validate_customer_passport(data)

        original_hash = data["integrity"]["contentHash"]

        print("Passport:", data["passportNumber"])
        print("Status:", data["status"])

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 3: RECOVERY INCIDENT LOOKUP
        # ====================================================

        print("\nTEST 3: Passport by recovery incident")

        response = client.get(
            BASE_URL
            + f"/recovery/incidents/{RECOVERY_ID}/passport",
            headers=headers,
        )

        data = get_success(response)

        validate_customer_passport(data)

        assert (
            data["integrity"]["contentHash"]
            == original_hash
        )

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 4: ORDER LOOKUP
        # ====================================================

        print("\nTEST 4: Passport by order")

        response = client.get(
            BASE_URL
            + f"/orders/{ORDER_ID}/recovery-passport",
            headers=headers,
        )

        data = get_success(response)

        validate_customer_passport(data)

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 5: INTEGRITY ENDPOINT
        # ====================================================

        print("\nTEST 5: Passport integrity endpoint")

        response = client.get(
            BASE_URL
            + f"/recovery/passports/{PASSPORT_ID}/verify",
            headers=headers,
        )

        data = get_success(response)

        assert data["passportId"] == PASSPORT_ID
        assert data["integrityVerified"] is True
        assert data["algorithm"] == "SHA-256"
        assert data["contentHash"] == original_hash

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 6: UNAUTHENTICATED ACCESS
        # ====================================================

        print("\nTEST 6: Unauthenticated access protection")

        customer_paths = [
            "/recovery/passports",
            f"/recovery/passports/{PASSPORT_ID}",
            f"/recovery/incidents/{RECOVERY_ID}/passport",
            f"/orders/{ORDER_ID}/recovery-passport",
            f"/recovery/passports/{PASSPORT_ID}/verify",
        ]

        for path in customer_paths:

            response = client.get(
                BASE_URL + path
            )

            assert response.status_code in (401, 403), (
                f"Unauthenticated access not blocked: "
                f"{path}: {response.status_code}"
            )

        print("All five customer routes protected")

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 7: INVALID TOKEN
        # ====================================================

        print("\nTEST 7: Invalid token protection")

        response = client.get(
            BASE_URL + "/recovery/passports",

            headers={
                "Authorization": "Bearer invalid-test-token",
            },
        )

        assert response.status_code in (401, 403)

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 8: ADMIN ROLE PROTECTION
        # ====================================================

        print("\nTEST 8: Admin role protection")

        admin_paths = [
            "/admin/recovery/passports",
            f"/admin/recovery/passports/{PASSPORT_ID}",
            f"/admin/recovery/incidents/{RECOVERY_ID}/passport",
        ]

        for path in admin_paths:

            response = client.get(
                BASE_URL + path,
                headers=headers,
            )

            assert response.status_code == 403, (
                f"Expected HTTP 403 for {path}, "
                f"received {response.status_code}"
            )

        print("Customer blocked from all three admin routes")

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 9: MISSING PASSPORT
        # ====================================================

        print("\nTEST 9: Missing Passport handling")

        response = client.get(
            BASE_URL
            + f"/recovery/passports/{uuid4()}",
            headers=headers,
        )

        assert response.status_code == 404

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 10: INVALID UUID
        # ====================================================

        print("\nTEST 10: Invalid identifier validation")

        response = client.get(
            BASE_URL
            + "/recovery/passports/invalid-uuid",
            headers=headers,
        )

        assert response.status_code == 422

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 11: INVALID PAGINATION
        # ====================================================

        print("\nTEST 11: Pagination validation")

        invalid_parameters = [
            {"page": 0, "limit": 20},
            {"page": 1, "limit": 101},
            {"page": 1, "limit": 0},
        ]

        for params in invalid_parameters:

            response = client.get(
                BASE_URL + "/recovery/passports",
                headers=headers,
                params=params,
            )

            assert response.status_code == 422

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # TEST 12: READ-ONLY API PROTECTION
        # ====================================================

        print("\nTEST 12: Read-only Passport protection")

        for method in ("POST", "PUT", "PATCH", "DELETE"):

            response = client.request(
                method,
                BASE_URL
                + f"/recovery/passports/{PASSPORT_ID}",
                headers=headers,
            )

            assert response.status_code == 405, (
                f"Unexpected write method response: "
                f"{method}: {response.status_code}"
            )

        passed += 1
        print("RESULT: PASS")

        # ====================================================
        # OPTIONAL AUTHORIZED ADMIN TESTS
        # ====================================================

        print("\nOPTIONAL: Authorized admin retrieval")

        admin_email = input(
            "Enter admin email, or press Enter to skip: "
        ).strip()

        admin_passed = 0

        if admin_email:

            admin_password = getpass(
                "Enter admin password: "
            )

            admin_token, _ = authenticate(
                client,
                admin_email,
                admin_password,
            )

            del admin_password

            admin_headers = {
                "Authorization": f"Bearer {admin_token}",
                "Accept": "application/json",
            }

            for index, path in enumerate(
                admin_paths
            ):

                response = client.get(
                    BASE_URL + path,
                    headers=admin_headers,
                )

                data = get_success(response)

                if index == 0:

                    assert any(
                        item["id"] == PASSPORT_ID
                        for item in data["passports"]
                    )

                else:

                    assert data["id"] == PASSPORT_ID
                    assert data["userId"] == USER_ID
                    assert data["rootCause"]
                    assert data["guardian"]["approved"] is True
                    assert data["verification"]["passed"] is True
                    assert len(data["evidenceReferences"]) >= 2

                admin_passed += 1

                print(
                    f"Admin endpoint {index + 1}: PASS"
                )

        else:

            print("Authorized admin tests: SKIPPED")

        # ====================================================
        # FINAL RESULTS
        # ====================================================

        print("\n" + "=" * 60)
        print("FINAL PASSPORT API RESULTS")
        print("=" * 60)

        print(f"Core API tests passed: {passed}/12")

        print(
            f"Authorized admin tests passed: "
            f"{admin_passed}/3"
        )

        print("Authentication protection: VERIFIED")
        print("Admin role protection: VERIFIED")
        print("Customer response privacy: VERIFIED")
        print("Financial integrity: VERIFIED")
        print("SHA-256 integrity: VERIFIED")
        print("Read-only API protection: VERIFIED")
        print("Real money moved: False")

        assert passed == 12

        print("LIVE PASSPORT CUSTOMER API: PASS")

        if admin_passed == 3:

            print("LIVE PASSPORT ADMIN API: PASS")

        else:

            print("ADMIN AUTHORIZED RETRIEVAL: PENDING")


if __name__ == "__main__":

    main()
