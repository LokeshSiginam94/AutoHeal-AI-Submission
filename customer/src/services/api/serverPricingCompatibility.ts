
/**
 * AutoHeal shared server pricing compatibility.
 * Preserves authoritative monetary totals.
 * Supports combined and separate payment fees.
 *
 * Final pricing policy:
 * Free shipping: INR 999 and above.
 * Standard shipping: INR 79.
 * COD handling: INR 30.
 * Online handling: INR 0.
 */

import type { CartSummary } from "../../types/cart";
import type { PaymentMethod } from "../../types/order";

import {
  calculateShippingFee,
  calculatePaymentHandlingFee,
  verifyCartSummary,
} from "../../utils/cartCalculations";

function amountsMatch(
  first: number,
  second: number
): boolean {
  if (
    !Number.isFinite(first) ||
    !Number.isFinite(second)
  ) {
    return false;
  }

  return (
    Math.round(first * 100) ===
    Math.round(second * 100)
  );
}

export function normalizeServerPricingSummary(
  summary: CartSummary,
  paymentMethod: PaymentMethod
): CartSummary {
  if (!summary || typeof summary !== "object") {
    throw new Error("Invalid server pricing summary.");
  }

  const requiredAmounts = [
    summary.subtotal,
    summary.discount,
    summary.couponDiscount,
    summary.shippingFee,
    summary.tax,
    summary.total,
  ];

  if (
    requiredAmounts.some(
      (value) =>
        !Number.isFinite(value) ||
        value < 0 ||
        !Number.isSafeInteger(Math.round(value * 100))
    )
  ) {
    throw new Error("Invalid server pricing amounts.");
  }

  const savingsMinor =
    Math.round(summary.discount * 100) +
    Math.round(summary.couponDiscount * 100);

  if (!Number.isSafeInteger(savingsMinor)) {
    throw new Error("Invalid server savings amount.");
  }

  const supportedMethods = [
    "upi",
    "card",
    "net_banking",
    "wallet",
    "cash_on_delivery",
  ];

  if (!supportedMethods.includes(paymentMethod)) {
    throw new Error("Unsupported payment method.");
  }

  // Use the shared customer pricing rules.
  // Free delivery: INR 999 and above.
  // Standard delivery: INR 79.
  // COD handling: INR 30.
  // Online handling: INR 0.

  const expectedShippingFee =
    calculateShippingFee(summary.subtotal);

  // AUTOHEAL_FINAL_COD_FIX
  // The subtotal is required because the shared
  // calculation returns zero for an empty subtotal.

  const expectedHandlingFee =
    calculatePaymentHandlingFee(
      paymentMethod,
      summary.subtotal
    );

  let shippingFee = summary.shippingFee;
  let paymentHandlingFee = summary.paymentHandlingFee;

  // Backend legacy contract combines delivery
  // and payment handling into shippingFee.

  if (paymentHandlingFee === undefined) {
    const expectedCombinedFee =
      expectedShippingFee + expectedHandlingFee;

    if (!amountsMatch(shippingFee, expectedCombinedFee)) {
      throw new Error("Server shipping fee mismatch.");
    }

    shippingFee =
      (
        Math.round(shippingFee * 100) -
        Math.round(expectedHandlingFee * 100)
      ) / 100;

    paymentHandlingFee = expectedHandlingFee;
  }

  // Validate both components independently.

  if (
    !amountsMatch(shippingFee, expectedShippingFee) ||
    !amountsMatch(paymentHandlingFee, expectedHandlingFee)
  ) {
    throw new Error("Server payment fee mismatch.");
  }

  const normalized: CartSummary = {
    ...summary,

    savings:
      summary.savings === undefined
        ? savingsMinor / 100
        : summary.savings,

    shippingFee,
    paymentHandlingFee,
  };

  // Preserve mandatory financial integrity checks.

  if (!verifyCartSummary(normalized)) {
    throw new Error(
      "Server pricing integrity verification failed."
    );
  }

  return normalized;
}
