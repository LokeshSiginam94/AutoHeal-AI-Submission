// AutoHeal AI — Centralized API Endpoint Registry
//
// Base URL is configured in config/env.ts.
// All endpoints are relative to /api/v1.

export const API_VERSION = "v1";

export const API_PREFIX = "/api/v1";

// Safely encode dynamic endpoint parameters.

function encodePathParameter(
  value: string
): string {
  const normalized = value.trim();

  if (!normalized) {
    throw new Error(
      "API path parameter cannot be empty."
    );
  }

  if (
    normalized === "." ||
    normalized === ".." ||
    !/^[A-Za-z0-9_-]+$/.test(normalized)
  ) {
    throw new Error(
      "Invalid API path parameter."
    );
  }

  return encodeURIComponent(normalized);
}

// System health endpoints

export const SYSTEM_ENDPOINTS = {
  HEALTH: "/health",

  READINESS: "/health/ready",

  SERVICES: "/health/services",

  VERSION: "/version",

  CONFIGURATION: "/configuration",
} as const;

// Authentication endpoints

export const AUTH_ENDPOINTS = {
  LOGIN: "/auth/login",

  REGISTER: "/auth/register",

  LOGOUT: "/auth/logout",

  REFRESH: "/auth/refresh",

  SESSION: "/auth/session",

  VERIFY_EMAIL: "/auth/verify-email",

  RESEND_VERIFICATION:
    "/auth/resend-verification",

  FORGOT_PASSWORD:
    "/auth/forgot-password",

  RESET_PASSWORD:
    "/auth/reset-password",

  CHANGE_PASSWORD:
    "/auth/change-password",
} as const;

// Customer profile endpoints

export const USER_ENDPOINTS = {
  ME: "/users/me",

  PROFILE: "/users/me/profile",

  PREFERENCES:
    "/users/me/preferences",

  ACTIVITY: "/users/me/activity",

  AVATAR: "/users/me/avatar",

  DELETE_ACCOUNT: "/users/me",
} as const;

// Shipping address endpoints

export const ADDRESS_ENDPOINTS = {
  LIST: "/users/me/addresses",

  CREATE: "/users/me/addresses",

  DETAILS: (addressId: string) =>
    `/users/me/addresses/${encodePathParameter(addressId)}`,

  UPDATE: (addressId: string) =>
    `/users/me/addresses/${encodePathParameter(addressId)}`,

  DELETE: (addressId: string) =>
    `/users/me/addresses/${encodePathParameter(addressId)}`,

  SET_DEFAULT: (addressId: string) =>
    `/users/me/addresses/${encodePathParameter(addressId)}/default`,

  VALIDATE:
    "/addresses/validate",

  SERVICEABILITY:
    "/addresses/serviceability",
} as const;

// Product catalog endpoints

export const PRODUCT_ENDPOINTS = {
  LIST: "/products",

  SEARCH: "/products/search",

  FEATURED: "/products/featured",

  BESTSELLERS:
    "/products/bestsellers",

  NEW_ARRIVALS:
    "/products/new-arrivals",

  DETAILS: (productId: string) =>
    `/products/${encodePathParameter(productId)}`,

  BY_SLUG: (slug: string) =>
    `/products/slug/${encodePathParameter(slug)}`,

  RELATED: (productId: string) =>
    `/products/${encodePathParameter(productId)}/related`,

  REVIEWS: (productId: string) =>
    `/products/${encodePathParameter(productId)}/reviews`,

  AVAILABILITY: (productId: string) =>
    `/products/${encodePathParameter(productId)}/availability`,

  VARIANTS: (productId: string) =>
    `/products/${encodePathParameter(productId)}/variants`,
} as const;

// Product category endpoints

export const CATEGORY_ENDPOINTS = {
  LIST: "/categories",

  DETAILS: (categoryId: string) =>
    `/categories/${encodePathParameter(categoryId)}`,

  PRODUCTS: (categoryId: string) =>
    `/categories/${encodePathParameter(categoryId)}/products`,
} as const;

// Shopping cart endpoints

