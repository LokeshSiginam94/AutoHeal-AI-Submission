from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp

from app.core.config import get_settings

from app.core.exceptions import (
    register_exception_handlers,
)

from app.core.logging import (
    configure_logging,
    get_logger,
    log_startup,
    log_shutdown,
    clear_logging_context,
)

from app.core.responses import (
    success_response,
    error_response,
)

from app.db.client import (
    initialize_database,
    close_database,
    database_client,
)

from app.middleware.request_context import (
    RequestContextMiddleware,
)

from app.middleware.security import (
    SecurityMiddleware,
    get_security_configuration,
)

from app.security.authentication import (
    get_authentication_configuration,
)

from app.security.authorization import (
    get_authorization_configuration,
)

from app.api.v1.router import (
    create_api_router,
)


# ============================================
# AUTOHEAL AI
# Main FastAPI Application
# Database, Security and API Integration
# ============================================

settings = get_settings()

configure_logging()

logger = get_logger("autoheal.main")


# ============================================
# API DOCUMENTATION TAGS
# ============================================

OPENAPI_TAGS = [
    {
        "name": "System",
        "description": (
            "Application status, health and readiness."
        ),
    },
    {
        "name": "Authentication",
        "description": (
            "Customer authentication and authorization."
        ),
    },
    {
        "name": "Customers",
        "description": (
            "Customer profiles and saved addresses."
        ),
    },
    {
        "name": "Products",
        "description": (
            "Product catalog and product discovery."
        ),
    },
    {
        "name": "Categories",
        "description": "Product category management.",
    },
    {
        "name": "Inventory",
        "description": (
            "Stock availability and inventory integrity."
        ),
    },
    {
        "name": "Cart",
        "description": "Shopping cart operations.",
    },
    {
        "name": "Checkout",
        "description": (
            "Checkout validation and transaction processing."
        ),
    },
    {
        "name": "Payments",
        "description": (
            "Simulated payments and reconciliation."
        ),
    },
    {
        "name": "Orders",
        "description": (
            "Order creation, tracking and management."
        ),
    },
    {
        "name": "Recovery",
        "description": (
            "Autonomous workflow recovery operations."
        ),
    },
    {
        "name": "Recovery Passport",
        "description": (
            "Recovery evidence and verification results."
        ),
    },
    {
        "name": "Notifications",
        "description": (
            "Customer notification services."
        ),
    },
    {
        "name": "Chaos Engineering",
        "description": (
            "Controlled demo failure simulation."
        ),
    },
    {
        "name": "Admin",
        "description": (
            "Administrative and operational services."
        ),
    },
]


# ============================================
# DATABASE STATUS CHECK
# ============================================

async def check_database_status(
    application: FastAPI,
) -> dict:

    try:

        if not database_client.is_connected:

            result = await initialize_database()

        else:

            result = await (
                database_client.health_check()
            )

        application.state.database_ready = bool(
            result.get("healthy", False)
        )

        return result

    except Exception as error:

        application.state.database_ready = False

        logger.error(
            "database_status_check_failed",
            exception_type=type(error).__name__,
        )

        return {
            "healthy": False,
            "status": "unavailable",
            "latencyMs": None,
        }


# ============================================
# APPLICATION LIFESPAN
# ============================================

@asynccontextmanager
async def lifespan(
    application: FastAPI,
) -> AsyncIterator[None]:

    application.state.started = False

    application.state.database_ready = False

    application.state.recovery_ready = False

    try:

        configure_logging()

        log_startup()

        logger.info(
            "application_initializing",
            environment=settings.app_env,
            demo_mode=settings.enable_demo_mode,
        )

        # ====================================
        # SECURITY CONFIGURATION
        # ====================================

        security_config = (
            get_security_configuration()
        )

        logger.info(
            "security_configuration_initialized",
            max_body_bytes=security_config[
                "maxBodyBytes"
            ],
            security_headers_enabled=True,
            compressed_requests_allowed=False,
            hsts_enabled=security_config[
                "hstsEnabled"
            ],
        )

        # ====================================
        # AUTHENTICATION CONFIGURATION
        # ====================================

        authentication_config = (
            get_authentication_configuration()
        )

        logger.info(
            "authentication_configuration_initialized",
            provider=authentication_config[
                "provider"
            ],
            authentication_type=authentication_config[
                "authenticationType"
            ],
            verification_mode=authentication_config[
                "verificationMode"
            ],
            tls_verification=authentication_config[
                "tlsVerification"
            ],
            trust_client_role=False,
        )

        # ====================================
        # AUTHORIZATION CONFIGURATION
        # ====================================

        authorization_config = (
            get_authorization_configuration()
        )

        logger.info(
            "authorization_configuration_initialized",
            authorization_type=authorization_config[
                "authorizationType"
            ],
            role_source=authorization_config[
                "roleSource"
            ],
            total_permissions=authorization_config[
                "totalPermissions"
            ],
            role_permission_counts=authorization_config[
                "rolePermissionCounts"
            ],
            suspended_account_protection=True,
            inactive_account_protection=True,
        )

        # ====================================
        # CENTRAL API ROUTER
        # ====================================

        logger.info(
            "central_api_router_initialized",
            api_prefix=settings.api_prefix,
        )

        # ====================================
        # INITIALIZE SUPABASE DATABASE
        # ====================================

        database_health = await (
            check_database_status(application)
        )

        if database_health["healthy"]:

            logger.info(
                "database_startup_verified",
                database_ready=True,
                latency_ms=database_health.get(
                    "latencyMs"
                ),
            )

        else:

            logger.warning(
                "database_startup_unavailable",
                database_ready=False,
            )

        # ====================================
        # RECOVERY ENGINE INITIALIZATION
        # ====================================

        application.state.recovery_ready = False

        # ====================================
        # APPLICATION STARTUP COMPLETE
        # ====================================

        application.state.started = True

        logger.info(
            "application_started",
            database_ready=(
                application.state.database_ready
            ),
            recovery_ready=(
                application.state.recovery_ready
            ),
        )

        yield

    finally:

        application.state.started = False

        application.state.database_ready = False

        application.state.recovery_ready = False

        logger.info(
            "application_shutting_down"
        )

        try:

            await close_database()

        except Exception as error:

            logger.error(
                "database_shutdown_failed",
                exception_type=type(error).__name__,
            )

        finally:

            log_shutdown()

            clear_logging_context()


