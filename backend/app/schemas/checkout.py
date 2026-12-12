from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    field_validator,
    model_validator,
)


# ==================================================
# AUTOHEAL AI 3.0
# CHECKOUT TRANSACTION SCHEMAS
# ==================================================


MAX_CHECKOUT_ITEMS = 50

MAX_PRODUCT_QUANTITY = 10

MAX_CUSTOMER_NOTE_LENGTH = 500

MAX_FINGERPRINT_LENGTH = 512

MAX_SAFE_MINOR_AMOUNT = 9007199254740991

MAX_PRODUCT_PRICE = Decimal("9999999999.99")

MAX_CHECKOUT_AMOUNT = Decimal("90071992547409.91")

MONEY_PRECISION = Decimal("0.01")


# ==================================================
# 1. SUPPORTED DOMAIN TYPES
# ==================================================


Currency = Literal["INR"]


PaymentMethod = Literal[
    "upi",
    "card",
    "net_banking",
    "wallet",
    "cash_on_delivery",
]


PaymentStatus = Literal[
    "pending",
    "processing",
    "authorized",
    "paid",
    "failed",
    "recovering",
    "refunded",
    "partially_refunded",
]


CheckoutExecutionStatus = Literal[
    "processing",
    "completed",
    "recovering",
    "failed",
    "reconciliation_required",
]


CheckoutWorkflowStage = Literal[
    "received",
    "validated",
    "inventory_reserved",
    "payment_pending",
    "payment_confirmed",
    "order_pending",
    "inventory_consumed",
    "order_confirmed",
    "recovery_pending",
    "reconciling",
    "compensating",
    "completed",
    "failed",
]


CheckoutInventoryStatus = Literal[
    "not_reserved",
    "reserved",
    "consumed",
    "released",
    "expired",
    "unknown",
]


CouponCode = Literal[
    "PHOENIX",
    "MNDSPIRIT",
    "BRAINOVISION",
]


AddressType = Literal[
    "home",
    "work",
    "other",
]


MinorAmount = Annotated[
    StrictInt,
    Field(
        ge=0,
        le=MAX_SAFE_MINOR_AMOUNT,
    ),
]


PositiveMinorAmount = Annotated[
    StrictInt,
    Field(
        gt=0,
        le=MAX_SAFE_MINOR_AMOUNT,
    ),
]


VersionNumber = Annotated[
    StrictInt,
    Field(ge=1),
]


# ==================================================
# 2. MONEY AND IDENTITY UTILITIES
# ==================================================


def validate_money(
    value: Any,
    *,
    maximum: Decimal = MAX_CHECKOUT_AMOUNT,
    allow_zero: bool = True,
) -> Decimal:

    if isinstance(value, bool):

        raise ValueError(
            "Boolean values are not valid monetary amounts."
        )

    if not isinstance(
        value,
        (int, float, Decimal),
    ):

        raise ValueError(
            "Monetary amounts must be numeric."
        )

    amount = Decimal(str(value))

    if not amount.is_finite():

        raise ValueError(
            "Monetary amount must be finite."
        )

    if amount < 0:

        raise ValueError(
            "Monetary amount cannot be negative."
        )

    if not allow_zero and amount == 0:

        raise ValueError(
            "Monetary amount must be greater than zero."
        )

    if amount > maximum:

        raise ValueError(
            "Monetary amount exceeds the supported limit."
        )

    rounded = amount.quantize(
        MONEY_PRECISION,
        rounding=ROUND_HALF_UP,
    )

    if abs(amount - rounded) > Decimal("0.000000001"):

        raise ValueError(
            "Monetary amounts support two decimal places."
        )

    return rounded


def money_to_minor(
    value: Decimal | int | float,
) -> int:

    amount = validate_money(value)

    return int(amount * 100)


