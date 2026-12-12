
import {
  normalizeServerPricingSummary,
} from "./serverPricingCompatibility";

import { env } from "../../config/env";

import {
  apiGet,
  apiPost,
  apiTransaction,
  type ApiRequestOptions,
} from "./client";

import {
  CHECKOUT_ENDPOINTS,
} from "./endpoints";

import type {
  Order,
  PaymentMethod,
  ShippingAddress,
} from "../../types/order";

import type {
  CartSummary,
} from "../../types/cart";

import type {
  RecoveryIncident,
  RecoveryPassport,
} from "../../types/recovery";

import {
  createCheckoutFingerprint,
  createTransactionAttempt,
  isValidIdempotencyKey,
  matchesTransactionFingerprint,
  type TransactionAttempt,
} from "../../utils/idempotency";

import {
  verifyCartSummary,
} from "../../utils/cartCalculations";

import {
  validateAddress,
  addressToFormValues,
} from "../../validation/addressSchema";

import {
  useCartStore,
} from "../../store/cartStore";

import {
  useCheckoutStore,
} from "../../store/checkoutStore";

import {
  useOrderStore,
} from "../../store/orderStore";

import {
  useRecoveryStore,
} from "../../store/recoveryStore";

// Checkout configuration

export const CHECKOUT_SERVICE_CONFIG = {
  executionTimeoutMs: 30000,

  reconciliationTimeoutMs: 20000,

  maximumCustomerNoteLength: 500,

  currency: env.settings.currency,
} as const;

// Supported checkout outcomes

export type CheckoutExecutionStatus =
  | "processing"
  | "completed"
  | "recovering"
  | "failed"
  | "reconciliation_required";

export interface CheckoutRequestItem {
  productId: string;

  variantId: string | null;

  quantity: number;

  expectedUnitPrice: number;
}

export interface CheckoutPayload {
  items: CheckoutRequestItem[];

  couponCode: string | null;

  shippingAddress: ShippingAddress;

  paymentMethod: PaymentMethod;

  customerNote: string;

  expectedTotal: number;

  currency: string;

  fingerprint: string;
}

export interface CheckoutExecutionRequest
  extends CheckoutPayload {
  idempotencyKey: string;

  correlationId: string;
}

export interface CheckoutValidationResponse {
  valid: boolean;

  message: string;

  issues: {
    code: string;
    message: string;
    productId?: string;
  }[];

  summary: CartSummary | null;

  requiresCustomerConfirmation: boolean;
}

export interface CheckoutQuote {
  quoteId: string;

  summary: CartSummary;

  expiresAt: string;

  requiresCustomerConfirmation: boolean;
}

export interface CheckoutExecutionResponse {
  success: boolean;

  status: CheckoutExecutionStatus;

  message: string;

  idempotencyKey: string;

  correlationId: string;

  order: Order | null;

  recoveryId: string | null;

  incident: RecoveryIncident | null;

  passport: RecoveryPassport | null;

  customerActionRequired: boolean;

  updatedAt: string;
}

export interface CheckoutServiceResult {
  success: boolean;

  status: CheckoutExecutionStatus;

  message: string;

  orderId: string | null;

  recoveryId: string | null;

  idempotencyKey: string | null;
}

export interface CheckoutServiceOptions
  extends ApiRequestOptions {}

const SUPPORTED_PAYMENT_METHODS:
  readonly PaymentMethod[] = [
    "upi",
    "card",
    "net_banking",
    "wallet",
    "cash_on_delivery",
  ];

const EXECUTION_STATUSES:
  readonly CheckoutExecutionStatus[] = [
    "processing",
    "completed",
    "recovering",
    "failed",
    "reconciliation_required",
  ];

// Prevent simultaneous checkout operations
// within the current application runtime.

let checkoutOperationInProgress = false;

// Result helpers

function createResult(
  status: CheckoutExecutionStatus,

  message: string,

  idempotencyKey: string | null = null,

  orderId: string | null = null,

  recoveryId: string | null = null
): CheckoutServiceResult {
  return {
    success: status === "completed",

    status,

    message,

    orderId,

    recoveryId,

    idempotencyKey,
  };
}

