from __future__ import annotations

from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Query,
    Request,
)

from app.core.responses import success_response

from app.schemas.catalog import (
    ProductCategory,
    ProductFilters,
    RelatedProductRequest,
    ProductReviewRequest,
    MAXIMUM_LIMIT,
)

from app.services.catalog.catalog_service import (
    CatalogService,
    get_catalog_service,
)


# ============================================
# AUTOHEAL AI
# Public Catalog API
# ============================================


router = APIRouter(
    tags=["Catalog"],
)


# ============================================
# DEPENDENCIES
# ============================================


CatalogServiceDependency = Annotated[
    CatalogService,
    Depends(get_catalog_service),
]


ProductFiltersQuery = Annotated[
    ProductFilters,
    Query(),
]


RelatedProductsQuery = Annotated[
    RelatedProductRequest,
    Query(),
]


ProductReviewsQuery = Annotated[
    ProductReviewRequest,
    Query(),
]


CatalogIdentifier = Annotated[
    str,
    Path(
        min_length=1,
        max_length=128,
        pattern=r"^[A-Za-z0-9_-]+$",
    ),
]


CatalogLimit = Annotated[
    int,
    Query(
        ge=1,
        le=MAXIMUM_LIMIT,
    ),
]


# ============================================
# PRODUCT LIST
# ============================================