export const CART_ENDPOINTS = {
  CURRENT: "/cart",

  CREATE: "/cart",

  ITEMS: "/cart/items",

  ADD_ITEM: "/cart/items",

  UPDATE_ITEM: (cartItemId: string) =>
    `/cart/items/${encodePathParameter(cartItemId)}`,

  REMOVE_ITEM: (cartItemId: string) =>
    `/cart/items/${encodePathParameter(cartItemId)}`,

  CLEAR: "/cart/items",

  VALIDATE: "/cart/validate",

  SUMMARY: "/cart/summary",

  APPLY_COUPON: "/cart/coupon",

  REMOVE_COUPON: "/cart/coupon",

  SYNC: "/cart/sync",

  RECOVERY_STATUS: (cartId: string) =>
    `/cart/${encodePathParameter(cartId)}/recovery`,
} as const;

// Wishlist endpoints

export const WISHLIST_ENDPOINTS = {
  LIST: "/wishlist",

  ADD: "/wishlist/items",

  REMOVE: (productId: string) =>
    `/wishlist/items/${encodePathParameter(productId)}`,

  CLEAR: "/wishlist/items",

  SYNC: "/wishlist/sync",
} as const;

// Coupon endpoints
//
// Coupon eligibility and discount amounts
// must be verified by the backend.

export const COUPON_ENDPOINTS = {
  VALIDATE: "/coupons/validate",

  ELIGIBILITY: "/coupons/eligibility",
} as const;

// Checkout endpoints

export const CHECKOUT_ENDPOINTS = {
  VALIDATE: "/checkout/validate",

  QUOTE: "/checkout/quote",

  EXECUTE: "/checkout/execute",

  STATUS: (idempotencyKey: string) =>
    `/checkout/transactions/${encodePathParameter(idempotencyKey)}`,

  RECONCILE: (idempotencyKey: string) =>
    `/checkout/transactions/${encodePathParameter(idempotencyKey)}/reconcile`,

  RECOVERY: (idempotencyKey: string) =>
    `/checkout/transactions/${encodePathParameter(idempotencyKey)}/recovery`,

  DELIVERY_OPTIONS:
    "/checkout/delivery-options",

  PAYMENT_OPTIONS:
    "/checkout/payment-options",
} as const;

// Payment endpoints
//
// Payment execution is coordinated
// by the backend checkout workflow.

export const PAYMENT_ENDPOINTS = {
  METHODS: "/payments/methods",

  DETAILS: (paymentId: string) =>
    `/payments/${encodePathParameter(paymentId)}`,

  STATUS: (paymentId: string) =>
    `/payments/${encodePathParameter(paymentId)}/status`,

  VERIFY: (paymentId: string) =>
    `/payments/${encodePathParameter(paymentId)}/verify`,

  RECONCILE: (paymentId: string) =>
    `/payments/${encodePathParameter(paymentId)}/reconcile`,

  RECOVERY: (paymentId: string) =>
    `/payments/${encodePathParameter(paymentId)}/recovery`,

  REFUNDS: (paymentId: string) =>
    `/payments/${encodePathParameter(paymentId)}/refunds`,
} as const;

// Customer order endpoints

export const ORDER_ENDPOINTS = {
  LIST: "/orders",

  DETAILS: (orderId: string) =>
    `/orders/${encodePathParameter(orderId)}`,

  BY_NUMBER: (orderNumber: string) =>
    `/orders/number/${encodePathParameter(orderNumber)}`,

  STATUS: (orderId: string) =>
    `/orders/${encodePathParameter(orderId)}/status`,

  TIMELINE: (orderId: string) =>
    `/orders/${encodePathParameter(orderId)}/timeline`,

  TRACKING: (orderId: string) =>
    `/orders/${encodePathParameter(orderId)}/tracking`,

  CANCEL: (orderId: string) =>
    `/orders/${encodePathParameter(orderId)}/cancel`,

  PAYMENT: (orderId: string) =>
    `/orders/${encodePathParameter(orderId)}/payment`,

  RECOVERY: (orderId: string) =>
    `/orders/${encodePathParameter(orderId)}/recovery`,

  PASSPORT: (orderId: string) =>
    `/orders/${encodePathParameter(orderId)}/recovery-passport`,
} as const;

