
import {
  normalizeServerPricingSummary,
} from "./serverPricingCompatibility";

/* AUTOHEAL_FINAL_PASSPORT_CONNECTIONS */

import {
  getLivePassportByOrder,
} from "./passportService";

import {
  getRecoveryIncident as loadPassportIncident,
} from "./recoveryService";

import {
  adaptVerifiedPassport as adaptOrderPassport,
} from "./passportCompatibility";
import {
  apiGet,
  apiTransaction,
  type ApiRequestOptions,
} from "./client";

import {
  ORDER_ENDPOINTS,
} from "./endpoints";

import type {
  Order,
  OrderStatus,
  OrderFilters,
  OrderListResponse,
  OrderPayment,
  OrderTimelineEvent,
  OrderRecoverySnapshot,
  CancelOrderRequest,
} from "../../types/order";

import type {
  RecoveryPassport,
} from "../../types/recovery";

import {
  createIdempotencyKey,
  isValidIdempotencyKey,
  createCorrelationId,
} from "../../utils/idempotency";

import {
  verifyCartSummary,
} from "../../utils/cartCalculations";

import {
  useOrderStore,
} from "../../store/orderStore";

import {
  useRecoveryStore,
} from "../../store/recoveryStore";

// Service configuration

export const ORDER_SERVICE_CONFIG = {
  defaultPage: 1,

  defaultLimit: 10,

  maximumLimit: 100,

  cancellationTimeoutMs: 20000,

  maximumCancellationReasonLength: 500,

  maximumSearchLength: 100,
} as const;

// Service types

export interface OrderServiceOptions
  extends ApiRequestOptions {}

export interface OrderTrackingResponse {
  orderId: string;

  orderNumber: string;

  status: OrderStatus;

  trackingNumber: string | null;

  trackingUrl: string | null;

  estimatedDelivery: string | null;

  deliveredAt: string | null;

  timeline: OrderTimelineEvent[];

  updatedAt: string;
}

export interface OrderStatusResponse {
  orderId: string;

  status: OrderStatus;

  paymentStatus: OrderPayment["status"];

  recoveryId: string | null;

  updatedAt: string;
}

export interface OrderCancellationResponse {
  success: boolean;

  message: string;

  order: Order | null;

  recoveryId: string | null;

  idempotencyKey: string;

  reconciliationRequired: boolean;
}

export interface OrderCancellationResult {
  success: boolean;

  message: string;

  order: Order | null;

  recoveryId: string | null;

  idempotencyKey: string | null;

  reconciliationRequired: boolean;
}

export interface OrderHistorySummary {
  totalOrders: number;

  activeOrders: number;

  deliveredOrders: number;

  cancelledOrders: number;

  recoveringOrders: number;

  refundedOrders: number;

  totalPaid: number;

  currency: string | null;

  scope: "loaded-orders";
}

export interface CancellationEligibility {
  eligible: boolean;

  message: string;
}

// Supported order states

const ORDER_STATUSES:
  readonly OrderStatus[] = [
    "pending",
    "confirmed",
    "processing",
    "packed",
    "shipped",
    "out_for_delivery",
    "delivered",
    "cancelled",
    "failed",
    "recovering",
    "refunded",
  ];

const CANCELLABLE_ORDER_STATUSES:
  readonly OrderStatus[] = [
    "pending",
    "confirmed",
    "processing",
  ];

const ACTIVE_ORDER_STATUSES:
  readonly OrderStatus[] = [
    "pending",
    "confirmed",
    "processing",
    "packed",
    "shipped",
    "out_for_delivery",
    "recovering",
  ];

// Prevent concurrent cancellation
// requests for the same order.

const activeCancellations =
  new Set<string>();

// Preserve uncertain cancellation keys
// within the current runtime.

const pendingCancellationKeys =
  new Map<string, string>();

// Normalize pagination

