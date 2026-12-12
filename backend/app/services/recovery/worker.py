from __future__ import annotations

import asyncio
import logging

from functools import lru_cache
from typing import Any

from app.repositories.recovery_repository import (
    get_recovery_repository,
)

from app.services.recovery.incident_detector import (
    get_incident_detector,
)

from app.services.recovery.orchestrator import (
    get_recovery_orchestrator,
)


logger = logging.getLogger(__name__)


class RecoveryWorkerError(RuntimeError):
    pass


class RecoveryWorker:

    DEFAULT_POLL_INTERVAL = 2
    DEFAULT_CONCURRENCY = 4
    DEFAULT_BATCH_SIZE = 20
    DEFAULT_TIMEOUT = 150

    def __init__(
        self,
        *,
        poll_interval: int = DEFAULT_POLL_INTERVAL,
        concurrency: int = DEFAULT_CONCURRENCY,
        batch_size: int = DEFAULT_BATCH_SIZE,
        timeout: int = DEFAULT_TIMEOUT,
    ):

        if not 1 <= poll_interval <= 60:
            raise ValueError("Invalid polling interval.")

        if not 1 <= concurrency <= 10:
            raise ValueError("Invalid worker concurrency.")

        if not 1 <= batch_size <= 100:
            raise ValueError("Invalid batch size.")

        if not 30 <= timeout <= 150:
            raise ValueError("Invalid recovery timeout.")

        self.poll_interval = poll_interval
        self.concurrency = concurrency
        self.batch_size = batch_size
        self.timeout = timeout

        self.repository = get_recovery_repository()
        self.detector = get_incident_detector()
        self.orchestrator = get_recovery_orchestrator()

        self._running = False
        self._stop_event = None

        self.metrics = {
            "cycles": 0,
            "incidentsProcessed": 0,
            "incidentsResolved": 0,
            "incidentsDeferred": 0,
            "errors": 0,
            "timeouts": 0,
        }

    @staticmethod
    def validate_environment(
        demo_mode: bool,
        real_payments_enabled: bool,
    ):

        if (
            demo_mode is not True
            or real_payments_enabled is not False
        ):

            raise RecoveryWorkerError(
                "Worker requires simulated payments."
            )

    def get_metrics(self) -> dict[str, Any]:

        return {
            **self.metrics,
            "running": self._running,
            "pollInterval": self.poll_interval,
            "concurrency": self.concurrency,
            "batchSize": self.batch_size,
            "isSimulated": True,
            "realMoneyMoved": False,
        }

    async def process_incident(
        self,
        incident,
        semaphore,
        *,
        demo_mode: bool,
        real_payments_enabled: bool,
        ai_enabled: bool,
        api_key: str | None,
        model_name: str | None,
    ):

        async with semaphore:

            self.metrics["incidentsProcessed"] += 1

            try:

                result = await asyncio.wait_for(
                    self.orchestrator.recover(
                        recovery_id=incident.id,
                        user_id=incident.userId,
                        demo_mode=demo_mode,
                        real_payments_enabled=(
                            real_payments_enabled
                        ),
                        ai_enabled=ai_enabled,
                        api_key=api_key,
                        model_name=model_name,
                    ),
                    timeout=self.timeout,
                )

                if (
                    result.get("status") == "resolved"
                    and result.get("verified") is True
                ):

                    self.metrics[
                        "incidentsResolved"
                    ] += 1

                elif result.get("status") != "resolved":

                    self.metrics[
                        "incidentsDeferred"
                    ] += 1

                logger.info(
                    "Recovery incident %s: %s",
                    incident.id,
                    result.get("status"),
                )

                return result

            except asyncio.TimeoutError:

                self.metrics["timeouts"] += 1

                logger.warning(
                    "Recovery timed out: %s",
                    incident.id,
                )

                # Do not release or overwrite the lease.
                # The database remains authoritative.

                return {
                    "recoveryId": str(incident.id),
                    "status": "deferred",
                    "reason": "worker_timeout",
                }

            except asyncio.CancelledError:

                raise

            except Exception as exc:

                self.metrics["errors"] += 1

                logger.warning(
                    "Recovery worker error: %s",
                    type(exc).__name__,
                )

                return {
                    "recoveryId": str(incident.id),
                    "status": "deferred",
                    "reason": "worker_error",
                }

    async def run_cycle(
        self,
        *,
        demo_mode: bool = False,
        real_payments_enabled: bool = True,
        ai_enabled: bool = False,
        api_key: str | None = None,
        model_name: str | None = None,
    ):


        # AUTOHEAL_PASSPORT_RETRY_V1
        import asyncio as passport_asyncio
        import logging as passport_logging
        import time as passport_time

        from app.db.client import (
            get_database as get_passport_database,
        )

        if (
            demo_mode is True
            and real_payments_enabled is False
        ):
            passport_now = passport_time.monotonic()

            passport_last_retry = getattr(
                self,
                "_passport_last_retry",
                None,
            )

            if (
                passport_last_retry is None
                or passport_now - passport_last_retry >= 60
            ):
                self._passport_last_retry = passport_now

                try:
                    passport_retry_result = (
                        await passport_asyncio.wait_for(
                            get_passport_database().rpc(
                                "retry_missing_recovery_passports",
                                {"p_limit": 10},
                            ),
                            timeout=25,
                        )
                    )

                    if not isinstance(
                        passport_retry_result, dict
                    ):
                        raise RuntimeError(
                            "Invalid Passport retry response."
                        )

                    if passport_retry_result.get(
                        "success"
                    ) is not True:
                        passport_logging.getLogger(
                            "autoheal.passport.retry"
                        ).warning(
                            "Passport retry reported failures."
                        )

                    elif passport_retry_result.get(
                        "generated", 0
                    ) > 0:
                        passport_logging.getLogger(
                            "autoheal.passport.retry"
                        ).info(
                            "Missing Passports generated: %s",
                            passport_retry_result["generated"],
                        )

                except Exception as passport_error:
                    passport_logging.getLogger(
                        "autoheal.passport.retry"
                    ).warning(
                        "Passport retry deferred: %s",
                        type(passport_error).__name__,
                    )

        self.validate_environment(
            demo_mode,
            real_payments_enabled,
        )

        self.metrics["cycles"] += 1

        detection = (
            await self.detector.detect_pending_incidents(
                limit=self.batch_size
            )
        )

        incidents = (
            await self.repository.list_due_incidents(
                limit=self.batch_size
            )
        )

        unique_incidents = {}

        for incident in incidents:

            if (
                incident.customerActionRequired
                or incident.manualReviewRequired
            ):
                continue

            if incident.status.value in {
                "resolved",
                "failed",
            }:
                continue

            unique_incidents[
                str(incident.id)
            ] = incident

        if not unique_incidents:

            return {
                "detected": detection,
                "processed": 0,
                "results": [],
            }

        semaphore = asyncio.Semaphore(
            self.concurrency
        )

        tasks = [

            self.process_incident(
                incident,
                semaphore,
                demo_mode=demo_mode,
                real_payments_enabled=(
                    real_payments_enabled
                ),
                ai_enabled=ai_enabled,
                api_key=api_key,
                model_name=model_name,
            )

            for incident in unique_incidents.values()
        ]

        results = await asyncio.gather(*tasks)

        return {
            "detected": detection,
            "processed": len(results),
            "results": results,
        }

    async def run_forever(
        self,
        *,
        demo_mode: bool = False,
        real_payments_enabled: bool = True,
        ai_enabled: bool = False,
        api_key: str | None = None,
        model_name: str | None = None,
    ):

        self.validate_environment(
            demo_mode,
            real_payments_enabled,
        )

        if self._running:

            raise RecoveryWorkerError(
                "Recovery worker is already running."
            )

        self._stop_event = asyncio.Event()
        self._running = True

        consecutive_errors = 0

        logger.info(
            "AutoHeal recovery worker started."
        )

        try:

            while not self._stop_event.is_set():

                delay = self.poll_interval

                try:

                    await self.run_cycle(
                        demo_mode=demo_mode,
                        real_payments_enabled=(
                            real_payments_enabled
                        ),
                        ai_enabled=ai_enabled,
                        api_key=api_key,
                        model_name=model_name,
                    )

                    consecutive_errors = 0

                except asyncio.CancelledError:

                    raise

                except Exception as exc:

                    self.metrics["errors"] += 1

                    consecutive_errors += 1

                    delay = min(
                        60,
                        self.poll_interval
                        * 2 ** min(
                            consecutive_errors,
                            5,
                        ),
                    )

                    logger.warning(
                        "Worker cycle failed: %s",
                        type(exc).__name__,
                    )

                try:

                    await asyncio.wait_for(
                        self._stop_event.wait(),
                        timeout=delay,
                    )

                except asyncio.TimeoutError:

                    pass

        finally:

            self._running = False

            logger.info(
                "AutoHeal recovery worker stopped."
            )

    def stop(self):

        if self._stop_event is not None:

            self._stop_event.set()


@lru_cache(maxsize=1)
def get_recovery_worker():

    return RecoveryWorker()


__all__ = [
    "RecoveryWorker",
    "RecoveryWorkerError",
    "get_recovery_worker",
]