from __future__ import annotations

import re

from typing import Any

from starlette.datastructures import MutableHeaders
from starlette.requests import Request
from starlette.types import (
    ASGIApp,
    Message,
    Receive,
    Scope,
    Send,
)

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.responses import error_response


# ============================================
# AUTOHEAL AI
# Request Security Middleware
# ============================================

settings = get_settings()

logger = get_logger("autoheal.security")


# ============================================
# SECURITY CONSTANTS
# ============================================

CONTENT_LENGTH_PATTERN = re.compile(
    r"^[0-9]{1,20}$"
)

DEFAULT_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "X-XSS-Protection": "0",
    "Permissions-Policy": (
        "camera=(), microphone=(), geolocation=()"
    ),
    "Cross-Origin-Opener-Policy": "same-origin",
    "X-Permitted-Cross-Domain-Policies": "none",
}


# ============================================
# CONTENT LENGTH VALIDATION
# ============================================

def parse_content_length(
    values: list[str],
) -> int | None:

    if not values:

        return None

    if len(values) != 1:

        raise ValueError(
            "Multiple Content-Length headers."
        )

    value = values[0].strip()

    if not CONTENT_LENGTH_PATTERN.fullmatch(
        value
    ):

        raise ValueError(
            "Invalid Content-Length header."
        )

    return int(value)


# ============================================
# SECURITY HEADER APPLICATION
# ============================================

def apply_security_headers(
    message: Message,
    production: bool = False,
) -> None:

    headers = MutableHeaders(
        scope=message
    )

    for name, value in (
        DEFAULT_SECURITY_HEADERS.items()
    ):

        headers[name] = value

    if production:

        headers["Strict-Transport-Security"] = (
            "max-age=31536000"
        )

    content_type = headers.get(
        "content-type",
        "",
    ).lower()

    if (
        "application/json" in content_type
        or "+json" in content_type
    ):

        headers["Cache-Control"] = (
            "no-store"
        )

        headers["Pragma"] = "no-cache"

        headers["Content-Security-Policy"] = (
            "default-src 'none'; "
            "frame-ancestors 'none'; "
            "base-uri 'none'"
        )


# ============================================
# REQUEST SECURITY MIDDLEWARE
# ============================================