// AutoHeal recovery endpoints
//
// Customers can observe authorized
// recovery records.
//
// Internal diagnosis, execution,
// guardian approval and rollback
// remain backend-controlled.

export const RECOVERY_ENDPOINTS = {
  INCIDENTS: "/recovery/incidents",

  ACTIVE: "/recovery/incidents/active",

  HISTORY: "/recovery/incidents/history",

  DETAILS: (incidentId: string) =>
    `/recovery/incidents/${encodePathParameter(incidentId)}`,

  STATUS: (incidentId: string) =>
    `/recovery/incidents/${encodePathParameter(incidentId)}/status`,

  TIMELINE: (incidentId: string) =>
    `/recovery/incidents/${encodePathParameter(incidentId)}/timeline`,

  EVENTS: (incidentId: string) =>
    `/recovery/incidents/${encodePathParameter(incidentId)}/events`,

  VERIFICATION: (incidentId: string) =>
    `/recovery/incidents/${encodePathParameter(incidentId)}/verification`,

  PASSPORT: (incidentId: string) =>
    `/recovery/incidents/${encodePathParameter(incidentId)}/passport`,

  CUSTOMER_ACTION: (incidentId: string) =>
    `/recovery/incidents/${encodePathParameter(incidentId)}/customer-action`,

  CUSTOMER_SUMMARY:
    "/recovery/customer-summary",
} as const;

// Recovery Passport endpoints

export const PASSPORT_ENDPOINTS = {
  LIST: "/recovery/passports",

  DETAILS: (passportId: string) =>
    `/recovery/passports/${encodePathParameter(passportId)}`,

  BY_NUMBER: (passportNumber: string) =>
    `/recovery/passports/number/${encodePathParameter(passportNumber)}`,

  VERIFICATION: (passportId: string) =>
    `/recovery/passports/${encodePathParameter(passportId)}/verification`,

  EXPORT: (passportId: string) =>
    `/recovery/passports/${encodePathParameter(passportId)}/export`,
} as const;

// Notification endpoints

export const NOTIFICATION_ENDPOINTS = {
  LIST: "/notifications",

  UNREAD_COUNT:
    "/notifications/unread-count",

  DETAILS: (notificationId: string) =>
    `/notifications/${encodePathParameter(notificationId)}`,

  MARK_READ: (notificationId: string) =>
    `/notifications/${encodePathParameter(notificationId)}/read`,

  MARK_ALL_READ:
    "/notifications/read-all",

  DELETE: (notificationId: string) =>
    `/notifications/${encodePathParameter(notificationId)}`,

  REGISTER_DEVICE:
    "/notifications/devices",

  REMOVE_DEVICE: (deviceId: string) =>
    `/notifications/devices/${encodePathParameter(deviceId)}`,
} as const;

// Customer support endpoints

export const SUPPORT_ENDPOINTS = {
  FAQ: "/support/faq",

  CONTACT: "/support/contact",

  TICKETS: "/support/tickets",

  CREATE_TICKET: "/support/tickets",

  TICKET_DETAILS: (ticketId: string) =>
    `/support/tickets/${encodePathParameter(ticketId)}`,

  TICKET_MESSAGES: (ticketId: string) =>
    `/support/tickets/${encodePathParameter(ticketId)}/messages`,
} as const;

// Demo environment endpoints
//
// No real payments or production
// infrastructure mutations.
//
// Backend must disable these routes
// outside authorized demo environments.

export const DEMO_ENDPOINTS = {
  STATUS: "/demo/status",

  SCENARIOS: "/demo/scenarios",

  SESSION: "/demo/session",

  SESSION_DETAILS: (sessionId: string) =>
    `/demo/sessions/${encodePathParameter(sessionId)}`,

  SESSION_STATUS: (sessionId: string) =>
    `/demo/sessions/${encodePathParameter(sessionId)}/status`,

  RECOVERY_RESULTS: (sessionId: string) =>
    `/demo/sessions/${encodePathParameter(sessionId)}/recovery-results`,
} as const;

