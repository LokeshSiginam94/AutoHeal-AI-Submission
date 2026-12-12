import type { Product } from "../types/product";

import {
  getPaymentHandlingFee,
  type CartCoupon,
  type CartSummary,
  type CartPaymentMethod,
} from "../types/cart";

export interface CartCalculationItem {
  product: Product;
  quantity: number;
  unitPrice?: number;
}

export interface CartCalculationOptions {
  coupon?: CartCoupon | null;
  currency?: string;
  freeShippingThreshold?: number;
  standardShippingFee?: number;
  taxRate?: number;
  paymentMethod?: CartPaymentMethod | null;
}

export interface CouponValidationResult {
  valid: boolean;
  message: string;
  discount: number;
}

export const CART_PRICING_CONFIG = {
  currency: "INR",
  freeShippingThreshold: 999,
  standardShippingFee: 79,
  taxRate: 0,
  cashOnDeliveryFee: 30,
} as const;

/* Monetary precision */

export function roundMoney(
  amount: number
): number {
  if (!Number.isFinite(amount)) {
    return 0;
  }

  return Math.round(
    (amount + Number.EPSILON) * 100
  ) / 100;
}

export function normalizeMoney(
  amount: number
): number {
  return Math.max(0, roundMoney(amount));
}

export function normalizeQuantity(
  quantity: number
): number {
  if (!Number.isFinite(quantity)) {
    return 0;
  }

  return Math.max(
    0,
    Math.floor(quantity)
  );
}

/* Product pricing */

export function getItemUnitPrice(
  item: CartCalculationItem
): number {
  return normalizeMoney(
    item.unitPrice ?? item.product.price
  );
}

export function calculateItemTotal(
  item: CartCalculationItem
): number {
  return roundMoney(
    getItemUnitPrice(item) *
    normalizeQuantity(item.quantity)
  );
}

export function calculateItemOriginalTotal(
  item: CartCalculationItem
): number {
  const unitPrice =
    getItemUnitPrice(item);

  const originalPrice =
    Math.max(
      unitPrice,
      normalizeMoney(
        item.product.originalPrice ??
        unitPrice
      )
    );

  return roundMoney(
    originalPrice *
    normalizeQuantity(item.quantity)
  );
}

export function calculateItemSavings(
  item: CartCalculationItem
): number {
  return normalizeMoney(
    calculateItemOriginalTotal(item) -
    calculateItemTotal(item)
  );
}

export function calculateSubtotal(
  items: readonly CartCalculationItem[]
): number {
  return roundMoney(
    items.reduce(
      (total, item) =>
        total + calculateItemTotal(item),
      0
    )
  );
}

export function calculateOriginalSubtotal(
  items: readonly CartCalculationItem[]
): number {
  return roundMoney(
    items.reduce(
      (total, item) =>
        total +
        calculateItemOriginalTotal(item),
      0
    )
  );
}

export function calculateProductDiscount(
  items: readonly CartCalculationItem[]
): number {
  return normalizeMoney(
    calculateOriginalSubtotal(items) -
    calculateSubtotal(items)
  );
}

export function calculateTotalQuantity(
  items: readonly CartCalculationItem[]
): number {
  return items.reduce(
    (total, item) =>
      total +
      normalizeQuantity(item.quantity),
    0
  );
}

export function calculateItemCount(
  items: readonly CartCalculationItem[]
): number {
  return items.filter(
    (item) =>
      normalizeQuantity(item.quantity) > 0
  ).length;
}

/* Coupon validation */