def minor_to_money(
    value: int,
) -> float:

    if isinstance(value, bool):

        raise ValueError(
            "Invalid minor-unit amount."
        )

    if not isinstance(value, int):

        raise ValueError(
            "Minor-unit amount must be an integer."
        )

    if not 0 <= value <= MAX_SAFE_MINOR_AMOUNT:

        raise ValueError(
            "Minor-unit amount is outside the supported range."
        )

    return float(
        Decimal(value) / Decimal(100)
    )


def validate_nonzero_uuid(
    value: UUID,
) -> UUID:

    if value.int == 0:

        raise ValueError(
            "Zero UUID is not allowed."
        )

    return value


def validate_identifier(
    value: str,
    maximum_length: int = 200,
) -> str:

    if not isinstance(value, str):

        raise ValueError(
            "Identifier must be a string."
        )

    if value != value.strip():

        raise ValueError(
            "Identifier contains surrounding whitespace."
        )

    if not 1 <= len(value) <= maximum_length:

        raise ValueError(
            "Identifier length is invalid."
        )

    if any(
        ord(character) < 32
        or 127 <= ord(character) <= 159
        for character in value
    ):

        raise ValueError(
            "Identifier contains control characters."
        )

    return value


# ==================================================
# 3. BASE SCHEMA
# ==================================================


class CheckoutSchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        allow_inf_nan=False,
        validate_assignment=True,
    )


# ==================================================
# 4. CHECKOUT REQUEST ITEM
# ==================================================


class CheckoutRequestItem(CheckoutSchema):

    productId: str = Field(
        min_length=1,
        max_length=128,
        pattern=r"^[A-Za-z0-9_-]+$",
    )

    variantId: str | None = None

    quantity: StrictInt = Field(
        ge=1,
        le=MAX_PRODUCT_QUANTITY,
    )

    expectedUnitPrice: Decimal


    @field_validator(
        "expectedUnitPrice",
        mode="before",
    )
    @classmethod
    def validate_expected_price(
        cls,
        value: Any,
    ) -> Decimal:

        return validate_money(
            value,
            maximum=MAX_PRODUCT_PRICE,
        )


    @field_validator("variantId")
    @classmethod
    def validate_variant(
        cls,
        value: str | None,
    ) -> None:

        if value is not None:

            raise ValueError(
                "Product variants are not supported "
                "by the current checkout engine."
            )

        return None


    @property
    def expected_unit_price_minor(self) -> int:

        return money_to_minor(
            self.expectedUnitPrice
        )


    def to_rpc_item(self) -> dict[str, Any]:

        return {
            "productId": self.productId,
            "variantId": None,
            "quantity": self.quantity,
            "expectedUnitPrice": float(
                self.expectedUnitPrice
            ),
        }


# ==================================================
# 5. SHIPPING ADDRESS CONTRACT
# ==================================================


class CheckoutShippingAddress(CheckoutSchema):

    id: UUID

    userId: UUID | None = None

    fullName: str = Field(
        min_length=1,
        max_length=150,
    )

    phone: str = Field(
        min_length=1,
        max_length=30,
    )

    email: str | None = Field(
        default=None,
        max_length=254,
    )

    addressLine1: str = Field(
        min_length=1,
        max_length=500,
    )

    addressLine2: str | None = Field(
        default=None,
        max_length=500,
    )

    landmark: str | None = Field(
        default=None,
        max_length=250,
    )

    city: str = Field(
        min_length=1,
        max_length=150,
    )

    state: str = Field(
        min_length=1,
        max_length=150,
    )

    postalCode: str = Field(
        pattern=r"^[1-9][0-9]{5}$",
    )

    country: Literal["India"]

    type: AddressType

    isDefault: StrictBool


    @field_validator("id", "userId")
    @classmethod
    def validate_address_uuid(
        cls,
        value: UUID | None,
    ) -> UUID | None:

        if value is None:

            return None

        return validate_nonzero_uuid(value)


# ==================================================
# 6. CUSTOMER CHECKOUT PAYLOAD
# ==================================================


