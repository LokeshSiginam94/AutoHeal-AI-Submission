import { create } from "zustand";
import {
  persist,
  createJSONStorage,
} from "zustand/middleware";

import AsyncStorage from
  "@react-native-async-storage/async-storage";

import { useCartStore } from "./cartStore";
import { useAuthStore } from "./authStore";
import { useOrderStore } from "./orderStore";

import {
  checkCouponEligibility,
  toCartCoupon,
} from "../constants/coupons";

import {
  calculateCartSummary,
  verifyCartSummary,
} from "../utils/cartCalculations";

import {
  getPaymentHandlingFee,
  type CartCoupon,
  type CartSummary,
} from "../types/cart";

import { validateAddress } from
  "../validation/addressSchema";

import type {
  ShippingAddress,
  PaymentMethod,
} from "../types/order";

export type CheckoutStep =
  | "cart"
  | "address"
  | "payment"
  | "review"
  | "processing"
  | "recovery"
  | "completed";

export type CheckoutStatus =
  | "idle"
  | "ready"
  | "processing"
  | "recovering"
  | "completed"
  | "failed";

export interface CheckoutActionResult {
  success: boolean;
  message: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: string[];
}

export interface CheckoutSession {
  customerId: string;
  step: CheckoutStep;
  status: CheckoutStatus;
  coupon: CartCoupon | null;
  paymentMethod: PaymentMethod | null;
  orderId: string | null;
  recoveryId: string | null;
  idempotencyKey: string | null;
  lastUpdatedAt: string | null;
}

export interface CheckoutState {
  customerId: string | null;
  sessions: Record<string, CheckoutSession>;

  step: CheckoutStep;
  status: CheckoutStatus;

  coupon: CartCoupon | null;
  shippingAddress: ShippingAddress | null;
  paymentMethod: PaymentMethod | null;

  customerNote: string;

  orderId: string | null;
  recoveryId: string | null;
  idempotencyKey: string | null;

  error: string | null;
  hasHydrated: boolean;
  lastUpdatedAt: string | null;

  requiresLegacyReconciliation: boolean;

  setCustomerScope: (
    customerId: string | null
  ) => void;

  setStep: (
    step: CheckoutStep
  ) => void;

  nextStep: () => CheckoutActionResult;

  previousStep: () => void;

  applyCoupon: (
    code: string
  ) => CheckoutActionResult;

  removeCoupon: () => void;

  revalidateCoupon: () =>
    CheckoutActionResult;

  setShippingAddress: (
    address: ShippingAddress
  ) => CheckoutActionResult;

  clearShippingAddress: () => void;

  setPaymentMethod: (
    method: PaymentMethod
  ) => CheckoutActionResult;

  getPaymentFee: () => number;

  getPaymentPreview: (
    method: PaymentMethod
  ) => CartSummary;

  setCustomerNote: (
    note: string
  ) => void;

  getSummary: () => CartSummary;

  validateCheckout: () =>
    CheckoutValidationResult;

  beginCheckout: (
    idempotencyKey: string
  ) => CheckoutActionResult;

  markRecovering: (
    recoveryId: string
  ) => void;

  markCompleted: (
    orderId: string
  ) => void;

  markFailed: (
    message: string
  ) => void;

  clearError: () => void;

  resetCheckout: () => void;

  startNewCheckout: () =>
    CheckoutActionResult;

  setHasHydrated: (
    value: boolean
  ) => void;
}

export const SUPPORTED_PAYMENT_METHODS:
  readonly PaymentMethod[] = [
    "upi",
    "card",
    "net_banking",
    "wallet",
    "cash_on_delivery",
  ];

const STORAGE_KEY =
  "autoheal-customer-checkout";

const EDITABLE_STEPS:
  readonly CheckoutStep[] = [
    "cart",
    "address",
    "payment",
    "review",
  ];

function success(
  message: string
): CheckoutActionResult {
  return {
    success: true,
    message,
  };
}

function failure(
  message: string
): CheckoutActionResult {
  return {
    success: false,
    message,
  };
}

function now(): string {
  return new Date().toISOString();
}