export function validateCoupon(
  coupon: CartCoupon | null | undefined,
  subtotal: number
): CouponValidationResult {
  const amount =
    normalizeMoney(subtotal);

  if (!coupon) {
    return {
      valid: false,
      message: "No coupon applied.",
      discount: 0,
    };
  }

  if (!coupon.code.trim()) {
    return {
      valid: false,
      message: "Invalid coupon code.",
      discount: 0,
    };
  }

  if (amount <= 0) {
    return {
      valid: false,
      message: "Your cart is empty.",
      discount: 0,
    };
  }

  if (
    !Number.isFinite(coupon.discountValue) ||
    coupon.discountValue <= 0
  ) {
    return {
      valid: false,
      message: "Invalid coupon discount.",
      discount: 0,
    };
  }

  if (
    !Number.isFinite(
      coupon.minimumOrderAmount
    ) ||
    coupon.minimumOrderAmount < 0
  ) {
    return {
      valid: false,
      message: "Invalid coupon requirements.",
      discount: 0,
    };
  }

  if (
    amount < coupon.minimumOrderAmount
  ) {
    return {
      valid: false,
      message:
        "Minimum order amount not reached.",
      discount: 0,
    };
  }

  let discount = 0;

  if (
    coupon.discountType === "percentage"
  ) {
    if (coupon.discountValue > 100) {
      return {
        valid: false,
        message:
          "Invalid percentage discount.",
        discount: 0,
      };
    }

    discount =
      amount *
      (coupon.discountValue / 100);
  } else if (
    coupon.discountType === "fixed"
  ) {
    discount =
      coupon.discountValue;
  } else {
    return {
      valid: false,
      message:
        "Unsupported coupon discount type.",
      discount: 0,
    };
  }

  if (
    coupon.maximumDiscount !== null &&
    coupon.maximumDiscount !== undefined
  ) {
    if (
      !Number.isFinite(
        coupon.maximumDiscount
      ) ||
      coupon.maximumDiscount < 0
    ) {
      return {
        valid: false,
        message: "Invalid coupon limit.",
        discount: 0,
      };
    }

    discount = Math.min(
      discount,
      coupon.maximumDiscount
    );
  }

  discount = normalizeMoney(
    Math.min(discount, amount)
  );

  return {
    valid: discount > 0,
    message:
      discount > 0
        ? `${coupon.code} applied successfully.`
        : "No discount available.",
    discount,
  };
}

export function calculateCouponDiscount(
  subtotal: number,
  coupon?: CartCoupon | null
): number {
  const result =
    validateCoupon(coupon, subtotal);

  return result.valid
    ? result.discount
    : 0;
}

/* Shipping calculations */

export function qualifiesForFreeShipping(
  subtotal: number,
  threshold: number =
    CART_PRICING_CONFIG.freeShippingThreshold
): boolean {
  const amount =
    normalizeMoney(subtotal);

  return (
    amount > 0 &&
    amount >= normalizeMoney(threshold)
  );
}

export function calculateShippingFee(
  subtotal: number,
  threshold: number =
    CART_PRICING_CONFIG.freeShippingThreshold,
  standardFee: number =
    CART_PRICING_CONFIG.standardShippingFee
): number {
  const amount =
    normalizeMoney(subtotal);

  if (amount <= 0) {
    return 0;
  }

  if (
    qualifiesForFreeShipping(
      amount,
      threshold
    )
  ) {
    return 0;
  }

  return normalizeMoney(standardFee);
}

export function calculateFreeShippingRemaining(
  subtotal: number,
  threshold: number =
    CART_PRICING_CONFIG.freeShippingThreshold
): number {
  return normalizeMoney(
    normalizeMoney(threshold) -
    normalizeMoney(subtotal)
  );
}

/* Payment handling charges */

export function calculatePaymentHandlingFee(
  paymentMethod?: CartPaymentMethod | null,
  subtotal: number = 0
): number {
  if (
    normalizeMoney(subtotal) <= 0
  ) {
    return 0;
  }

  return normalizeMoney(
    getPaymentHandlingFee(paymentMethod)
  );
}

export function hasPaymentHandlingFee(
  paymentMethod?: CartPaymentMethod | null
): boolean {
  return (
    getPaymentHandlingFee(paymentMethod) > 0
  );
}

/* Tax calculations */

export function calculateTax(
  taxableAmount: number,
  taxRate: number =
    CART_PRICING_CONFIG.taxRate
): number {
  if (
    !Number.isFinite(taxRate) ||
    taxRate <= 0
  ) {
    return 0;
  }

  return normalizeMoney(
    normalizeMoney(taxableAmount) *
    taxRate
  );
}

/* Complete cart pricing engine */

