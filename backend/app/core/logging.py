from __future__ import annotations

import logging
import re
import sys
from collections.abc import Mapping
from typing import Any

import structlog

from app.core.config import get_settings


# ============================================
# AUTOHEAL AI
# Central Structured Logging System
# ============================================

REDACTED = "[REDACTED]"

_LOGGING_CONFIGURED = False

SENSITIVE_FIELDS = frozenset({
    "password",
    "currentpassword",
    "newpassword",
    "confirmpassword",
    "authorization",
    "proxyauthorization",
    "apikey",
    "openaiapikey",
    "supabaseanonkey",
    "supabaseservicerolekey",
    "servicerolekey",
    "secretkey",
    "clientsecret",
    "accesstoken",
    "refreshtoken",
    "idtoken",
    "token",
    "jwt",
    "cookie",
    "cookies",
    "setcookie",
    "sessiontoken",
    "sessionid",
    "cardnumber",
    "carddetails",
    "cvv",
    "cvc",
    "pin",
    "upipin",
    "otp",
    "email",
    "emailaddress",
    "phone",
    "phonenumber",
    "fullname",
    "shippingaddress",
    "billingaddress",
    "address",
    "addressline1",
    "addressline2",
    "customerNote".lower(),
    "requestbody",
    "responsebody",
    "headers",
    "prompt",
    "messages",
})

SECRET_PATTERNS = (
    re.compile(
        r"(?i)\bBearer\s+[^\s,;\"']+"
    ),
    re.compile(
        r"\bsb_(?:secret|publishable)_[A-Za-z0-9_-]+"
    ),
    re.compile(
        r"\bsk-[A-Za-z0-9_-]{10,}"
    ),
    re.compile(
        r"\beyJ[A-Za-z0-9_-]+\."
        r"[A-Za-z0-9_-]+\."
        r"[A-Za-z0-9_-]+\b"
    ),
    re.compile(
        r"(?i)\b[A-Z0-9._%+-]+"
        r"@[A-Z0-9.-]+\.[A-Z]{2,}\b"
    ),
)


# ============================================
# SENSITIVE DATA PROTECTION
# ============================================

def normalize_field_name(
    field_name: str,
) -> str:

    return re.sub(
        r"[^a-z0-9]",
        "",
        field_name.lower(),
    )


def is_sensitive_field(
    field_name: str,
) -> bool:

    normalized = normalize_field_name(
        field_name
    )

    if normalized in SENSITIVE_FIELDS:
        return True

    return normalized.endswith((
        "password",
        "apikey",
        "secretkey",
        "accesstoken",
        "refreshtoken",
        "privatekey",
    ))


def redact_string(value: str) -> str:

    result = value

    for pattern in SECRET_PATTERNS:
        result = pattern.sub(
            REDACTED,
            result,
        )

    return result


def sanitize_value(
    value: Any,
    depth: int = 0,
) -> Any:

    if depth > 12:
        return "[MAX_DEPTH_REACHED]"

    if isinstance(value, Mapping):

        sanitized = {}

        for key, item in value.items():

            field_name = str(key)

            if is_sensitive_field(field_name):

                sanitized[field_name] = REDACTED

            else:

                sanitized[field_name] = sanitize_value(
                    item,
                    depth + 1,
                )

        return sanitized

    if isinstance(value, (list, tuple, set)):

        return [
            sanitize_value(item, depth + 1)
            for item in value
        ]

    if isinstance(value, str):
        return redact_string(value)

    if isinstance(value, BaseException):
        return {
            "exception_type": type(value).__name__,
        }

    if isinstance(value, bytes):
        return "[BINARY_DATA]"

    if value is None or isinstance(
        value,
        (bool, int, float),
    ):
        return value

    return f"[{type(value).__name__}]"


def redact_sensitive_data(
    logger: Any,
    method_name: str,
    event_dict: dict[str, Any],
) -> dict[str, Any]:

    return sanitize_value(event_dict)


# ============================================
# APPLICATION METADATA
# ============================================

def add_application_metadata(
    logger: Any,
    method_name: str,
    event_dict: dict[str, Any],
) -> dict[str, Any]:

    settings = get_settings()

    event_dict["service"] = "autoheal-backend"

    event_dict["app_version"] = (
        settings.app_version
    )

    event_dict["environment"] = (
        settings.app_env
    )

    return event_dict


# ============================================
# SAFE EXCEPTION PROCESSOR
# ============================================

def add_safe_exception(
    logger: Any,
    method_name: str,
    event_dict: dict[str, Any],
) -> dict[str, Any]:

    exc_info = event_dict.pop(
        "exc_info",
        None,
    )

    exception = None

    if exc_info is True:

        exception = sys.exc_info()[1]

    elif isinstance(exc_info, tuple):

        if len(exc_info) >= 2:
            exception = exc_info[1]

    elif isinstance(
        exc_info,
        BaseException,
    ):

        exception = exc_info

    if exception is not None:

        event_dict["exception_type"] = (
            type(exception).__name__
        )

        event_dict["exception_occurred"] = True

    event_dict.pop("stack_info", None)
    event_dict.pop("exception", None)

    return event_dict