function getCustomerId(): string | null {
  const auth =
    useAuthStore.getState();

  return (
    auth.isAuthenticated &&
    auth.user?.emailVerified
  )
    ? auth.user.id
    : null;
}

function createInitialCheckout() {
  return {
    step: "cart" as CheckoutStep,
    status: "idle" as CheckoutStatus,

    coupon: null as CartCoupon | null,

    shippingAddress:
      null as ShippingAddress | null,

    paymentMethod:
      null as PaymentMethod | null,

    customerNote: "",

    orderId: null as string | null,
    recoveryId: null as string | null,

    idempotencyKey:
      null as string | null,

    error: null as string | null,

    lastUpdatedAt:
      null as string | null,
  };
}

function isLocked(
  state: Pick<
    CheckoutState,
    "status" | "idempotencyKey"
  >
): boolean {
  return (
    state.status === "processing" ||
    state.status === "recovering" ||
    state.status === "completed" ||
    state.idempotencyKey !== null
  );
}

function createSession(
  state: CheckoutState
): CheckoutSession | null {
  if (!state.customerId) {
    return null;
  }

  return {
    customerId: state.customerId,
    step: state.step,
    status: state.status,
    coupon: state.coupon,
    paymentMethod: state.paymentMethod,
    orderId: state.orderId,
    recoveryId: state.recoveryId,
    idempotencyKey: state.idempotencyKey,
    lastUpdatedAt: state.lastUpdatedAt,
  };
}

function saveSession(
  state: CheckoutState
): Record<string, CheckoutSession> {
  const session =
    createSession(state);

  if (!session) {
    return state.sessions;
  }

  return {
    ...state.sessions,
    [session.customerId]: session,
  };
}

function totalCartQuantity(): number {
  return useCartStore.getState().getCartProducts()
    .reduce((n, item) => n + item.quantity, 0);
}

function qualifyingQuantity(): number {
  return useCartStore.getState().getCartProducts().reduce((n, item) => n + (item.product.price > 100 ? item.quantity : 0), 0);
}

function sanitizeCoupon(
  value: unknown
): CartCoupon | null {
  if (
    !value ||
    typeof value !== "object"
  ) {
    return null;
  }

  const candidate =
    value as Partial<CartCoupon>;

  if (
    typeof candidate.code !== "string"
  ) {
    return null;
  }

  const result =
    checkCouponEligibility(
      candidate.code,
      100, { qualifyingQuantity: 4, totalQuantity: 4 }
    );

  return (
    result.success &&
    result.coupon
  )
    ? toCartCoupon(result.coupon)
    : null;
}

function sanitizePaymentMethod(
  value: unknown
): PaymentMethod | null {
  if (
    typeof value !== "string"
  ) {
    return null;
  }

  return SUPPORTED_PAYMENT_METHODS.includes(
    value as PaymentMethod
  )
    ? value as PaymentMethod
    : null;
}

function sanitizeSessions(
  value: unknown
): Record<string, CheckoutSession> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return {};
  }

  const sessions:
    Record<string, CheckoutSession> = {};

  const validSteps: CheckoutStep[] = [
    "cart",
    "address",
    "payment",
    "review",
    "processing",
    "recovery",
    "completed",
  ];

  const validStatuses:
    CheckoutStatus[] = [
      "idle",
      "ready",
      "processing",
      "recovering",
      "completed",
      "failed",
    ];

  for (
    const [customerId, raw]
    of Object.entries(value)
  ) {
    if (
      !raw ||
      typeof raw !== "object" ||
      !customerId ||
      customerId === "__proto__" ||
      customerId === "constructor" ||
      customerId === "prototype"
    ) {
      continue;
    }

    const session =
      raw as Partial<CheckoutSession>;

    if (
      session.customerId !== customerId ||
      !session.step ||
      !validSteps.includes(session.step) ||
      !session.status ||
      !validStatuses.includes(session.status)
    ) {
      continue;
    }

    sessions[customerId] = {
      customerId,

      step: session.step,

      status: session.status,

      coupon:
        sanitizeCoupon(session.coupon),

      paymentMethod:
        sanitizePaymentMethod(
          session.paymentMethod
        ),

      orderId:
        typeof session.orderId === "string"
          ? session.orderId
          : null,

      recoveryId:
        typeof session.recoveryId === "string"
          ? session.recoveryId
          : null,

      idempotencyKey:
        typeof session.idempotencyKey === "string" &&
        session.idempotencyKey.length >= 16
          ? session.idempotencyKey
          : null,

      lastUpdatedAt:
        typeof session.lastUpdatedAt === "string"
          ? session.lastUpdatedAt
          : null,
    };
  }

  return sessions;
}

