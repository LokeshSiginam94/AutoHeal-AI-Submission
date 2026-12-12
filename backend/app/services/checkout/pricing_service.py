from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any
from uuid import UUID, uuid4

from app.db.client import get_database

from app.schemas.checkout import (
    CheckoutPayload,
    CheckoutCartSummary,
    CheckoutValidationIssue,
    CheckoutValidationResponse,
    CheckoutQuote,
    money_to_minor,
    minor_to_money,
    validate_nonzero_uuid,
)


# ==================================================
# AUTOHEAL AI 3.0
# AUTHORITATIVE CHECKOUT PRICING SERVICE
# ==================================================


CURRENCY = "INR"

FREE_SHIPPING_THRESHOLD_MINOR = 99900

STANDARD_SHIPPING_FEE_MINOR = 7900

COD_FEE_MINOR = 3000

QUOTE_VALIDITY_SECONDS = 120


COUPON_PERCENTAGES = {
    "PHOENIX": 25,
    "MNDSPIRIT": 50,
    "BRAINOVISION": 75,
}


COD_SERVICEABLE_PREFIXES = {
    "52",
    "53",
    "11",
    "40",
    "50",
    "56",
    "60",
    "70",
}


# ==================================================
# 1. PRICING EXCEPTIONS
# ==================================================


class CheckoutPricingError(RuntimeError):

    pass


class CheckoutPricingIntegrityError(
    CheckoutPricingError
):

    pass


class CheckoutQuoteRejectedError(
    CheckoutPricingError
):

    def __init__(
        self,
        validation: CheckoutValidationResponse,
    ) -> None:

        self.validation = validation

        super().__init__(
            validation.message
        )


# ==================================================
# 2. PRICING SERVICE
# ==================================================


