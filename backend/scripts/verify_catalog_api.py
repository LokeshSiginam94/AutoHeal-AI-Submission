from __future__ import annotations

import asyncio
from datetime import datetime

import httpx

from app.schemas.catalog import (
    Product,
    Category,
    ProductListResponse,
    ProductAvailability,
    ProductReviewResponse,
    CatalogSummary,
)


# ============================================
# AUTOHEAL AI
# Combined Live Catalog Verification
# ============================================


BASE_URL = "http://127.0.0.1:8000/api/v1"

TIMEOUT = 60.0

EXPECTED_PRODUCTS = 200

EXPECTED_CATEGORIES = 6

EXPECTED_OUT_OF_STOCK = 8

RESULTS: list[tuple[str, bool]] = []


# ============================================
# TEST REPORTING
# ============================================


def check(name: str, condition: bool) -> None:

    passed = bool(condition)

    RESULTS.append((name, passed))

    status = "PASS" if passed else "FAIL"

    print(f"[{status}] {name}")


# ============================================
# HTTP REQUEST HELPERS
# ============================================


async def request(
    client: httpx.AsyncClient,
    path: str,
    params: dict | None = None,
    expected_status: int = 200,
    method: str = "GET",
) -> httpx.Response:

    response = await client.request(
        method,
        BASE_URL + path,
        params=params,
    )

    if response.status_code != expected_status:

        raise RuntimeError(
            f"{method} {path}: "
            f"Expected {expected_status}, "
            f"received {response.status_code}\n"
            f"{response.text[:1000]}"
        )

    return response


async def get_data(
    client: httpx.AsyncClient,
    path: str,
    params: dict | None = None,
):

    response = await request(
        client,
        path,
        params,
    )

    body = response.json()

    if body.get("success") is not True:

        raise RuntimeError(
            f"Unsuccessful API envelope: {path}"
        )

    if "data" not in body:

        raise RuntimeError(
            f"Missing data field: {path}"
        )

    return body["data"]


async def get_products(
    client: httpx.AsyncClient,
    params: dict | None = None,
) -> ProductListResponse:

    data = await get_data(
        client,
        "/products",
        params,
    )

    return ProductListResponse.model_validate(
        data
    )


# ============================================
# MAIN VERIFICATION
# ============================================