function restoreSession(
  session?: CheckoutSession
) {
  const initial =
    createInitialCheckout();

  if (!session) {
    return initial;
  }

  const locked =
    isLocked(session);

  return {
    ...initial,

    step:
      locked
        ? session.step
        : session.step === "cart"
          ? "cart" as CheckoutStep
          : "address" as CheckoutStep,

    status:
      locked
        ? session.status
        : "idle" as CheckoutStatus,

    coupon: session.coupon,

    paymentMethod:
      session.paymentMethod,

    orderId: session.orderId,

    recoveryId: session.recoveryId,

    idempotencyKey:
      session.idempotencyKey,

    lastUpdatedAt:
      session.lastUpdatedAt,
  };
}

/* Centralized payment-aware pricing */

function buildPricingSummary(
  state: CheckoutState,
  previewMethod?: PaymentMethod
): CartSummary {
  const customerId =
    getCustomerId();

  const scopeMatches =
    state.customerId === customerId;

  const coupon =
    scopeMatches
      ? state.coupon
      : null;

  const paymentMethod =
    scopeMatches
      ? sanitizePaymentMethod(
          previewMethod ??
          state.paymentMethod
        )
      : null;

  const products =
    useCartStore
      .getState()
      .getCartProducts();

  return calculateCartSummary(
    products.map((item) => ({
      product: item.product,
      quantity: item.quantity,
    })),
    {
      coupon,
      paymentMethod,
    }
  );
}