function normalizePage(
  page?: number
): number {
  if (
    page === undefined ||
    !Number.isSafeInteger(page) ||
    page < 1
  ) {
    return ORDER_SERVICE_CONFIG.defaultPage;
  }

  return page;
}

function normalizeLimit(
  limit?: number
): number {
  if (
    limit === undefined ||
    !Number.isSafeInteger(limit) ||
    limit < 1
  ) {
    return ORDER_SERVICE_CONFIG.defaultLimit;
  }

  return Math.min(
    limit,

    ORDER_SERVICE_CONFIG.maximumLimit
  );
}

// Validate order references

function validateOrderReference(
  reference: string
): string {
  const normalized =
    reference.trim();

  if (
    !normalized ||
    !/^[A-Za-z0-9_-]+$/.test(
      normalized
    )
  ) {
    throw new Error(
      "Invalid order reference."
    );
  }

  return normalized;
}

// Validate monetary values

function amountsMatch(
  first: number,

  second: number
): boolean {
  return (
    Number.isFinite(first) &&

    Number.isFinite(second) &&

    Math.round(first * 100) ===
      Math.round(second * 100)
  );
}

// Validate order records received
// from the backend.

export function validateOrderRecord(
  order: Order
): boolean {
  if (
    !order ||

    typeof order.id !== "string" ||

    !order.id.trim() ||

    typeof order.orderNumber !==
      "string" ||

    !order.orderNumber.trim() ||

    !ORDER_STATUSES.includes(
      order.status
    ) ||

    !Array.isArray(order.items) ||

    order.items.length === 0 ||

    !order.summary ||

    !order.payment ||

    !order.shippingAddress ||

    !Array.isArray(order.timeline)
  ) {
    return false;
  }

  if (
    !verifyCartSummary(
      order.summary
    )
  ) {
    return false;
  }

  if (
    order.payment.orderId !==
      order.id ||

    order.payment.currency !==
      order.summary.currency ||

    !amountsMatch(
      order.payment.amount,

      order.summary.total
    )
  ) {
    return false;
  }

  if (
    !Number.isFinite(
      Date.parse(order.createdAt)
    ) ||

    !Number.isFinite(
      Date.parse(order.updatedAt)
    )
  ) {
    return false;
  }

  const validItems =
    order.items.every(
      (item) =>
        typeof item.productId ===
          "string" &&

        item.productId.trim().length > 0 &&

        Number.isSafeInteger(
          item.quantity
        ) &&

        item.quantity > 0 &&

        Number.isFinite(
          item.unitPrice
        ) &&

        item.unitPrice >= 0 &&

        amountsMatch(
          item.unitPrice *
            item.quantity,

          item.totalPrice
        )
    );

  if (!validItems) {
    return false;
  }

  const subtotal =
    order.items.reduce(
      (total, item) =>
        total + item.totalPrice,

      0
    );

  const totalQuantity =
    order.items.reduce(
      (total, item) =>
        total + item.quantity,

      0
    );

  return (
    amountsMatch(
      subtotal,

      order.summary.subtotal
    ) &&

    totalQuantity ===
      order.summary.totalQuantity &&

    order.items.length ===
      order.summary.itemCount
  );
}

// Synchronize a validated order
// with the customer order store.


function normalizeServerOrderRecord(
  order: Order
): Order {
  if (
    !order ||
    !order.summary ||
    !order.payment
  ) {
    throw new Error(
      "Invalid server order pricing record."
    );
  }

  return {
    ...order,
    summary: normalizeServerPricingSummary(
      order.summary,
      order.payment.method
    ),
  };
}

function synchronizeOrder(
  order: Order
): Order {
  order = normalizeServerOrderRecord(order);

  if (
    !validateOrderRecord(order)
  ) {
    throw new Error(
      "The server returned an invalid order record."
    );
  }

  const result =
    useOrderStore
      .getState()
      .upsertOrder(order);

  if (!result.success) {
    throw new Error(
      result.message
    );
  }

  return (
    useOrderStore
      .getState()
      .getOrderById(order.id) ??
    order
  );
}

