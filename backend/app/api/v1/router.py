from __future__ import annotations

from fastapi import APIRouter

from app.core.config import get_settings

from app.api.v1.endpoints.auth import (
    router as auth_router,
)

from app.api.v1.endpoints.customers import (
    router as customers_router,
)

from app.api.v1.endpoints.addresses import (
    router as addresses_router,
)

from app.api.v1.endpoints.serviceability import (
    router as serviceability_router,
)

from app.api.v1.endpoints.catalog import (
    router as catalog_router,
)

from app.api.v1.checkout import (
    router as checkout_router,
)

from app.api.v1.endpoints.chaos import (
    router as chaos_router,
)


# ============================================
# AUTOHEAL AI 3.0
# Main API V1 Router
# ============================================


settings = get_settings()


# ============================================
# API ROUTER FACTORY
# ============================================


def create_api_router() -> APIRouter:

    router = APIRouter(
        prefix=settings.api_prefix,
    )

    # ========================================
    # AUTHENTICATION
    # ========================================

    router.include_router(
        auth_router
    )

    # ========================================
    # CUSTOMER MANAGEMENT
    # ========================================

    router.include_router(
        customers_router
    )

    # ========================================
    # CUSTOMER ADDRESS MANAGEMENT
    # ========================================

    router.include_router(
        addresses_router
    )

    # ========================================
    # DELIVERY SERVICEABILITY
    # ========================================

    router.include_router(
        serviceability_router
    )

    # ========================================
    # LIVE PRODUCT CATALOG
    # ========================================

    router.include_router(
        catalog_router
    )

    # ========================================
    # CHECKOUT TRANSACTION ENGINE
    # ========================================

    router.include_router(
        checkout_router
    )

    # ========================================
    # ADMIN CHAOS ENGINEERING
    # ========================================

    router.include_router(
        chaos_router
    )

    from app.api.v1.endpoints.passports import router as passport_router
    router.include_router(passport_router)

    from app.api.v1.endpoints.monitoring import router as monitoring_router
    router.include_router(monitoring_router)


    # AUTOHEAL_CUSTOMER_ORDERS_V1
    from app.api.v1.endpoints.orders import (
        router as orders_router,
    )

    router.include_router(orders_router)

    from app.api.v1.endpoints import customer_recovery
    router.include_router(customer_recovery.router)

    return router


# ============================================
# SHARED API ROUTER
# ============================================


api_router = create_api_router()


# ============================================
# PUBLIC EXPORTS
# ============================================


__all__ = [
    "api_router",
    "create_api_router",
]