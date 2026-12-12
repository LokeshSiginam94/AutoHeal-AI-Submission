"""
AutoHeal AI
Live Customer Address RPC Verification

Tests atomic address operations, concurrent writes,
capacity enforcement and default address integrity.
"""

from __future__ import annotations

import asyncio
import sys

from pathlib import Path
from uuid import uuid4


ROOT_DIR = Path(__file__).resolve().parents[1]

if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))


from app.db.client import (
    database_client,
    initialize_database,
    close_database,
)


CUSTOMER_ID = "63097960-7160-4ef8-9579-f8743e3a44ea"

TEST_MARKER = f"AH Test {uuid4().hex[:10]}"

CREATE_FUNCTION = "create_customer_address"

UPDATE_FUNCTION = "update_customer_address"

DELETE_FUNCTION = "delete_customer_address"

DEFAULT_FUNCTION = "set_default_customer_address"


passed_checks = 0


def passed(message: str) -> None:

    global passed_checks

    passed_checks += 1

    print(f"[PASS {passed_checks:02d}] {message}")


def require(condition: bool, message: str) -> None:

    if not condition:
        raise AssertionError(message)


def build_address(
    number: int,
    is_default: bool = False,
) -> dict:

    return {
        "fullName": "AutoHeal Test Customer",
        "phone": "+919876543210",
        "email": "test@example.com",
        "addressLine1": f"{TEST_MARKER} Building {number}",
        "addressLine2": "Test Street",
        "landmark": TEST_MARKER,
        "city": "Vijayawada",
        "state": "Andhra Pradesh",
        "postalCode": "520001",
        "country": "India",
        "type": "home",
        "isDefault": is_default,
    }


async def get_addresses() -> list[dict]:

    return await database_client.select(
        table="addresses",
        columns="*",
        filters={
            "user_id": f"eq.{CUSTOMER_ID}",
        },
        limit=100,
    )


async def create_address(
    number: int,
    is_default: bool = False,
) -> dict:

    result = await database_client.rpc(
        function_name=CREATE_FUNCTION,
        arguments={
            "p_customer_id": CUSTOMER_ID,
            "p_address": build_address(
                number,
                is_default,
            ),
        },
    )

    require(
        isinstance(result, dict),
        "Invalid address creation response.",
    )

    require(
        result.get("user_id") == CUSTOMER_ID,
        "Address ownership mismatch.",
    )

    require(
        bool(result.get("id")),
        "Created address ID missing.",
    )

    return result


async def update_address(
    address_id: str,
    changes: dict,
) -> dict:

    result = await database_client.rpc(
        function_name=UPDATE_FUNCTION,
        arguments={
            "p_customer_id": CUSTOMER_ID,
            "p_address_id": address_id,
            "p_address": changes,
        },
    )

    require(
        isinstance(result, dict),
        "Invalid address update response.",
    )

    require(
        result.get("id") == address_id,
        "Updated address identity mismatch.",
    )

    require(
        result.get("user_id") == CUSTOMER_ID,
        "Updated address ownership mismatch.",
    )

    return result


async def set_default_address(
    address_id: str,
) -> dict:

    result = await database_client.rpc(
        function_name=DEFAULT_FUNCTION,
        arguments={
            "p_customer_id": CUSTOMER_ID,
            "p_address_id": address_id,
        },
    )

    require(
        isinstance(result, dict),
        "Invalid default address response.",
    )

    require(
        result.get("id") == address_id,
        "Default address identity mismatch.",
    )

    require(
        result.get("user_id") == CUSTOMER_ID,
        "Default address ownership mismatch.",
    )

    require(
        result.get("is_default") is True,
        "Default address flag missing.",
    )

    return result


async def delete_address(
    address_id: str,
) -> dict:

    result = await database_client.rpc(
        function_name=DELETE_FUNCTION,
        arguments={
            "p_customer_id": CUSTOMER_ID,
            "p_address_id": address_id,
        },
    )

    require(
        isinstance(result, dict),
        "Invalid deletion response.",
    )

    require(
        result.get("success") is True,
        "Address deletion unsuccessful.",
    )

    require(
        result.get("deletedAddressId") == address_id,
        "Deleted address identity mismatch.",
    )

    return result