// Normalize order filters

export function normalizeOrderFilters(
  filters: OrderFilters = {}
): OrderFilters {
  if (
    filters.status &&
    !ORDER_STATUSES.includes(
      filters.status
    )
  ) {
    throw new Error(
      "Unsupported order status."
    );
  }

  return {
    ...filters,

    search:
      filters.search
        ?.trim()
        .slice(
          0,

          ORDER_SERVICE_CONFIG
            .maximumSearchLength
        ),

    page:
      normalizePage(filters.page),

    limit:
      normalizeLimit(filters.limit),
  };
}

// Retrieve customer order history.
//
// Paginated responses are merged,
// not used to overwrite all orders.

export async function getOrders(
  filters: OrderFilters = {},

  options: OrderServiceOptions = {}
): Promise<OrderListResponse> {
  const normalized =
    normalizeOrderFilters(filters);

  const response =
    await apiGet<OrderListResponse>(
      ORDER_ENDPOINTS.LIST,

      {
        status:
          normalized.status,

        search:
          normalized.search,

        page:
          normalized.page,

        limit:
          normalized.limit,
      },

      options
    );

  if (
    !response ||

    !Array.isArray(
      response.orders
    ) ||

    !Number.isSafeInteger(
      response.total
    ) ||

    response.total < 0 ||

    !Number.isSafeInteger(
      response.page
    ) ||

    response.page < 1 ||

    !Number.isSafeInteger(
      response.limit
    ) ||

    response.limit < 1
  ) {
    throw new Error(
      "Invalid order history response."
    );
  }

  
  const normalizedOrders =
    response.orders.map(
      normalizeServerOrderRecord
    );

  const ids =
    new Set<string>();

  const numbers =
    new Set<string>();

  for (
    const order of normalizedOrders
  ) {
    if (
      !validateOrderRecord(order)
    ) {
      throw new Error(
        "Order history contains an invalid record."
      );
    }

    if (
      ids.has(order.id) ||

      numbers.has(
        order.orderNumber
      )
    ) {
      throw new Error(
        "Duplicate order records detected."
      );
    }

    ids.add(order.id);

    numbers.add(
      order.orderNumber
    );
  }

  const orders =
    normalizedOrders.map(
      synchronizeOrder
    );

  return {
    ...response,

    orders,
  };
}

// Retrieve a specific order

export async function getOrderById(
  orderId: string,

  options: OrderServiceOptions = {}
): Promise<Order> {
  const reference =
    validateOrderReference(orderId);

  const order =
    await apiGet<Order>(
      ORDER_ENDPOINTS.DETAILS(
        reference
      ),

      undefined,

      options
    );

  if (
    !order ||
    order.id !== reference
  ) {
    throw new Error(
      "Order identity mismatch."
    );
  }

  return synchronizeOrder(order);
}

// Retrieve order by customer-facing
// order number.

export async function getOrderByNumber(
  orderNumber: string,

  options: OrderServiceOptions = {}
): Promise<Order> {
  const reference =
    validateOrderReference(
      orderNumber
    );

  const order =
    await apiGet<Order>(
      ORDER_ENDPOINTS.BY_NUMBER(
        reference
      ),

      undefined,

      options
    );

  if (
    !order ||

    order.orderNumber !==
      reference
  ) {
    throw new Error(
      "Order number mismatch."
    );
  }

  return synchronizeOrder(order);
}

// Retrieve recent orders

export async function getRecentOrders(
  limit = 5,

  options: OrderServiceOptions = {}
): Promise<Order[]> {
  const response =
    await getOrders(
      {
        page: 1,

        limit:
          normalizeLimit(limit),
      },

      options
    );

  return response.orders;
}

// Retrieve orders by status

export async function getOrdersByStatus(
  status: OrderStatus,

  page = 1,

  limit = 10,

  options: OrderServiceOptions = {}
): Promise<OrderListResponse> {
  return getOrders(
    {
      status,

      page,

      limit,
    },

    options
  );
}

