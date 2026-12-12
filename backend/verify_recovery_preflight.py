import asyncio

from app.db.client import (
    initialize_database,
    close_database,
    get_database,
)

from app.repositories.recovery_repository import (
    get_recovery_repository,
)

from run_recovery_worker import (
    load_worker_configuration,
)


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - RECOVERY INTEGRATION PREFLIGHT")
    print("=" * 60)

    config = load_worker_configuration()

    assert config["demo_mode"] is True
    assert config["real_payments_enabled"] is False
    assert config["ai_enabled"] is False

    print("SAFE ENVIRONMENT: PASS")

    try:

        await initialize_database()

        database = get_database()

        await database.select(
            "categories",
            columns="id",
            limit=1,
        )

        print("LIVE DATABASE CONNECTION: PASS")

        tables = [
            "checkout_transactions",
            "payment_transactions",
            "payment_operations",
            "payment_events",
            "orders",
            "order_items",
            "inventory_reservations",
            "chaos_injections",
            "recovery_incidents",
            "recovery_events",
            "recovery_evidence",
        ]

        print()
        print("DATABASE BASELINE")
        print("-" * 60)

        for table in tables:

            count = await database.count(table)

            print(f"{table:30} {count}")

        print()
        print("CHECKOUT STATE DISTRIBUTION")
        print("-" * 60)

        for status in [
            "processing",
            "recovering",
            "reconciliation_required",
            "completed",
            "failed",
        ]:

            count = await database.count(
                "checkout_transactions",
                filters={
                    "status": f"eq.{status}",
                },
            )

            print(f"{status:30} {count}")

        armed = await database.count(
            "chaos_injections",
            filters={
                "status": "eq.armed",
            },
        )

        assert armed == 0, (
            "Unexpected armed chaos injections."
        )

        print()
        print("ARMED CHAOS INJECTIONS: 0")

        repository = get_recovery_repository()

        incidents = await repository.list_due_incidents(
            limit=20,
        )

        print(
            "DUE RECOVERY INCIDENTS:",
            len(incidents),
        )

        print("RECOVERY REPOSITORY LIVE READ: PASS")

        print()
        print("=" * 60)
        print("RECOVERY INTEGRATION PREFLIGHT: PASS")
        print("DATABASE RECORDS MODIFIED: NO")
        print("PAYMENT CAPTURE REQUESTS: NO")
        print("OPENAI API REQUESTS: NO")
        print("REAL MONEY MOVED: NO")
        print("=" * 60)

    finally:

        await close_database()


if __name__ == "__main__":

    asyncio.run(main())