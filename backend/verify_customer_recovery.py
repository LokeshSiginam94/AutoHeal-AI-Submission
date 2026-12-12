
import getpass
import httpx
from uuid import uuid4

from app.core.config import get_settings


settings = get_settings()

BASE_URL = "http://127.0.0.1:8000/api/v1"

passed = 0
failed = 0


def check(name, condition):
    global passed, failed

    if condition:
        passed += 1
        print("[PASS]", name)
    else:
        failed += 1
        print("[FAIL]", name)


def main():

    email = input("Customer email: ").strip()
    password = getpass.getpass("Customer password: ")

    with httpx.Client(
        timeout=30,
        trust_env=False,
    ) as client:

        login = client.post(
            settings.supabase_url.rstrip("/")
            + "/auth/v1/token",
            params={"grant_type": "password"},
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

        if login.status_code != 200:
            print("[FAIL] Customer authentication")
            return

        token = login.json()["access_token"]

        headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
        }

        print("=" * 55)
        print("AUTOHEAL CUSTOMER RECOVERY VERIFICATION")
        print("=" * 55)

        def fetch(path, authenticated=True):

            response = client.get(
                BASE_URL + path,
                headers=headers if authenticated else {},
            )

            print(
                f"GET {path}: HTTP "
                f"{response.status_code}"
            )

            if response.status_code != 200:
                return None, response.status_code

            body = response.json()

            if body.get("success") is not True:
                return None, response.status_code

            return body.get("data"), response.status_code

        data, code = fetch(
            "/recovery/incidents?page=1&limit=20"
        )

        check(
            "Recovery incident list",
            code == 200
            and isinstance(data, dict)
            and isinstance(data.get("incidents"), list),
        )

        if not data or not data.get("incidents"):
            print("No recovery incidents available.")
            return

        recovered = next(
            (
                item for item in data["incidents"]
                if item["status"] == "recovered"
            ),
            None,
        )

        if recovered is None:
            print("No recovered incident available.")
            return

        incident_id = recovered["id"]

        prefix = (
            f"/recovery/incidents/{incident_id}"
        )

        active, code = fetch(
            "/recovery/incidents/active"
        )

        check(
            "Active recovery incidents",
            code == 200
            and isinstance(active, list)
            and all(
                item["status"] not in {
                    "recovered", "failed",
                    "escalated", "rolled_back",
                }
                for item in active
            ),
        )

        history, code = fetch(
            "/recovery/incidents/history"
        )

        check(
            "Recovery history",
            code == 200
            and isinstance(history, dict)
            and isinstance(history.get("incidents"), list),
        )

        detail, code = fetch(prefix)

        check(
            "Recovery incident details",
            code == 200
            and isinstance(detail, dict)
            and detail.get("id") == incident_id,
        )

        status, code = fetch(prefix + "/status")

        check(
            "Recovery status polling",
            code == 200
            and isinstance(status, dict)
            and status.get("incidentId") == incident_id,
        )

        check(
            "Recovered status and progress",
            isinstance(status, dict)
            and status.get("status") == "recovered"
            and status.get("progress") == 100
            and status.get("customerActionRequired")
            is False,
        )

        timeline, code = fetch(prefix + "/timeline")

        check(
            "Customer recovery timeline",
            code == 200
            and isinstance(timeline, list)
            and len(timeline) > 0,
        )

        events, code = fetch(prefix + "/events")

        check(
            "Customer recovery events",
            code == 200
            and isinstance(events, list)
            and len(events) > 0
            and all(
                item.get("incidentId") == incident_id
                for item in events
            ),
        )

        verification, code = fetch(
            prefix + "/verification"
        )

        check(
            "Independent verification",
            code == 200
            and isinstance(verification, dict)
            and verification.get("passed") is True,
        )

        checks = (
            verification.get("checks", [])
            if isinstance(verification, dict)
            else []
        )

        check(
            "All 13 mandatory integrity checks",
            len(checks) >= 13
            and all(
                item.get("passed") is True
                for item in checks
            ),
        )

        passport, code = fetch(prefix + "/passport")

        check(
            "Verified Recovery Passport",
            code == 200
            and isinstance(passport, dict)
            and passport.get("recoveryId") == incident_id
            and passport.get("integrity", {}).get(
                "integrityVerified"
            ) is True,
        )

        financial = (
            passport.get("financialIntegrity", {})
            if isinstance(passport, dict)
            else {}
        )

        check(
            "Exactly one payment, capture and order",
            financial.get("paymentCount") == 1
            and financial.get("captureCount") == 1
            and financial.get("orderCount") == 1,
        )

        check(
            "Original payment preserved",
            financial.get("originalPaymentPreserved")
            is True
            and financial.get("additionalPaymentCreated")
            is False,
        )

        check(
            "No real money moved",
            financial.get("isSimulated") is True
            and financial.get("realMoneyMoved") is False,
        )

        summary, code = fetch(
            "/recovery/customer-summary"
        )

        check(
            "Customer recovery statistics",
            code == 200
            and isinstance(summary, dict)
            and summary.get("recoveredIncidents", 0) >= 1,
        )

        _, code = fetch(
            f"/recovery/incidents/{uuid4()}"
        )

        check(
            "Unknown incident rejected",
            code == 404,
        )

        _, code = fetch(
            "/recovery/incidents/invalid-id"
        )

        check(
            "Invalid incident reference rejected",
            code == 422,
        )

        protected_paths = [
            "/recovery/incidents",
            "/recovery/incidents/active",
            "/recovery/incidents/history",
            "/recovery/customer-summary",
            prefix,
            prefix + "/status",
            prefix + "/timeline",
            prefix + "/events",
            prefix + "/verification",
            prefix + "/passport",
        ]

        blocked = True

        for path in protected_paths:

            _, code = fetch(
                path,
                authenticated=False,
            )

            if code not in (401, 403):
                blocked = False

        check(
            "All customer recovery routes protected",
            blocked,
        )

        print("=" * 55)
        print("PASSED:", passed)
        print("FAILED:", failed)
        print("TOTAL:", passed + failed)
        print("DATABASE RECORDS MODIFIED: NO")
        print("PAYMENTS CREATED: NO")
        print("=" * 55)

        if passed == 18 and failed == 0:
            print("CUSTOMER RECOVERY VERIFICATION: PASS")
        else:
            print("CUSTOMER RECOVERY VERIFICATION: INCOMPLETE")


if __name__ == "__main__":
    main()
