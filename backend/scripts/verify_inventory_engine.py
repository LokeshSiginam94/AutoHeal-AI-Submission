from __future__ import annotations

import asyncio
from copy import deepcopy
from datetime import datetime, timezone, timedelta
from uuid import uuid4

from app.db.client import database_session

from app.repositories.inventory_repository import (
    InventoryRepository,
)

from app.services.inventory.inventory_service import (
    InventoryService,
    InventoryIntegrityError,
    InventoryNotFoundError,
)


# ==================================================
# AUTOHEAL AI - INVENTORY INTEGRATION VERIFICATION
# ==================================================

RESULTS: list[tuple[str, bool]] = []


def check(name: str, condition: bool) -> None:

    passed = bool(condition)

    RESULTS.append((name, passed))

    status = "PASS" if passed else "FAIL"

    print(f"[{status}] {name}")


def expect_rejection(name, callback) -> None:

    try:

        callback()

    except (ValueError, TypeError, InventoryIntegrityError):

        check(name, True)

    else:

        check(name, False)


# ==================================================
# REQUEST AND IDEMPOTENCY VERIFICATION
# ==================================================

def verify_request_validation(
    service: InventoryService,
) -> None:

    print("\n--- REQUEST VALIDATION ---")

    checkout_id = uuid4()
    user_id = uuid4()

    items = [
        {"productId": "prod-002", "quantity": 3},
        {"productId": "prod-001", "quantity": 2},
    ]

    request = service.build_request(
        operation="reserve",
        checkout_id=checkout_id,
        user_id=user_id,
        items=items,
        correlation_id="inventory-verification",
    )

    check(
        "Valid inventory request constructed",
        request.operation == "reserve",
    )

    check(
        "Checkout identifier preserved",
        request.checkoutId == checkout_id,
    )

    check(
        "Customer identifier preserved",
        request.userId == user_id,
    )

    check(
        "Items sorted deterministically",
        [item.productId for item in request.items]
        == ["prod-001", "prod-002"],
    )

    check(
        "Same checkout and operation produce same key",
        service.build_idempotency_key(
            checkout_id, "reserve"
        ) == request.idempotencyKey,
    )

    check(
        "Different operations produce different keys",
        service.build_idempotency_key(
            checkout_id, "reserve"
        ) != service.build_idempotency_key(
            checkout_id, "consume"
        ),
    )

    check(
        "Different checkouts produce different keys",
        service.build_idempotency_key(
            uuid4(), "reserve"
        ) != request.idempotencyKey,
    )

    check(
        "RPC request contains expected arguments",
        set(request.to_rpc_arguments()) == {
            "p_operation",
            "p_checkout_id",
            "p_user_id",
            "p_items",
            "p_idempotency_key",
            "p_correlation_id",
            "p_reason",
        },
    )

    invalid_items = [
        ("Empty cart rejected", []),

        (
            "Duplicate products rejected",
            [
                {"productId": "prod-001", "quantity": 1},
                {"productId": "prod-001", "quantity": 2},
            ],
        ),

        (
            "Zero quantity rejected",
            [{"productId": "prod-001", "quantity": 0}],
        ),

        (
            "Negative quantity rejected",
            [{"productId": "prod-001", "quantity": -1}],
        ),

        (
            "Excessive checkout quantity rejected",
            [{"productId": "prod-001", "quantity": 11}],
        ),

        (
            "Boolean quantity rejected",
            [{"productId": "prod-001", "quantity": True}],
        ),

        (
            "String quantity rejected",
            [{"productId": "prod-001", "quantity": "2"}],
        ),

        (
            "Fractional quantity rejected",
            [{"productId": "prod-001", "quantity": 1.5}],
        ),

        (
            "Invalid product identifier rejected",
            [{"productId": "../invalid", "quantity": 1}],
        ),

        (
            "Unexpected item fields rejected",
            [
                {
                    "productId": "prod-001",
                    "quantity": 1,
                    "price": 1,
                }
            ],
        ),
    ]

    for name, invalid in invalid_items:

        expect_rejection(
            name,
            lambda invalid=invalid: service.build_request(
                operation="reserve",
                checkout_id=checkout_id,
                user_id=user_id,
                items=invalid,
                correlation_id="inventory-verification",
            ),
        )

    expect_rejection(
        "Release without reason rejected",
        lambda: service.build_request(
            operation="release",
            checkout_id=checkout_id,
            user_id=user_id,
            items=items,
            correlation_id="inventory-verification",
        ),
    )

    expect_rejection(
        "Invalid checkout UUID rejected",
        lambda: service.build_request(
            operation="reserve",
            checkout_id="invalid-uuid",
            user_id=user_id,
            items=items,
            correlation_id="inventory-verification",
        ),
    )