// Retrieve the latest order status

export async function getOrderStatus(
  orderId: string,

  options: OrderServiceOptions = {}
): Promise<OrderStatusResponse> {
  const reference =
    validateOrderReference(orderId);

  const response =
    await apiGet<OrderStatusResponse>(
      ORDER_ENDPOINTS.STATUS(
        reference
      ),

      undefined,

      {
        ...options,

        headers: {
          ...options.headers,

          
        },
      }
    );

  if (
    !response ||

    response.orderId !== reference ||

    !ORDER_STATUSES.includes(
      response.status
    ) ||

    !Number.isFinite(
      Date.parse(response.updatedAt)
    )
  ) {
    throw new Error(
      "Invalid order status response."
    );
  }

  return response;
}

// Retrieve order timeline

export async function getOrderTimeline(
  orderId: string,

  options: OrderServiceOptions = {}
): Promise<OrderTimelineEvent[]> {
  const reference =
    validateOrderReference(orderId);

  const timeline =
    await apiGet<OrderTimelineEvent[]>(
      ORDER_ENDPOINTS.TIMELINE(
        reference
      ),

      undefined,

      options
    );

  if (
    !Array.isArray(timeline)
  ) {
    throw new Error(
      "Invalid order timeline."
    );
  }

  const ids =
    new Set<string>();

  for (
    const event of timeline
  ) {
    if (
      !event.id ||

      ids.has(event.id) ||

      !ORDER_STATUSES.includes(
        event.status
      ) ||

      !Number.isFinite(
        Date.parse(event.timestamp)
      )
    ) {
      throw new Error(
        "Invalid order timeline event."
      );
    }

    ids.add(event.id);
  }

  return [...timeline].sort(
    (first, second) =>
      Date.parse(first.timestamp) -
      Date.parse(second.timestamp)
  );
}

// Retrieve delivery tracking

export async function getOrderTracking(
  orderId: string,

  options: OrderServiceOptions = {}
): Promise<OrderTrackingResponse> {
  const reference =
    validateOrderReference(orderId);

  const tracking =
    await apiGet<OrderTrackingResponse>(
      ORDER_ENDPOINTS.TRACKING(
        reference
      ),

      undefined,

      options
    );

  if (
    !tracking ||

    tracking.orderId !== reference ||

    !ORDER_STATUSES.includes(
      tracking.status
    ) ||

    !Array.isArray(
      tracking.timeline
    ) ||

    !Number.isFinite(
      Date.parse(tracking.updatedAt)
    )
  ) {
    throw new Error(
      "Invalid delivery tracking response."
    );
  }

  // Only expose HTTPS tracking links.
  // The UI should also validate the
  // carrier hostname before opening.

  const trackingUrl =
    typeof tracking.trackingUrl ===
      "string" &&

    /^https:\/\//i.test(
      tracking.trackingUrl
    )
      ? tracking.trackingUrl
      : null;

  return {
    ...tracking,

    trackingUrl,
  };
}

// Retrieve payment details.
//
// This reads payment status;
// it does not initiate a payment.

export async function getOrderPayment(
  orderId: string,

  options: OrderServiceOptions = {}
): Promise<OrderPayment> {
  const reference =
    validateOrderReference(orderId);

  const payment =
    await apiGet<OrderPayment>(
      ORDER_ENDPOINTS.PAYMENT(
        reference
      ),

      undefined,

      {
        ...options,

        headers: {
          ...options.headers,

          
        },
      }
    );

  if (
    !payment ||

    payment.orderId !== reference ||

    !Number.isFinite(
      payment.amount
    ) ||

    payment.amount < 0
  ) {
    throw new Error(
      "Invalid order payment response."
    );
  }

  return payment;
}

// Retrieve recovery status associated
// with an existing order.

