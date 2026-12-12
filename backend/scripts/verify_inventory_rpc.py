from __future__ import annotations

import asyncio
from uuid import uuid4

from app.db.client import database_session

from app.repositories.inventory_repository import (
    InventoryRepository,
)

from app.services.inventory.inventory_service import (
    InventoryService,
)


RESULTS = []


def check(name, condition):

    passed = bool(condition)

    RESULTS.append(passed)

    print(
        f"[{'PASS' if passed else 'FAIL'}] {name}"
    )


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - LIVE INVENTORY RPC VERIFICATION")
    print("=" * 60)

    async with database_session() as database:

        repository = InventoryRepository(
            database=database
        )

        service = InventoryService(
            repository=repository
        )

        customers = await database.select(
            table="profiles",
            columns="id",
            filters={
                "role": "eq.customer",
                "status": "eq.active",
            },
            order="created_at.asc",
            limit=1,
        )

        if not customers:

            raise RuntimeError(
                "No active customer fixture found."
            )

        user_id = customers[0]["id"]

        unavailable = (
            await repository.get_out_of_stock_inventory(
                limit=20
            )
        )

        if not unavailable:

            raise RuntimeError(
                "No unavailable product fixture found."
            )

        product_id = unavailable[0]["product_id"]

        before = await service.list_inventory_snapshots(
            limit=250
        )

        movements_before = await database.count(
            table="inventory_movements"
        )

        batches_before = await database.count(
            table="inventory_batch_operations"
        )

        reservations_before = await database.count(
            table="inventory_reservations"
        )

        check(
            "Active customer fixture available",
            bool(user_id),
        )

        check(
            "Unavailable product fixture available",
            unavailable[0]["available_quantity"] == 0,
        )

        checkout_id = uuid4()

        request = service.build_request(
            operation="reserve",
            checkout_id=checkout_id,
            user_id=user_id,
            items=[
                {
                    "productId": product_id,
                    "quantity": 1,
                }
            ],
            correlation_id="live-rpc-verification",
        )

        print("\n--- LIVE RPC REJECTION ---")

        try:

            await service.execute(request)

        except Exception as exc:

            print(
                "Database rejection:",
                type(exc).__name__,
                str(exc),
            )

            check(
                "Unavailable reservation rejected",
                True,
            )

        else:

            check(
                "Unavailable reservation rejected",
                False,
            )

        evidence = await service.reconcile_operation(
            request
        )

        check(
            "Rejected operation has no successful evidence",
            evidence is None,
        )

        reservations = (
            await service.get_checkout_reservations(
                checkout_id=checkout_id,
                user_id=user_id,
            )
        )

        check(
            "Rejected checkout has no reservations",
            reservations == [],
        )

        print("\n--- CONCURRENT REJECTION TEST ---")

        requests = [
            service.build_request(
                operation="reserve",
                checkout_id=uuid4(),
                user_id=user_id,
                items=[
                    {
                        "productId": product_id,
                        "quantity": 1,
                    }
                ],
                correlation_id=f"rpc-concurrent-{index}",
            )
            for index in range(5)
        ]

        outcomes = await asyncio.gather(
            *[
                service.execute(item)
                for item in requests
            ],
            return_exceptions=True,
        )

        for index, outcome in enumerate(
            outcomes,
            start=1,
        ):

            if isinstance(outcome, Exception):

                print(
                    f"Request {index}:",
                    type(outcome).__name__,
                    str(outcome),
                )

            check(
                f"Concurrent unavailable request "
                f"{index} rejected",
                isinstance(outcome, Exception),
            )

        print("\n--- DATABASE CONSISTENCY ---")

        after = await service.list_inventory_snapshots(
            limit=250
        )

        check(
            "All inventory snapshots unchanged",
            before == after,
        )

        check(
            "Physical stock remains 9992",
            sum(
                item.stockQuantity for item in after
            ) == 9992,
        )

        check(
            "Reserved stock remains zero",
            sum(
                item.reservedQuantity for item in after
            ) == 0,
        )

        check(
            "Movement ledger unchanged",
            await database.count(
                table="inventory_movements"
            ) == movements_before,
        )

        check(
            "Batch operation ledger unchanged",
            await database.count(
                table="inventory_batch_operations"
            ) == batches_before,
        )

        check(
            "Reservation ledger unchanged",
            await database.count(
                table="inventory_reservations"
            ) == reservations_before,
        )

    passed = sum(RESULTS)
    total = len(RESULTS)

    print("\n" + "=" * 60)
    print(f"TOTAL: {passed}/{total} checks passed")
    print(f"FAILED: {total - passed}")
    print("=" * 60)

    if passed != total:

        raise SystemExit(1)

    print("RPC REJECTION AND CONSISTENCY CHECKS COMPLETE")


if __name__ == "__main__":

    asyncio.run(main())