import asyncio

from app.db.client import (
    initialize_database,
    close_database,
    get_database,
)

from app.services.recovery.worker import (
    get_recovery_worker,
)

from run_recovery_worker import (
    load_worker_configuration,
)


CHECKOUT_ID = "955aae6d-96ad-48d7-a406-75211574af35"

RECOVERY_ID = "d42e1030-1c6f-4fdf-8cf5-f8dbcafd80b8"

ORDER_ID = "786aa038-ff07-4dd7-972d-c8a1277a7755"


async def snapshot(database):

    filters = {
        "checkout_id": f"eq.{CHECKOUT_ID}",
    }

    checkout = await database.select_one(
        "checkout_transactions",
        filters={
            "id": f"eq.{CHECKOUT_ID}",
        },
    )

    incident = await database.select_one(
        "recovery_incidents",
        filters={
            "id": f"eq.{RECOVERY_ID}",
        },
    )

    payments = await database.select(
        "payment_transactions",
        filters=filters,
        limit=2,
    )

    orders = await database.select(
        "orders",
        filters=filters,
        limit=2,
    )

    reservations = await database.select(
        "inventory_reservations",
        filters=filters,
        limit=2,
    )

    captures = await database.count(
        "payment_operations",
        filters={
            **filters,
            "operation": "eq.capture",
        },
    )

    events = await database.count(
        "recovery_events",
        filters={
            "recovery_id": f"eq.{RECOVERY_ID}",
        },
    )

    evidence = await database.count(
        "recovery_evidence",
        filters={
            "recovery_id": f"eq.{RECOVERY_ID}",
        },
    )

    assert checkout is not None
    assert incident is not None

    assert checkout["status"] == "completed"
    assert checkout["payment_status"] == "paid"
    assert checkout["inventory_status"] == "consumed"

    assert incident["status"] == "resolved"

    assert len(payments) == 1
    assert len(orders) == 1
    assert len(reservations) == 1
    assert captures == 1

    assert orders[0]["id"] == ORDER_ID
    assert checkout["order_id"] == ORDER_ID
    assert payments[0]["order_id"] == ORDER_ID

    assert payments[0]["is_simulated"] is True
    assert payments[0]["status"] == "paid"

    assert payments[0]["refunded_amount_minor"] == 0

    assert reservations[0]["status"] == "consumed"

    return {
        "checkout": checkout,
        "incident": incident,
        "payments": payments,
        "orders": orders,
        "reservations": reservations,
        "captures": captures,
        "events": events,
        "evidence": evidence,
    }


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - RECOVERY IDEMPOTENCY TEST")
    print("=" * 60)

    config = load_worker_configuration()

    assert config["demo_mode"] is True
    assert config["real_payments_enabled"] is False

    print("SAFE ENVIRONMENT: PASS")

    try:

        await initialize_database()

        database = get_database()

        worker = get_recovery_worker()

        before = await snapshot(database)

        print("RESOLVED RECOVERY BASELINE: PASS")

        active_count = await database.count(
            "checkout_transactions",
            filters={
                "status": (
                    "in.(processing,recovering,"
                    "reconciliation_required)"
                ),
            },
        )

        assert active_count == 0, (
            "Unrelated active transactions exist."
        )

        assert await database.count(
            "chaos_injections",
            filters={
                "status": "eq.armed",
            },
        ) == 0

        repository = worker.repository

        due = await repository.list_due_incidents(
            limit=20,
        )

        assert len(due) == 0, (
            "Unexpected due recovery incidents."
        )

        print("NO PENDING RECOVERIES: PASS")

        for cycle in range(1, 4):

            result = await worker.run_cycle(
                demo_mode=True,
                real_payments_enabled=False,
                ai_enabled=False,
                api_key=None,
                model_name=None,
            )

            assert result["processed"] == 0
            assert result["results"] == []

            current = await snapshot(database)

            assert current == before, (
                "Resolved recovery records changed."
            )

            print(
                f"REPEATED WORKER CYCLE {cycle}/3: PASS"
            )

        metrics = worker.get_metrics()

        assert metrics["cycles"] == 3
        assert metrics["incidentsProcessed"] == 0
        assert metrics["errors"] == 0
        assert metrics["timeouts"] == 0

        print()
        print("PAYMENT COUNT: 1")
        print("PAYMENT CAPTURE COUNT: 1")
        print("ORDER COUNT: 1")
        print("INVENTORY RESERVATION: CONSUMED")
        print("ORIGINAL ORDER PRESERVED: YES")
        print("ORIGINAL PAYMENT PRESERVED: YES")
        print("RECOVERY EVENT COUNT:", before["events"])
        print("RECOVERY EVIDENCE COUNT:", before["evidence"])
        print("RECOVERY RECORDS UNCHANGED: YES")

        print()
        print("=" * 60)
        print("RECOVERY IDEMPOTENCY TEST: PASS")
        print("DUPLICATE PAYMENTS: 0")
        print("DUPLICATE ORDERS: 0")
        print("WORKER ERRORS: 0")
        print("REAL MONEY MOVED: NO")
        print("=" * 60)

    finally:

        await close_database()


if __name__ == "__main__":

    asyncio.run(main())