function getErrorMessage(
  error: unknown
): string {
  return error instanceof Error
    ? error.message
    : "An unexpected checkout error occurred.";
}

// Validate local checkout readiness

function ensureCheckoutReady(): void {
  const cart =
    useCartStore.getState();

  const checkout =
    useCheckoutStore.getState();

  const orders =
    useOrderStore.getState();

  if (
    !cart.hasHydrated ||
    !checkout.hasHydrated ||
    !orders.hasHydrated
  ) {
    throw new Error(
      "Saved shopping and transaction records are still loading."
    );
  }

  if (
    checkout.status === "processing" ||
    checkout.status === "recovering" ||
    checkout.status === "completed"
  ) {
    throw new Error(
      "An existing checkout must be resolved first."
    );
  }

  if (
    checkout.idempotencyKey !== null ||
    orders.hasUnresolvedTransactions()
  ) {
    throw new Error(
      "A previous transaction requires reconciliation."
    );
  }

  if (checkout.step !== "review") {
    throw new Error(
      "Complete the delivery and payment stages first."
    );
  }

  const validation =
    checkout.validateCheckout();

  if (!validation.valid) {
    throw new Error(
      validation.errors[0] ??
        "Checkout validation failed."
    );
  }
}

// Create a canonical checkout payload

export function buildCheckoutPayload():
  CheckoutPayload {
  const cart =
    useCartStore.getState();

  const checkout =
    useCheckoutStore.getState();

  const cartValidation =
    cart.validateCart();

  if (!cartValidation.success) {
    throw new Error(
      cartValidation.message
    );
  }

  const shippingAddress =
    checkout.shippingAddress;

  if (!shippingAddress) {
    throw new Error(
      "A delivery address is required."
    );
  }

  const addressValidation =
    validateAddress(
      addressToFormValues(
        shippingAddress
      )
    );

  if (!addressValidation.success) {
    throw new Error(
      "Please verify your delivery address."
    );
  }

  const paymentMethod =
    checkout.paymentMethod;

  if (
    !paymentMethod ||
    !SUPPORTED_PAYMENT_METHODS.includes(
      paymentMethod
    )
  ) {
    throw new Error(
      "Select a valid payment method."
    );
  }

  const cartProducts =
    cart.getCartProducts();

  if (cartProducts.length === 0) {
    throw new Error(
      "Your shopping cart is empty."
    );
  }

  const summary =
    checkout.getSummary();

  if (
    !verifyCartSummary(summary) ||
    summary.total <= 0
  ) {
    throw new Error(
      "Checkout pricing could not be verified."
    );
  }

  const items:
    CheckoutRequestItem[] =
      cartProducts.map(
        ({ product, quantity }) => ({
          productId: product.id,

          variantId: null,

          quantity,

          expectedUnitPrice:
            product.price,
        })
      );

  const customerNote =
    checkout.customerNote
      .trim()
      .slice(
        0,
        CHECKOUT_SERVICE_CONFIG
          .maximumCustomerNoteLength
      );

  const couponCode =
    checkout.coupon?.code ?? null;

  const fingerprint =
    createCheckoutFingerprint({
      items:
        items.map((item) => ({
          productId:
            item.productId,

          variantId:
            item.variantId,

          quantity:
            item.quantity,

          unitPrice:
            item.expectedUnitPrice,
        })),

      couponCode,

      shippingAddress,

      paymentMethod,

      total:
        summary.total,

      currency:
        summary.currency,

      customerNote,
    });

  return {
    items,

    couponCode,

    shippingAddress: {
      ...shippingAddress,
    },

    paymentMethod,

    customerNote,

    expectedTotal:
      summary.total,

    currency:
      summary.currency,

    fingerprint,
  };
}

// Compare monetary values using
// integer minor units.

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

// Verify the server-calculated
// pricing against the current cart.