export async function getOrderRecovery(
  orderId: string,

  options: OrderServiceOptions = {}
): Promise<OrderRecoverySnapshot | null> {
  const reference =
    validateOrderReference(orderId);

  const snapshot =
    await apiGet<
      OrderRecoverySnapshot | null
    >(
      ORDER_ENDPOINTS.RECOVERY(
        reference
      ),

      undefined,

      options
    );

  if (!snapshot) {
    return null;
  }

  if (
    snapshot.orderId !== reference ||

    !snapshot.recoveryId ||

    !ORDER_STATUSES.includes(
      snapshot.currentStatus
    ) ||

    !Number.isFinite(
      Date.parse(snapshot.updatedAt)
    )
  ) {
    throw new Error(
      "Invalid order recovery response."
    );
  }

  const result =
    useOrderStore
      .getState()
      .saveRecoverySnapshot(
        snapshot
      );

  if (!result.success) {
    throw new Error(
      result.message
    );
  }

  return (
    useOrderStore
      .getState()
      .getRecoverySnapshot(
        reference
      ) ??
    snapshot
  );
}

// Retrieve the order's Recovery Passport

export async function getOrderRecoveryPassport(
  orderId: string,

  options: OrderServiceOptions = {}
): Promise<RecoveryPassport | null> {

  const reference = validateOrderReference(orderId);

  const order = await getOrderById(
    reference,
    options
  );

  if (!order.recoveryId) {
    return null;
  }

  const incident = await loadPassportIncident(
    order.recoveryId,
    options
  );

  if (incident.status !== "recovered") {
    return null;
  }

  const live = await getLivePassportByOrder(
    reference,
    {
      signal: options.signal,
      timeout: options.timeout,
    }
  );

  if (
    live.recoveryId !== order.recoveryId ||
    live.orderId !== order.id
  ) {
    throw new Error(
      "Order Recovery Passport identity mismatch."
    );
  }

  return adaptOrderPassport(
    live,
    incident
  );

}

// Check cancellation eligibility.
//
// This is a preliminary local check.
// The backend makes the final decision.

export function canCancelOrder(
  order: Order
): CancellationEligibility {
  if (
    order.status === "cancelled"
  ) {
    return {
      eligible: false,

      message:
        "This order has already been cancelled.",
    };
  }

  if (
    order.status === "recovering" ||

    order.payment.status ===
      "recovering" ||

    order.payment.status ===
      "processing"
  ) {
    return {
      eligible: false,

      message:
        "Resolve the active transaction or recovery before cancelling.",
    };
  }

  if (
    !CANCELLABLE_ORDER_STATUSES.includes(
      order.status
    )
  ) {
    return {
      eligible: false,

      message:
        "This order is no longer eligible for standard cancellation.",
    };
  }

  return {
    eligible: true,

    message:
      "This order may be eligible for cancellation, subject to server approval.",
  };
}

// Cancellation result helper

function cancellationFailure(
  message: string,

  idempotencyKey: string | null = null,

  reconciliationRequired = false
): OrderCancellationResult {
  return {
    success: false,

    message,

    order: null,

    recoveryId: null,

    idempotencyKey,

    reconciliationRequired,
  };
}

// Cancel an existing order.
//
// No automatic cancellation retries.
// No client-side refund execution.

