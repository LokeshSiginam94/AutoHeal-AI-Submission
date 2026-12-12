from __future__ import annotations

import asyncio
import sys

from pathlib import Path
from uuid import UUID


# ============================================
# AUTOHEAL AI
# Live Customer Preferences Verification
# ============================================

PROJECT_ROOT = Path(
    __file__
).resolve().parents[1]

if str(PROJECT_ROOT) not in sys.path:

    sys.path.insert(
        0,
        str(PROJECT_ROOT),
    )


from app.db.client import (
    initialize_database,
    close_database,
)

from app.repositories.customer_repository import (
    customer_repository,
)

from app.schemas.customer import (
    UpdateCustomerPreferencesRequest,
)


# ============================================
# TEST CUSTOMER CONFIGURATION
# ============================================

TEST_CUSTOMER_ID = UUID(
    "63097960-7160-4ef8-9579-f8743e3a44ea"
)


# ============================================
# LIVE VERIFICATION
# ============================================

async def verify_customer_preferences() -> None:

    original_preferences = None

    restoration_required = False

    test_completed = False

    print()
    print("=" * 60)
    print("AUTOHEAL AI")
    print("LIVE CUSTOMER PREFERENCES VERIFICATION")
    print("=" * 60)
    print()

    try:

        # ====================================
        # TEST 1: DATABASE CONNECTIVITY
        # ====================================

        health = await initialize_database()

        assert health["healthy"] is True, (
            "Database connection failed."
        )

        print(
            "[PASS 01] LIVE DATABASE CONNECTED"
        )

        # ====================================
        # TEST 2: CUSTOMER ACCOUNT
        # ====================================

        profile = await (
            customer_repository.get_profile(
                TEST_CUSTOMER_ID
            )
        )

        assert profile is not None, (
            "Test customer profile not found."
        )

        assert profile["role"] == "customer"

        assert profile["status"] == "active"

        print(
            "[PASS 02] ACTIVE CUSTOMER VERIFIED"
        )

        # ====================================
        # TEST 3: BACKUP ORIGINAL PREFERENCES
        # ====================================

        original_preferences = await (
            customer_repository.get_preferences(
                TEST_CUSTOMER_ID
            )
        )

        assert original_preferences is not None

        assert len(original_preferences) == 7

        print(
            "[PASS 03] ORIGINAL PREFERENCES CAPTURED"
        )

        # ====================================
        # TEST 4: LIVE ATOMIC RPC WRITE
        # ====================================

        target_order_updates = not (
            original_preferences["orderUpdates"]
        )

        restoration_required = True

        updated_preferences = await (
            customer_repository.update_preferences(
                TEST_CUSTOMER_ID,

                UpdateCustomerPreferencesRequest(
                    orderUpdates=target_order_updates
                ),
            )
        )

        assert (
            updated_preferences["orderUpdates"]
            == target_order_updates
        ), "Atomic preference update failed."

        print(
            "[PASS 04] LIVE ATOMIC RPC WRITE VERIFIED"
        )

        # ====================================
        # TEST 5: DATABASE PERSISTENCE
        # ====================================

        persisted_preferences = await (
            customer_repository.get_preferences(
                TEST_CUSTOMER_ID
            )
        )

        assert persisted_preferences is not None

        assert (
            persisted_preferences["orderUpdates"]
            == target_order_updates
        ), "Preference was not persisted."

        print(
            "[PASS 05] DATABASE PERSISTENCE VERIFIED"
        )

        # ====================================
        # TEST 6: UNRELATED FIELD PRESERVATION
        # ====================================

        for field_name, original_value in (
            original_preferences.items()
        ):

            if field_name == "orderUpdates":

                continue

            assert (
                persisted_preferences[field_name]
                == original_value
            ), (
                f"Unrelated preference changed: "
                f"{field_name}"
            )

        print(
            "[PASS 06] UNRELATED PREFERENCES PRESERVED"
        )

        # ====================================
        # TEST 7: CONCURRENT PREFERENCE UPDATES
        # ====================================

        target_email_notifications = not (
            original_preferences[
                "emailNotifications"
            ]
        )

        target_push_notifications = not (
            original_preferences[
                "pushNotifications"
            ]
        )

        concurrent_results = await asyncio.gather(

            customer_repository.update_preferences(
                TEST_CUSTOMER_ID,

                UpdateCustomerPreferencesRequest(
                    emailNotifications=(
                        target_email_notifications
                    )
                ),
            ),

            customer_repository.update_preferences(
                TEST_CUSTOMER_ID,

                UpdateCustomerPreferencesRequest(
                    pushNotifications=(
                        target_push_notifications
                    )
                ),
            ),

            return_exceptions=True,
        )

        for result in concurrent_results:

            if isinstance(
                result,
                BaseException,
            ):

                raise result

        print(
            "[PASS 07] CONCURRENT RPC WRITES COMPLETED"
        )

        # ====================================
        # TEST 8: LOST UPDATE PROTECTION
        # ====================================

        final_preferences = await (
            customer_repository.get_preferences(
                TEST_CUSTOMER_ID
            )
        )

        assert final_preferences is not None

        assert (
            final_preferences["emailNotifications"]
            == target_email_notifications
        ), "Email preference update was lost."

        assert (
            final_preferences["pushNotifications"]
            == target_push_notifications
        ), "Push preference update was lost."

        assert (
            final_preferences["orderUpdates"]
            == target_order_updates
        ), "Previous order preference was lost."

        print(
            "[PASS 08] NO LOST UPDATES DETECTED"
        )

        # ====================================
        # TEST 9: REMAINING FIELD INTEGRITY
        # ====================================

        modified_fields = {
            "orderUpdates",
            "emailNotifications",
            "pushNotifications",
        }

        for field_name, original_value in (
            original_preferences.items()
        ):

            if field_name in modified_fields:

                continue

            assert (
                final_preferences[field_name]
                == original_value
            ), (
                f"Unexpected preference change: "
                f"{field_name}"
            )

        print(
            "[PASS 09] REMAINING PREFERENCES INTACT"
        )

        test_completed = True

    finally:

        try:

            # =================================
            # RESTORE ORIGINAL SETTINGS
            # =================================

            if (
                restoration_required
                and original_preferences is not None
            ):

                print()
                print(
                    "Restoring original preferences..."
                )

                restore_fields = {
                    field_name: (
                        original_preferences[field_name]
                    )

                    for field_name in (
                        "orderUpdates",
                        "emailNotifications",
                        "pushNotifications",
                    )
                }

                await (
                    customer_repository.update_preferences(
                        TEST_CUSTOMER_ID,

                        UpdateCustomerPreferencesRequest(
                            **restore_fields
                        ),
                    )
                )

                restored_preferences = await (
                    customer_repository.get_preferences(
                        TEST_CUSTOMER_ID
                    )
                )

                assert (
                    restored_preferences
                    == original_preferences
                ), (
                    "Original preferences could not "
                    "be fully verified."
                )

                print(
                    "[PASS 10] ORIGINAL PREFERENCES RESTORED"
                )

        finally:

            await close_database()

    if test_completed:

        print()
        print("=" * 60)
        print("ALL 10 LIVE VERIFICATION CHECKS PASSED")
        print("ATOMIC PREFERENCE UPDATES VERIFIED")
        print("CONCURRENT UPDATE TEST PASSED")
        print("ORIGINAL CUSTOMER SETTINGS RESTORED")
        print("=" * 60)
        print()


# ============================================
# SCRIPT ENTRY POINT
# ============================================

if __name__ == "__main__":

    asyncio.run(
        verify_customer_preferences()
    )