# ==================================================
# RESPONSE INTEGRITY VERIFICATION
# Synthetic response fixtures, no database mutations.
# ==================================================

def verify_response_validation(
    service: InventoryService,
) -> None:

    print("\n--- RESPONSE INTEGRITY ---")

    checkout_id = uuid4()
    user_id = uuid4()

    now = datetime.now(timezone.utc)

    request = service.build_request(
        operation="reserve",
        checkout_id=checkout_id,
        user_id=user_id,
        items=[
            {
                "productId": "prod-001",
                "quantity": 2,
            }
        ],
        correlation_id="response-verification",
    )

    item = {
        "success": True,
        "operation": "reserve",
        "checkoutId": str(checkout_id),
        "userId": str(user_id),
        "productId": "prod-001",
        "reservationId": str(uuid4()),
        "reservationStatus": "reserved",
        "quantity": 2,
        "stockBefore": 45,
        "stockAfter": 45,
        "reservedBefore": 0,
        "reservedAfter": 2,
        "availableQuantity": 43,
        "inventoryVersion": 2,
        "expiresAt": (
            now + timedelta(minutes=15)
        ).isoformat(),
        "idempotencyKey": "synthetic-item-key",
        "correlationId": request.correlationId,
        "processedAt": now.isoformat(),
        "replayed": False,
    }

    response = {
        "success": True,
        "operation": "reserve",
        "checkoutId": str(checkout_id),
        "userId": str(user_id),
        "itemCount": 1,
        "totalQuantity": 2,
        "items": [item],
        "idempotencyKey": request.idempotencyKey,
        "correlationId": request.correlationId,
        "processedAt": now.isoformat(),
        "replayed": False,
    }

    validated = service.validate_batch_response(
        response,
        request,
    )

    check(
        "Valid inventory response accepted",
        validated.success is True,
    )

    replay = deepcopy(response)
    replay["replayed"] = True

    check(
        "Historical replay response accepted",
        service.validate_batch_response(
            replay, request
        ).replayed,
    )

    invalid_fields = [
        (
            "Incorrect physical stock rejected",
            "stockAfter",
            43,
        ),
        (
            "Incorrect reserved stock rejected",
            "reservedAfter",
            4,
        ),
        (
            "Incorrect available stock rejected",
            "availableQuantity",
            99,
        ),
        (
            "Negative inventory rejected",
            "stockAfter",
            -1,
        ),
        (
            "Wrong reservation status rejected",
            "reservationStatus",
            "consumed",
        ),
        (
            "Incorrect inventory version rejected",
            "inventoryVersion",
            0,
        ),
        (
            "Wrong item customer rejected",
            "userId",
            str(uuid4()),
        ),
        (
            "Wrong item checkout rejected",
            "checkoutId",
            str(uuid4()),
        ),
        (
            "Wrong response product rejected",
            "productId",
            "prod-999",
        ),
        (
            "Unexpected individual replay rejected",
            "replayed",
            True,
        ),
    ]

    for name, field, value in invalid_fields:

        invalid = deepcopy(response)
        invalid["items"][0][field] = value

        expect_rejection(
            name,
            lambda invalid=invalid:
                service.validate_batch_response(
                    invalid,
                    request,
                ),
        )

    invalid = deepcopy(response)
    invalid["totalQuantity"] = 99

    expect_rejection(
        "Incorrect batch total rejected",
        lambda: service.validate_batch_response(
            invalid, request
        ),
    )

    invalid = deepcopy(response)
    invalid["itemCount"] = 2

    expect_rejection(
        "Incorrect batch item count rejected",
        lambda: service.validate_batch_response(
            invalid, request
        ),
    )

    invalid = deepcopy(response)
    invalid["idempotencyKey"] = "incorrect-key"

    expect_rejection(
        "Incorrect response idempotency key rejected",
        lambda: service.validate_batch_response(
            invalid, request
        ),
    )

    expect_rejection(
        "Unexpected RPC response format rejected",
        lambda: service.validate_batch_response(
            [], request
        ),
    )