export const useCheckoutStore =
  create<CheckoutState>()(
    persist(
      (set, get) => {
        function update(
          patch: Partial<CheckoutState>
        ): void {
          set((state) => {
            const next = {
              ...state,
              ...patch,
              lastUpdatedAt: now(),
            };

            return {
              ...next,
              sessions:
                saveSession(next),
            };
          });
        }

        function synchronizeCustomer():
          string | null {
          const customerId =
            getCustomerId();

          if (
            get().customerId !== customerId
          ) {
            get().setCustomerScope(
              customerId
            );
          }

          return customerId;
        }

        function canEdit(): boolean {
          synchronizeCustomer();

          const state = get();

          return (
            state.hasHydrated &&
            !state.requiresLegacyReconciliation &&
            !isLocked(state) &&
            !useOrderStore
              .getState()
              .hasUnresolvedTransactions()
          );
        }

        function getOwnedTransaction() {
          const customerId =
            synchronizeCustomer();

          const key =
            get().idempotencyKey;

          if (!customerId || !key) {
            return undefined;
          }

          const transaction =
            useOrderStore
              .getState()
              .getTransaction(key);

          return (
            transaction?.customerId ===
            customerId
          )
            ? transaction
            : undefined;
        }

        return {
          ...createInitialCheckout(),

          customerId: null,
          sessions: {},
          hasHydrated: false,

          requiresLegacyReconciliation:
            false,

          /* Customer isolation */

          setCustomerScope:
            (customerId) => {
              const verifiedId =
                getCustomerId();

              const safeId =
                customerId === verifiedId
                  ? customerId
                  : null;

              const state = get();

              if (
                state.customerId === safeId
              ) {
                return;
              }

              const sessions =
                saveSession(state);

              const restored =
                restoreSession(
                  safeId
                    ? sessions[safeId]
                    : undefined
                );

              /*
               * Preserve guest shopping preferences
               * only for a new customer session.
               */

              if (
                !state.customerId &&
                safeId &&
                !sessions[safeId] &&
                !state.idempotencyKey
              ) {
                restored.coupon =
                  state.coupon;

                restored.paymentMethod =
                  state.paymentMethod;
              }

              set({
                ...restored,
                customerId: safeId,
                sessions,
              });
            },

          /* Checkout navigation */

          setStep: (step) => {
            if (
              !canEdit() ||
              !EDITABLE_STEPS.includes(step)
            ) {
              return;
            }

            const currentIndex =
              EDITABLE_STEPS.indexOf(
                get().step
              );

            const targetIndex =
              EDITABLE_STEPS.indexOf(step);

            if (
              targetIndex > currentIndex
            ) {
              return;
            }

            update({
              step,
              error: null,
            });
          },

          nextStep: () => {
            if (!canEdit()) {
              return failure(
                "Checkout is currently locked."
              );
            }

            const state = get();

            if (state.step === "cart") {
              const cart =
                useCartStore.getState();

              if (!cart.hasHydrated) {
                return failure(
                  "Cart is still loading."
                );
              }

              const validation =
                cart.validateCart();

              if (!validation.success) {
                return failure(
                  validation.message
                );
              }

              if (
                cart.items.length === 0
              ) {
                return failure(
                  "Your cart is empty."
                );
              }

              const couponResult =
                get().revalidateCoupon();

              if (!couponResult.success) {
                return couponResult;
              }

              update({
                step: "address",
                status: "ready",
                error: null,
              });

              return success(
                "Continue to delivery address."
              );
            }

            if (
              state.step === "address"
            ) {
              if (
                !state.shippingAddress
              ) {
                return failure(
                  "Select a delivery address."
                );
              }

              if (
                state.shippingAddress.userId !==
                state.customerId
              ) {
                return failure(
                  "Delivery address ownership mismatch."
                );
              }

              const validation =
                validateAddress(
                  state.shippingAddress
                );

              if (!validation.success) {
                return failure(
                  "Enter a valid delivery address."
                );
              }

              update({
                step: "payment",
                error: null,
              });

              return success(
                "Continue to payment."
              );
            }

            if (
              state.step === "payment"
            ) {
              if (
                !state.paymentMethod ||
                !SUPPORTED_PAYMENT_METHODS
                  .includes(state.paymentMethod)
              ) {
                return failure(
                  "Select a payment method."
                );
              }

              const summary =
                get().getSummary();

              if (
                !verifyCartSummary(summary) ||
                summary.total <= 0
              ) {
                return failure(
                  "Payment pricing verification failed."
                );
              }

              update({
                step: "review",
                error: null,
              });

              return success(
                "Review your order."
              );
            }

            return failure(
              "No further editable checkout step."
            );
          },

          previousStep: () => {
            if (!canEdit()) {
              return;
            }

            const index =
              EDITABLE_STEPS.indexOf(
                get().step
              );

            const previous =
              EDITABLE_STEPS[index - 1];

            if (
              index > 0 &&
              previous
            ) {
              update({
                step: previous,
                error: null,
              });
            }
          },

          /* Coupon management */

          applyCoupon: (code) => {
            if (!canEdit()) {
              return failure(
                "Coupons cannot be changed during an active transaction."
              );
            }

            const subtotal =
              useCartStore
                .getState()
                .getSubtotal();

            if (subtotal <= 0) {
              return failure(
                "Add products before applying a coupon."
              );
            }

            const result =
              checkCouponEligibility(
                code,
                subtotal, { qualifyingQuantity: qualifyingQuantity(), totalQuantity: totalCartQuantity() }
              );

            if (
              !result.success ||
              !result.coupon
            ) {
              return failure(
                result.message
              );
            }

            update({
              coupon:
                toCartCoupon(result.coupon),
              error: null,
            });

            return success(
              result.message
            );
          },

          removeCoupon: () => {
            if (!canEdit()) {
              return;
            }

            update({
              coupon: null,
              error: null,
            });
          },

          revalidateCoupon: () => {
            synchronizeCustomer();

            const coupon =
              get().coupon;

            if (!coupon) {
              return success(
                "No coupon applied."
              );
            }

            if (!canEdit()) {
              return failure(
                "Coupon changes are locked."
              );
            }

            const subtotal =
              useCartStore
                .getState()
                .getSubtotal();

            const result =
              checkCouponEligibility(
                coupon.code,
                subtotal, { qualifyingQuantity: qualifyingQuantity(), totalQuantity: totalCartQuantity() }
              );

            if (
              !result.success ||
              !result.coupon
            ) {
              update({
                coupon: null,
                error: result.message,
              });

              return failure(
                result.message
              );
            }

            update({
              coupon:
                toCartCoupon(result.coupon),
            });

            return success(
              "Coupon verified."
            );
          },

          /* Delivery address */

          setShippingAddress:
            (address) => {
              if (!canEdit()) {
                return failure(
                  "Delivery address cannot be changed now."
                );
              }

              const customerId =
                get().customerId;

              if (
                !customerId ||
                address.userId !== customerId
              ) {
                return failure(
                  "Sign in and select an address belonging to your account."
                );
              }

              const validation =
                validateAddress(address);

              if (!validation.success) {
                return failure(
                  "Please enter a valid delivery address."
                );
              }

              update({
                shippingAddress: {
                  ...address,
                },
                error: null,
              });

              return success(
                "Delivery address selected."
              );
            },

          clearShippingAddress: () => {
            if (!canEdit()) {
              return;
            }

            update({
              shippingAddress: null,
              step: "address",
            });
          },

          /* Interactive payment selection */

          setPaymentMethod:
            (method) => {
              if (!canEdit()) {
                return failure(
                  "Payment method is locked."
                );
              }

              if (
                !SUPPORTED_PAYMENT_METHODS
                  .includes(method)
              ) {
                return failure(
                  "Unsupported payment method."
                );
              }

              const preview =
                buildPricingSummary(
                  get(),
                  method
                );

              if (
                !verifyCartSummary(preview)
              ) {
                return failure(
                  "Unable to verify payment pricing."
                );
              }

              update({
                paymentMethod: method,
                error: null,
              });

              const fee =
                getPaymentHandlingFee(
                  method
                );

              if (
                method === "cash_on_delivery" && fee > 0
              ) {
                return success(
                  `Cash on delivery selected. ₹${fee} handling fee applies to your order.`
                );
              }

              return success(
                "Payment method selected. No additional handling fee."
              );
            },

          getPaymentFee: () => {
            return (
              get().getSummary()
                .paymentHandlingFee ?? 0
            );
          },

          getPaymentPreview:
            (method) => {
              return buildPricingSummary(
                get(),
                method
              );
            },

          setCustomerNote: (note) => {
            if (!canEdit()) {
              return;
            }

            update({
              customerNote:
                note.slice(0, 500),
            });
          },

          /* Payment-aware cart summary */

          getSummary: () => {
            return buildPricingSummary(
              get()
            );
          },

          /* Checkout integrity validation */

          validateCheckout: () => {
            const customerId =
              synchronizeCustomer();

            const state = get();

            const cart =
              useCartStore.getState();

            const errors: string[] = [];

            if (!customerId) {
              errors.push(
                "Sign in before placing an order."
              );
            }

            if (
              !state.hasHydrated ||
              !cart.hasHydrated ||
              !useOrderStore
                .getState()
                .hasHydrated
            ) {
              errors.push(
                "Checkout storage is still loading."
              );
            }

            if (
              state.requiresLegacyReconciliation
            ) {
              errors.push(
                "An older checkout requires reconciliation."
              );
            }

            if (
              cart.items.length === 0
            ) {
              errors.push(
                "Your cart is empty."
              );
            }

            const cartValidation =
              cart.validateCart();

            if (!cartValidation.success) {
              errors.push(
                cartValidation.message
              );
            }

            if (!state.shippingAddress) {
              errors.push(
                "Delivery address is required."
              );
            } else {
              if (
                state.shippingAddress.userId !==
                customerId
              ) {
                errors.push(
                  "Delivery address ownership mismatch."
                );
              }

              if (
                !validateAddress(
                  state.shippingAddress
                ).success
              ) {
                errors.push(
                  "Delivery address is invalid."
                );
              }
            }

            if (
              !state.paymentMethod ||
              !SUPPORTED_PAYMENT_METHODS
                .includes(state.paymentMethod)
            ) {
              errors.push(
                "Payment method is required."
              );
            }

            if (state.coupon) {
              const eligibility =
                checkCouponEligibility(
                  state.coupon.code,
                  cart.getSubtotal(), { qualifyingQuantity: qualifyingQuantity(), totalQuantity: totalCartQuantity() }
                );

              if (!eligibility.success) {
                errors.push(
                  eligibility.message
                );
              }
            }

            const summary =
              state.getSummary();

            if (
              !Number.isFinite(summary.total) ||
              summary.total <= 0
            ) {
              errors.push(
                "Invalid checkout total."
              );
            }

            if (
              !verifyCartSummary(summary)
            ) {
              errors.push(
                "Cart pricing integrity verification failed."
              );
            }

            const expectedFee =
              summary.subtotal > 0
                ? getPaymentHandlingFee(
                    state.paymentMethod
                  )
                : 0;

            if (
              (summary.paymentHandlingFee ?? 0) !==
              expectedFee
            ) {
              errors.push(
                "Payment handling fee mismatch."
              );
            }

            return {
              valid:
                errors.length === 0,
              errors,
            };
          },

          /* Transaction protection */

          beginCheckout:
            (idempotencyKey) => {
              const customerId =
                synchronizeCustomer();

              const state = get();

              if (
                !customerId ||
                !state.hasHydrated
              ) {
                return failure(
                  "Checkout is not ready."
                );
              }

              if (
                state.step !== "review" ||
                isLocked(state)
              ) {
                return failure(
                  "Checkout cannot be started from its current state."
                );
              }

              if (
                typeof idempotencyKey !== "string" ||
                idempotencyKey.length < 16 ||
                idempotencyKey.length > 128
              ) {
                return failure(
                  "Invalid transaction reference."
                );
              }

              const validation =
                state.validateCheckout();

              if (!validation.valid) {
                return failure(
                  validation.errors.join("\n")
                );
              }

              const orderStore =
                useOrderStore.getState();

              const transaction =
                orderStore.getTransaction(
                  idempotencyKey
                );

              if (
                !transaction ||
                transaction.customerId !==
                  customerId ||
                transaction.status !== "pending"
              ) {
                return failure(
                  "Register a valid customer transaction before checkout."
                );
              }

              const otherUnresolved =
                orderStore
                  .getUnresolvedTransactions()
                  .some(
                    (item) =>
                      item.idempotencyKey !==
                      idempotencyKey
                  );

              if (otherUnresolved) {
                return failure(
                  "Another transaction requires reconciliation."
                );
              }

              update({
                idempotencyKey,
                status: "processing",
                step: "processing",
                orderId: null,
                recoveryId: null,
                error: null,
              });

              return success(
                "Checkout transaction started."
              );
            },

          /* Recovery integration */

          markRecovering:
            (recoveryId) => {
              const transaction =
                getOwnedTransaction();

              if (
                !transaction ||
                transaction.status !==
                  "recovering" ||
                transaction.recoveryId !==
                  recoveryId
              ) {
                return;
              }

              update({
                status: "recovering",
                step: "recovery",
                recoveryId,
                error: null,
              });
            },

          markCompleted:
            (orderId) => {
              const transaction =
                getOwnedTransaction();

              if (
                !transaction ||
                transaction.status !==
                  "completed" ||
                transaction.orderId !== orderId
              ) {
                return;
              }

              update({
                status: "completed",
                step: "completed",
                orderId,
                recoveryId:
                  transaction.recoveryId,
                error: null,
              });
            },

          markFailed:
            (message) => {
              synchronizeCustomer();

              const state = get();

              if (
                !state.idempotencyKey ||
                state.status === "completed"
              ) {
                return;
              }

              const transaction =
                getOwnedTransaction();

              if (
                transaction?.status ===
                "completed"
              ) {
                return;
              }

              update({
                status: "failed",
                step: "processing",

                error:
                  message ||
                  "Transaction outcome requires verification.",
              });
            },

          clearError: () => {
            synchronizeCustomer();

            update({
              error: null,
            });
          },

          resetCheckout: () => {
            if (!canEdit()) {
              return;
            }

            update(
              createInitialCheckout()
            );
          },

          /* Start a new verified checkout */

          startNewCheckout: () => {
            const customerId =
              synchronizeCustomer();

            const state = get();

            if (
              !customerId ||
              !state.hasHydrated
            ) {
              return failure(
                "Checkout is not ready."
              );
            }

            if (
              state.requiresLegacyReconciliation ||
              useOrderStore
                .getState()
                .hasUnresolvedTransactions()
            ) {
              return failure(
                "Resolve the existing transaction first."
              );
            }

            if (
              state.status !== "completed" ||
              !state.orderId ||
              !state.idempotencyKey
            ) {
              return failure(
                "Only a confirmed checkout can be reset."
              );
            }

            const transaction =
              getOwnedTransaction();

            if (
              !transaction ||
              transaction.status !==
                "completed" ||
              transaction.orderId !==
                state.orderId
            ) {
              return failure(
                "Order confirmation could not be verified."
              );
            }

            /*
             * Preserve the completed order ledger.
             * Do not automatically clear newly
             * added cart products.
             */

            update(
              createInitialCheckout()
            );

            return success(
              "Ready for a new checkout."
            );
          },

          setHasHydrated:
            (hasHydrated) => {
              set({
                hasHydrated,
              });
            },
        };
      },

      /* Persistent checkout sessions */

      {
        name: STORAGE_KEY,

        version: 2,

        storage:
          createJSONStorage(
            () => AsyncStorage
          ),

        partialize: (state) => ({
          sessions:
            saveSession(state),

          requiresLegacyReconciliation:
            state.requiresLegacyReconciliation,
        }),

        migrate: (
          persistedState,
          version
        ) => {
          const previous =
            (
              persistedState ?? {}
            ) as Partial<CheckoutState>;

          return {
            sessions:
              sanitizeSessions(
                previous.sessions
              ),

            requiresLegacyReconciliation:
              previous
                .requiresLegacyReconciliation ===
                true ||
              (
                version < 2 &&
                Boolean(
                  previous.idempotencyKey
                )
              ),
          };
        },

        merge: (
          persistedState,
          currentState
        ) => {
          const persisted =
            (
              persistedState ?? {}
            ) as Partial<CheckoutState>;

          const sessions =
            sanitizeSessions(
              persisted.sessions
            );

          const customerId =
            getCustomerId();

          return {
            ...currentState,

            ...restoreSession(
              customerId
                ? sessions[customerId]
                : undefined
            ),

            customerId,

            sessions,

            requiresLegacyReconciliation:
              persisted
                .requiresLegacyReconciliation ===
                true,
          };
        },

        onRehydrateStorage:
          () =>
            (state, error) => {
              if (error || !state) {
                return;
              }

              state.setHasHydrated(
                true
              );
            },
      }
    )
  );

/* Synchronize authenticated customer */

useAuthStore.subscribe(
  (state, previousState) => {
    const customerId =
      state.isAuthenticated &&
      state.user?.emailVerified
        ? state.user.id
        : null;

    const previousId =
      previousState.isAuthenticated &&
      previousState.user?.emailVerified
        ? previousState.user.id
        : null;

    if (
      customerId !== previousId
    ) {
      useCheckoutStore
        .getState()
        .setCustomerScope(
          customerId
        );
    }
  }
);

/* Checkout selectors */

export function selectCheckoutLocked(
  state: CheckoutState
): boolean {
  return (
    isLocked(state) ||
    state.requiresLegacyReconciliation
  );
}

export function selectCheckoutReady(
  state: CheckoutState
): boolean {
  return (
    state.hasHydrated &&
    state.customerId !== null &&
    !state.requiresLegacyReconciliation &&
    !isLocked(state)
  );
}

export function selectCheckoutCompleted(
  state: CheckoutState
): boolean {
  return (
    state.status === "completed" &&
    state.orderId !== null
  );
}

export function selectPaymentHandlingFee(
  state: CheckoutState
): number {
  return state.getPaymentFee();
}

export default useCheckoutStore;