class CheckoutPayload(CheckoutSchema):

    items: list[CheckoutRequestItem] = Field(
        min_length=1,
        max_length=MAX_CHECKOUT_ITEMS,
    )

    couponCode: CouponCode | None = None

    shippingAddress: CheckoutShippingAddress

    paymentMethod: PaymentMethod

    customerNote: str = Field(
        default="",
        max_length=MAX_CUSTOMER_NOTE_LENGTH,
    )

    expectedTotal: Decimal

    currency: Currency = "INR"

    fingerprint: str = Field(
        min_length=1,
        max_length=MAX_FINGERPRINT_LENGTH,
    )


    @field_validator(
        "expectedTotal",
        mode="before",
    )
    @classmethod
    def validate_expected_total(
        cls,
        value: Any,
    ) -> Decimal:

        return validate_money(
            value,
            allow_zero=False,
        )


    @field_validator(
        "couponCode",
        mode="before",
    )
    @classmethod
    def normalize_coupon(
        cls,
        value: Any,
    ) -> str | None:

        if value is None:

            return None

        if not isinstance(value, str):

            raise ValueError(
                "Coupon code must be a string."
            )

        return value.strip().upper() or None


    @field_validator(
        "customerNote",
        mode="before",
    )
    @classmethod
    def normalize_note(
        cls,
        value: Any,
    ) -> str:

        if not isinstance(value, str):

            raise ValueError(
                "Customer note must be a string."
            )

        return value.strip()


    @field_validator("fingerprint")
    @classmethod
    def validate_fingerprint(
        cls,
        value: str,
    ) -> str:

        return validate_identifier(
            value,
            MAX_FINGERPRINT_LENGTH,
        )


    @model_validator(mode="after")
    def validate_unique_products(
        self,
    ) -> CheckoutPayload:

        product_ids = [
            item.productId
            for item in self.items
        ]

        if len(product_ids) != len(set(product_ids)):

            raise ValueError(
                "Duplicate checkout products are not allowed."
            )

        return self


    @property
    def expected_total_minor(self) -> int:

        return money_to_minor(
            self.expectedTotal
        )


    @property
    def item_count(self) -> int:

        return len(self.items)


    @property
    def total_quantity(self) -> int:

        return sum(
            item.quantity
            for item in self.items
        )


    def to_rpc_payload(self) -> dict[str, Any]:

        return {
            "currency": self.currency,
            "items": [
                item.to_rpc_item()
                for item in sorted(
                    self.items,
                    key=lambda item: item.productId,
                )
            ],
        }


# ==================================================
# 7. EXECUTION REQUEST
# ==================================================


class CheckoutExecutionRequest(CheckoutPayload):

    idempotencyKey: str = Field(
        min_length=1,
        max_length=200,
        pattern=r"^[A-Za-z0-9_-]+$",
    )

    correlationId: str = Field(
        min_length=1,
        max_length=200,
    )


    @field_validator("correlationId")
    @classmethod
    def validate_correlation_id(
        cls,
        value: str,
    ) -> str:

        return validate_identifier(value)


    def to_registration_arguments(
        self,
        user_id: UUID,
    ) -> dict[str, Any]:

        validate_nonzero_uuid(user_id)

        address_owner = self.shippingAddress.userId

        if (
            address_owner is not None
            and address_owner != user_id
        ):

            raise ValueError(
                "Shipping address ownership mismatch."
            )

        return {
            "p_user_id": str(user_id),

            "p_idempotency_key":
                self.idempotencyKey,

            "p_correlation_id":
                self.correlationId,

            "p_fingerprint":
                self.fingerprint,

            "p_request_payload":
                self.to_rpc_payload(),

            "p_shipping_address":
                self.shippingAddress.model_dump(
                    mode="json",
                ),

            "p_payment_method":
                self.paymentMethod,

            "p_expected_total_minor":
                self.expected_total_minor,

            "p_coupon_code":
                self.couponCode,

            "p_customer_note":
                self.customerNote or None,
        }


# ==================================================
# 8. RECONCILIATION REQUEST
# ==================================================