async def verify_catalog() -> None:

    print("\n" + "=" * 65)

    print(" AUTOHEAL AI - LIVE CATALOG VERIFICATION")

    print("=" * 65)

    async with httpx.AsyncClient(
        timeout=TIMEOUT,
        trust_env=False,
        follow_redirects=False,
    ) as client:

        # ====================================
        # 1. BACKEND READINESS
        # ====================================

        print("\n1. BACKEND READINESS")

        readiness = await client.get(
            "http://127.0.0.1:8000/api/v1/health/ready"
        )

        check(
            "Backend readiness HTTP 200",
            readiness.status_code == 200,
        )

        if readiness.status_code != 200:
            raise RuntimeError(
                "Backend is not ready."
            )

        # ====================================
        # 2. CATEGORY VERIFICATION
        # ====================================

        print("\n2. CATEGORY VERIFICATION")

        category_data = await get_data(
            client,
            "/categories",
        )

        categories = [
            Category.model_validate(item)
            for item in category_data
        ]

        category_ids = {
            category.id
            for category in categories
        }

        check(
            "Exactly six active categories",
            len(categories) == EXPECTED_CATEGORIES,
        )

        check(
            "Category IDs are unique",
            len(category_ids) == len(categories),
        )

        check(
            "All expected category IDs exist",
            category_ids == {
                "electronics",
                "fashion",
                "home-living",
                "beauty",
                "sports-fitness",
                "accessories",
            },
        )

        if not categories:
            raise RuntimeError(
                "No categories returned."
            )

        category = categories[0]

        category_details = Category.model_validate(
            await get_data(
                client,
                f"/categories/{category.id}",
            )
        )

        check(
            "Category details match category list",
            category_details == category,
        )

        # ====================================
        # 3. COMPLETE PRODUCT CATALOG
        # ====================================

        print("\n3. COMPLETE PRODUCT CATALOG")

        first = await get_products(
            client,
            {
                "page": 1,
                "limit": 100,
            },
        )

        second = await get_products(
            client,
            {
                "page": 2,
                "limit": 100,
            },
        )

        products = (
            first.products + second.products
        )

        product_ids = {
            product.id
            for product in products
        }

        check(
            "Catalog reports 200 products",
            first.total == EXPECTED_PRODUCTS
            and second.total == EXPECTED_PRODUCTS,
        )

        check(
            "First page contains 100 products",
            len(first.products) == 100,
        )

        check(
            "Second page contains 100 products",
            len(second.products) == 100,
        )

        check(
            "All 200 product schemas validated",
            len(products) == EXPECTED_PRODUCTS,
        )

        check(
            "Product IDs are unique",
            len(product_ids) == len(products),
        )

        check(
            "Product SKUs are unique",
            len({
                product.sku
                for product in products
            }) == len(products),
        )

        check(
            "Product slugs are unique",
            len({
                product.slug
                for product in products
            }) == len(products),
        )

        check(
            "No inactive products exposed",
            all(
                product.status != "inactive"
                for product in products
            ),
        )

        check(
            "Every product has an active category",
            all(
                product.category in category_ids
                for product in products
            ),
        )

        check(
            "Every product has an image",
            all(
                len(product.images) > 0
                for product in products
            ),
        )

        check(
            "All product prices are valid",
            all(
                product.price >= 0
                for product in products
            ),
        )

        check(
            "All products use INR",
            all(
                product.currency == "INR"
                for product in products
            ),
        )

        check(
            "Original prices are consistent",
            all(
                product.originalPrice is None
                or product.originalPrice >= product.price
                for product in products
            ),
        )

        check(
            "All ratings are valid",
            all(
                0 <= product.rating <= 5
                for product in products
            ),
        )

        check(
            "All stock quantities are nonnegative",
            all(
                product.stock >= 0
                for product in products
            ),
        )

        check(
            "Exactly eight out-of-stock products",
            sum(
                product.status == "out_of_stock"
                for product in products
            ) == EXPECTED_OUT_OF_STOCK,
        )

        check(
            "Active products have available stock",
            all(
                product.stock > 0
                for product in products
                if product.status == "active"
            ),
        )

        check(
            "Out-of-stock products have zero stock",
            all(
                product.stock == 0
                for product in products
                if product.status == "out_of_stock"
            ),
        )

        if not products:
            raise RuntimeError(
                "No products returned."
            )

        sample = next(
            product
            for product in products
            if product.status == "active"
        )

        unavailable = next(
            product
            for product in products
            if product.status == "out_of_stock"
        )

        # ====================================
        # 4. PAGINATION
        # ====================================

        print("\n4. PAGINATION")

        check(
            "Total pages calculated correctly",
            first.totalPages == 2,
        )

        check(
            "First page has next page",
            first.hasNextPage is True,
        )

        check(
            "Last page has no next page",
            second.hasNextPage is False,
        )

        default_page = await get_products(
            client
        )

        check(
            "Default pagination is page 1, limit 12",
            default_page.page == 1
            and default_page.limit == 12
            and len(default_page.products) == 12,
        )

        empty_page = await get_products(
            client,
            {
                "page": 999,
                "limit": 100,
            },
        )

        check(
            "Beyond-last-page response is empty",
            empty_page.products == []
            and empty_page.total == EXPECTED_PRODUCTS
            and empty_page.hasNextPage is False,
        )

        # ====================================
        # 5. PRODUCT DETAILS
        # ====================================

        print("\n5. PRODUCT DETAILS")

        details = Product.model_validate(
            await get_data(
                client,
                f"/products/{sample.id}",
            )
        )

        check(
            "Product details match catalog record",
            details == sample,
        )

        slug_details = Product.model_validate(
            await get_data(
                client,
                f"/products/slug/{sample.slug}",
            )
        )

        check(
            "Product slug lookup returns correct product",
            slug_details.id == sample.id,
        )

        missing = await get_data(
            client,
            "/products/nonexistent-product-999999",
        )

        check(
            "Missing product returns null",
            missing is None,
        )

        # ====================================
        # 6. SEARCH
        # ====================================

        print("\n6. SEARCH")

        search = await get_products(
            client,
            {
                "search": sample.sku,
                "limit": 100,
            },
        )

        check(
            "SKU search finds correct product",
            sample.id in {
                product.id
                for product in search.products
            },
        )

        check(
            "Exact SKU search ranks product first",
            bool(search.products)
            and search.products[0].id == sample.id,
        )

        search_alias = (
            ProductListResponse.model_validate(
                await get_data(
                    client,
                    "/products/search",
                    {
                        "search": sample.sku,
                    },
                )
            )
        )

        check(
            "Dedicated search endpoint works",
            bool(search_alias.products)
            and search_alias.products[0].id
            == sample.id,
        )

        no_results = await get_products(
            client,
            {
                "search": (
                    "zzzznonexistentproduct999999"
                ),
            },
        )

        check(
            "Unmatched search returns zero results",
            no_results.total == 0
            and no_results.products == [],
        )

        # ====================================
        # 7. FILTERS
        # ====================================

        print("\n7. PRODUCT FILTERS")

        filtered = await get_products(
            client,
            {
                "category": sample.category,
                "limit": 100,
            },
        )

        expected_category_count = sum(
            product.category == sample.category
            for product in products
        )

        check(
            "Category filtering is correct",
            filtered.total == expected_category_count
            and all(
                product.category == sample.category
                for product in filtered.products
            ),
        )

        category_products = (
            ProductListResponse.model_validate(
                await get_data(
                    client,
                    (
                        f"/categories/"
                        f"{sample.category}/products"
                    ),
                    {"limit": 100},
                )
            )
        )

        check(
            "Category products endpoint works",
            category_products == filtered,
        )

        filter_cases = [
            (
                "Minimum price filter",
                {"minPrice": sample.price},
                lambda p: p.price >= sample.price,
            ),
            (
                "Maximum price filter",
                {"maxPrice": sample.price},
                lambda p: p.price <= sample.price,
            ),
            (
                "Price range filter",
                {
                    "minPrice": 100,
                    "maxPrice": 2000,
                },
                lambda p: 100 <= p.price <= 2000,
            ),
            (
                "Minimum rating filter",
                {"minRating": 4},
                lambda p: p.rating >= 4,
            ),
            (
                "Available stock filter",
                {"inStock": True},
                lambda p: (
                    p.status == "active"
                    and p.stock > 0
                ),
            ),
            (
                "Unavailable stock filter",
                {"inStock": False},
                lambda p: (
                    p.status == "out_of_stock"
                ),
            ),
            (
                "Featured filter",
                {"featured": True},
                lambda p: p.featured,
            ),
            (
                "Bestseller filter",
                {"bestseller": True},
                lambda p: p.bestseller,
            ),
            (
                "New arrivals filter",
                {"newArrival": True},
                lambda p: p.newArrival,
            ),
            (
                "False boolean filter",
                {"featured": False},
                lambda p: not p.featured,
            ),
            (
                "Combined filters",
                {
                    "category": sample.category,
                    "inStock": True,
                    "minRating": 3,
                },
                lambda p: (
                    p.category == sample.category
                    and p.stock > 0
                    and p.status == "active"
                    and p.rating >= 3
                ),
            ),
        ]

        for name, params, predicate in filter_cases:

            result = await get_products(
                client,
                {
                    **params,
                    "limit": 100,
                },
            )

            expected = [
                product
                for product in products
                if predicate(product)
            ]

            check(
                name,
                result.total == len(expected)
                and all(
                    predicate(product)
                    for product in result.products
                ),
            )

        # ====================================
        # 8. ALL SORTING MODES
        # ====================================

        print("\n8. PRODUCT SORTING")

        sorting_cases = [
            (
                "price-low-high",
                lambda p: (
                    p.price,
                    p.id,
                ),
            ),
            (
                "price-high-low",
                lambda p: (
                    -p.price,
                    p.id,
                ),
            ),
            (
                "newest",
                lambda p: (
                    -p.createdAt.timestamp(),
                    p.id,
                ),
            ),
            (
                "top-rated",
                lambda p: (
                    -p.rating,
                    -p.reviewCount,
                    p.id,
                ),
            ),
            (
                "bestselling",
                lambda p: (
                    -int(p.bestseller),
                    -p.reviewCount,
                    p.id,
                ),
            ),
        ]

        for sort, key in sorting_cases:

            result = await get_products(
                client,
                {
                    "sort": sort,
                    "limit": 100,
                },
            )

            expected = sorted(
                products,
                key=key,
            )[:100]

            check(
                f"Sorting: {sort}",
                [
                    product.id
                    for product in result.products
                ] == [
                    product.id
                    for product in expected
                ],
            )

        recommended = await get_products(
            client,
            {
                "sort": "recommended",
                "limit": 100,
            },
        )

        check(
            "Recommended sorting is deterministic",
            [
                product.id
                for product in recommended.products
            ] == [
                product.id
                for product in first.products
            ],
        )

        # ====================================
        # 9. SPECIAL PRODUCT COLLECTIONS
        # ====================================

        print("\n9. PRODUCT COLLECTIONS")

        collection_cases = [
            (
                "/products/featured",
                lambda p: p.featured,
            ),
            (
                "/products/bestsellers",
                lambda p: p.bestseller,
            ),
            (
                "/products/new-arrivals",
                lambda p: p.newArrival,
            ),
        ]

        for path, predicate in collection_cases:

            data = await get_data(
                client,
                path,
                {"limit": 8},
            )

            collection = [
                Product.model_validate(item)
                for item in data
            ]

            expected_count = sum(
                predicate(product)
                and product.status == "active"
                and product.stock > 0
                for product in products
            )

            check(
                f"Collection: {path}",
                len(collection) == min(
                    8,
                    expected_count,
                )
                and all(
                    predicate(product)
                    and product.stock > 0
                    and product.status == "active"
                    for product in collection
                ),
            )

        # ====================================
        # 10. LIVE STOCK AVAILABILITY
        # ====================================

        print("\n10. LIVE STOCK AVAILABILITY")

        response = await request(
            client,
            f"/products/{sample.id}/availability",
        )

        availability = (
            ProductAvailability.model_validate(
                response.json()["data"]
            )
        )

        check(
            "Available product stock matches catalog",
            availability.available is True
            and availability.stock == sample.stock
            and availability.productId == sample.id,
        )

        check(
            "Availability source is live API",
            availability.source == "api",
        )

        check(
            "Availability timestamp is timezone-aware",
            availability.checkedAt.tzinfo is not None,
        )

        check(
            "Availability responses are not cached",
            "no-store" in response.headers.get(
                "Cache-Control",
                "",
            ),
        )

        unavailable_result = (
            ProductAvailability.model_validate(
                await get_data(
                    client,
                    (
                        f"/products/{unavailable.id}"
                        "/availability"
                    ),
                )
            )
        )

        check(
            "Out-of-stock availability is correct",
            unavailable_result.available is False
            and unavailable_result.stock == 0
            and unavailable_result.status
            == "out_of_stock",
        )

        # ====================================
        # 11. RELATED PRODUCTS AND REVIEWS
        # ====================================

        print("\n11. RELATED PRODUCTS AND REVIEWS")

        related_data = await get_data(
            client,
            f"/products/{sample.id}/related",
            {"limit": 4},
        )

        related = [
            Product.model_validate(item)
            for item in related_data
        ]

        check(
            "Four related products returned",
            len(related) == 4,
        )

        check(
            "Related products exclude current product",
            all(
                product.id != sample.id
                for product in related
            ),
        )

        check(
            "Related products are available",
            all(
                product.stock > 0
                and product.status == "active"
                for product in related
            ),
        )

        reviews = ProductReviewResponse.model_validate(
            await get_data(
                client,
                f"/products/{sample.id}/reviews",
            )
        )

        check(
            "No fabricated individual reviews",
            reviews.reviews == []
            and reviews.total == 0,
        )

        check(
            "Aggregate rating matches product",
            reviews.averageRating == sample.rating,
        )

        variants = await get_data(
            client,
            f"/products/{sample.id}/variants",
        )

        check(
            "Variant response matches product details",
            variants == [
                variant.model_dump(mode="json")
                for variant in sample.variants
            ],
        )

        # ====================================
        # 12. CATALOG SUMMARY
        # ====================================

        print("\n12. CATALOG SUMMARY")

        summary = CatalogSummary.model_validate(
            await get_data(
                client,
                "/products/summary",
            )
        )

        check(
            "Summary total products is correct",
            summary.totalProducts == len(products),
        )

        check(
            "Summary available products is correct",
            summary.availableProducts == sum(
                product.status == "active"
                and product.stock > 0
                for product in products
            ),
        )

        check(
            "Summary featured count is correct",
            summary.featuredProducts == sum(
                product.featured
                for product in products
            ),
        )

        check(
            "Summary bestseller count is correct",
            summary.bestsellingProducts == sum(
                product.bestseller
                for product in products
            ),
        )

        check(
            "Summary new arrivals count is correct",
            summary.newArrivals == sum(
                product.newArrival
                for product in products
            ),
        )

        check(
            "Summary category count is correct",
            summary.totalCategories == len(categories),
        )

        # ====================================
        # 13. INPUT VALIDATION
        # ====================================

        print("\n13. INPUT VALIDATION")

        invalid_cases = [
            {"page": 0},
            {"page": -1},
            {"limit": 0},
            {"limit": 101},
            {"limit": "invalid"},
            {"minPrice": -100},
            {"maxPrice": -100},
            {"minPrice": 2000, "maxPrice": 100},
            {"minRating": 6},
            {"minRating": -1},
            {"sort": "invalid-sort"},
            {"category": "invalid-category"},
            {"inStock": "invalid"},
            {"search": "a" * 151},
            {"unknownFilter": "invalid"},
        ]

        for params in invalid_cases:

            response = await client.get(
                BASE_URL + "/products",
                params=params,
            )

            check(
                f"Reject invalid query: {params}",
                response.status_code == 422,
            )

        # ====================================
        # 14. PUBLIC API SECURITY
        # ====================================

        print("\n14. PUBLIC API SECURITY")

        public_response = await request(
            client,
            "/products",
            {"limit": 1},
        )

        check(
            "Public catalog requires no login",
            public_response.status_code == 200,
        )

        public_data = (
            public_response.json()["data"]
            ["products"][0]
        )

        forbidden_fields = {
            "stock_quantity",
            "reserved_quantity",
            "available_quantity",
            "low_stock_threshold",
            "version",
            "last_reconciled_at",
            "service_role_key",
            "storage_path",
            "metadata",
        }

        def contains_private_fields(value):

            if isinstance(value, dict):

                return (
                    bool(
                        forbidden_fields
                        & set(value.keys())
                    )
                    or any(
                        contains_private_fields(item)
                        for item in value.values()
                    )
                )

            if isinstance(value, list):

                return any(
                    contains_private_fields(item)
                    for item in value
                )

            return False

        check(
            "Internal inventory fields are not exposed",
            not contains_private_fields(public_data),
        )

        post_response = await client.post(
            BASE_URL + "/products",
            json={},
        )

        check(
            "Public product creation is forbidden",
            post_response.status_code == 405,
        )

        delete_response = await client.delete(
            BASE_URL + f"/products/{sample.id}",
        )

        check(
            "Public product deletion is forbidden",
            delete_response.status_code == 405,
        )

        private_response = await client.get(
            BASE_URL + "/users/me/addresses"
        )

        check(
            "Private customer addresses remain protected",
            private_response.status_code == 401,
        )

        # ====================================
        # 15. CONCURRENT READS
        # ====================================

        print("\n15. CONCURRENT CATALOG READS")

        concurrent_results = await asyncio.gather(
            *[
                get_products(
                    client,
                    {
                        "page": 1,
                        "limit": 12,
                    },
                )
                for _ in range(5)
            ]
        )

        check(
            "Five concurrent catalog requests succeed",
            len(concurrent_results) == 5,
        )

        check(
            "Concurrent catalog results are consistent",
            all(
                result == concurrent_results[0]
                for result in concurrent_results
            ),
        )

        final_readiness = await client.get(
            "http://127.0.0.1:8000/api/v1/health/ready"
        )

        check(
            "Backend remains healthy after testing",
            final_readiness.status_code == 200,
        )

        # ====================================
        # CATALOG INFORMATION
        # ====================================

        print("\nLIVE CATALOG SUMMARY")

        print(
            f"Total products       : "
            f"{summary.totalProducts}"
        )

        print(
            f"Available products   : "
            f"{summary.availableProducts}"
        )

        print(
            f"Out of stock         : "
            f"{summary.totalProducts - summary.availableProducts}"
        )

        print(
            f"Categories           : "
            f"{summary.totalCategories}"
        )

        print(
            f"Featured products    : "
            f"{summary.featuredProducts}"
        )

        print(
            f"Bestselling products : "
            f"{summary.bestsellingProducts}"
        )

        print(
            f"New arrivals         : "
            f"{summary.newArrivals}"
        )

        print(
            f"Sample product       : "
            f"{sample.name}"
        )

        print(
            f"Sample product stock : "
            f"{sample.stock}"
        )


# ============================================
# EXECUTION AND FINAL REPORT
# ============================================


async def main() -> None:

    try:

        await verify_catalog()

    except Exception as error:

        check(
            f"Verification execution: {error}",
            False,
        )

    passed = sum(
        passed
        for _, passed in RESULTS
    )

    failed = len(RESULTS) - passed

    print("\n" + "=" * 65)

    print(" AUTOHEAL AI - FINAL CATALOG TEST REPORT")

    print("=" * 65)

    print(f"Total checks : {len(RESULTS)}")

    print(f"Passed       : {passed}")

    print(f"Failed       : {failed}")

    if failed:

        print("\nFAILED CHECKS")

        for name, passed in RESULTS:

            if not passed:
                print(f" - {name}")

        print("\nCATALOG VERIFICATION FAILED")

        raise SystemExit(1)

    print("\nLIVE CATALOG VERIFICATION SUCCESSFUL")

    print("=" * 65)


if __name__ == "__main__":

    asyncio.run(main())