# ============================================
# FASTAPI APPLICATION FACTORY
# ============================================

def create_fastapi_application() -> FastAPI:

    documentation_enabled = (
        not settings.is_production
    )

    application = FastAPI(
        title="AutoHeal AI API",

        description=(
            "AutoHeal AI is an autonomous workflow "
            "reliability and recovery platform.\n\n"
            "This API powers the AutoHeal customer "
            "website, Android application and "
            "administrative dashboard.\n\n"
            "All payments in this prototype are "
            "simulated. No real money is processed."
        ),

        version=settings.app_version,

        debug=False,

        docs_url=(
            "/docs"
            if documentation_enabled
            else None
        ),

        redoc_url=(
            "/redoc"
            if documentation_enabled
            else None
        ),

        openapi_url=(
            "/openapi.json"
            if documentation_enabled
            else None
        ),

        openapi_tags=OPENAPI_TAGS,

        lifespan=lifespan,

        redirect_slashes=False,
    )

    application.state.started = False

    application.state.database_ready = False

    application.state.recovery_ready = False

    # ========================================
    # REGISTER EXCEPTION HANDLERS
    # ========================================

    register_exception_handlers(
        application
    )

    # ========================================
    # ROOT ENDPOINT
    # ========================================

    @application.get(
        "/",
        tags=["System"],
        summary="AutoHeal AI API information",
    )
    async def root(
        request: Request,
    ) -> JSONResponse:

        return success_response(
            message="Welcome to AutoHeal AI API.",
            data={
                "name": settings.app_name,
                "version": settings.app_version,
                "status": "online",
                "apiPrefix": settings.api_prefix,
                "demoMode": settings.enable_demo_mode,
                "documentation": (
                    "/docs"
                    if documentation_enabled
                    else None
                ),
            },
            request=request,
        )

    # ========================================
    # API ROOT ENDPOINT
    # ========================================

    @application.get(
        settings.api_prefix,
        tags=["System"],
        summary="API version information",
    )
    async def api_root(
        request: Request,
    ) -> JSONResponse:

        return success_response(
            message="AutoHeal AI API is online.",
            data={
                "service": "autoheal-backend",
                "version": settings.app_version,
                "apiVersion": "v1",
                "status": "online",
                "demoMode": settings.enable_demo_mode,
                "realPayments": False,
            },
            request=request,
        )

    # ========================================
    # LIVENESS ENDPOINT
    # ========================================

    @application.get(
        "/health",
        tags=["System"],
        summary="Application liveness check",
    )
    async def health(
        request: Request,
    ) -> JSONResponse:

        return success_response(
            message="Application is alive.",
            data={
                "status": "healthy",
                "service": "autoheal-backend",
                "version": settings.app_version,
            },
            request=request,
        )

    # ========================================
    # VERSIONED LIVENESS ENDPOINT
    # ========================================

    @application.get(
        f"{settings.api_prefix}/health",
        tags=["System"],
        summary="Versioned application health check",
    )
    async def api_health(
        request: Request,
    ) -> JSONResponse:

        return await health(request)

    # ========================================
    # LIVE DATABASE HEALTH ENDPOINT
    # ========================================

    @application.get(
        f"{settings.api_prefix}/health/database",
        tags=["System"],
        summary="Live database connectivity check",
    )
    async def database_health(
        request: Request,
    ) -> JSONResponse:

        if not request.app.state.started:

            return error_response(
                message="Application is not ready.",
                code="SERVICE_NOT_READY",
                status_code=503,
                request=request,
            )

        result = await check_database_status(
            request.app
        )

        if not result["healthy"]:

            return error_response(
                message=(
                    "Database is temporarily unavailable."
                ),
                code="DATABASE_UNAVAILABLE",
                status_code=503,
                details={
                    "status": "unavailable",
                },
                request=request,
            )

        return success_response(
            message="Database connection is healthy.",
            data={
                "status": "connected",
                "healthy": True,
                "latencyMs": result.get(
                    "latencyMs"
                ),
            },
            request=request,
        )

    # ========================================
    # READINESS ENDPOINT
    # ========================================

    @application.get(
        "/ready",
        tags=["System"],
        summary="Application readiness check",
    )
    async def readiness(
        request: Request,
    ) -> JSONResponse:

        application_started = bool(
            getattr(
                request.app.state,
                "started",
                False,
            )
        )

        database_ready = False

        if application_started:

            database_health_result = await (
                check_database_status(
                    request.app
                )
            )

            database_ready = bool(
                database_health_result["healthy"]
            )

        recovery_ready = bool(
            getattr(
                request.app.state,
                "recovery_ready",
                False,
            )
        )

        recovery_required = (
            settings.enable_ai_recovery
        )

        ready = (
            application_started
            and database_ready
            and (
                not recovery_required
                or recovery_ready
            )
        )

        checks = {
            "application": application_started,
            "database": database_ready,
            "recovery": recovery_ready,
            "recoveryRequired": recovery_required,
        }

        if not ready:

            return error_response(
                message=(
                    "Application dependencies "
                    "are not ready."
                ),
                code="SERVICE_NOT_READY",
                status_code=503,
                details={
                    "status": "not_ready",
                    "checks": checks,
                },
                request=request,
            )

        return success_response(
            message="Application is ready.",
            data={
                "status": "ready",
                "checks": checks,
            },
            request=request,
        )

    # ========================================
    # VERSIONED READINESS ENDPOINT
    # ========================================

    @application.get(
        f"{settings.api_prefix}/ready",
        tags=["System"],
        summary="Versioned application readiness",
    )
    async def api_readiness(
        request: Request,
    ) -> JSONResponse:

        return await readiness(request)

    # ========================================
    # CUSTOMER READINESS ENDPOINT
    # ========================================

    @application.get(
        f"{settings.api_prefix}/health/ready",
        tags=["System"],
        summary="Customer API readiness check",
    )
    async def customer_readiness(
        request: Request,
    ) -> JSONResponse:

        return await readiness(request)

    # ========================================
    # API VERSION ENDPOINT
    # ========================================

    @application.get(
        f"{settings.api_prefix}/version",
        tags=["System"],
        summary="Application version information",
    )
    async def version(
        request: Request,
    ) -> JSONResponse:

        return success_response(
            message="Application version retrieved.",
            data={
                "name": settings.app_name,
                "version": settings.app_version,
                "apiVersion": "v1",
                "apiPrefix": settings.api_prefix,
            },
            request=request,
        )

    # ========================================
    # REGISTER CENTRAL API ROUTER
    # ========================================

    application.include_router(
        create_api_router()
    )

    return application