export function verifyServerPricing(
  localSummary: CartSummary,

  serverSummary: CartSummary
): boolean {
  return (
    verifyCartSummary(localSummary) &&

    verifyCartSummary(serverSummary) &&

    localSummary.currency ===
      serverSummary.currency &&

    localSummary.itemCount ===
      serverSummary.itemCount &&

    localSummary.totalQuantity ===
      serverSummary.totalQuantity &&

    amountsMatch(
      localSummary.subtotal,
      serverSummary.subtotal
    ) &&

    amountsMatch(
      localSummary.discount,
      serverSummary.discount
    ) &&

    amountsMatch(
      localSummary.couponDiscount,
      serverSummary.couponDiscount
    ) &&

    amountsMatch(
      localSummary.shippingFee,
      serverSummary.shippingFee
    ) &&

    amountsMatch(
      localSummary.paymentHandlingFee ?? 0,
      serverSummary.paymentHandlingFee ?? 0
    ) &&

    amountsMatch(
      localSummary.tax,
      serverSummary.tax
    ) &&

    amountsMatch(
      localSummary.total,
      serverSummary.total
    )
  );
}

// Request server-side checkout validation


/**
 * Normalize informational fields omitted by
 * the backend pricing contract.
 *
 * Authoritative monetary values are preserved.
 * Existing pricing verification remains mandatory.
 */



export async function validateCheckoutOnServer(
  payload: CheckoutPayload,
  options: CheckoutServiceOptions = {}
): Promise<CheckoutValidationResponse> {
  const validation = await apiPost<
    CheckoutValidationResponse,
    CheckoutPayload
  >(
    CHECKOUT_ENDPOINTS.VALIDATE,
    payload,
    {
      ...options,
      retry: false,
    }
  );

  if (
    !validation.valid ||
    validation.issues.length > 0 ||
    validation.requiresCustomerConfirmation ||
    !validation.summary
  ) {
    return validation;
  }

  return {
    ...validation,
    summary: normalizeServerPricingSummary(
      validation.summary,
      payload.paymentMethod
    ),
  };
}


// Request an authoritative checkout quote


export async function getCheckoutQuote(
  payload: CheckoutPayload,
  options: CheckoutServiceOptions = {}
): Promise<CheckoutQuote> {
  const quote = await apiPost<
    CheckoutQuote,
    CheckoutPayload
  >(
    CHECKOUT_ENDPOINTS.QUOTE,
    payload,
    {
      ...options,
      retry: false,
    }
  );

  if (
    !quote.quoteId ||
    !quote.summary ||
    !Number.isFinite(Date.parse(quote.expiresAt)) ||
    Date.parse(quote.expiresAt) <= Date.now()
  ) {
    throw new Error(
      "The checkout quote is invalid or expired."
    );
  }

  return {
    ...quote,
    summary: normalizeServerPricingSummary(
      quote.summary,
      payload.paymentMethod
    ),
  };
}


// Validate the execution response
// before modifying application state.

function validateExecutionResponse(
  response: CheckoutExecutionResponse,

  expectedKey: string,

  expectedCorrelationId: string
): void {
  if (
    !response ||
    response.idempotencyKey !==
      expectedKey
  ) {
    throw new Error(
      "Transaction identity mismatch."
    );
  }

  if (
    response.correlationId !==
    expectedCorrelationId
  ) {
    throw new Error(
      "Transaction correlation mismatch."
    );
  }

  if (
    !EXECUTION_STATUSES.includes(
      response.status
    )
  ) {
    throw new Error(
      "Unknown checkout execution status."
    );
  }

  if (
    !Number.isFinite(
      Date.parse(response.updatedAt)
    )
  ) {
    throw new Error(
      "Invalid transaction timestamp."
    );
  }

  if (
    response.status === "completed" &&
    (
      !response.success ||
      !response.order
    )
  ) {
    throw new Error(
      "Completed checkout is missing its confirmed order."
    );
  }

  if (
    response.status === "recovering" &&
    !response.recoveryId
  ) {
    throw new Error(
      "Recovery reference is missing."
    );
  }

  if (
    response.incident &&
    response.incident.id !==
      response.recoveryId
  ) {
    throw new Error(
      "Recovery incident identity mismatch."
    );
  }

  if (
    response.passport &&
    response.passport.incidentId !==
      response.recoveryId
  ) {
    throw new Error(
      "Recovery Passport identity mismatch."
    );
  }

  if (
    response.order?.recoveryId &&
    response.order.recoveryId !==
      response.recoveryId
  ) {
    throw new Error(
      "Order recovery reference mismatch."
    );
  }


  // Normalize the backend pricing contract only
  // after transaction identity validation.
  // All authoritative monetary values are preserved.

  if (
    response.status === "completed" &&
    response.order
  ) {
    const normalizedSummary =
      normalizeServerPricingSummary(
        response.order.summary,
        response.order.payment.method
      );

    response.order = {
      ...response.order,
      summary: normalizedSummary,
    };
  }
}