class CheckoutReconciliationRequest(CheckoutSchema):

    idempotencyKey: str = Field(
        min_length=1,
        max_length=200,
        pattern=r"^[A-Za-z0-9_-]+$",
    )

    correlationId: str = Field(
        min_length=1,
        max_length=200,
    )


    @field_validator("correlationId")
    @classmethod
    def validate_correlation_id(
        cls,
        value: str,
    ) -> str:

        return validate_identifier(value)


# ==================================================
# 9. CUSTOMER CART SUMMARY
# ==================================================


class CheckoutCartSummary(CheckoutSchema):

    subtotal: float = Field(ge=0)

    discount: float = Field(ge=0)

    couponDiscount: float = Field(ge=0)

    shippingFee: float = Field(ge=0)

    tax: float = Field(ge=0)

    total: float = Field(ge=0)

    currency: Currency = "INR"

    itemCount: StrictInt = Field(
        ge=0,
        le=MAX_CHECKOUT_ITEMS,
    )

    totalQuantity: StrictInt = Field(
        ge=0,
        le=500,
    )


    @field_validator(
        "subtotal",
        "discount",
        "couponDiscount",
        "shippingFee",
        "tax",
        "total",
        mode="before",
    )
    @classmethod
    def validate_amount(
        cls,
        value: Any,
    ) -> float:

        return float(
            validate_money(value)
        )


    @model_validator(mode="after")
    def verify_summary(
        self,
    ) -> CheckoutCartSummary:

        subtotal = money_to_minor(self.subtotal)

        coupon_discount = money_to_minor(
            self.couponDiscount
        )

        shipping = money_to_minor(
            self.shippingFee
        )

        tax = money_to_minor(self.tax)

        total = money_to_minor(self.total)

        if coupon_discount > subtotal:

            raise ValueError(
                "Coupon discount exceeds subtotal."
            )

        expected_total = (
            subtotal
            - coupon_discount
            + shipping
            + tax
        )

        if total != expected_total:

            raise ValueError(
                "Checkout summary total mismatch."
            )

        if not (
            self.itemCount
            <= self.totalQuantity
            <= self.itemCount * MAX_PRODUCT_QUANTITY
        ):

            raise ValueError(
                "Checkout quantity summary mismatch."
            )

        return self


# ==================================================
# 10. VALIDATION AND QUOTE RESPONSES
# ==================================================


class CheckoutValidationIssue(CheckoutSchema):

    code: str = Field(
        min_length=1,
        max_length=100,
    )

    message: str = Field(
        min_length=1,
        max_length=1000,
    )

    productId: str | None = None


class CheckoutValidationResponse(CheckoutSchema):

    valid: StrictBool

    message: str

    issues: list[CheckoutValidationIssue] = Field(
        default_factory=list,
    )

    summary: CheckoutCartSummary | None = None

    requiresCustomerConfirmation: StrictBool


    @model_validator(mode="after")
    def verify_validation_result(
        self,
    ) -> CheckoutValidationResponse:

        if self.valid:

            if self.summary is None:

                raise ValueError(
                    "Valid checkout requires a pricing summary."
                )

            if self.issues:

                raise ValueError(
                    "Valid checkout cannot contain rejection issues."
                )

        return self


class CheckoutQuote(CheckoutSchema):

    quoteId: str = Field(
        min_length=1,
        max_length=200,
    )

    summary: CheckoutCartSummary

    expiresAt: AwareDatetime

    requiresCustomerConfirmation: StrictBool


# ==================================================
# 11. INTERNAL PRICING SNAPSHOT
# ==================================================


class CheckoutPricedItem(CheckoutSchema):

    productId: str = Field(
        min_length=1,
        max_length=128,
    )

    quantity: StrictInt = Field(
        ge=1,
        le=MAX_PRODUCT_QUANTITY,
    )

    unitPriceMinor: MinorAmount

    originalUnitPriceMinor: MinorAmount

    totalPriceMinor: MinorAmount

    productSnapshot: dict[str, Any]


    @model_validator(mode="after")
    def verify_priced_item(
        self,
    ) -> CheckoutPricedItem:

        if (
            self.originalUnitPriceMinor
            < self.unitPriceMinor
        ):

            raise ValueError(
                "Original price is below selling price."
            )

        if (
            self.totalPriceMinor
            != self.unitPriceMinor * self.quantity
        ):

            raise ValueError(
                "Priced item total mismatch."
            )

        if (
            self.productSnapshot.get("id")
            != self.productId
        ):

            raise ValueError(
                "Product snapshot identity mismatch."
            )

        return self