@router.get(
    "/products",
    summary="Retrieve live product catalog",
    status_code=200,
)
async def get_products(
    request: Request,
    filters: ProductFiltersQuery,
    service: CatalogServiceDependency,
):

    result = await service.get_products(
        filters
    )

    return success_response(
        request=request,
        message="Products retrieved successfully.",
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# PRODUCT SEARCH
# ============================================


@router.get(
    "/products/search",
    summary="Search live products",
    status_code=200,
)
async def search_products(
    request: Request,
    filters: ProductFiltersQuery,
    service: CatalogServiceDependency,
):

    result = await service.get_products(
        filters
    )

    return success_response(
        request=request,
        message="Product search completed.",
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# FEATURED PRODUCTS
# ============================================


@router.get(
    "/products/featured",
    summary="Retrieve featured products",
    status_code=200,
)
async def get_featured_products(
    request: Request,
    service: CatalogServiceDependency,
    limit: CatalogLimit = 8,
):

    result = await service.get_products(
        ProductFilters(
            featured=True,
            inStock=True,
            sort="recommended",
            page=1,
            limit=limit,
        )
    )

    return success_response(
        request=request,
        message="Featured products retrieved.",
        data=[
            product.model_dump(mode="json")
            for product in result.products
        ],
    )


# ============================================
# BESTSELLING PRODUCTS
# ============================================


@router.get(
    "/products/bestsellers",
    summary="Retrieve bestselling products",
    status_code=200,
)
async def get_bestselling_products(
    request: Request,
    service: CatalogServiceDependency,
    limit: CatalogLimit = 8,
):

    result = await service.get_products(
        ProductFilters(
            bestseller=True,
            inStock=True,
            sort="bestselling",
            page=1,
            limit=limit,
        )
    )

    return success_response(
        request=request,
        message="Bestselling products retrieved.",
        data=[
            product.model_dump(mode="json")
            for product in result.products
        ],
    )


# ============================================
# NEW ARRIVALS
# ============================================


@router.get(
    "/products/new-arrivals",
    summary="Retrieve new product arrivals",
    status_code=200,
)
async def get_new_arrivals(
    request: Request,
    service: CatalogServiceDependency,
    limit: CatalogLimit = 8,
):

    result = await service.get_products(
        ProductFilters(
            newArrival=True,
            inStock=True,
            sort="newest",
            page=1,
            limit=limit,
        )
    )

    return success_response(
        request=request,
        message="New arrivals retrieved.",
        data=[
            product.model_dump(mode="json")
            for product in result.products
        ],
    )


# ============================================
# CATALOG SUMMARY
# ============================================


@router.get(
    "/products/summary",
    summary="Retrieve live catalog statistics",
    status_code=200,
)
async def get_catalog_summary(
    request: Request,
    service: CatalogServiceDependency,
):

    result = await service.get_catalog_summary()

    return success_response(
        request=request,
        message="Catalog summary retrieved.",
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# PRODUCT BY SLUG
# ============================================


@router.get(
    "/products/slug/{slug}",
    summary="Retrieve product by URL slug",
    status_code=200,
)
async def get_product_by_slug(
    request: Request,
    slug: CatalogIdentifier,
    service: CatalogServiceDependency,
):

    product = await service.get_product_by_slug(
        slug
    )

    return success_response(
        request=request,
        message=(
            "Product retrieved successfully."
            if product is not None
            else "Product not found."
        ),
        data=(
            product.model_dump(mode="json")
            if product is not None
            else None
        ),
    )


# ============================================
# RELATED PRODUCTS
# ============================================


@router.get(
    "/products/{product_id}/related",
    summary="Retrieve related products",
    status_code=200,
)
async def get_related_products(
    request: Request,
    product_id: CatalogIdentifier,
    query: RelatedProductsQuery,
    service: CatalogServiceDependency,
):

    products = await service.get_related_products(
        product_id=product_id,
        limit=query.limit,
    )

    return success_response(
        request=request,
        message="Related products retrieved.",
        data=[
            product.model_dump(mode="json")
            for product in products
        ],
    )


# ============================================
# PRODUCT REVIEWS
# ============================================


@router.get(
    "/products/{product_id}/reviews",
    summary="Retrieve product reviews",
    description=(
        "Returns stored review records when "
        "available. Individual reviews are not "
        "currently stored in the prototype."
    ),
    status_code=200,
)
async def get_product_reviews(
    request: Request,
    product_id: CatalogIdentifier,
    query: ProductReviewsQuery,
    service: CatalogServiceDependency,
):

    result = await service.get_product_reviews(
        product_id=product_id,
        page=query.page,
        limit=query.limit,
    )

    return success_response(
        request=request,
        message="Product review information retrieved.",
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# LIVE PRODUCT AVAILABILITY
# ============================================


@router.get(
    "/products/{product_id}/availability",
    summary="Verify current product availability",
    description=(
        "Reads current available inventory. "
        "This operation does not reserve stock."
    ),
    status_code=200,
)
async def get_product_availability(
    request: Request,
    product_id: CatalogIdentifier,
    service: CatalogServiceDependency,
):

    result = await service.get_product_availability(
        product_id
    )

    response = success_response(
        request=request,
        message="Product availability verified.",
        data=result.model_dump(
            mode="json"
        ),
    )

    response.headers["Cache-Control"] = (
        "no-store, no-cache, must-revalidate"
    )

    return response


# ============================================
# PRODUCT VARIANTS
# ============================================


@router.get(
    "/products/{product_id}/variants",
    summary="Retrieve active product variants",
    status_code=200,
)
async def get_product_variants(
    request: Request,
    product_id: CatalogIdentifier,
    service: CatalogServiceDependency,
):

    product = await service.require_product(
        product_id
    )

    return success_response(
        request=request,
        message="Product variants retrieved.",
        data=[
            variant.model_dump(mode="json")
            for variant in product.variants
        ],
    )


# ============================================
# PRODUCT DETAILS
# ============================================


@router.get(
    "/products/{product_id}",
    summary="Retrieve product details",
    status_code=200,
)
async def get_product_details(
    request: Request,
    product_id: CatalogIdentifier,
    service: CatalogServiceDependency,
):

    product = await service.get_product_by_id(
        product_id
    )

    return success_response(
        request=request,
        message=(
            "Product retrieved successfully."
            if product is not None
            else "Product not found."
        ),
        data=(
            product.model_dump(mode="json")
            if product is not None
            else None
        ),
    )


# ============================================
# CATEGORY LIST
# ============================================


@router.get(
    "/categories",
    summary="Retrieve active product categories",
    status_code=200,
)
async def get_categories(
    request: Request,
    service: CatalogServiceDependency,
):

    categories = await service.get_categories()

    return success_response(
        request=request,
        message="Categories retrieved successfully.",
        data=[
            category.model_dump(mode="json")
            for category in categories
        ],
    )


# ============================================
# CATEGORY PRODUCTS
# ============================================


@router.get(
    "/categories/{category_id}/products",
    summary="Retrieve products within a category",
    status_code=200,
)
async def get_category_products(
    request: Request,
    category_id: ProductCategory,
    filters: ProductFiltersQuery,
    service: CatalogServiceDependency,
):

    if (
        filters.category is not None
        and filters.category != category_id
    ):

        raise HTTPException(
            status_code=422,
            detail=(
                "Category filter does not match "
                "the requested category."
            ),
        )

    category = await service.get_category(
        category_id
    )

    if category is None:

        raise HTTPException(
            status_code=404,
            detail="Category not found.",
        )

    payload = filters.model_dump()

    payload["category"] = category_id

    category_filters = ProductFilters.model_validate(
        payload
    )

    result = await service.get_products(
        category_filters
    )

    return success_response(
        request=request,
        message="Category products retrieved.",
        data=result.model_dump(
            mode="json"
        ),
    )


# ============================================
# CATEGORY DETAILS
# ============================================


@router.get(
    "/categories/{category_id}",
    summary="Retrieve category details",
    status_code=200,
)
async def get_category_details(
    request: Request,
    category_id: CatalogIdentifier,
    service: CatalogServiceDependency,
):

    category = await service.get_category(
        category_id
    )

    return success_response(
        request=request,
        message=(
            "Category retrieved successfully."
            if category is not None
            else "Category not found."
        ),
        data=(
            category.model_dump(mode="json")
            if category is not None
            else None
        ),
    )


# ============================================
# PUBLIC EXPORTS
# ============================================


__all__ = [
    "router",
]