// Verify a completed order against
// the original checkout fingerprint.

function verifyCompletedOrder(
  order: Order,

  expectedFingerprint: string
): boolean {
  if (
    !verifyCartSummary(order.summary)
  ) {
    return false;
  }

  if (
    order.payment.currency !==
      order.summary.currency ||

    !amountsMatch(
      order.payment.amount,
      order.summary.total
    )
  ) {
    return false;
  }

  const fingerprint =
    createCheckoutFingerprint({
      items:
        order.items.map(
          (item) => ({
            productId:
              item.productId,

            variantId:
              item.variantId,

            quantity:
              item.quantity,

            unitPrice:
              item.unitPrice,
          })
        ),

      couponCode:
        order.summary.couponDiscount > 0
          ? useCheckoutStore
              .getState()
              .coupon?.code ?? null
          : null,

      shippingAddress:
        order.shippingAddress,

      paymentMethod:
        order.payment.method,

      total:
        order.summary.total,

      currency:
        order.summary.currency,

      customerNote:
        order.customerNote ?? "",
    });

  return matchesTransactionFingerprint(
    expectedFingerprint,

    fingerprint
  );
}

// Synchronize recovery evidence

function synchronizeRecovery(
  response: CheckoutExecutionResponse
): void {
  const recovery =
    useRecoveryStore.getState();

  if (response.incident) {
    const incidentResult =
      recovery.upsertIncident(
        response.incident
      );

    if (!incidentResult.success) {
      throw new Error(
        incidentResult.message
      );
    }
  }

  if (response.passport) {
    const passportResult =
      recovery.upsertPassport(
        response.passport
      );

    if (!passportResult.success) {
      throw new Error(
        passportResult.message
      );
    }
  }
}

// Preserve an uncertain transaction
// without generating a replacement key.

function preserveUncertainTransaction(
  idempotencyKey: string,

  message: string
): CheckoutServiceResult {
  const orderStore =
    useOrderStore.getState();

  const existing =
    orderStore.getTransaction(
      idempotencyKey
    );

  if (
    existing?.status === "completed"
  ) {
    return createResult(
      "completed",

      "The order has already been recorded.",

      idempotencyKey,

      existing.orderId,

      existing.recoveryId
    );
  }

  orderStore.requireReconciliation(
    idempotencyKey,

    message
  );

  const checkout =
    useCheckoutStore.getState();

  if (
    checkout.idempotencyKey ===
      idempotencyKey &&

    (
      checkout.status === "processing" ||
      checkout.status === "recovering"
    )
  ) {
    checkout.markFailed(message);
  }

  return createResult(
    "reconciliation_required",

    message,

    idempotencyKey,

    existing?.orderId ?? null,

    existing?.recoveryId ?? null
  );
}

// AUTOHEAL_VERIFIED_CART_SYNC_V2

function synchronizeVerifiedCart(
  order: Order,
  expectedKey: string
): void {
  const checkout = useCheckoutStore.getState();
  const orders = useOrderStore.getState();

  const transaction = orders.getTransaction(expectedKey);

  if (
    !checkout.hasHydrated ||
    !orders.hasHydrated ||
    !checkout.customerId ||
    checkout.customerId !== orders.customerId ||
    checkout.idempotencyKey !== expectedKey ||
    !transaction ||
    transaction.customerId !== checkout.customerId ||
    transaction.status !== "completed" ||
    transaction.orderId !== order.id
  ) {
    return;
  }

  if (
    checkout.status !== "completed" ||
    checkout.orderId !== order.id
  ) {
    checkout.markCompleted(order.id);
  }

  const completed = useCheckoutStore.getState();

  if (
    completed.status !== "completed" ||
    completed.orderId !== order.id ||
    completed.idempotencyKey !== expectedKey ||
    completed.customerId !== checkout.customerId
  ) {
    return;
  }

  const cleared = useCartStore
    .getState()
    .clearVerifiedCheckoutCart(
      expectedKey,
      checkout.customerId,
      order.items
    );

  if (!cleared) {
    console.info(
      "[AutoHeal] Cart preserved: no matching unchanged checkout snapshot."
    );
  }
}