def verify_single_default(
    addresses: list[dict],
) -> dict:

    defaults = [
        address
        for address in addresses
        if address.get("is_default") is True
    ]

    require(
        len(defaults) == 1,
        "Exactly one default address is required.",
    )

    return defaults[0]


async def cleanup_test_addresses() -> None:

    addresses = await get_addresses()

    test_addresses = [
        address
        for address in addresses
        if address.get("landmark") == TEST_MARKER
    ]

    for address in test_addresses:

        await delete_address(address["id"])

    remaining = await get_addresses()

    require(
        not any(
            address.get("landmark") == TEST_MARKER
            for address in remaining
        ),
        "Temporary test address cleanup failed.",
    )

    require(
        len(remaining) == 0,
        "Address book changed during testing. "
        "Unrelated addresses were preserved.",
    )


async def main() -> None:

    print()
    print("=" * 60)
    print("AUTOHEAL AI")
    print("LIVE CUSTOMER ADDRESS RPC VERIFICATION")
    print("=" * 60)
    print()

    safe_to_cleanup = False

    try:

        # ============================================
        # 1. DATABASE CONNECTION
        # ============================================

        health = await initialize_database()

        require(
            health.get("healthy") is True,
            "Database connection failed.",
        )

        passed("LIVE DATABASE CONNECTED")


        # ============================================
        # 2. ACTIVE CUSTOMER
        # ============================================

        profile = await database_client.select_one(
            table="profiles",
            columns="id,role,status",
            filters={
                "id": f"eq.{CUSTOMER_ID}",
                "role": "eq.customer",
                "status": "eq.active",
            },
        )

        require(
            profile is not None,
            "Active test customer unavailable.",
        )

        passed("ACTIVE CUSTOMER VERIFIED")


        # ============================================
        # 3. SAFE TEST ENVIRONMENT
        # ============================================

        original_addresses = await get_addresses()

        require(
            len(original_addresses) == 0,
            "Test requires an empty address book. "
            "Existing addresses will not be modified.",
        )

        safe_to_cleanup = True

        passed("EMPTY TEST ADDRESS BOOK VERIFIED")


        # ============================================
        # 4. LIVE RPC CREATION
        # ============================================

        first = await create_address(1)

        require(
            first.get("is_default") is True,
            "First address must become default.",
        )

        passed("LIVE ADDRESS CREATION RPC VERIFIED")

        passed("AUTOMATIC DEFAULT ASSIGNMENT VERIFIED")


        # ============================================
        # 5. CONCURRENT ADDRESS CREATION
        # ============================================

        results = await asyncio.gather(
            create_address(2, True),
            create_address(3, True),
            create_address(4, True),
            return_exceptions=True,
        )

        for result in results:

            if isinstance(result, BaseException):
                raise result

        addresses = await get_addresses()

        require(
            len(addresses) == 4,
            "Concurrent creation count mismatch.",
        )

        passed("CONCURRENT ADDRESS CREATION VERIFIED")

        verify_single_default(addresses)

        passed("SINGLE DEFAULT AFTER CONCURRENT CREATION")


        # ============================================
        # 6. CONCURRENT PARTIAL UPDATES
        # ============================================

        target_id = first["id"]

        results = await asyncio.gather(
            update_address(
                target_id,
                {
                    "addressLine2": "Updated Test Street",
                },
            ),
            update_address(
                target_id,
                {
                    "city": "Hyderabad",
                },
            ),
            return_exceptions=True,
        )

        for result in results:

            if isinstance(result, BaseException):
                raise result

        addresses = await get_addresses()

        target = next(
            address
            for address in addresses
            if address["id"] == target_id
        )

        require(
            target.get("address_line_2")
            == "Updated Test Street",
            "Concurrent street update was lost.",
        )

        require(
            target.get("city") == "Hyderabad",
            "Concurrent city update was lost.",
        )

        passed("CONCURRENT PARTIAL UPDATES VERIFIED")

        passed("NO LOST UPDATES DETECTED")

        require(
            target.get("phone") == first.get("phone"),
            "Unrelated phone field changed.",
        )

        require(
            target.get("full_name")
            == first.get("full_name"),
            "Unrelated customer name changed.",
        )

        require(
            target.get("postal_code")
            == first.get("postal_code"),
            "Unrelated postal code changed.",
        )

        passed("UNRELATED ADDRESS FIELDS PRESERVED")


        # ============================================
        # 7. CONCURRENT DEFAULT SWITCHING
        # ============================================

        results = await asyncio.gather(
            *[
                set_default_address(address["id"])
                for address in addresses
            ],
            return_exceptions=True,
        )

        for result in results:

            if isinstance(result, BaseException):
                raise result

        addresses = await get_addresses()

        current_default = verify_single_default(
            addresses
        )

        passed("CONCURRENT DEFAULT SWITCHING VERIFIED")

        passed("SINGLE DEFAULT INTEGRITY VERIFIED")


        # ============================================
        # 8. REPEATED DEFAULT REQUEST
        # ============================================

        repeated = await set_default_address(
            current_default["id"]
        )

        require(
            repeated.get("updated_at")
            == current_default.get("updated_at"),
            "Repeated default request modified timestamp.",
        )

        passed("REPEATED DEFAULT REQUEST VERIFIED")


        # ============================================
        # 9. CONCURRENT CAPACITY ENFORCEMENT
        # ============================================

        results = await asyncio.gather(
            *[
                create_address(number)
                for number in range(5, 13)
            ],
            return_exceptions=True,
        )

        successful = [
            result
            for result in results
            if isinstance(result, dict)
        ]

        rejected = [
            result
            for result in results
            if isinstance(result, BaseException)
        ]

        require(
            len(successful) == 6,
            "Expected six successful creations.",
        )

        require(
            len(rejected) == 2,
            "Expected two rejected creations.",
        )

        addresses = await get_addresses()

        require(
            len(addresses) == 10,
            "Concurrent address capacity exceeded.",
        )

        passed("CONCURRENT TEN-ADDRESS LIMIT VERIFIED")

        passed("EXCESS CONCURRENT CREATIONS REJECTED")

        current_default = verify_single_default(
            addresses
        )

        passed("DEFAULT INTEGRITY AT MAXIMUM CAPACITY")


        # ============================================
        # 10. DEFAULT ADDRESS DELETION
        # ============================================

        deleted_id = current_default["id"]

        deletion = await delete_address(
            deleted_id
        )

        require(
            deletion.get("remainingAddressCount") == 9,
            "Remaining address count mismatch.",
        )

        addresses = await get_addresses()

        require(
            len(addresses) == 9,
            "Database deletion count mismatch.",
        )

        require(
            all(
                address["id"] != deleted_id
                for address in addresses
            ),
            "Deleted address still exists.",
        )

        passed("LIVE ADDRESS DELETION RPC VERIFIED")

        replacement = verify_single_default(
            addresses
        )

        require(
            replacement["id"]
            == deletion.get("defaultAddressId"),
            "Replacement default identity mismatch.",
        )

        passed("AUTOMATIC DEFAULT REASSIGNMENT VERIFIED")


        # ============================================
        # 11. FINAL OWNERSHIP VERIFICATION
        # ============================================

        require(
            all(
                address.get("user_id") == CUSTOMER_ID
                for address in addresses
            ),
            "Customer address ownership mismatch.",
        )

        passed("CUSTOMER ADDRESS OWNERSHIP VERIFIED")


    finally:

        try:

            if safe_to_cleanup:

                print()
                print("Removing temporary test addresses...")

                await cleanup_test_addresses()

                passed("TEMPORARY TEST ADDRESSES REMOVED")

                passed("ORIGINAL ADDRESS BOOK RESTORED")

        finally:

            await close_database()


    print()
    print("=" * 60)
    print(f"ALL {passed_checks} LIVE CHECKS PASSED")
    print("ADDRESS RPC FUNCTIONS OPERATIONAL")
    print("CONCURRENT ADDRESS OPERATIONS VERIFIED")
    print("ADDRESS CAPACITY ENFORCEMENT VERIFIED")
    print("DEFAULT ADDRESS INTEGRITY VERIFIED")
    print("ORIGINAL ADDRESS BOOK RESTORED")
    print("=" * 60)
    print()


if __name__ == "__main__":

    asyncio.run(main())