# ============================================
# ASGI APPLICATION FACTORY
# ============================================

def wrap_application(
    application: FastAPI,
) -> ASGIApp:

    # ========================================
    # SECURITY MIDDLEWARE
    # ========================================

    security_application = SecurityMiddleware(
        app=application,

        max_body_bytes=(
            settings.max_request_body_bytes
        ),

        production=settings.is_production,
    )

    # ========================================
    # CORS MIDDLEWARE
    # ========================================

    cors_application = CORSMiddleware(
        app=security_application,

        allow_origins=(
            settings.cors_allowed_origins
        ),

        allow_credentials=(
            settings.cors_allow_credentials
        ),

        allow_methods=[
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS",
            "HEAD",
        ],

        allow_headers=[
            "Accept",
            "Authorization",
            "Content-Type",
            "X-Request-ID",
            "X-Correlation-ID",
            "Idempotency-Key",
            "X-Idempotency-Key",
            "X-Client-Name",
            "X-Client-Version",
            "X-Client-Platform",
        ],

        expose_headers=[
            "X-Request-ID",
            "X-Correlation-ID",
            "X-Process-Time-Ms",
            "Retry-After",
            "WWW-Authenticate",
        ],

        max_age=600,
    )

    # ========================================
    # REQUEST CONTEXT MIDDLEWARE
    # ========================================

    return RequestContextMiddleware(
        cors_application
    )


# ============================================
# APPLICATION INSTANCES
# ============================================

fastapi_app = create_fastapi_application()

app = wrap_application(fastapi_app)


# ============================================
# LOCAL DEVELOPMENT ENTRY POINT
# ============================================

if __name__ == "__main__":

    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.is_development,
        log_config=None,
        access_log=False,
    )