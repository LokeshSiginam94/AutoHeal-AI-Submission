from __future__ import annotations

import argparse
import asyncio
import logging

from app.core.config import get_settings

from app.db.client import (
    initialize_database,
    close_database,
)

from app.services.recovery.worker import (
    get_recovery_worker,
)


# ==================================================
# AUTOHEAL AI 3.0
# STANDALONE AUTONOMOUS RECOVERY WORKER
# ==================================================


logging.basicConfig(
    level=logging.INFO,
    format=(
        "%(asctime)s | "
        "%(levelname)s | "
        "%(name)s | "
        "%(message)s"
    ),
)

logger = logging.getLogger(
    "autoheal.recovery.worker"
)


def read_boolean_setting(
    settings,
    required_words,
):

    matches = []

    for name in type(settings).model_fields:

        value = getattr(settings, name)

        if (
            type(value) is bool
            and all(
                word in name.lower()
                for word in required_words
            )
        ):

            matches.append(name)

    if len(matches) != 1:

        raise RuntimeError(
            "Configuration field missing "
            "or ambiguous: "
            + ", ".join(required_words)
        )

    return getattr(
        settings,
        matches[0],
    )


def load_worker_configuration(local_ai: bool = False):

    settings = get_settings()

    demo_mode = read_boolean_setting(
        settings,
        ("demo",),
    )

    real_payments_enabled = (
        read_boolean_setting(
            settings,
            ("real", "payment"),
        )
    )

    environment = getattr(
        settings,
        "app_env",
        None,
    )

    environment = getattr(
        environment,
        "value",
        environment,
    )

    if environment not in {
        "development",
        "testing",
        "staging",
    }:

        raise RuntimeError(
            "Recovery worker requires a "
            "non-production environment."
        )

    worker = get_recovery_worker()

    worker.validate_environment(
        demo_mode,
        real_payments_enabled,
    )

    # Keep external AI calls disabled until
    # the deterministic recovery test passes.

    return {
        "environment": environment,
        "demo_mode": demo_mode,
        "real_payments_enabled": (
            real_payments_enabled
        ),
        "ai_enabled": local_ai,
        "api_key": None,
        "model_name": "qwen2.5:3b" if local_ai else None,
    }


def print_configuration(config):

    worker = get_recovery_worker()

    print()
    print("=" * 60)
    print("AUTOHEAL AI - AUTONOMOUS RECOVERY ENGINE")
    print("=" * 60)

    print(
        "ENVIRONMENT:",
        config["environment"],
    )

    print(
        "DEMO MODE:",
        config["demo_mode"],
    )

    print(
        "REAL PAYMENTS:",
        config["real_payments_enabled"],
    )

    print(
        "LOCAL OLLAMA AI ENABLED:",
        config["ai_enabled"],
    )

    print(
        "POLL INTERVAL:",
        worker.poll_interval,
        "seconds",
    )

    print(
        "CONCURRENCY:",
        worker.concurrency,
    )

    print(
        "BATCH SIZE:",
        worker.batch_size,
    )

    print(
        "RECOVERY TIMEOUT:",
        worker.timeout,
        "seconds",
    )

    print("=" * 60)
    print()


async def run_worker(config):

    worker = get_recovery_worker()

    try:

        await initialize_database()

        logger.info(
            "Recovery database initialized."
        )

        await worker.run_forever(
            demo_mode=config["demo_mode"],
            real_payments_enabled=(
                config["real_payments_enabled"]
            ),
            ai_enabled=config["ai_enabled"],
            api_key=config["api_key"],
            model_name=config["model_name"],
        )

    finally:

        worker.stop()

        await close_database()

        logger.info(
            "Recovery database closed."
        )

        logger.info(
            "Final worker metrics: %s",
            worker.get_metrics(),
        )


def main():

    parser = argparse.ArgumentParser(
        description=(
            "AutoHeal AI standalone "
            "autonomous recovery worker"
        )
    )

    mode = parser.add_mutually_exclusive_group(
        required=True
    )

    mode.add_argument(
        "--check",
        action="store_true",
        help="Validate configuration without mutations.",
    )

    mode.add_argument(
        "--run",
        action="store_true",
        help="Start the autonomous recovery worker.",
    )

    parser.add_argument(
        "--local-ai",
        action="store_true",
        help="Enable free local Ollama diagnosis.",
    )

    args = parser.parse_args()

    config = load_worker_configuration(local_ai=args.local_ai)

    print_configuration(config)

    if args.check:

        print("WORKER CONFIGURATION: PASS")
        print("SIMULATED ENVIRONMENT: VERIFIED")
        print("DATABASE RECORDS MODIFIED: NO")
        print("OPENAI API REQUESTS: NO")
        print("WORKER STARTUP CHECK: PASS")

        return

    try:

        asyncio.run(
            run_worker(config)
        )

    except KeyboardInterrupt:

        logger.info(
            "Worker stopped by operator."
        )


if __name__ == "__main__":

    main()