export function calculateCartSummary(
  items: readonly CartCalculationItem[],
  options: CartCalculationOptions = {}
): CartSummary {
  const currency =
    options.currency ??
    CART_PRICING_CONFIG.currency;

  const itemCount =
    calculateItemCount(items);

  const totalQuantity =
    calculateTotalQuantity(items);

  if (totalQuantity <= 0) {
    return createEmptyCartSummary(
      currency
    );
  }

  const subtotal =
    calculateSubtotal(items);

  const discount =
    calculateProductDiscount(items);

  const couponDiscount =
    calculateCouponDiscount(
      subtotal,
      (options.coupon?.code === "MNDSPIRIT" && totalQuantity < 2) || options.coupon?.code === "BRAINOVISION" && items.reduce((n, item) => n + (getItemUnitPrice(item) > 100 ? normalizeQuantity(item.quantity) : 0), 0) < 4 ? null : options.coupon
    );

  const discountedSubtotal =
    normalizeMoney(
      subtotal - couponDiscount
    );

  const shippingFee =
    calculateShippingFee(
      subtotal,

      options.freeShippingThreshold ??
        CART_PRICING_CONFIG
          .freeShippingThreshold,

      options.standardShippingFee ??
        CART_PRICING_CONFIG
          .standardShippingFee
    );

  const paymentHandlingFee =
    calculatePaymentHandlingFee(
      options.paymentMethod,
      subtotal
    );

  const tax =
    calculateTax(
      discountedSubtotal,

      options.taxRate ??
        CART_PRICING_CONFIG.taxRate
    );

  const total =
    normalizeMoney(
      discountedSubtotal +
      shippingFee +
      paymentHandlingFee +
      tax
    );

  const savings =
    normalizeMoney(
      discount + couponDiscount
    );

  return {
    subtotal,
    discount,
    couponDiscount,
    shippingFee,
    paymentHandlingFee,
    tax,
    total,
    currency,
    itemCount,
    totalQuantity,
    savings,
  };
}

/* Empty cart */

export function createEmptyCartSummary(
  currency: string =
    CART_PRICING_CONFIG.currency
): CartSummary {
  return {
    subtotal: 0,
    discount: 0,
    couponDiscount: 0,
    shippingFee: 0,
    paymentHandlingFee: 0,
    tax: 0,
    total: 0,
    currency,
    itemCount: 0,
    totalQuantity: 0,
    savings: 0,
  };
}

/* AutoHeal pricing integrity verification */

export function verifyCartSummary(
  summary: CartSummary
): boolean {
  const paymentHandlingFee =
    summary.paymentHandlingFee ?? 0;

  const values = [
    summary.subtotal,
    summary.discount,
    summary.couponDiscount,
    summary.shippingFee,
    paymentHandlingFee,
    summary.tax,
    summary.total,
    summary.itemCount,
    summary.totalQuantity,
    summary.savings,
  ];

  if (
    values.some(
      (value) =>
        !Number.isFinite(value) ||
        value < 0
    )
  ) {
    return false;
  }

  if (
    !Number.isInteger(summary.itemCount) ||
    !Number.isInteger(
      summary.totalQuantity
    )
  ) {
    return false;
  }

  if (
    summary.itemCount >
    summary.totalQuantity
  ) {
    return false;
  }

  if (
    summary.couponDiscount >
    summary.subtotal
  ) {
    return false;
  }

  if (
    paymentHandlingFee !== 0 &&
    paymentHandlingFee !==
      CART_PRICING_CONFIG.cashOnDeliveryFee
  ) {
    return false;
  }

  const expectedTotal =
    roundMoney(
      summary.subtotal -
      summary.couponDiscount +
      summary.shippingFee +
      paymentHandlingFee +
      summary.tax
    );

  const expectedSavings =
    roundMoney(
      summary.discount +
      summary.couponDiscount
    );

  const totalsMatch =
    Math.round(summary.total * 100) ===
    Math.round(expectedTotal * 100);

  const savingsMatch =
    Math.round(summary.savings * 100) ===
    Math.round(expectedSavings * 100);

  if (
    summary.totalQuantity === 0
  ) {
    return (
      summary.itemCount === 0 &&
      values.every(
        (value) => value === 0
      )
    );
  }

  if (summary.itemCount === 0) {
    return false;
  }

  return (
    totalsMatch &&
    savingsMatch &&
    typeof summary.currency === "string" &&
    summary.currency.trim().length > 0
  );
}