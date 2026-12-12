import asyncio
import json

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


DEMO_USER_ID = (
    "63097960-7160-4ef8-9579-f8743e3a44ea"
)


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - AUTONOMOUS RECOVERY DEMO")
    print("=" * 60)

    config = load_worker_configuration()

    assert config["demo_mode"] is True
    assert config["real_payments_enabled"] is False

    print("SAFE ENVIRONMENT: PASS")

    try:

        await initialize_database()

        database = get_database()

        worker = get_recovery_worker()

        checkouts = await database.select(
            "checkout_transactions",
            filters={
                "user_id": f"eq.{DEMO_USER_ID}",
                "idempotency_key": "like.recovery-test-*",
            },
            limit=2,
        )

        assert len(checkouts) == 1, (
            "Exactly one demo checkout is required."
        )

        checkout = checkouts[0]

        checkout_id = checkout["id"]

        assert checkout["status"] == "recovering"
        assert checkout["payment_status"] == "paid"
        assert checkout["inventory_status"] == "reserved"
        assert checkout["order_id"] is None
        assert checkout["recovery_id"] is not None
        assert checkout["lease_token"] is None

        print("DEMO CHECKPOINT: PASS")
        print("CHECKOUT ID:", checkout_id)
        print("RECOVERY ID:", checkout["recovery_id"])

        # Ensure no unrelated transactions are processed.

        active_count = await database.count(
            "checkout_transactions",
            filters={
                "status": (
                    "in.(processing,recovering,"
                    "reconciliation_required)"
                ),
            },
        )

        assert active_count == 1, (
            "Unrelated active checkouts detected."
        )

        incidents = await database.select(
            "recovery_incidents",
            columns="id",
            limit=2,
        )

        assert all(
            str(item["id"]) == str(checkout["recovery_id"])
            for item in incidents
        ), "Unrelated recovery incidents detected."

        assert await database.count(
            "chaos_injections",
            filters={"status": "eq.armed"},
        ) == 0

        filters = {
            "checkout_id": f"eq.{checkout_id}",
        }

        payments = await database.select(
            "payment_transactions",
            filters=filters,
            limit=2,
        )

        assert len(payments) == 1

        payment = payments[0]

        assert payment["is_simulated"] is True
        assert payment["provider"] == "autoheal_simulator"
        assert payment["status"] == "paid"
        assert payment["refunded_amount_minor"] == 0

        payment_id = payment["id"]

        captures_before = await database.count(
            "payment_operations",
            filters={
                **filters,
                "operation": "eq.capture",
            },
        )

        assert captures_before == 1

        assert await database.count(
            "orders",
            filters=filters,
        ) == 0

        reservations = await database.select(
            "inventory_reservations",
            filters=filters,
            limit=2,
        )

        from datetime import datetime, timezone

        assert len(reservations) == 1

        reservation = reservations[0]

        assert reservation["status"] == "reserved"

        expires_at = datetime.fromisoformat(
            reservation["expires_at"].replace(
                "Z", "+00:00"
            )
        )

        remaining = (
            expires_at - datetime.now(timezone.utc)
        ).total_seconds()

        assert remaining > 180, (
            "Reservation expired or insufficient time "
            "remains. Do not execute recovery."
        )

        print("SIMULATED PAYMENT INTEGRITY: PASS")
        print("RESERVATION VALIDITY: PASS")
        print("DUPLICATE PAYMENT BASELINE: PASS")

        print()
        print("STARTING CONTROLLED RECOVERY CYCLE...")
        print()

        result = await worker.run_cycle(
            demo_mode=True,
            real_payments_enabled=False,
            ai_enabled=False,
            api_key=None,
            model_name=None,
        )

        print("WORKER CYCLE COMPLETED")

        print("INCIDENTS PROCESSED:", result["processed"])

        for item in result["results"]:

            print(
                json.dumps(
                    {
                        "recoveryId": item.get("recoveryId"),
                        "status": item.get("status"),
                        "verified": item.get("verified"),
                        "reason": item.get("reason"),
                    },
                    default=str,
                    indent=2,
                )
            )

        print()
        print("WORKER METRICS:")
        print(worker.get_metrics())

        # Independently read persisted database state.

        final_checkout = await database.select_one(
            "checkout_transactions",
            filters={
                "id": f"eq.{checkout_id}",
            },
        )

        final_payments = await database.select(
            "payment_transactions",
            filters=filters,
            limit=2,
        )

        final_orders = await database.select(
            "orders",
            filters=filters,
            limit=2,
        )

        captures_after = await database.count(
            "payment_operations",
            filters={
                **filters,
                "operation": "eq.capture",
            },
        )

        assert len(final_payments) == 1

        assert final_payments[0]["id"] == payment_id

        assert captures_after == captures_before

        assert len(final_orders) <= 1

        print()
        print("=" * 60)
        print("POST-RECOVERY DATABASE VERIFICATION")
        print("=" * 60)

        print("CHECKOUT STATUS:", final_checkout["status"])
        print("PAYMENT STATUS:", final_checkout["payment_status"])
        print("INVENTORY STATUS:", final_checkout["inventory_status"])
        print("PAYMENT COUNT:", len(final_payments))
        print("PAYMENT CAPTURE COUNT:", captures_after)
        print("ORDER COUNT:", len(final_orders))
        print("ORIGINAL PAYMENT PRESERVED: YES")
        print("DUPLICATE PAYMENT: NO")

        incident = await database.select_one(
            "recovery_incidents",
            filters={
                "id": f"eq.{checkout['recovery_id']}",
            },
        )

        incident_status = (
            incident.get("status")
            if incident else "not_registered"
        )

        print("RECOVERY INCIDENT STATUS:", incident_status)

        completed = (
            final_checkout["status"] == "completed"
            and final_checkout["payment_status"] == "paid"
            and final_checkout["inventory_status"] == "consumed"
            and len(final_orders) == 1
            and incident_status == "resolved"
            and final_checkout["order_id"] == final_orders[0]["id"]
            and final_payments[0]["order_id"] == final_orders[0]["id"]
            and final_orders[0]["total_minor"] == payment["amount_minor"]
        )

        if completed:

            print("ORDER ID:", final_orders[0]["id"])
            print("AUTONOMOUS RECOVERY DEMO: PASS")

        else:

            print("AUTONOMOUS RECOVERY DEMO: INCOMPLETE")
            print("Inspect recovery state before retrying.")

        print("OPENAI AGENT ENABLED: NO")
        print("REAL MONEY MOVED: NO")
        print("=" * 60)

    finally:

        await close_database()


if __name__ == "__main__":

    asyncio.run(main())