export async function cancelOrder(
  orderId: string,

  reason: string,

  options: OrderServiceOptions = {}
): Promise<OrderCancellationResult> {
  let reference: string;

  try {
    reference =
      validateOrderReference(orderId);
  } catch {
    return cancellationFailure(
      "Invalid order reference."
    );
  }

  const normalizedReason =
    reason.trim();

  if (
    normalizedReason.length < 3 ||

    normalizedReason.length >
      ORDER_SERVICE_CONFIG
        .maximumCancellationReasonLength
  ) {
    return cancellationFailure(
      "Provide a cancellation reason between 3 and 500 characters."
    );
  }

  if (
    activeCancellations.has(reference)
  ) {
    return cancellationFailure(
      "A cancellation request is already in progress."
    );
  }

  const pendingKey =
    pendingCancellationKeys.get(
      reference
    );

  if (pendingKey) {
    return cancellationFailure(
      "The previous cancellation requires reconciliation.",

      pendingKey,

      true
    );
  }

  activeCancellations.add(
    reference
  );

  let idempotencyKey:
    string | null = null;

  let executionStarted = false;

  try {
    // Fetch current authoritative
    // order state before cancellation.

    const order =
      await getOrderById(
        reference,

        {
          ...options,

          retry: false,
        }
      );

    const eligibility =
      canCancelOrder(order);

    if (!eligibility.eligible) {
      return cancellationFailure(
        eligibility.message
      );
    }

    idempotencyKey =
      options.idempotencyKey ??
      createIdempotencyKey(
        "cancel"
      );

    if (
      !isValidIdempotencyKey(
        idempotencyKey
      )
    ) {
      return cancellationFailure(
        "Invalid cancellation transaction key."
      );
    }

    const correlationId =
      options.correlationId ??
      createCorrelationId();

    const request:
      CancelOrderRequest = {
        orderId: reference,

        reason:
          normalizedReason,

        idempotencyKey,
      };

    pendingCancellationKeys.set(
      reference,

      idempotencyKey
    );

    executionStarted = true;

    const response =
      await apiTransaction<
        OrderCancellationResponse,
        CancelOrderRequest
      >(
        ORDER_ENDPOINTS.CANCEL(
          reference
        ),

        request,

        idempotencyKey,

        {
          ...options,

          correlationId,

          timeout:
            options.timeout ??
            ORDER_SERVICE_CONFIG
              .cancellationTimeoutMs,

          retry: false,

          headers: {
            ...options.headers,

            
          },
        }
      );

    if (
      !response ||

      response.idempotencyKey !==
        idempotencyKey
    ) {
      throw new Error(
        "Cancellation transaction identity mismatch."
      );
    }

    if (
      response.reconciliationRequired
    ) {
      return {
        success: false,

        message:
          response.message,

        order: null,

        recoveryId:
          response.recoveryId,

        idempotencyKey,

        reconciliationRequired: true,
      };
    }

    if (
      !response.success
    ) {
      if (
        response.recoveryId
      ) {
        return {
          success: false,

          message:
            response.message,

          order: null,

          recoveryId:
            response.recoveryId,

          idempotencyKey,

          reconciliationRequired: true,
        };
      }

      pendingCancellationKeys.delete(
        reference
      );

      return cancellationFailure(
        response.message,

        idempotencyKey
      );
    }

    if (
      !response.order ||

      response.order.id !== reference ||

      (
        response.order.status !==
          "cancelled" &&

        response.order.status !==
          "refunded"
      )
    ) {
      throw new Error(
        "Cancellation outcome has not been confirmed."
      );
    }

    const updatedOrder =
      synchronizeOrder(
        response.order
      );

    pendingCancellationKeys.delete(
      reference
    );

    return {
      success: true,

      message:
        response.message,

      order:
        updatedOrder,

      recoveryId:
        response.recoveryId,

      idempotencyKey,

      reconciliationRequired: false,
    };
  } catch (error) {
    return cancellationFailure(
      error instanceof Error
        ? error.message
        : "Order cancellation could not be completed.",

      idempotencyKey,

      executionStarted
    );
  } finally {
    activeCancellations.delete(
      reference
    );
  }
}

// Check an unresolved cancellation
// without submitting another request.