# ==================================================
# LIVE SUPABASE READ VERIFICATION
# ==================================================

async def verify_live_inventory(
    repository: InventoryRepository,
    service: InventoryService,
) -> None:

    print("\n--- LIVE SUPABASE INVENTORY ---")

    snapshots = await service.list_inventory_snapshots(
        limit=250
    )

    check(
        "All 200 inventory records loaded",
        len(snapshots) == 200,
    )

    check(
        "All inventory identifiers unique",
        len({
            item.productId for item in snapshots
        }) == len(snapshots),
    )

    check(
        "Original physical stock preserved",
        sum(
            item.stockQuantity for item in snapshots
        ) == 9992,
    )

    check(
        "No reserved stock remains",
        sum(
            item.reservedQuantity for item in snapshots
        ) == 0,
    )

    check(
        "Available stock totals 9992",
        sum(
            item.availableQuantity for item in snapshots
        ) == 9992,
    )

    check(
        "All inventory quantities consistent",
        all(
            item.availableQuantity
            == item.stockQuantity - item.reservedQuantity
            for item in snapshots
        ),
    )

    check(
        "All inventory versions valid",
        all(
            item.version >= 1
            for item in snapshots
        ),
    )

    unavailable = (
        await repository.get_out_of_stock_inventory(
            limit=250
        )
    )

    check(
        "Exactly eight out-of-stock products",
        len(unavailable) == 8,
    )

    check(
        "Unavailable products have zero available stock",
        all(
            item["available_quantity"] == 0
            for item in unavailable
        ),
    )

    sample = await service.get_inventory_snapshot(
        "prod-001"
    )

    check(
        "Sample product retrieved",
        sample.productId == "prod-001",
    )

    check(
        "Sample product has 45 physical units",
        sample.stockQuantity == 45,
    )

    check(
        "Sample product has 45 available units",
        sample.availableQuantity == 45,
    )

    try:

        await service.get_inventory_snapshot(
            "nonexistent-inventory-test-product"
        )

    except InventoryNotFoundError:

        check("Missing inventory handled correctly", True)

    else:

        check("Missing inventory handled correctly", False)

    first_page = await repository.list_inventory(
        limit=10,
        offset=0,
    )

    second_page = await repository.list_inventory(
        limit=10,
        offset=10,
    )

    check(
        "Inventory pagination returns correct page sizes",
        len(first_page) == len(second_page) == 10,
    )

    check(
        "Inventory pages do not overlap",
        not (
            {item["product_id"] for item in first_page}
            & {item["product_id"] for item in second_page}
        ),
    )

    movements = await repository.get_product_movements(
        "prod-001"
    )

    check(
        "Original movement evidence accessible",
        len(movements) == 1,
    )

    check(
        "Initial movement type preserved",
        len(movements) == 1
        and movements[0]["movement_type"] == "initial_stock",
    )

    checkout_id = uuid4()
    user_id = uuid4()

    reservations = await service.get_checkout_reservations(
        checkout_id=checkout_id,
        user_id=user_id,
    )

    check(
        "Unknown checkout returns no reservations",
        reservations == [],
    )

    checkout_movements = (
        await service.get_checkout_movements(
            checkout_id=checkout_id,
            user_id=user_id,
        )
    )

    check(
        "Customer-scoped movement query works",
        checkout_movements == [],
    )

    batches = (
        await repository.get_checkout_batch_operations(
            checkout_id=checkout_id,
            user_id=user_id,
        )
    )

    check(
        "Unknown checkout returns no batch evidence",
        batches == [],
    )

    request = service.build_request(
        operation="reserve",
        checkout_id=checkout_id,
        user_id=user_id,
        items=[
            {"productId": "prod-001", "quantity": 2}
        ],
        correlation_id="read-only-reconciliation-test",
    )

    reconciled = await service.reconcile_operation(
        request
    )

    check(
        "Unknown operation reconciliation returns None",
        reconciled is None,
    )

    expired = await service.discover_expired_checkouts()

    check(
        "No expired checkout candidates",
        expired == [],
    )

    # ==============================================
    # LIVE AVAILABILITY PREVIEWS
    # ==============================================

    available = await service.check_checkout_availability(
        [
            {
                "productId": "prod-001",
                "quantity": 2,
            }
        ]
    )

    check(
        "Available product passes stock preview",
        available["allHaveSufficientStock"] is True,
    )

    check(
        "Availability preview marked non-authoritative",
        available["authoritative"] is False,
    )

    unavailable_product = unavailable[0]["product_id"]

    mixed = await service.check_checkout_availability(
        [
            {
                "productId": "prod-001",
                "quantity": 2,
            },
            {
                "productId": unavailable_product,
                "quantity": 1,
            },
        ]
    )

    check(
        "Mixed available/unavailable cart rejected by preview",
        mixed["allHaveSufficientStock"] is False,
    )

    check(
        "Mixed cart returns both product results",
        mixed["itemCount"] == 2,
    )

    # ==============================================
    # CONCURRENT READ VERIFICATION
    # ==============================================

    concurrent = await asyncio.gather(
        *[
            service.get_inventory_snapshot("prod-001")
            for _ in range(10)
        ]
    )

    check(
        "Ten concurrent inventory reads succeed",
        len(concurrent) == 10,
    )

    check(
        "Concurrent inventory reads agree",
        all(
            item.stockQuantity == sample.stockQuantity
            and item.reservedQuantity
                == sample.reservedQuantity
            and item.version == sample.version
            for item in concurrent
        ),
    )

    final_snapshot = await service.get_inventory_snapshot(
        "prod-001"
    )

    check(
        "Read-only verification preserves inventory",
        final_snapshot == sample,
    )


# ==================================================
# MAIN
# ==================================================

async def main() -> None:

    print("=" * 60)
    print("AUTOHEAL AI - LIVE INVENTORY VERIFICATION")
    print("=" * 60)

    try:

        async with database_session() as database:

            repository = InventoryRepository(
                database=database
            )

            service = InventoryService(
                repository=repository
            )

            verify_request_validation(service)

            verify_response_validation(service)

            await verify_live_inventory(
                repository,
                service,
            )

    except Exception as exc:

        check(
            f"Unexpected integration error: "
            f"{type(exc).__name__}: {exc}",
            False,
        )

    passed = sum(
        result for _, result in RESULTS
    )

    total = len(RESULTS)

    print("\n" + "=" * 60)

    print(f"TOTAL: {passed}/{total} checks passed")

    print(f"FAILED: {total - passed}")

    print("DATABASE MUTATIONS: NONE")

    print("=" * 60)

    if passed != total or total == 0:

        raise SystemExit(1)

    print("INVENTORY READ INTEGRATION VERIFIED")


if __name__ == "__main__":

    asyncio.run(main())