// Apply an authoritative server outcome

function applyExecutionResponse(
  response: CheckoutExecutionResponse,

  expectedKey: string,

  expectedCorrelationId: string
): CheckoutServiceResult {
  validateExecutionResponse(
    response,

    expectedKey,

    expectedCorrelationId
  );

  const orderStore =
    useOrderStore.getState();

  const checkout =
    useCheckoutStore.getState();

  const transaction =
    orderStore.getTransaction(
      expectedKey
    );

  if (!transaction) {
    throw new Error(
      "Local transaction record is missing."
    );
  }

  if (
    transaction.status === "completed"
  ) {
    if (
      response.order &&
      response.order.id !==
        transaction.orderId
    ) {
      throw new Error(
        "Conflicting completed order reference."
      );
    }

    if (
      response.status === "completed" &&
      response.order &&
      response.order.id === transaction.orderId &&
      verifyCompletedOrder(
        response.order,
        transaction.fingerprint
      )
    ) {
      synchronizeVerifiedCart(
        response.order,
        expectedKey
      );
    }

    return createResult(
      "completed",

      "Order already recorded.",

      expectedKey,

      transaction.orderId,

      transaction.recoveryId
    );
  }

  synchronizeRecovery(response);

  switch (response.status) {
    case "completed": {
      const order =
        response.order;

      if (!order) {
        throw new Error(
          "Confirmed order is missing."
        );
      }

      if (
        !verifyCompletedOrder(
          order,

          transaction.fingerprint
        )
      ) {
        throw new Error(
          "Order details differ from the original checkout. Reconciliation is required."
        );
      }

      const result =
        orderStore.completeTransaction(
          expectedKey,

          order
        );

      if (!result.success) {
        throw new Error(
          result.message
        );
      }

      synchronizeVerifiedCart(
        order,
        expectedKey
      );

      return createResult(
        "completed",

        response.message,

        expectedKey,

        order.id,

        response.recoveryId
      );
    }

    case "recovering": {
      const recoveryId =
        response.recoveryId;

      if (!recoveryId) {
        throw new Error(
          "Recovery reference is missing."
        );
      }

      const result =
        orderStore.markTransactionRecovering(
          expectedKey,

          recoveryId
        );

      if (!result.success) {
        throw new Error(
          result.message
        );
      }

      if (
        checkout.idempotencyKey ===
          expectedKey &&

        (
          checkout.status === "processing" ||
          checkout.status === "recovering"
        )
      ) {
        checkout.markRecovering(
          recoveryId
        );
      }

      return createResult(
        "recovering",

        response.message,

        expectedKey,

        response.order?.id ?? null,

        recoveryId
      );
    }

    case "processing":
      return createResult(
        "processing",

        response.message,

        expectedKey,

        response.order?.id ?? null,

        response.recoveryId
      );

    case "failed":
      return preserveUncertainTransaction(
        expectedKey,

        response.message ||
          "Checkout failed. Verify the transaction outcome before trying again."
      );

    case "reconciliation_required":
      return preserveUncertainTransaction(
        expectedKey,

        response.message ||
          "Transaction reconciliation is required."
      );
  }
}

// Execute a new checkout.
//
// Never automatically retry a payment
// or create a second transaction key.