class CheckoutDeliverySnapshot(CheckoutSchema):

    postalCode: str = Field(
        pattern=r"^[1-9][0-9]{5}$",
    )

    serviceable: Literal[True]

    cashOnDeliveryAvailable: StrictBool

    estimatedDeliveryDays: StrictInt = Field(
        ge=1,
        le=30,
    )

    policyVersion: str


class CheckoutPricingSnapshot(CheckoutSchema):

    currency: Currency

    subtotalMinor: MinorAmount

    discountMinor: MinorAmount

    couponCode: CouponCode | None

    couponPercentage: Literal[
        0,
        25,
        50,
        75,
    ]

    couponDiscountMinor: MinorAmount

    shippingFeeMinor: MinorAmount

    cashOnDeliveryFeeMinor: MinorAmount

    taxMinor: MinorAmount

    totalMinor: PositiveMinorAmount

    itemCount: StrictInt = Field(
        ge=1,
        le=MAX_CHECKOUT_ITEMS,
    )

    totalQuantity: StrictInt = Field(
        ge=1,
        le=500,
    )

    items: list[CheckoutPricedItem] = Field(
        min_length=1,
        max_length=MAX_CHECKOUT_ITEMS,
    )

    delivery: CheckoutDeliverySnapshot

    pricingVersion: str

    calculatedAt: AwareDatetime


    @model_validator(mode="after")
    def verify_pricing(
        self,
    ) -> CheckoutPricingSnapshot:

        if self.itemCount != len(self.items):

            raise ValueError(
                "Pricing item count mismatch."
            )

        if self.totalQuantity != sum(
            item.quantity
            for item in self.items
        ):

            raise ValueError(
                "Pricing quantity mismatch."
            )

        product_ids = [
            item.productId
            for item in self.items
        ]

        if len(product_ids) != len(set(product_ids)):

            raise ValueError(
                "Duplicate products in pricing snapshot."
            )

        subtotal = sum(
            item.totalPriceMinor
            for item in self.items
        )

        discount = sum(
            (
                item.originalUnitPriceMinor
                - item.unitPriceMinor
            )
            * item.quantity
            for item in self.items
        )

        if subtotal != self.subtotalMinor:

            raise ValueError(
                "Pricing subtotal mismatch."
            )

        if discount != self.discountMinor:

            raise ValueError(
                "Pricing discount mismatch."
            )

        expected_percentage = {
            None: 0,
            "PHOENIX": 25,
            "MNDSPIRIT": 50,
            "BRAINOVISION": 75,
        }[self.couponCode]

        if self.couponPercentage != expected_percentage:

            raise ValueError(
                "Coupon percentage mismatch."
            )

        expected_coupon_discount = int(
            (
                Decimal(self.subtotalMinor)
                * Decimal(expected_percentage)
                / Decimal(100)
            ).quantize(
                Decimal("1"),
                rounding=ROUND_HALF_UP,
            )
        )

        if (
            self.couponDiscountMinor
            != expected_coupon_discount
        ):

            raise ValueError(
                "Coupon discount mismatch."
            )

        expected_shipping = (
            0
            if self.subtotalMinor >= 99900
            else 7900
        )

        if self.shippingFeeMinor != expected_shipping:

            raise ValueError(
                "Shipping fee mismatch."
            )

        if self.cashOnDeliveryFeeMinor not in (0, 3000):

            raise ValueError(
                "Invalid COD handling fee."
            )

        if (
            self.cashOnDeliveryFeeMinor > 0
            and not self.delivery.cashOnDeliveryAvailable
        ):

            raise ValueError(
                "COD fee exists for an unsupported address."
            )

        if self.taxMinor != 0:

            raise ValueError(
                "Unexpected prototype tax amount."
            )

        expected_total = (
            self.subtotalMinor
            - self.couponDiscountMinor
            + self.shippingFeeMinor
            + self.cashOnDeliveryFeeMinor
            + self.taxMinor
        )

        if expected_total != self.totalMinor:

            raise ValueError(
                "Authoritative pricing total mismatch."
            )

        return self


    def to_cart_summary(
        self,
    ) -> CheckoutCartSummary:

        return CheckoutCartSummary(
            subtotal=minor_to_money(
                self.subtotalMinor
            ),
            discount=minor_to_money(
                self.discountMinor
            ),
            couponDiscount=minor_to_money(
                self.couponDiscountMinor
            ),
            shippingFee=minor_to_money(
                self.shippingFeeMinor
                + self.cashOnDeliveryFeeMinor
            ),
            tax=minor_to_money(
                self.taxMinor
            ),
            total=minor_to_money(
                self.totalMinor
            ),
            currency=self.currency,
            itemCount=self.itemCount,
            totalQuantity=self.totalQuantity,
        )


