import asyncio

from app.db.client import (
    initialize_database,
    close_database,
    get_database,
)

from app.services.recovery.worker import (
    get_recovery_worker,
    RecoveryWorkerError,
)

from run_recovery_worker import (
    load_worker_configuration,
)


TRACKED_TABLES = (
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
)


async def get_baseline(database):

    return {
        table: await database.count(table)
        for table in TRACKED_TABLES
    }


async def main():

    print("=" * 60)
    print("AUTOHEAL AI - LIVE WORKER BEHAVIORAL TEST")
    print("=" * 60)

    config = load_worker_configuration()

    worker = get_recovery_worker()

    # Test 1: Reject unsafe environments.

    unsafe_cases = [
        (False, False),
        (True, True),
        (False, True),
    ]

    for demo_mode, real_payments in unsafe_cases:

        try:

            worker.validate_environment(
                demo_mode,
                real_payments,
            )

        except RecoveryWorkerError:

            continue

        raise AssertionError(
            "Unsafe environment was accepted."
        )

    print("UNSAFE ENVIRONMENT REJECTION: 3/3")

    try:

        await initialize_database()

        database = get_database()

        before = await get_baseline(database)

        assert all(
            count == 0
            for count in before.values()
        ), (
            "Database is no longer empty. "
            "Stopping before worker execution."
        )

        print("CLEAN DATABASE BASELINE: PASS")

        # Test 2: Run three actual worker cycles.

        initial_metrics = worker.get_metrics()

        for cycle in range(1, 4):

            result = await worker.run_cycle(
                demo_mode=config["demo_mode"],
                real_payments_enabled=(
                    config["real_payments_enabled"]
                ),
                ai_enabled=False,
                api_key=None,
                model_name=None,
            )

            assert result["processed"] == 0

            assert result["results"] == []

            print(
                f"LIVE WORKER CYCLE {cycle}/3: PASS"
            )

        # Test 3: Verify worker counters.

        metrics = worker.get_metrics()

        assert (
            metrics["cycles"]
            - initial_metrics["cycles"]
            == 3
        )

        assert metrics["incidentsProcessed"] == 0

        assert metrics["incidentsResolved"] == 0

        assert metrics["errors"] == 0

        assert metrics["timeouts"] == 0

        print("WORKER METRICS VALIDATION: PASS")

        # Test 4: Verify database consistency.

        after = await get_baseline(database)

        assert before == after, (
            "Unexpected database count changes."
        )

        print("DATABASE BASELINE CONSISTENCY: 11/11")

        # Test 5: Verify graceful worker shutdown.

        task = asyncio.create_task(
            worker.run_forever(
                demo_mode=config["demo_mode"],
                real_payments_enabled=(
                    config["real_payments_enabled"]
                ),
                ai_enabled=False,
            )
        )

        try:

            for _ in range(100):

                if worker.get_metrics()["running"]:
                    break

                await asyncio.sleep(0.05)

            assert worker.get_metrics()["running"]

            worker.stop()

            await asyncio.wait_for(
                task,
                timeout=60,
            )

        finally:

            if not task.done():

                task.cancel()

                await asyncio.gather(
                    task,
                    return_exceptions=True,
                )

        assert not worker.get_metrics()["running"]

        assert worker.get_metrics()["errors"] == 0

        assert await get_baseline(database) == before

        print("WORKER START AND STOP: PASS")

        print()
        print("FINAL WORKER METRICS:")
        print(worker.get_metrics())

        print()
        print("=" * 60)
        print("LIVE WORKER BEHAVIORAL TEST: PASS")
        print("DATABASE ROW COUNTS UNCHANGED: YES")
        print("OPENAI API REQUESTS: NO")
        print("PAYMENT CAPTURE REQUESTS: NO")
        print("REAL MONEY MOVED: NO")
        print("=" * 60)

    finally:

        await close_database()


if __name__ == "__main__":

    asyncio.run(main())