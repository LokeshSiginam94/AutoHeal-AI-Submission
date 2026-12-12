from __future__ import annotations

import re
from time import perf_counter
from uuid import uuid4

import structlog

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.logging import get_logger


# ============================================
# AUTOHEAL AI
# Request Tracking and Correlation Middleware
# ============================================

REQUEST_ID_HEADER = "X-Request-ID"

CORRELATION_ID_HEADER = "X-Correlation-ID"

PROCESS_TIME_HEADER = "X-Process-Time-Ms"

IDEMPOTENCY_KEY_HEADER = "Idempotency-Key"


# ============================================
# IDENTIFIER VALIDATION
# ============================================

IDENTIFIER_PATTERN = re.compile(
    r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$"
)


def is_valid_identifier(
    value: str | None,
) -> bool:

    if not isinstance(value, str):
        return False

    return bool(
        IDENTIFIER_PATTERN.fullmatch(value)
    )


# ============================================
# IDENTIFIER GENERATORS
# ============================================

def generate_request_id() -> str:

    return f"req-{uuid4().hex}"


def generate_correlation_id() -> str:

    return f"cor-{uuid4().hex}"


# ============================================
# CORRELATION ID RESOLUTION
# ============================================

def resolve_correlation_id(
    incoming_id: str | None,
) -> str:

    if is_valid_identifier(incoming_id):
        return incoming_id

    return generate_correlation_id()


# ============================================
# ROUTE IDENTIFICATION
# ============================================

def resolve_route_path(
    scope: Scope,
) -> str:

    route = scope.get("route")

    route_path = getattr(
        route,
        "path",
        None,
    )

    if isinstance(route_path, str):
        return route_path

    return "unmatched_route"


# ============================================
# REQUEST CONTEXT MIDDLEWARE
# ============================================

class RequestContextMiddleware:

    def __init__(
        self,
        app: ASGIApp,
    ) -> None:

        self.app = app

    async def __call__(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
    ) -> None:

        # Ignore non-HTTP connections.

        if scope["type"] != "http":

            await self.app(
                scope,
                receive,
                send,
            )

            return

        logger = get_logger(
            "autoheal.requests"
        )

        started_at = perf_counter()

        headers = Headers(
            scope=scope
        )

        # Generate a fresh server-controlled
        # request ID for every request.

        request_id = generate_request_id()

        correlation_id = resolve_correlation_id(
            headers.get(
                CORRELATION_ID_HEADER
            )
        )

        method = scope.get(
            "method",
            "UNKNOWN",
        )

        # ====================================
        # REQUEST STATE
        # ====================================

        state = scope.setdefault(
            "state",
            {},
        )

        state["request_id"] = request_id

        state["correlation_id"] = (
            correlation_id
        )

        state["request_started_at"] = (
            started_at
        )

        # Never log the actual idempotency key.

        state["has_idempotency_key"] = bool(
            headers.get(
                IDEMPOTENCY_KEY_HEADER
            )
            or headers.get(
                "X-Idempotency-Key"
            )
        )

        # ====================================
        # LOGGING CONTEXT
        # ====================================

        context_tokens = (
            structlog.contextvars.bind_contextvars(
                request_id=request_id,
                correlation_id=correlation_id,
                method=method,
            )
        )

        status_code = 500

        response_started = False

        response_completed = False

        request_failed = False

        # ====================================
        # RESPONSE INTERCEPTOR
        # ====================================

        async def send_with_context(
            message: Message,
        ) -> None:

            nonlocal status_code
            nonlocal response_started
            nonlocal response_completed

            if message["type"] == (
                "http.response.start"
            ):

                status_code = message["status"]

                response_started = True

                elapsed_ms = (
                    perf_counter() - started_at
                ) * 1000

                response_headers = MutableHeaders(
                    scope=message
                )

                response_headers[
                    REQUEST_ID_HEADER
                ] = request_id

                response_headers[
                    CORRELATION_ID_HEADER
                ] = correlation_id

                response_headers[
                    PROCESS_TIME_HEADER
                ] = f"{elapsed_ms:.2f}"

                response_headers[
                    "X-Content-Type-Options"
                ] = "nosniff"

            await send(message)

            if message["type"] == (
                "http.response.body"
            ):

                if not message.get(
                    "more_body",
                    False,
                ):

                    response_completed = True

        # ====================================
        # REQUEST EXECUTION
        # ====================================

        try:

            logger.info(
                "request_started",
                has_idempotency_key=state[
                    "has_idempotency_key"
                ],
            )

            await self.app(
                scope,
                receive,
                send_with_context,
            )

        except Exception as error:

            request_failed = True

            logger.error(
                "request_execution_failed",
                exception_type=type(
                    error
                ).__name__,
                route=resolve_route_path(
                    scope
                ),
                response_started=response_started,
                response_completed=response_completed,
            )

            # Preserve normal FastAPI and
            # Starlette exception handling.

            raise

        finally:

            elapsed_ms = round(
                (
                    perf_counter()
                    - started_at
                ) * 1000,
                2,
            )

            log_data = {
                "route": resolve_route_path(
                    scope
                ),
                "status_code": status_code,
                "duration_ms": elapsed_ms,
                "response_started": response_started,
                "response_completed": response_completed,
                "has_idempotency_key": state[
                    "has_idempotency_key"
                ],
            }

            try:

                if request_failed or not response_completed:

                    logger.error(
                        "request_failed",
                        **log_data,
                    )

                elif status_code >= 500:

                    logger.error(
                        "request_completed_with_server_error",
                        **log_data,
                    )

                elif status_code >= 400:

                    logger.warning(
                        "request_completed_with_client_error",
                        **log_data,
                    )

                else:

                    logger.info(
                        "request_completed",
                        **log_data,
                    )

            finally:

                # Restore the previous context.
                # Prevent request identifiers
                # from leaking into later requests.

                structlog.contextvars.reset_contextvars(
                    **context_tokens
                )


# ============================================
# REQUEST STATE HELPERS
# ============================================

def get_request_id(
    scope: Scope,
) -> str | None:

    return scope.get(
        "state",
        {},
    ).get(
        "request_id"
    )


def get_correlation_id(
    scope: Scope,
) -> str | None:

    return scope.get(
        "state",
        {},
    ).get(
        "correlation_id"
    )


def get_request_duration_ms(
    scope: Scope,
) -> float | None:

    started_at = scope.get(
        "state",
        {},
    ).get(
        "request_started_at"
    )

    if started_at is None:
        return None

    return round(
        (
            perf_counter()
            - started_at
        ) * 1000,
        2,
    )