class CheckoutPricingService:

    def __init__(
        self,
        database: Any | None = None,
    ) -> None:

        self._database = database


    @property
    def database(self) -> Any:

        if self._database is not None:

            return self._database

        return get_database()


    # ==============================================
    # 3. MONEY UTILITIES
    # ==============================================


    @staticmethod
    def database_price_to_minor(
        value: Any,
    ) -> int:

        if isinstance(value, bool):

            raise CheckoutPricingIntegrityError(
                "Invalid database price."
            )

        try:

            amount = Decimal(str(value))

            return money_to_minor(amount)

        except (
            ValueError,
            ArithmeticError,
            TypeError,
        ) as exc:

            raise CheckoutPricingIntegrityError(
                "Invalid authoritative product price."
            ) from exc


    @staticmethod
    def calculate_coupon_discount(
        subtotal_minor: int,
        coupon_code: str | None,
    ) -> int:

        if (
            isinstance(subtotal_minor, bool)
            or not isinstance(subtotal_minor, int)
            or subtotal_minor < 0
        ):

            raise ValueError(
                "Invalid checkout subtotal."
            )

        if coupon_code is None:

            return 0

        if coupon_code not in COUPON_PERCENTAGES:

            raise ValueError(
                "Unsupported coupon code."
            )

        percentage = COUPON_PERCENTAGES[
            coupon_code
        ]

        discount = (
            Decimal(subtotal_minor)
            * Decimal(percentage)
            / Decimal(100)
        )

        return int(
            discount.quantize(
                Decimal("1"),
                rounding=ROUND_HALF_UP,
            )
        )


    @staticmethod
    def calculate_shipping_fee(
        subtotal_minor: int,
        payment_method: str,
    ) -> int:

        if (
            isinstance(subtotal_minor, bool)
            or not isinstance(subtotal_minor, int)
            or subtotal_minor < 0
        ):

            raise ValueError(
                "Invalid shipping subtotal."
            )

        if payment_method not in (
            "upi",
            "card",
            "net_banking",
            "wallet",
            "cash_on_delivery",
        ):

            raise ValueError(
                "Unsupported payment method."
            )

        shipping_fee = (
            0
            if subtotal_minor
            >= FREE_SHIPPING_THRESHOLD_MINOR
            else STANDARD_SHIPPING_FEE_MINOR
        )

        if payment_method == "cash_on_delivery":

            shipping_fee += COD_FEE_MINOR

        return shipping_fee


    # ==============================================
    # 4. BUILD CUSTOMER PRICING SUMMARY
    # ==============================================


    @classmethod
    def build_summary(
        cls,
        *,
        subtotal_minor: int,
        discount_minor: int,
        coupon_code: str | None,
        payment_method: str,
        item_count: int,
        total_quantity: int,
    ) -> CheckoutCartSummary:

        coupon_discount = (
            cls.calculate_coupon_discount(
                subtotal_minor,
                coupon_code,
            )
        )

        shipping_fee = (
            cls.calculate_shipping_fee(
                subtotal_minor,
                payment_method,
            )
        )

        tax_minor = 0

        total_minor = (
            subtotal_minor
            - coupon_discount
            + shipping_fee
            + tax_minor
        )

        return CheckoutCartSummary(

            subtotal=minor_to_money(
                subtotal_minor
            ),

            discount=minor_to_money(
                discount_minor
            ),

            couponDiscount=minor_to_money(
                coupon_discount
            ),

            shippingFee=minor_to_money(
                shipping_fee
            ),

            tax=minor_to_money(
                tax_minor
            ),

            total=minor_to_money(
                total_minor
            ),

            currency=CURRENCY,

            itemCount=item_count,

            totalQuantity=total_quantity,

        )


    # ==============================================
    # 5. VALIDATE CUSTOMER ACCOUNT
    # ==============================================


    async def get_active_customer(
        self,
        user_id: UUID,
    ) -> dict[str, Any] | None:

        record = await self.database.select_one(

            table="profiles",

            columns="id,role,status",

            filters={
                "id": f"eq.{user_id}",
                "role": "eq.customer",
                "status": "eq.active",
            },

        )

        if record is None:

            return None

        if (
            record.get("id") != str(user_id)
            or record.get("role") != "customer"
            or record.get("status") != "active"
        ):

            raise CheckoutPricingIntegrityError(
                "Customer account identity mismatch."
            )

        return record


    # ==============================================
    # 6. LOAD AUTHORITATIVE SHIPPING ADDRESS
    # ==============================================


    async def get_shipping_address(
        self,
        user_id: UUID,
        address_id: UUID,
    ) -> dict[str, Any] | None:

        record = await self.database.select_one(

            table="addresses",

            columns=(
                "id,"
                "user_id,"
                "full_name,"
                "phone,"
                "email,"
                "address_line_1,"
                "address_line_2,"
                "landmark,"
                "city,"
                "state,"
                "postal_code,"
                "country,"
                "type,"
                "is_default"
            ),

            filters={
                "id": f"eq.{address_id}",
                "user_id": f"eq.{user_id}",
            },

        )

        if record is None:

            return None

        if (
            record.get("id") != str(address_id)
            or record.get("user_id") != str(user_id)
        ):

            raise CheckoutPricingIntegrityError(
                "Shipping address ownership mismatch."
            )

        return record


    @staticmethod
    def address_matches_request(
        payload: CheckoutPayload,
        address: dict[str, Any],
    ) -> bool:

        submitted = payload.shippingAddress

        field_pairs = {

            "full_name": submitted.fullName,

            "phone": submitted.phone,

            "email": submitted.email,

            "address_line_1":
                submitted.addressLine1,

            "address_line_2":
                submitted.addressLine2,

            "landmark": submitted.landmark,

            "city": submitted.city,

            "state": submitted.state,

            "postal_code":
                submitted.postalCode,

            "country": submitted.country,

            "type": submitted.type,

        }

        for field, expected in field_pairs.items():

            actual = address.get(field)

            if (actual or "") != (expected or ""):

                return False

        return True


    # ==============================================
    # 7. DELIVERY ELIGIBILITY
    # ==============================================


    @staticmethod
    def check_delivery(
        address: dict[str, Any],
        payment_method: str,
    ) -> list[CheckoutValidationIssue]:

        issues: list[
            CheckoutValidationIssue
        ] = []

        postal_code = address.get(
            "postal_code"
        )

        if (
            not isinstance(postal_code, str)
            or len(postal_code) != 6
            or not postal_code.isascii()
            or not postal_code.isdigit()
            or postal_code.startswith("0")
            or address.get("country") != "India"
        ):

            issues.append(

                CheckoutValidationIssue(

                    code="INVALID_DELIVERY_ADDRESS",

                    message=(
                        "The selected delivery address "
                        "is invalid."
                    ),

                )

            )

            return issues

        prefix = postal_code[:2]

        if int(prefix) >= 90:

            issues.append(

                CheckoutValidationIssue(

                    code="DELIVERY_UNAVAILABLE",

                    message=(
                        "Delivery is unavailable "
                        "for this postal code."
                    ),

                )

            )

            return issues

        if (
            payment_method == "cash_on_delivery"
            and prefix not in
            COD_SERVICEABLE_PREFIXES
        ):

            issues.append(

                CheckoutValidationIssue(

                    code="COD_UNAVAILABLE",

                    message=(
                        "Cash on delivery is unavailable "
                        "for this address."
                    ),

                )

            )

        return issues


    # ==============================================
    # 8. BULK LOAD LIVE PRODUCT DATA
    # ==============================================


    async def load_products(
        self,
        product_ids: list[str],
    ) -> dict[str, dict[str, Any]]:

        if not product_ids:

            return {}

        records = await self.database.select(

            table="products",

            columns=(
                "id,"
                "name,"
                "price,"
                "original_price,"
                "currency,"
                "status,"
                "category_id"
            ),

            filters={
                "id": (
                    "in.("
                    + ",".join(product_ids)
                    + ")"
                ),
            },

            limit=len(product_ids),

        )

        result = {}

        for record in records:

            product_id = record.get("id")

            if (
                product_id not in product_ids
                or product_id in result
            ):

                raise CheckoutPricingIntegrityError(
                    "Unexpected product query result."
                )

            result[product_id] = record

        return result


    # ==============================================
    # 9. BULK LOAD LIVE INVENTORY
    # ==============================================


    async def load_inventory(
        self,
        product_ids: list[str],
    ) -> dict[str, dict[str, Any]]:

        if not product_ids:

            return {}

        records = await self.database.select(

            table="inventory",

            columns=(
                "product_id,"
                "stock_quantity,"
                "reserved_quantity,"
                "available_quantity,"
                "version"
            ),

            filters={
                "product_id": (
                    "in.("
                    + ",".join(product_ids)
                    + ")"
                ),
            },

            limit=len(product_ids),

        )

        result = {}

        for record in records:

            product_id = record.get(
                "product_id"
            )

            if (
                product_id not in product_ids
                or product_id in result
            ):

                raise CheckoutPricingIntegrityError(
                    "Unexpected inventory query result."
                )

            stock = record.get(
                "stock_quantity"
            )

            reserved = record.get(
                "reserved_quantity"
            )

            available = record.get(
                "available_quantity"
            )

            if any(

                isinstance(value, bool)
                or not isinstance(value, int)
                or value < 0

                for value in (
                    stock,
                    reserved,
                    available,
                )

            ):

                raise CheckoutPricingIntegrityError(
                    "Invalid inventory quantity."
                )

            if (
                reserved > stock
                or available != stock - reserved
            ):

                raise CheckoutPricingIntegrityError(
                    "Inventory accounting mismatch."
                )

            result[product_id] = record

        return result


    # ==============================================
    # 10. LOAD ACTIVE CATEGORIES
    # ==============================================


    async def load_active_categories(
        self,
    ) -> set[str]:

        records = await self.database.select(

            table="categories",

            columns="id,is_active",

            filters={
                "is_active": "eq.true",
            },

            limit=1000,

        )

        return {

            record["id"]

            for record in records

            if record.get("is_active") is True

        }


    # ==============================================
    # 11. BUILD INVALID VALIDATION RESPONSE
    # ==============================================


    @staticmethod
    def invalid_response(
        issues: list[CheckoutValidationIssue],
        *,
        summary: CheckoutCartSummary | None = None,
    ) -> CheckoutValidationResponse:

        return CheckoutValidationResponse(

            valid=False,

            message=(
                issues[0].message
                if issues
                else "Checkout validation failed."
            ),

            issues=issues,

            summary=summary,

            requiresCustomerConfirmation=True,

        )


    # ==============================================
    # 12. AUTHORITATIVE CHECKOUT VALIDATION
    # ==============================================


    async def validate_checkout(
        self,
        payload: CheckoutPayload,
        user_id: UUID,
    ) -> CheckoutValidationResponse:

        validate_nonzero_uuid(user_id)

        # Revalidate only the public pricing fields.
        # Execution requests may also contain
        # idempotency and correlation identities.

        payload = CheckoutPayload.model_validate(

            payload.model_dump(

                include=set(
                    CheckoutPayload.model_fields
                ),

            )

        )

        issues: list[
            CheckoutValidationIssue
        ] = []

        customer = await self.get_active_customer(
            user_id
        )

        if customer is None:

            return self.invalid_response([

                CheckoutValidationIssue(

                    code="CUSTOMER_NOT_ACTIVE",

                    message=(
                        "An active customer account "
                        "is required."
                    ),

                )

            ])

        if (

            payload.shippingAddress.userId
            is not None

            and payload.shippingAddress.userId
            != user_id

        ):

            return self.invalid_response([

                CheckoutValidationIssue(

                    code="ADDRESS_NOT_AVAILABLE",

                    message=(
                        "The selected shipping address "
                        "is unavailable."
                    ),

                )

            ])

        address = await self.get_shipping_address(

            user_id,

            payload.shippingAddress.id,

        )

        if address is None:

            return self.invalid_response([

                CheckoutValidationIssue(

                    code="ADDRESS_NOT_AVAILABLE",

                    message=(
                        "The selected shipping address "
                        "is unavailable."
                    ),

                )

            ])

        if not self.address_matches_request(
            payload,
            address,
        ):

            issues.append(

                CheckoutValidationIssue(

                    code="ADDRESS_CHANGED",

                    message=(
                        "Your shipping address has changed. "
                        "Please select it again."
                    ),

                )

            )

        issues.extend(

            self.check_delivery(

                address,

                payload.paymentMethod,

            )

        )

        product_ids = [

            item.productId

            for item in payload.items

        ]

        products = await self.load_products(
            product_ids
        )

        inventory = await self.load_inventory(
            product_ids
        )

        active_categories = (
            await self.load_active_categories()
        )

        subtotal_minor = 0

        discount_minor = 0

        priced_items = 0
        qualifying_quantity = 0

        for item in payload.items:

            product = products.get(
                item.productId
            )

            stock = inventory.get(
                item.productId
            )

            if (
                product is None
                or product.get("status") != "active"
                or product.get("category_id")
                not in active_categories
            ):

                issues.append(

                    CheckoutValidationIssue(

                        code="PRODUCT_UNAVAILABLE",

                        message=(
                            "A product in your cart "
                            "is no longer available."
                        ),

                        productId=item.productId,

                    )

                )

                continue

            if product.get("currency") != CURRENCY:

                raise CheckoutPricingIntegrityError(
                    "Unsupported product currency."
                )

            product_name = product.get(
                "name",
                "Product",
            )

            unit_price = (
                self.database_price_to_minor(
                    product.get("price")
                )
            )

            original_price = product.get(
                "original_price"
            )

            original_unit_price = (

                unit_price

                if original_price is None

                else self.database_price_to_minor(
                    original_price
                )

            )

            if original_unit_price < unit_price:

                raise CheckoutPricingIntegrityError(
                    "Original product price is invalid."
                )

            if unit_price > 10000:
                qualifying_quantity += item.quantity

            subtotal_minor += (
                unit_price * item.quantity
            )

            discount_minor += (

                original_unit_price - unit_price

            ) * item.quantity

            priced_items += 1

            if (
                stock is None
                or stock["available_quantity"]
                < item.quantity
            ):

                issues.append(

                    CheckoutValidationIssue(

                        code="INSUFFICIENT_STOCK",

                        message=(
                            f"{product_name} does not have "
                            "enough available stock."
                        ),

                        productId=item.productId,

                    )

                )

            if (
                unit_price
                != item.expected_unit_price_minor
            ):

                issues.append(

                    CheckoutValidationIssue(

                        code="PRODUCT_PRICE_CHANGED",

                        message=(
                            f"The price of {product_name} "
                            "has changed."
                        ),

                        productId=item.productId,

                    )

                )

        # Never return a partial cart total as
        # the authoritative complete checkout total.

        if priced_items != len(payload.items):

            return self.invalid_response(
                issues
            )

        if (
            payload.couponCode == "MNDSPIRIT"
            and payload.total_quantity < 2
        ):
            issues.append(
                CheckoutValidationIssue(
                    code="INVALID_CHECKOUT_TOTAL",
                    message="MNDSPIRIT requires 2 or more items."
                )
            )
            return self.invalid_response(issues)

        if payload.couponCode == "BRAINOVISION" and qualifying_quantity < 4:
            issues.append(CheckoutValidationIssue(code="INVALID_CHECKOUT_TOTAL", message="BRAINOVISION requires 4 or more units priced above INR 100 each."))
            return self.invalid_response(issues)

        summary = self.build_summary(

            subtotal_minor=subtotal_minor,

            discount_minor=discount_minor,

            coupon_code=payload.couponCode,

            payment_method=payload.paymentMethod,

            item_count=payload.item_count,

            total_quantity=payload.total_quantity,

        )

        if (
            money_to_minor(summary.total)
            != payload.expected_total_minor
        ):

            issues.append(

                CheckoutValidationIssue(

                    code="CHECKOUT_TOTAL_CHANGED",

                    message=(
                        "Your checkout total has changed. "
                        "Please review the updated pricing."
                    ),

                )

            )

        if money_to_minor(summary.total) <= 0:

            issues.append(

                CheckoutValidationIssue(

                    code="INVALID_CHECKOUT_TOTAL",

                    message=(
                        "The checkout total must be "
                        "greater than zero."
                    ),

                )

            )

        if issues:

            return self.invalid_response(

                issues,

                summary=summary,

            )

        return CheckoutValidationResponse(

            valid=True,

            message=(
                "Checkout validation completed "
                "successfully."
            ),

            issues=[],

            summary=summary,

            requiresCustomerConfirmation=False,

        )


    # ==============================================
    # 13. GENERATE CHECKOUT QUOTE
    # ==============================================


    async def create_quote(
        self,
        payload: CheckoutPayload,
        user_id: UUID,
    ) -> CheckoutQuote:

        validation = await self.validate_checkout(

            payload,

            user_id,

        )

        if (
            not validation.valid
            or validation.summary is None
        ):

            raise CheckoutQuoteRejectedError(
                validation
            )

        now = datetime.now(
            timezone.utc
        )

        # Quotes are informational previews.
        # They do not reserve inventory or
        # authorize a payment.

        return CheckoutQuote(

            quoteId=f"quote-{uuid4()}",

            summary=validation.summary,

            expiresAt=now + timedelta(
                seconds=QUOTE_VALIDITY_SECONDS
            ),

            requiresCustomerConfirmation=False,

        )


# ==================================================
# 14. SHARED SERVICE INSTANCE
# ==================================================


checkout_pricing_service = (
    CheckoutPricingService()
)


def get_checkout_pricing_service(
) -> CheckoutPricingService:

    return checkout_pricing_service