class SecurityMiddleware:

    def __init__(
        self,
        app: ASGIApp,
        max_body_bytes: int | None = None,
        production: bool | None = None,
    ) -> None:

        self.app = app

        self.max_body_bytes = (
            settings.max_request_body_bytes
            if max_body_bytes is None
            else max_body_bytes
        )

        self.production = (
            settings.is_production
            if production is None
            else production
        )

        if self.max_body_bytes <= 0:

            raise ValueError(
                "Maximum body size must be positive."
            )

    # ========================================
    # STANDARD SECURITY ERROR RESPONSE
    # ========================================

    async def _reject(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
        message: str,
        code: str,
        status_code: int,
        details: dict[str, Any] | None = None,
    ) -> None:

        request = Request(scope)

        logger.warning(
            "request_security_rejected",
            method=scope.get("method"),
            error_code=code,
            status_code=status_code,
        )

        response = error_response(
            message=message,
            code=code,
            status_code=status_code,
            details=details,
            request=request,
        )

        await response(
            scope,
            receive,
            send,
        )

    # ========================================
    # MAIN ASGI REQUEST HANDLER
    # ========================================

    async def __call__(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
    ) -> None:

        if scope["type"] != "http":

            await self.app(
                scope,
                receive,
                send,
            )

            return

        # ====================================
        # RESPONSE SECURITY HEADERS
        # ====================================

        async def secure_send(
            message: Message,
        ) -> None:

            if (
                message["type"]
                == "http.response.start"
            ):

                apply_security_headers(
                    message,
                    production=self.production,
                )

            await send(message)

        # ====================================
        # REQUEST HEADER EXTRACTION
        # ====================================

        request_headers = scope.get(
            "headers",
            [],
        )

        content_lengths = [
            value.decode("latin-1")
            for name, value in request_headers
            if name.lower() == b"content-length"
        ]

        transfer_encodings = [
            value.decode("latin-1")
            for name, value in request_headers
            if name.lower() == b"transfer-encoding"
        ]

        content_encodings = [
            value.decode("latin-1")
            for name, value in request_headers
            if name.lower() == b"content-encoding"
        ]

        # ====================================
        # CONTENT LENGTH VALIDATION
        # ====================================

        try:

            declared_length = (
                parse_content_length(
                    content_lengths
                )
            )

        except ValueError:

            await self._reject(
                scope,
                receive,
                secure_send,
                message=(
                    "Invalid request body length."
                ),
                code="INVALID_CONTENT_LENGTH",
                status_code=400,
            )

            return

        # ====================================
        # AMBIGUOUS REQUEST FRAMING
        # ====================================

        if (
            content_lengths
            and transfer_encodings
        ):

            await self._reject(
                scope,
                receive,
                secure_send,
                message=(
                    "Ambiguous request body framing."
                ),
                code="INVALID_REQUEST_FRAMING",
                status_code=400,
            )

            return

        # ====================================
        # UNSUPPORTED REQUEST COMPRESSION
        # ====================================

        if content_encodings and (
            len(content_encodings) != 1
            or content_encodings[0]
            .strip()
            .lower() != "identity"
        ):

            await self._reject(
                scope,
                receive,
                secure_send,
                message=(
                    "Compressed request bodies "
                    "are not supported."
                ),
                code="UNSUPPORTED_CONTENT_ENCODING",
                status_code=415,
            )

            return

        # ====================================
        # DECLARED BODY SIZE PROTECTION
        # ====================================

        if (
            declared_length is not None
            and declared_length
            > self.max_body_bytes
        ):

            await self._reject(
                scope,
                receive,
                secure_send,
                message=(
                    "Request body exceeds "
                    "the permitted size."
                ),
                code="REQUEST_BODY_TOO_LARGE",
                status_code=413,
                details={
                    "maxBodyBytes": (
                        self.max_body_bytes
                    ),
                },
            )

            return

        # ====================================
        # ACTUAL BODY SIZE VERIFICATION
        # ====================================

        # Read the complete bounded request body
        # before passing it to business services.
        #
        # This prevents oversized chunked bodies
        # from bypassing the declared-size check.

        body = bytearray()

        while True:

            incoming = await receive()

            if (
                incoming["type"]
                == "http.disconnect"
            ):

                logger.debug(
                    "request_disconnected"
                )

                return

            if (
                incoming["type"]
                != "http.request"
            ):

                continue

            chunk = incoming.get(
                "body",
                b"",
            )

            if (
                len(body) + len(chunk)
                > self.max_body_bytes
            ):

                await self._reject(
                    scope,
                    receive,
                    secure_send,
                    message=(
                        "Request body exceeds "
                        "the permitted size."
                    ),
                    code="REQUEST_BODY_TOO_LARGE",
                    status_code=413,
                    details={
                        "maxBodyBytes": (
                            self.max_body_bytes
                        ),
                    },
                )

                return

            body.extend(chunk)

            if not incoming.get(
                "more_body",
                False,
            ):

                break

        # ====================================
        # BODY LENGTH CONSISTENCY
        # ====================================

        if (
            declared_length is not None
            and declared_length != len(body)
        ):

            await self._reject(
                scope,
                receive,
                secure_send,
                message=(
                    "Request body length does "
                    "not match Content-Length."
                ),
                code="CONTENT_LENGTH_MISMATCH",
                status_code=400,
            )

            return

        # ====================================
        # REPLAY VALIDATED REQUEST BODY
        # ====================================

        validated_body = bytes(body)

        del body

        body_delivered = False

        async def validated_receive() -> Message:

            nonlocal body_delivered

            if not body_delivered:

                body_delivered = True

                return {
                    "type": "http.request",
                    "body": validated_body,
                    "more_body": False,
                }

            return await receive()

        # ====================================
        # FORWARD SECURE REQUEST
        # ====================================

        await self.app(
            scope,
            validated_receive,
            secure_send,
        )


# ============================================
# SECURITY CONFIGURATION SUMMARY
# ============================================

def get_security_configuration() -> dict[str, Any]:

    return {
        "maxBodyBytes": (
            settings.max_request_body_bytes
        ),
        "securityHeadersEnabled": True,
        "compressedRequestsAllowed": False,
        "bodySizeValidationEnabled": True,
        "contentLengthValidationEnabled": True,
        "jsonCacheProtectionEnabled": True,
        "hstsEnabled": settings.is_production,
    }
