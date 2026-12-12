
import getpass
import httpx

from app.core.config import get_settings

settings = get_settings()

BASE_URL = "http://127.0.0.1:8000/api/v1"

email = input("Customer email: ").strip()
password = getpass.getpass("Customer password: ")

with httpx.Client(
    timeout=60,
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
            ),
        },
        json={
            "email": email,
            "password": password,
        },
    )

    if login.status_code != 200:
        raise SystemExit("Customer login failed.")

    token = login.json()["access_token"]

    headers = {
        "Authorization": f"Bearer {token}",
    }

    passed = 0
    failed = 0

    def check(name, condition):
        global passed, failed

        if condition:
            passed += 1
            print(f"[PASS] {name}")
        else:
            failed += 1
            print(f"[FAIL] {name}")

    def request(path):
        result = client.get(
            BASE_URL + path,
            headers=headers,
        )

        print(
            f"GET {path}: HTTP {result.status_code}"
        )

        if result.status_code != 200:
            print(result.text[:500])
            return None

        payload = result.json()

        if payload.get("success") is not True:
            return None

        return payload.get("data")

    print("=" * 50)
    print("AUTOHEAL CUSTOMER ORDER VERIFICATION")
    print("=" * 50)

    orders = request("/orders?page=1&limit=20")

    check(
        "Order history API",
        isinstance(orders, dict)
        and isinstance(orders.get("orders"), list),
    )

    if not orders or not orders.get("orders"):
        raise SystemExit(
            "No orders returned. Inspect backend logs."
        )

    recovered = next(
        (
            order for order in orders["orders"]
            if order.get("recoveryId")
        ),
        None,
    )

    if recovered is None:
        raise SystemExit(
            "No recovered order found on first page."
        )

    order_id = recovered["id"]

    detail = request(f"/orders/{order_id}")

    check(
        "Order details",
        isinstance(detail, dict)
        and detail.get("id") == order_id,
    )

    status = request(
        f"/orders/{order_id}/status"
    )

    check(
        "Order status",
        isinstance(status, dict)
        and status.get("orderId") == order_id,
    )

    timeline = request(
        f"/orders/{order_id}/timeline"
    )

    check(
        "Order timeline",
        isinstance(timeline, list)
        and len(timeline) > 0,
    )

    payment = request(
        f"/orders/{order_id}/payment"
    )

    check(
        "Original payment remains paid",
        isinstance(payment, dict)
        and payment.get("status") == "paid",
    )

    recovery = request(
        f"/orders/{order_id}/recovery"
    )

    check(
        "Recovery information",
        isinstance(recovery, dict)
        and recovery.get("recoveryId")
        == recovered["recoveryId"],
    )

    passport = request(
        f"/orders/{order_id}/recovery-passport"
    )

    check(
        "Recovery Passport available",
        isinstance(passport, dict)
        and passport.get("status") == "verified",
    )

    financial = (
        passport.get("financialIntegrity", {})
        if isinstance(passport, dict)
        else {}
    )

    check(
        "Exactly one payment, capture and order",
        all(
            financial.get(key) == 1
            for key in [
                "paymentCount",
                "captureCount",
                "orderCount",
            ]
        ),
    )

    check(
        "Original payment preserved",
        financial.get("originalPaymentPreserved")
        is True,
    )

    check(
        "No additional payment",
        financial.get("additionalPaymentCreated")
        is False,
    )

    check(
        "No real money moved",
        financial.get("realMoneyMoved") is False,
    )

    unauthorized = client.get(
        BASE_URL + f"/orders/{order_id}"
    )

    check(
        "Unauthenticated order access blocked",
        unauthorized.status_code in (401, 403),
    )

    print("=" * 50)
    print(f"PASSED: {passed}")
    print(f"FAILED: {failed}")
    print(f"TOTAL: {passed + failed}")
    print("=" * 50)

    if failed:
        raise SystemExit(1)

    print("CUSTOMER ORDER VERIFICATION: PASS")