# ============================================
# LOGGING CONFIGURATION
# ============================================

def configure_logging() -> None:

    global _LOGGING_CONFIGURED

    if _LOGGING_CONFIGURED:
        return

    settings = get_settings()

    log_level = getattr(
        logging,
        settings.log_level,
        logging.INFO,
    )

    shared_processors = [
        structlog.contextvars.merge_contextvars,

        structlog.stdlib.add_logger_name,

        structlog.stdlib.add_log_level,

        structlog.processors.TimeStamper(
            fmt="iso",
            utc=True,
        ),

        add_application_metadata,

        add_safe_exception,
    ]

    if settings.log_json:

        renderer = (
            structlog.processors.JSONRenderer(
                sort_keys=True,
                ensure_ascii=False,
            )
        )

    else:

        renderer = structlog.dev.ConsoleRenderer(
            colors=False,
        )

    formatter = structlog.stdlib.ProcessorFormatter(
        foreign_pre_chain=shared_processors,

        processors=[
            structlog.stdlib.ProcessorFormatter
            .remove_processors_meta,

            redact_sensitive_data,

            renderer,
        ],
    )

    handler = logging.StreamHandler(
        sys.stdout
    )

    handler.setFormatter(formatter)

    root_logger = logging.getLogger()

    root_logger.handlers.clear()

    root_logger.addHandler(handler)

    root_logger.setLevel(log_level)

    structlog.configure(
        processors=[
            structlog.stdlib.filter_by_level,

            *shared_processors,

            structlog.stdlib.ProcessorFormatter
            .wrap_for_formatter,
        ],

        logger_factory=(
            structlog.stdlib.LoggerFactory()
        ),

        wrapper_class=(
            structlog.stdlib.BoundLogger
        ),

        cache_logger_on_first_use=True,
    )

    # Avoid noisy or potentially sensitive
    # third-party network logs.

    for logger_name in (
        "httpx",
        "httpcore",
        "httpx2",
        "httpcore2",
        "openai",
        "openai.agents",
        "supabase",
        "postgrest",
        "realtime",
        "urllib3",
        "asyncio",
    ):

        logging.getLogger(
            logger_name
        ).setLevel(logging.WARNING)

    # Route server logs through our formatter.

    for logger_name in (
        "uvicorn",
        "uvicorn.error",
        "uvicorn.access",
        "fastapi",
    ):

        server_logger = logging.getLogger(
            logger_name
        )

        server_logger.handlers.clear()

        server_logger.propagate = True

        server_logger.setLevel(log_level)

    # Custom request middleware will produce
    # sanitized request logs later.

    logging.getLogger(
        "uvicorn.access"
    ).disabled = True

    _LOGGING_CONFIGURED = True


# ============================================
# LOGGER FACTORY
# ============================================

def get_logger(
    name: str = "autoheal",
) -> structlog.stdlib.BoundLogger:

    configure_logging()

    return structlog.get_logger(name)


# ============================================
# REQUEST CONTEXT
# ============================================

def bind_request_context(
    request_id: str,
    correlation_id: str | None = None,
    user_id: str | None = None,
    method: str | None = None,
    route: str | None = None,
) -> None:

    context = {
        "request_id": request_id,
    }

    if correlation_id:
        context["correlation_id"] = correlation_id

    if user_id:
        context["user_id"] = user_id

    if method:
        context["method"] = method

    if route:
        context["route"] = route

    structlog.contextvars.bind_contextvars(
        **context
    )


# ============================================
# RECOVERY CONTEXT
# ============================================

def bind_recovery_context(
    incident_id: str,
    workflow: str,
    recovery_id: str | None = None,
    attempt: int | None = None,
    correlation_id: str | None = None,
) -> None:

    context = {
        "incident_id": incident_id,
        "workflow": workflow,
    }

    if recovery_id:
        context["recovery_id"] = recovery_id

    if attempt is not None:
        context["recovery_attempt"] = attempt

    if correlation_id:
        context["correlation_id"] = correlation_id

    structlog.contextvars.bind_contextvars(
        **context
    )


# ============================================
# CONTEXT MANAGEMENT
# ============================================

def clear_logging_context() -> None:

    structlog.contextvars.clear_contextvars()


def get_logging_context() -> dict[str, Any]:

    return sanitize_value(
        structlog.contextvars.get_contextvars()
    )


# ============================================
# STARTUP LOG
# ============================================

def log_startup() -> None:

    settings = get_settings()

    logger = get_logger("autoheal.startup")

    logger.info(
        "backend_startup",
        app_name=settings.app_name,
        host=settings.host,
        port=settings.port,
        api_prefix=settings.api_prefix,
        demo_mode=settings.enable_demo_mode,
        ai_recovery=settings.enable_ai_recovery,
        real_payments=settings.enable_real_payments,
    )


# ============================================
# SHUTDOWN LOG
# ============================================

def log_shutdown() -> None:

    logger = get_logger("autoheal.shutdown")

    logger.info(
        "backend_shutdown",
        status="completed",
    )