export async function refreshCancellationStatus(
  orderId: string,

  options: OrderServiceOptions = {}
): Promise<OrderCancellationResult> {
  const reference =
    validateOrderReference(orderId);

  const key =
    pendingCancellationKeys.get(
      reference
    ) ??
    options.idempotencyKey ??
    null;

  try {
    const order =
      await getOrderById(
        reference,

        {
          ...options,

          retry: false,

          headers: {
            ...options.headers,

            
          },
        }
      );

    if (
      order.status === "cancelled" ||

      order.status === "refunded"
    ) {
      pendingCancellationKeys.delete(
        reference
      );

      return {
        success: true,

        message:
          "The server confirms that the order is cancelled or refunded.",

        order,

        recoveryId:
          order.recoveryId,

        idempotencyKey: key,

        reconciliationRequired: false,
      };
    }

    return {
      success: false,

      message:
        "Cancellation has not been confirmed. Do not submit another cancellation until the outcome is resolved.",

      order,

      recoveryId:
        order.recoveryId,

      idempotencyKey: key,

      reconciliationRequired: true,
    };
  } catch (error) {
    return cancellationFailure(
      error instanceof Error
        ? error.message
        : "Cancellation status could not be verified.",

      key,

      true
    );
  }
}

// Read locally cached orders.
//
// Cached data must not be presented
// as a fresh server response.

export function getCachedOrders():
  Order[] {
  return [
    ...useOrderStore
      .getState()
      .orders,
  ];
}

export function getCachedOrder(
  orderId: string
): Order | undefined {
  return useOrderStore
    .getState()
    .getOrderById(orderId);
}

// Calculate loaded order statistics.
//
// This is not a complete account-wide
// summary when only one page is loaded.

export function getOrderHistorySummary():
  OrderHistorySummary {
  const orders =
    getCachedOrders();

  const paidOrders =
    orders.filter(
      (order) =>
        order.payment.status === "paid"
    );

  const currencies =
    new Set(
      paidOrders.map(
        (order) =>
          order.payment.currency
      )
    );

  const currency =
    currencies.size === 1
      ? paidOrders[0]
          ?.payment.currency ?? null
      : null;

  const totalPaid =
    currency
      ? paidOrders.reduce(
          (total, order) =>
            total +
            Math.round(
              order.payment.amount * 100
            ),

          0
        ) / 100
      : 0;

  return {
    totalOrders:
      orders.length,

    activeOrders:
      orders.filter(
        (order) =>
          ACTIVE_ORDER_STATUSES.includes(
            order.status
          )
      ).length,

    deliveredOrders:
      orders.filter(
        (order) =>
          order.status === "delivered"
      ).length,

    cancelledOrders:
      orders.filter(
        (order) =>
          order.status === "cancelled"
      ).length,

    recoveringOrders:
      orders.filter(
        (order) =>
          order.status === "recovering" ||

          order.payment.status ===
            "recovering"
      ).length,

    refundedOrders:
      orders.filter(
        (order) =>
          order.status === "refunded" ||

          order.payment.status ===
            "refunded"
      ).length,

    totalPaid,

    currency,

    scope:
      "loaded-orders",
  };
}

// Customer-friendly order status labels

export const ORDER_STATUS_LABELS:
  Record<OrderStatus, string> = {
    pending:
      "Order pending",

    confirmed:
      "Order confirmed",

    processing:
      "Preparing your order",

    packed:
      "Packed and ready",

    shipped:
      "On the way",

    out_for_delivery:
      "Out for delivery",

    delivered:
      "Successfully delivered",

    cancelled:
      "Order cancelled",

    failed:
      "Order requires attention",

    recovering:
      "AutoHeal recovery in progress",

    refunded:
      "Order refunded",
  };

export function getOrderStatusLabel(
  status: OrderStatus
): string {
  return (
    ORDER_STATUS_LABELS[status] ??
    "Unknown order status"
  );
}

// Public order service interface

export const orderService = {
  validateOrderRecord,

  normalizeOrderFilters,

  getOrders,

  getOrderById,

  getOrderByNumber,

  getRecentOrders,

  getOrdersByStatus,

  getOrderStatus,

  getOrderTimeline,

  getOrderTracking,

  getOrderPayment,

  getOrderRecovery,

  getOrderRecoveryPassport,

  canCancelOrder,

  cancelOrder,

  refreshCancellationStatus,

  getCachedOrders,

  getCachedOrder,

  getOrderHistorySummary,

  getOrderStatusLabel,
};

export default orderService;