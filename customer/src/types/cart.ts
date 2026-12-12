import type {
  Product,
  ProductVariant,
} from "./product";

export type CartStatus =
  | "active"
  | "checkout_pending"
  | "converted"
  | "abandoned"
  | "expired"
  | "recovering";

export interface CartItem {
  id: string;
  productId: string;
  product: Product;
  variantId: string | null;
  variant: ProductVariant | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  addedAt: string;
  updatedAt: string;
}

export interface CartCoupon {
  code: string;
  description: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minimumOrderAmount: number;
  maximumDiscount: number | null;
}

/* Payment pricing */

export type CartPaymentMethod =
  | "upi"
  | "card"
  | "net_banking"
  | "wallet"
  | "cash_on_delivery";

export const PAYMENT_HANDLING_FEES:
  Readonly<Record<CartPaymentMethod, number>> =
    Object.freeze({
      upi: 0,
      card: 0,
      net_banking: 0,
      wallet: 0,
      cash_on_delivery: 30,
    });

export interface CartPaymentCharge {
  method: CartPaymentMethod;
  amount: number;
  currency: string;
  label: string;
  applicable: boolean;
}

export function getPaymentHandlingFee(
  method?: CartPaymentMethod | null
): number {
  if (!method) {
    return 0;
  }

  return PAYMENT_HANDLING_FEES[method] ?? 0;
}

export function getCartPaymentCharge(
  method: CartPaymentMethod,
  currency = "INR"
): CartPaymentCharge {
  const amount =
    getPaymentHandlingFee(method);

  return {
    method,
    amount,
    currency,

    label:
      method === "cash_on_delivery"
        ? "Cash on delivery handling fee"
        : "Payment handling fee",

    applicable: amount > 0,
  };
}

/* Cart pricing summary */

export interface CartSummary {
  subtotal: number;

  discount: number;

  couponDiscount: number;

  shippingFee: number;

  tax: number;

  paymentHandlingFee?: number;

  total: number;

  currency: string;

  itemCount: number;

  totalQuantity: number;

  savings: number;
}

export interface Cart {
  id: string;

  userId: string | null;

  sessionId: string | null;

  items: CartItem[];

  coupon: CartCoupon | null;

  summary: CartSummary;

  status: CartStatus;

  createdAt: string;

  updatedAt: string;

  expiresAt: string | null;
}

/* Cart requests */

export interface AddToCartRequest {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface UpdateCartItemRequest {
  cartItemId: string;
  quantity: number;
}

export interface ApplyCouponRequest {
  code: string;
}

/* Cart validation and recovery */

export type CartIssueCode =
  | "PRODUCT_UNAVAILABLE"
  | "INSUFFICIENT_STOCK"
  | "PRICE_CHANGED"
  | "INVALID_COUPON"
  | "COUPON_EXPIRED"
  | "CART_EXPIRED"
  | "SYNC_FAILED";

export interface CartIssue {
  code: CartIssueCode;
  message: string;
  productId?: string;
  cartItemId?: string;
  recoverable: boolean;
}

export interface CartValidationResult {
  valid: boolean;
  issues: CartIssue[];
  updatedCart?: Cart;
}

export interface CartMutationResponse {
  success: boolean;
  message: string;
  cart: Cart;
  issues?: CartIssue[];
  recoveryId?: string;
}

export interface CartRecoverySnapshot {
  cartId: string;

  items: CartItem[];

  coupon: CartCoupon | null;

  summary: CartSummary;

  capturedAt: string;

  recoveryId: string | null;
}