// Supported endpoint groups

export const API_ENDPOINTS = {
  SYSTEM: SYSTEM_ENDPOINTS,

  AUTH: AUTH_ENDPOINTS,

  USER: USER_ENDPOINTS,

  ADDRESS: ADDRESS_ENDPOINTS,

  PRODUCT: PRODUCT_ENDPOINTS,

  CATEGORY: CATEGORY_ENDPOINTS,

  CART: CART_ENDPOINTS,

  WISHLIST: WISHLIST_ENDPOINTS,

  COUPON: COUPON_ENDPOINTS,

  CHECKOUT: CHECKOUT_ENDPOINTS,

  PAYMENT: PAYMENT_ENDPOINTS,

  ORDER: ORDER_ENDPOINTS,

  RECOVERY: RECOVERY_ENDPOINTS,

  PASSPORT: PASSPORT_ENDPOINTS,

  NOTIFICATION: NOTIFICATION_ENDPOINTS,

  SUPPORT: SUPPORT_ENDPOINTS,

  DEMO: DEMO_ENDPOINTS,
} as const;

export type ApiEndpointGroup =
  keyof typeof API_ENDPOINTS;

// Public read-only routes.
//
// All other customer routes should
// require authentication or a securely
// scoped guest session.

export const PUBLIC_READ_ENDPOINTS:
  readonly string[] = [
    SYSTEM_ENDPOINTS.HEALTH,

    SYSTEM_ENDPOINTS.VERSION,

    PRODUCT_ENDPOINTS.LIST,

    PRODUCT_ENDPOINTS.SEARCH,

    PRODUCT_ENDPOINTS.FEATURED,

    PRODUCT_ENDPOINTS.BESTSELLERS,

    PRODUCT_ENDPOINTS.NEW_ARRIVALS,

    CATEGORY_ENDPOINTS.LIST,

    SUPPORT_ENDPOINTS.FAQ,
  ];

// Check whether a GET endpoint
// is explicitly classified as public.
//
// This is a client-side convenience,
// not an authorization mechanism.

export function isPublicReadEndpoint(
  path: string
): boolean {
  const normalized = path.trim();

  if (
    PUBLIC_READ_ENDPOINTS.includes(
      normalized
    )
  ) {
    return true;
  }

  const publicPatterns = [
    /^\/products\/slug\/[A-Za-z0-9_-]+$/,

    /^\/products\/[A-Za-z0-9_-]+\/related$/,

    /^\/products\/[A-Za-z0-9_-]+\/reviews$/,

    /^\/products\/[A-Za-z0-9_-]+\/availability$/,

    /^\/products\/[A-Za-z0-9_-]+\/variants$/,

    /^\/categories\/[A-Za-z0-9_-]+\/products$/,
  ];

  return publicPatterns.some(
    (pattern) =>
      pattern.test(normalized)
  );
}

// Construct a complete API URL.
//
// Intended for diagnostics and
// authorized resource links.

export function buildEndpointUrl(
  baseUrl: string,

  endpoint: string
): string {
  const normalizedBase =
    baseUrl.trim().replace(/\/+$/, "");

  if (
    !/^https?:\/\//i.test(
      normalizedBase
    )
  ) {
    throw new Error(
      "Invalid API base URL."
    );
  }

  if (
    !endpoint.startsWith("/") ||

    endpoint.startsWith("//") ||

    endpoint.includes("\\") ||

    /[\u0000-\u001F\u007F]/.test(
      endpoint
    ) ||

    /(?:^|\/)\.\.(?:\/|$)/.test(
      endpoint
    ) ||

    /%2e|%2f|%5c/i.test(
      endpoint
    )
  ) {
    throw new Error(
      "Invalid API endpoint."
    );
  }

  return `${normalizedBase}${endpoint}`;
}

export default API_ENDPOINTS;