# ==================================================
# 12. CHECKOUT REGISTRATION RESULT
# ==================================================


class CheckoutRegistrationResult(CheckoutSchema):

    success: Literal[True]

    checkoutId: UUID

    userId: UUID

    idempotencyKey: str

    correlationId: str

    fingerprint: str

    status: CheckoutExecutionStatus

    workflowStage: CheckoutWorkflowStage

    paymentStatus: PaymentStatus

    inventoryStatus: CheckoutInventoryStatus

    expectedTotalMinor: PositiveMinorAmount

    authoritativeTotalMinor: PositiveMinorAmount | None

    orderId: UUID | None

    paymentId: UUID | None

    recoveryId: UUID | None

    version: VersionNumber

    createdAt: AwareDatetime

    updatedAt: AwareDatetime

    replayed: StrictBool


    @model_validator(mode="after")
    def verify_registration(
        self,
    ) -> CheckoutRegistrationResult:

        validate_nonzero_uuid(
            self.checkoutId
        )

        validate_nonzero_uuid(
            self.userId
        )

        if self.updatedAt < self.createdAt:

            raise ValueError(
                "Invalid checkout timestamps."
            )

        if self.status == "completed":

            if (
                self.orderId is None
                or self.paymentId is None
                or self.inventoryStatus != "consumed"
                or self.workflowStage != "completed"
                or self.authoritativeTotalMinor
                != self.expectedTotalMinor
            ):

                raise ValueError(
                    "Completed checkout is inconsistent."
                )

        if (
            self.status == "recovering"
            and self.recoveryId is None
        ):

            raise ValueError(
                "Recovering checkout has no recovery ID."
            )

        return self


    def verify_request(
        self,
        request: CheckoutExecutionRequest,
        user_id: UUID,
    ) -> None:

        if (
            self.userId != user_id
            or self.idempotencyKey
            != request.idempotencyKey
            or self.correlationId
            != request.correlationId
            or self.fingerprint
            != request.fingerprint
            or self.expectedTotalMinor
            != request.expected_total_minor
        ):

            raise ValueError(
                "Checkout registration identity mismatch."
            )


# ==================================================
# 13. EXECUTION LEASE CONTRACTS
# ==================================================


class CheckoutLeaseRequest(CheckoutSchema):

    checkoutId: UUID

    userId: UUID

    expectedVersion: VersionNumber

    leaseSeconds: StrictInt = Field(
        default=120,
        ge=15,
        le=300,
    )


    def to_rpc_arguments(
        self,
    ) -> dict[str, Any]:

        return {
            "p_checkout_id": str(self.checkoutId),
            "p_user_id": str(self.userId),
            "p_expected_version": self.expectedVersion,
            "p_lease_seconds": self.leaseSeconds,
        }


