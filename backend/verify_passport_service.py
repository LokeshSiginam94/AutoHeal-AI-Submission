
import asyncio
from uuid import uuid4

from app.db.client import (
    initialize_database,
    close_database,
)

from app.services.recovery.passport_service import (
    get_recovery_passport_service,
    PassportNotFoundError,
    PassportIntegrityError,
)


# ============================================================
# AUTOHEAL AI 3.0
# LIVE RECOVERY PASSPORT VERIFICATION
# ============================================================


RECOVERY_ID = "d42e1030-1c6f-4fdf-8cf5-f8dbcafd80b8"

USER_ID = "63097960-7160-4ef8-9579-f8743e3a44ea"

ORDER_ID = "786aa038-ff07-4dd7-972d-c8a1277a7755"

PAYMENT_ID = "0840f820-e98d-4bdc-9bc0-68f9cf51864f"

EXPECTED_AMOUNT = 499900


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - LIVE PASSPORT SERVICE TEST")
    print("=" * 60)

    passed = 0

    await initialize_database()

    try:

        service = get_recovery_passport_service()

        # ====================================================
        # TEST 1: LOAD CUSTOMER PASSPORT
        # ====================================================

        print("\nTEST 1: Customer Passport retrieval")

        customer = await service.get_customer_passport(
            recovery_id=RECOVERY_ID,
            user_id=USER_ID,
        )

        assert str(customer.recoveryId) == RECOVERY_ID
        assert str(customer.orderId) == ORDER_ID
        assert customer.status.value == "verified"
        assert customer.integrity.integrityVerified is True

        passport_id = str(customer.id)

        print("Passport ID:", passport_id)
        print("Passport number:", customer.passportNumber)
        print("Status:", customer.status.value)
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 2: FINANCIAL INTEGRITY
        # ====================================================

        print("\nTEST 2: Financial integrity")

        financial = customer.financialIntegrity

        assert financial.recoveredAmountMinor == EXPECTED_AMOUNT
        assert financial.paymentCount == 1
        assert financial.captureCount == 1
        assert financial.orderCount == 1
        assert financial.originalPaymentPreserved is True
        assert financial.additionalPaymentCreated is False
        assert financial.isSimulated is True
        assert financial.realMoneyMoved is False

        print(
            "Recovered amount: INR",
            financial.recoveredAmountMinor / 100,
        )

        print("Payments:", financial.paymentCount)
        print("Captures:", financial.captureCount)
        print("Orders:", financial.orderCount)
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 3: ADMIN PASSPORT
        # ====================================================

        print("\nTEST 3: Admin Passport retrieval")

        admin = await service.get_admin_passport(
            passport_id=passport_id,
        )

        assert str(admin.userId) == USER_ID
        assert str(admin.paymentId) == PAYMENT_ID
        assert admin.rootCause.strip()
        assert admin.guardian["approved"] is True
        assert admin.verification["passed"] is True
        assert len(admin.evidenceReferences) >= 2
        assert len(admin.timeline) >= 1

        print("Root cause:", admin.rootCause)
        print("Timeline events:", len(admin.timeline))
        print("Evidence records:", len(admin.evidenceReferences))
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 4: CUSTOMER PRIVACY
        # ====================================================

        print("\nTEST 4: Customer response privacy")

        payload = customer.model_dump(mode="json")

        forbidden_fields = {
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

        assert not forbidden_fields.intersection(payload)

        visible_ids = {
            str(event.id)
            for event in admin.timeline
            if event.customerVisible is True
        }

        for event in customer.timeline:

            assert str(event.id) in visible_ids

            event_payload = event.model_dump()

            assert "source" not in event_payload
            assert "metadata" not in event_payload

            expected_title, expected_description = (
                service.CUSTOMER_STAGES[event.stage]
            )

            assert event.title == expected_title
            assert event.description == expected_description

        print("Internal evidence exposed: False")
        print("Customer timeline events:", len(customer.timeline))
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 5: CROSS-ACCOUNT ACCESS
        # ====================================================

        print("\nTEST 5: Cross-account access protection")

        unauthorized_user = str(uuid4())

        try:

            await service.get_customer_passport(
                passport_id=passport_id,
                user_id=unauthorized_user,
            )

        except PassportNotFoundError:

            print("Unauthorized access blocked: True")

        else:

            raise AssertionError(
                "Unauthorized Passport access was allowed"
            )

        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 6: LOOKUP BY ORDER
        # ====================================================

        print("\nTEST 6: Passport lookup by order")

        by_order = await service.get_customer_passport(
            order_id=ORDER_ID,
            user_id=USER_ID,
        )

        assert str(by_order.id) == passport_id

        assert (
            by_order.passportNumber
            == customer.passportNumber
        )

        print("Original Passport returned: True")
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 7: SHA-256 INTEGRITY
        # ====================================================

        print("\nTEST 7: SHA-256 integrity verification")

        integrity = await service.verify_customer_passport(
            passport_id=passport_id,
            user_id=USER_ID,
        )

        assert integrity.integrityVerified is True
        assert integrity.algorithm == "SHA-256"

        assert (
            integrity.contentHash
            == customer.integrity.contentHash
        )

        print("Algorithm:", integrity.algorithm)
        print("Content hash:", integrity.contentHash)
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 8: TAMPER DETECTION
        # ====================================================

        print("\nTEST 8: Passport tamper detection")

        original = await service.load_record(
            passport_id=passport_id,
            user_id=USER_ID,
        )

        modified = dict(original)

        modified["customer_summary"] = (
            "Modified Passport content for integrity test."
        )

        try:

            await service.verify_content_hash(modified)

        except PassportIntegrityError:

            print("Modified content detected: True")

        else:

            raise AssertionError(
                "Modified Passport passed integrity validation"
            )

        print("Database records modified: False")
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 9: CUSTOMER PASSPORT LIST
        # ====================================================

        print("\nTEST 9: Customer Passport list")

        customer_list = await service.list_customer_passports(
            user_id=USER_ID,
            page=1,
            limit=100,
        )

        assert customer_list.total >= 1

        assert any(
            str(item.id) == passport_id
            for item in customer_list.passports
        )

        print("Customer Passports:", customer_list.total)
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 10: ADMIN PASSPORT LIST
        # ====================================================

        print("\nTEST 10: Admin Passport list")

        admin_list = await service.list_admin_passports(
            page=1,
            limit=100,
        )

        assert admin_list.total >= 1

        assert any(
            str(item.id) == passport_id
            for item in admin_list.passports
        )

        print("Total Passports:", admin_list.total)
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 11: IDEMPOTENT GENERATION
        # ====================================================

        print("\nTEST 11: Passport generation idempotency")

        generation = await service.generate_passport(
            recovery_id=RECOVERY_ID,
            user_id=USER_ID,
        )

        assert generation.success is True
        assert generation.replayed is True
        assert str(generation.passportId) == passport_id

        assert (
            generation.contentHash
            == customer.integrity.contentHash
        )

        after = await service.load_record(
            passport_id=passport_id,
            user_id=USER_ID,
        )

        assert original == after

        print("Original Passport preserved: True")
        print("Duplicate Passport created: False")
        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # TEST 12: NONEXISTENT PASSPORT
        # ====================================================

        print("\nTEST 12: Nonexistent Passport handling")

        try:

            await service.get_customer_passport(
                passport_id=str(uuid4()),
                user_id=USER_ID,
            )

        except PassportNotFoundError:

            print("Missing Passport handled correctly: True")

        else:

            raise AssertionError(
                "Nonexistent Passport was returned"
            )

        print("RESULT: PASS")

        passed += 1

        # ====================================================
        # FINAL RESULTS
        # ====================================================

        print("\n" + "=" * 60)
        print("FINAL PASSPORT VERIFICATION RESULTS")
        print("=" * 60)

        print(f"Tests passed: {passed}/12")
        print("Customer privacy: VERIFIED")
        print("Financial integrity: VERIFIED")
        print("SHA-256 integrity: VERIFIED")
        print("Tamper detection: VERIFIED")
        print("Ownership protection: VERIFIED")
        print("Idempotency: VERIFIED")
        print("Real money moved: False")

        assert passed == 12

        print("LIVE PASSPORT SERVICE: PASS")

    finally:

        await close_database()


if __name__ == "__main__":

    asyncio.run(main())