export async function executeCheckout(
  options: CheckoutServiceOptions = {}
): Promise<CheckoutServiceResult> {
  if (checkoutOperationInProgress) {
    return createResult(
      "processing",

      "A checkout operation is already in progress."
    );
  }

  checkoutOperationInProgress = true;

  let transaction:
    TransactionAttempt | null = null;

  let transactionRegistered = false;

  try {
    ensureCheckoutReady();

    const payload =
      buildCheckoutPayload();

    const localSummary =
      useCheckoutStore
        .getState()
        .getSummary();

    // Obtain server-side validation
    // before registering an execution.

    const validation =
      await validateCheckoutOnServer(
        payload,

        options
      );

    if (
      !validation.valid ||
      validation.issues.length > 0
    ) {
      return createResult(
        "failed",

        validation.issues[0]?.message ??
          validation.message ??
          "Server checkout validation failed."
      );
    }

    if (
      validation.requiresCustomerConfirmation ||
      !validation.summary ||
      !verifyServerPricing(
        localSummary,

        validation.summary
      )
    ) {
      return createResult(
        "failed",

        "Checkout pricing has changed. Review your cart before continuing."
      );
    }

    // Detect cart changes that occurred
    // while the server was validating.

    ensureCheckoutReady();

    const currentPayload =
      buildCheckoutPayload();

    if (
      !matchesTransactionFingerprint(
        payload.fingerprint,

        currentPayload.fingerprint
      )
    ) {
      return createResult(
        "failed",

        "Checkout details changed during validation. Review your order again."
      );
    }

    transaction =
      createTransactionAttempt(
        payload.fingerprint,

        "checkout"
      );

    const identity =
      transaction.identity;

    const key =
      identity.idempotencyKey;

    const orderStore =
      useOrderStore.getState();

    const registration =
      orderStore.registerTransaction({
        ...transaction,

        attemptCount: 1,

        lastAttemptAt:
          new Date().toISOString(),
      });

    if (!registration.success) {
      return createResult(
        "failed",

        registration.message
      );
    }

    transactionRegistered = true;

    const beginResult =
      useCheckoutStore
        .getState()
        .beginCheckout(key);

    if (!beginResult.success) {
      return preserveUncertainTransaction(
        key,

        beginResult.message
      );
    }

    const activeCheckout =
      useCheckoutStore.getState();

    if (
      activeCheckout.customerId &&
      activeCheckout.idempotencyKey === key
    ) {
      useCartStore
        .getState()
        .captureCheckoutSnapshot(
          key,
          activeCheckout.customerId
        );
    }

    const processingResult =
      orderStore.markTransactionProcessing(
        key
      );

    if (!processingResult.success) {
      return preserveUncertainTransaction(
        key,

        processingResult.message
      );
    }

    const request:
      CheckoutExecutionRequest = {
        ...payload,

        idempotencyKey: key,

        correlationId:
          identity.correlationId,
      };

    const response =
      await apiTransaction<
        CheckoutExecutionResponse,
        CheckoutExecutionRequest
      >(
        CHECKOUT_ENDPOINTS.EXECUTE,

        request,

        key,

        {
          ...options,

          correlationId:
            identity.correlationId,

          timeout:
            options.timeout ??
            CHECKOUT_SERVICE_CONFIG
              .executionTimeoutMs,

          retry: false,

          headers: {
            ...options.headers,

            
          },
        }
      );

    return applyExecutionResponse(
      response,

      key,

      identity.correlationId
    );
  } catch (error) {
    const message =
      getErrorMessage(error);

    if (
      transaction &&
      transactionRegistered
    ) {
      return preserveUncertainTransaction(
        transaction.identity
          .idempotencyKey,

        message
      );
    }

    return createResult(
      "failed",

      message
    );
  } finally {
    checkoutOperationInProgress = false;
  }
}

// Retrieve an existing transaction.
//
// This is a read-only status request.

export async function getCheckoutStatus(
  idempotencyKey: string,

  options: CheckoutServiceOptions = {}
): Promise<CheckoutExecutionResponse> {
  if (
    !isValidIdempotencyKey(
      idempotencyKey
    )
  ) {
    throw new Error(
      "Invalid transaction reference."
    );
  }

  return apiGet<
    CheckoutExecutionResponse
  >(
    CHECKOUT_ENDPOINTS.STATUS(
      idempotencyKey
    ),

    undefined,

    {
      ...options,

      headers: {
        ...options.headers,

        
      },
    }
  );
}

// Reconcile an existing transaction.
//
// The backend must determine whether
// payment and order execution occurred.