class CheckoutMutationRequest(CheckoutSchema):

    checkoutId: UUID

    userId: UUID

    leaseToken: UUID

    expectedVersion: VersionNumber


    @field_validator(
        "checkoutId",
        "userId",
        "leaseToken",
    )
    @classmethod
    def validate_uuid(
        cls,
        value: UUID,
    ) -> UUID:

        return validate_nonzero_uuid(value)


    def to_rpc_arguments(
        self,
    ) -> dict[str, Any]:

        return {
            "p_checkout_id": str(self.checkoutId),
            "p_user_id": str(self.userId),
            "p_lease_token": str(self.leaseToken),
            "p_expected_version": self.expectedVersion,
        }


class CheckoutLeaseResult(CheckoutSchema):

    acquired: StrictBool

    checkoutId: UUID

    userId: UUID | None = None

    leaseToken: UUID | None = None

    leaseExpiresAt: AwareDatetime | None = None

    status: CheckoutExecutionStatus | None = None

    workflowStage: CheckoutWorkflowStage | None = None

    attemptCount: StrictInt | None = None

    nextAttemptAt: AwareDatetime | None = None

    reason: str | None = None

    version: VersionNumber


    @model_validator(mode="after")
    def verify_lease(
        self,
    ) -> CheckoutLeaseResult:

        if self.acquired:

            if (
                self.leaseToken is None
                or self.leaseExpiresAt is None
                or self.userId is None
                or self.status is None
                or self.workflowStage is None
                or self.attemptCount is None
                or self.attemptCount < 1
            ):

                raise ValueError(
                    "Acquired lease is incomplete."
                )

            if self.status not in (
                "processing",
                "recovering",
                "reconciliation_required",
            ):

                raise ValueError(
                    "Lease acquired for terminal checkout."
                )

        else:

            if self.leaseToken is not None:

                raise ValueError(
                    "Rejected lease returned a token."
                )

            if not self.reason:

                raise ValueError(
                    "Lease rejection reason is missing."
                )

        return self


# ==================================================
# 14. FAILURE HANDLING REQUEST
# ==================================================


class CheckoutFailureRequest(CheckoutMutationRequest):

    failureCode: str = Field(
        min_length=1,
        max_length=100,
        pattern=r"^[A-Z0-9_]+$",
    )

    failureMessage: str = Field(
        min_length=1,
        max_length=1000,
    )


    def to_rpc_arguments(
        self,
    ) -> dict[str, Any]:

        return {
            **super().to_rpc_arguments(),

            "p_failure_code":
                self.failureCode,

            "p_failure_message":
                self.failureMessage,
        }


# ==================================================
# 15. PUBLIC CHECKOUT EXECUTION RESPONSE
# ==================================================


class CheckoutExecutionResponse(CheckoutSchema):

    success: StrictBool

    status: CheckoutExecutionStatus

    message: str

    idempotencyKey: str

    correlationId: str

    order: dict[str, Any] | None = None

    recoveryId: UUID | None = None

    incident: dict[str, Any] | None = None

    passport: dict[str, Any] | None = None

    customerActionRequired: StrictBool

    updatedAt: AwareDatetime


    @model_validator(mode="after")
    def verify_execution_response(
        self,
    ) -> CheckoutExecutionResponse:

        if self.status == "completed":

            if (
                not self.success
                or self.order is None
                or self.customerActionRequired
            ):

                raise ValueError(
                    "Completed checkout response is incomplete."
                )

        if (
            self.status == "recovering"
            and self.recoveryId is None
        ):

            raise ValueError(
                "Recovery response requires a recovery ID."
            )

        if self.status == "failed" and self.success:

            raise ValueError(
                "Failed checkout cannot report success."
            )

        if self.incident is not None:

            if self.recoveryId is None:

                raise ValueError(
                    "Recovery incident requires a recovery ID."
                )

        if self.passport is not None:

            if self.recoveryId is None:

                raise ValueError(
                    "Recovery passport requires a recovery ID."
                )

        return self