import type { CartCoupon } from "../types/cart";

import {
  validateCoupon,
} from "../utils/cartCalculations";

export interface DemoCoupon extends CartCoupon {
  title: string;
  active: boolean;
  featured: boolean;
  firstOrderOnly: boolean;
  tagline: string;
  accentColor: string;
  backgroundColor: string;
  icon: "flame" | "flash" | "diamond";
}

export interface CouponLookupResult {
  success: boolean;
  message: string;
  coupon: DemoCoupon | null;
  discount: number;
}

export interface CouponEligibilityOptions {
  isFirstOrder?: boolean;
  qualifyingQuantity?: number;
  totalQuantity?: number;
}

// Exclusive AutoHeal promotional collection

export const DEMO_COUPONS: DemoCoupon[] = [
  {
    code: "PHOENIX",
    title: "Phoenix Edition",
    tagline: "Rise. Recover. Reward.",
    description:
      "Unlock an exclusive 25% discount on your cart.",
    discountType: "percentage",
    discountValue: 25,
    minimumOrderAmount: 0,
    maximumDiscount: null,
    active: true,
    featured: true,
    firstOrderOnly: false,
    accentColor: "#EA580C",
    backgroundColor: "#FFF1E7",
    icon: "flame",
  },

  {
    code: "MNDSPIRIT",
    title: "MNDSpirit Edition",
    tagline: "Innovation meets opportunity.",
    description:
      "50% off when you add 2 or more items to your cart.",
    discountType: "percentage",
    discountValue: 50,
    minimumOrderAmount: 0,
    maximumDiscount: null,
    active: true,
    featured: true,
    firstOrderOnly: false,
    accentColor: "#7C3AED",
    backgroundColor: "#F3EDFF",
    icon: "flash",
  },

  {
    code: "BRAINOVISION",
    title: "Brainovision Signature Edition",
    tagline: "Think beyond. Save beyond.",
    description:
      "75% off with 4 or more units priced above ₹100 each.",
    discountType: "percentage",
    discountValue: 75,
    minimumOrderAmount: 0,
    maximumDiscount: null,
    active: true,
    featured: true,
    firstOrderOnly: false,
    accentColor: "#176B60",
    backgroundColor: "#EAF5EF",
    icon: "diamond",
  },
];

// Active and featured collections

export const ACTIVE_COUPONS =
  DEMO_COUPONS.filter(
    (coupon) => coupon.active
  );

export const FEATURED_COUPONS =
  ACTIVE_COUPONS.filter(
    (coupon) => coupon.featured
  );

// Normalize coupon codes

export function normalizeCouponCode(
  code: string
): string {
  return code.trim().toUpperCase();
}

// Find a coupon

export function getCouponByCode(
  code: string
): DemoCoupon | undefined {
  const normalizedCode =
    normalizeCouponCode(code);

  return DEMO_COUPONS.find(
    (coupon) =>
      coupon.code === normalizedCode
  );
}

// Check whether a coupon exists

export function couponExists(
  code: string
): boolean {
  return getCouponByCode(code) !== undefined;
}

// Validate coupon eligibility

export function checkCouponEligibility(
  code: string,
  subtotal: number,
  options: CouponEligibilityOptions = {}
): CouponLookupResult {
  const normalizedCode =
    normalizeCouponCode(code);

  if (!normalizedCode) {
    return {
      success: false,
      message: "Enter your exclusive coupon code.",
      coupon: null,
      discount: 0,
    };
  }

  const coupon = getCouponByCode(
    normalizedCode
  );

  if (!coupon) {
    return {
      success: false,
      message:
        "Invalid coupon code. Please check and try again.",
      coupon: null,
      discount: 0,
    };
  }

  if (!coupon.active) {
    return {
      success: false,
      message:
        "This exclusive offer is currently unavailable.",
      coupon: null,
      discount: 0,
    };
  }

  if (
    !Number.isFinite(subtotal) ||
    subtotal <= 0
  ) {
    return {
      success: false,
      message:
        "Add products to your cart before applying a coupon.",
      coupon: null,
      discount: 0,
    };
  }

  if (
    coupon.firstOrderOnly &&
    options.isFirstOrder !== true
  ) {
    return {
      success: false,
      message:
        "This coupon is available only for eligible first orders.",
      coupon: null,
      discount: 0,
    };
  }

  if (
    coupon.code === "MNDSPIRIT" &&
    (options.totalQuantity ?? 0) < 2
  ) {
    return {
      success: false,
      message: "Add 2 or more items to unlock 50% OFF.",
      coupon: null,
      discount: 0,
    };
  }

  if (coupon.code === "BRAINOVISION" && (options.qualifyingQuantity ?? 0) < 4) {
    return { success: false, message: "Add 4 or more units priced above ₹100 each.", coupon: null, discount: 0 };
  }

  const validation = validateCoupon(
    coupon,
    subtotal
  );

  if (!validation.valid) {
    return {
      success: false,
      message: validation.message,
      coupon: null,
      discount: 0,
    };
  }

  if (validation.discount <= 0) {
    return {
      success: false,
      message:
        "This coupon does not provide a discount for your current cart.",
      coupon: null,
      discount: 0,
    };
  }

  return {
    success: true,
    message:
      `${coupon.title} unlocked! ` +
      `Enjoy ${coupon.discountValue}% OFF.`,
    coupon,
    discount: validation.discount,
  };
}

// Get eligible exclusive coupons

export function getEligibleCoupons(
  subtotal: number,
  options: CouponEligibilityOptions = {}
): DemoCoupon[] {
  return ACTIVE_COUPONS.filter(
    (coupon) =>
      checkCouponEligibility(
        coupon.code,
        subtotal,
        options
      ).success
  );
}

// Find the highest available discount

export function getBestAvailableCoupon(
  subtotal: number,
  options: CouponEligibilityOptions = {}
): CouponLookupResult | null {
  let bestCoupon: CouponLookupResult | null =
    null;

  for (const coupon of ACTIVE_COUPONS) {
    const result = checkCouponEligibility(
      coupon.code,
      subtotal,
      options
    );

    if (!result.success) {
      continue;
    }

    if (
      bestCoupon === null ||
      result.discount > bestCoupon.discount
    ) {
      bestCoupon = result;
    }
  }

  return bestCoupon;
}

// Remaining amount required

export function getCouponRemainingAmount(
  coupon: CartCoupon,
  subtotal: number
): number {
  if (!Number.isFinite(subtotal)) {
    return coupon.minimumOrderAmount;
  }

  return Math.round(
    Math.max(
      0,
      coupon.minimumOrderAmount -
        Math.max(0, subtotal)
    ) * 100
  ) / 100;
}

// Display discount label

export function getCouponDiscountLabel(
  coupon: CartCoupon
): string {
  if (coupon.discountType === "percentage") {
    return `${coupon.discountValue}% OFF`;
  }

  return `₹${coupon.discountValue} OFF`;
}

// Convert to standard cart coupon

export function toCartCoupon(
  coupon: DemoCoupon
): CartCoupon {
  return {
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    minimumOrderAmount:
      coupon.minimumOrderAmount,
    maximumDiscount:
      coupon.maximumDiscount,
  };
}

export default DEMO_COUPONS;