export async function reconcileCheckout(
  idempotencyKey: string,

  options: CheckoutServiceOptions = {}
): Promise<CheckoutServiceResult> {
  if (checkoutOperationInProgress) {
    return createResult(
      "processing",

      "Another checkout operation is already running.",

      idempotencyKey
    );
  }

  const orderStore =
    useOrderStore.getState();

  if (!orderStore.hasHydrated) {
    return createResult(
      "failed",

      "Transaction records are still loading."
    );
  }

  const transaction =
    orderStore.getTransaction(
      idempotencyKey
    );

  if (
    !transaction ||
    !isValidIdempotencyKey(
      idempotencyKey
    )
  ) {
    return createResult(
      "failed",

      "Transaction reference could not be found."
    );
  }

  if (
    transaction.status === "completed"
  ) {
    return createResult(
      "completed",

      "This transaction is already completed.",

      idempotencyKey,

      transaction.orderId,

      transaction.recoveryId
    );
  }

  checkoutOperationInProgress = true;

  try {
    const response =
      await apiTransaction<
        CheckoutExecutionResponse,
        {
          idempotencyKey: string;
          correlationId: string;
        }
      >(
        CHECKOUT_ENDPOINTS.RECONCILE(
          idempotencyKey
        ),

        {
          idempotencyKey,

          correlationId:
            transaction.correlationId,
        },

        idempotencyKey,

        {
          ...options,

          correlationId:
            transaction.correlationId,

          timeout:
            options.timeout ??
            CHECKOUT_SERVICE_CONFIG
              .reconciliationTimeoutMs,

          retry: false,

          headers: {
            ...options.headers,

            
          },
        }
      );

    return applyExecutionResponse(
      response,

      idempotencyKey,

      transaction.correlationId
    );
  } catch (error) {
    return preserveUncertainTransaction(
      idempotencyKey,

      getErrorMessage(error)
    );
  } finally {
    checkoutOperationInProgress = false;
  }
}

// Refresh the existing transaction
// without executing another payment.

export async function refreshCheckoutStatus(
  idempotencyKey: string,

  options: CheckoutServiceOptions = {}
): Promise<CheckoutServiceResult> {
  if (checkoutOperationInProgress) {
    return createResult(
      "processing",

      "Another checkout operation is running.",

      idempotencyKey
    );
  }

  const transaction =
    useOrderStore
      .getState()
      .getTransaction(
        idempotencyKey
      );

  if (!transaction) {
    return createResult(
      "failed",

      "Transaction reference not found."
    );
  }

  checkoutOperationInProgress = true;

  try {
    const response =
      await getCheckoutStatus(
        idempotencyKey,

        {
          ...options,

          correlationId:
            transaction.correlationId,
        }
      );

    return applyExecutionResponse(
      response,

      idempotencyKey,

      transaction.correlationId
    );
  } catch (error) {
    return preserveUncertainTransaction(
      idempotencyKey,

      getErrorMessage(error)
    );
  } finally {
    checkoutOperationInProgress = false;
  }
}

// Find the current unresolved checkout

export function getUnresolvedCheckoutKey():
  string | null {
  const transactions =
    useOrderStore
      .getState()
      .getUnresolvedTransactions();

  return (
    transactions[0]?.idempotencyKey ??
    null
  );
}

// Check whether a new checkout
// can safely begin locally.

export function canStartNewCheckout():
  boolean {
  const checkout =
    useCheckoutStore.getState();

  const orders =
    useOrderStore.getState();

  return (
    !checkoutOperationInProgress &&

    checkout.hasHydrated &&

    orders.hasHydrated &&

    checkout.idempotencyKey === null &&

    checkout.status !== "processing" &&

    checkout.status !== "recovering" &&

    checkout.status !== "completed" &&

    !orders.hasUnresolvedTransactions()
  );
}

// Public checkout service interface

export const checkoutService = {
  buildCheckoutPayload,

  verifyServerPricing,

  validateCheckoutOnServer,

  getCheckoutQuote,

  executeCheckout,

  getCheckoutStatus,

  reconcileCheckout,

  refreshCheckoutStatus,

  getUnresolvedCheckoutKey,

  canStartNewCheckout,
};

export default checkoutService;