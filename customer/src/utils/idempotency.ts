import type {
  PaymentMethod,
  ShippingAddress,
} from "../types/order";

export type IdempotencyOperation =
  | "checkout"
  | "payment"
  | "order"
  | "cancel"
  | "refund"
  | "recovery"
  | "inventory";

export interface TransactionIdentity {
  idempotencyKey: string;
  correlationId: string;
  operation: IdempotencyOperation;
  createdAt: string;
}

export interface CheckoutFingerprintItem {
  productId: string;
  quantity: number;
  unitPrice: number;
  variantId?: string | null;
}

export interface CheckoutFingerprintInput {
  items: readonly CheckoutFingerprintItem[];
  couponCode?: string | null;
  shippingAddress: ShippingAddress;
  paymentMethod: PaymentMethod;
  total: number;
  currency: string;
  customerNote?: string;
}

export interface TransactionHeaders {
  "Idempotency-Key": string;
  "X-Correlation-ID": string;
  "X-Operation-Type": IdempotencyOperation;
}

export interface IdempotencyValidationResult {
  valid: boolean;
  message: string;
}

export interface TransactionAttempt {
  identity: TransactionIdentity;
  fingerprint: string;
  attemptCount: number;
  lastAttemptAt: string | null;
}

export const IDEMPOTENCY_CONFIG = {
  prefix: "ah",
  minimumKeyLength: 16,
  maximumKeyLength: 128,
  maximumRetryAttempts: 3,
  retryBaseDelayMs: 1000,
  retryMaximumDelayMs: 10000,
  keyLifetimeMs: 24 * 60 * 60 * 1000,
} as const;

const SUPPORTED_OPERATIONS:
  readonly IdempotencyOperation[] = [
    "checkout",
    "payment",
    "order",
    "cancel",
    "refund",
    "recovery",
    "inventory",
  ];

let localSequence = 0;

// Generate a transaction identifier.
//
// Prefer cryptographically secure randomness.
// The fallback is intended only for local
// prototype correlation identifiers.

function createRandomIdentifier(): string {
  const runtimeCrypto = globalThis.crypto;

  if (
    runtimeCrypto &&
    typeof runtimeCrypto.randomUUID ===
      "function"
  ) {
    return runtimeCrypto.randomUUID();
  }

  if (
    runtimeCrypto &&
    typeof runtimeCrypto.getRandomValues ===
      "function"
  ) {
    const bytes = new Uint8Array(16);

    runtimeCrypto.getRandomValues(bytes);

    return Array.from(bytes)
      .map((byte) =>
        byte.toString(16).padStart(2, "0")
      )
      .join("");
  }

  localSequence += 1;

  return [
    Date.now().toString(36),
    localSequence.toString(36),
    Math.random()
      .toString(36)
      .slice(2),
    Math.random()
      .toString(36)
      .slice(2),
  ].join("-");
}

// Validate supported transaction operations

export function isIdempotencyOperation(
  value: unknown
): value is IdempotencyOperation {
  return (
    typeof value === "string" &&
    SUPPORTED_OPERATIONS.includes(
      value as IdempotencyOperation
    )
  );
}

// Generate an operation-specific key

export function createIdempotencyKey(
  operation: IdempotencyOperation =
    "checkout"
): string {
  if (!isIdempotencyOperation(operation)) {
    throw new Error(
      "Unsupported transaction operation."
    );
  }

  return [
    IDEMPOTENCY_CONFIG.prefix,
    operation,
    Date.now().toString(36),
    createRandomIdentifier(),
  ].join("_");
}

// Generate a workflow correlation identifier

export function createCorrelationId(): string {
  return [
    IDEMPOTENCY_CONFIG.prefix,
    "correlation",
    createRandomIdentifier(),
  ].join("_");
}

// Validate an existing idempotency key

export function validateIdempotencyKey(
  key: unknown
): IdempotencyValidationResult {
  if (typeof key !== "string") {
    return {
      valid: false,
      message:
        "Transaction key must be a string.",
    };
  }

  if (
    key.length <
    IDEMPOTENCY_CONFIG.minimumKeyLength
  ) {
    return {
      valid: false,
      message:
        "Transaction key is too short.",
    };
  }

  if (
    key.length >
    IDEMPOTENCY_CONFIG.maximumKeyLength
  ) {
    return {
      valid: false,
      message:
        "Transaction key exceeds the allowed length.",
    };
  }

  if (!/^[A-Za-z0-9_-]+$/.test(key)) {
    return {
      valid: false,
      message:
        "Transaction key contains invalid characters.",
    };
  }

  return {
    valid: true,
    message:
      "Transaction key format is valid.",
  };
}

export function isValidIdempotencyKey(
  key: unknown
): key is string {
  return validateIdempotencyKey(key).valid;
}

// Reuse the original key when retrying.
//
// Never replace an invalid existing key
// automatically because it may belong
// to an unresolved transaction.

export function getOrCreateIdempotencyKey(
  existingKey?: string | null,
  operation: IdempotencyOperation =
    "checkout"
): string {
  if (
    existingKey !== null &&
    existingKey !== undefined
  ) {
    const validation =
      validateIdempotencyKey(existingKey);

    if (!validation.valid) {
      throw new Error(
        validation.message
      );
    }

    return existingKey;
  }

  return createIdempotencyKey(operation);
}

// Create complete transaction identity

export function createTransactionIdentity(
  operation: IdempotencyOperation =
    "checkout",
  existingKey?: string | null
): TransactionIdentity {
  if (!isIdempotencyOperation(operation)) {
    throw new Error(
      "Unsupported transaction operation."
    );
  }

  return {
    idempotencyKey:
      getOrCreateIdempotencyKey(
        existingKey,
        operation
      ),

    correlationId:
      createCorrelationId(),

    operation,

    createdAt:
      new Date().toISOString(),
  };
}

// Generate API request headers

export function createTransactionHeaders(
  identity: TransactionIdentity
): TransactionHeaders {
  const validation =
    validateIdempotencyKey(
      identity.idempotencyKey
    );

  if (!validation.valid) {
    throw new Error(
      validation.message
    );
  }

  if (
    !isIdempotencyOperation(
      identity.operation
    )
  ) {
    throw new Error(
      "Invalid transaction operation."
    );
  }

  if (
    !/^[A-Za-z0-9_-]{16,128}$/.test(
      identity.correlationId
    )
  ) {
    throw new Error(
      "Invalid correlation identifier."
    );
  }

  return {
    "Idempotency-Key":
      identity.idempotencyKey,

    "X-Correlation-ID":
      identity.correlationId,

    "X-Operation-Type":
      identity.operation,
  };
}

// Normalize text for deterministic
// transaction comparison.

function normalizeText(
  value?: string | null
): string {
  return (value ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

// Normalize monetary values into
// integer minor units.

function toMinorUnits(
  amount: number
): number {
  if (
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    throw new Error(
      "Invalid transaction amount."
    );
  }

  const minorUnits = Math.round(
    (amount + Number.EPSILON) * 100
  );

  if (
    !Number.isSafeInteger(minorUnits)
  ) {
    throw new Error(
      "Transaction amount exceeds the supported range."
    );
  }

  return minorUnits;
}

// Produce a deterministic, non-cryptographic
// fingerprint for local change detection.
//
// This is NOT a security signature.
// Backend services must independently
// verify the canonical request payload.

function hashString(
  value: string
): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;

  for (
    let index = 0;
    index < value.length;
    index += 1
  ) {
    const character =
      value.charCodeAt(index);

    first ^= character;

    first = Math.imul(
      first,
      0x01000193
    );

    second ^= character;

    second = Math.imul(
      second,
      0x85ebca6b
    );

    second ^= second >>> 13;
  }

  return (
    (first >>> 0)
      .toString(16)
      .padStart(8, "0") +
    (second >>> 0)
      .toString(16)
      .padStart(8, "0")
  );
}

// Build a stable checkout fingerprint.
//
// Changing cart contents, delivery details,
// coupon, payment method or payable amount
// produces a different comparison value.

export function createCheckoutFingerprint(
  input: CheckoutFingerprintInput
): string {
  if (input.items.length === 0) {
    throw new Error(
      "Cannot fingerprint an empty checkout."
    );
  }

  const normalizedItems =
    input.items
      .map((item) => {
        if (
          !item.productId.trim() ||
          !Number.isSafeInteger(
            item.quantity
          ) ||
          item.quantity <= 0
        ) {
          throw new Error(
            "Invalid checkout item."
          );
        }

        return {
          productId:
            item.productId.trim(),

          variantId:
            item.variantId ?? "",

          quantity:
            item.quantity,

          unitPrice:
            toMinorUnits(
              item.unitPrice
            ),
        };
      })
      .sort((first, second) => {
        const firstKey =
          JSON.stringify(first);

        const secondKey =
          JSON.stringify(second);

        if (firstKey < secondKey) {
          return -1;
        }

        if (firstKey > secondKey) {
          return 1;
        }

        return 0;
      });

  const address =
    input.shippingAddress;

  const currency =
    input.currency
      .trim()
      .toUpperCase();

  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error(
      "Invalid transaction currency."
    );
  }

  const canonicalPayload = {
    version: 1,

    items:
      normalizedItems,

    couponCode:
      normalizeText(
        input.couponCode
      ).toUpperCase(),

    shippingAddress: {
      id:
        address.id,

      fullName:
        normalizeText(
          address.fullName
        ),

      phone:
        address.phone.replace(
          /\D/g,
          ""
        ),

      email:
        normalizeText(
          address.email
        ).toLowerCase(),

      addressLine1:
        normalizeText(
          address.addressLine1
        ),

      addressLine2:
        normalizeText(
          address.addressLine2
        ),

      landmark:
        normalizeText(
          address.landmark
        ),

      city:
        normalizeText(
          address.city
        ),

      state:
        normalizeText(
          address.state
        ),

      postalCode:
        normalizeText(
          address.postalCode
        ),

      country:
        normalizeText(
          address.country
        ),

      type:
        address.type,
    },

    paymentMethod:
      input.paymentMethod,

    total:
      toMinorUnits(
        input.total
      ),

    currency,

    customerNote:
      normalizeText(
        input.customerNote
      ),
  };

  return (
    "ah_fp_v1_" +
    hashString(
      JSON.stringify(
        canonicalPayload
      )
    )
  );
}

// Compare original and current
// transaction fingerprints.

export function matchesTransactionFingerprint(
  originalFingerprint: string,
  currentFingerprint: string
): boolean {
  const pattern =
    /^ah_fp_v1_[a-f0-9]{16}$/;

  return (
    pattern.test(
      originalFingerprint
    ) &&
    pattern.test(
      currentFingerprint
    ) &&
    originalFingerprint ===
      currentFingerprint
  );
}

// Create a local transaction attempt

export function createTransactionAttempt(
  fingerprint: string,
  operation: IdempotencyOperation =
    "checkout",
  existingKey?: string | null
): TransactionAttempt {
  if (
    !/^ah_fp_v1_[a-f0-9]{16}$/.test(
      fingerprint
    )
  ) {
    throw new Error(
      "A valid transaction fingerprint is required."
    );
  }

  return {
    identity:
      createTransactionIdentity(
        operation,
        existingKey
      ),

    fingerprint,

    attemptCount: 0,

    lastAttemptAt: null,
  };
}

// Register a retry while preserving
// the original transaction identity.
//
// Retry eligibility must also be
// confirmed by the execution service.

export function registerTransactionAttempt(
  transaction: TransactionAttempt,
  currentFingerprint: string
): TransactionAttempt {
  if (
    !matchesTransactionFingerprint(
      transaction.fingerprint,
      currentFingerprint
    )
  ) {
    throw new Error(
      "Transaction details changed. Reconciliation is required before retrying."
    );
  }

  if (
    !Number.isSafeInteger(
      transaction.attemptCount
    ) ||
    transaction.attemptCount < 0
  ) {
    throw new Error(
      "Invalid transaction attempt count."
    );
  }

  if (
    !hasRetryAttemptsRemaining(
      transaction.attemptCount
    )
  ) {
    throw new Error(
      "Maximum transaction attempts reached."
    );
  }

  return {
    ...transaction,

    attemptCount:
      transaction.attemptCount + 1,

    lastAttemptAt:
      new Date().toISOString(),
  };
}

// Calculate exponential retry delay.
//
// Attempt 1: 1000ms
// Attempt 2: 2000ms
// Attempt 3: 4000ms

export function calculateRetryDelay(
  attemptNumber: number
): number {
  if (
    !Number.isSafeInteger(
      attemptNumber
    ) ||
    attemptNumber < 1
  ) {
    throw new Error(
      "Retry attempt number must be a positive integer."
    );
  }

  return Math.min(
    IDEMPOTENCY_CONFIG.retryMaximumDelayMs,

    IDEMPOTENCY_CONFIG.retryBaseDelayMs *
      Math.pow(
        2,
        attemptNumber - 1
      )
  );
}

// Three total execution attempts:
// one initial attempt and two retries.

export function hasRetryAttemptsRemaining(
  attemptCount: number
): boolean {
  return (
    Number.isSafeInteger(
      attemptCount
    ) &&
    attemptCount >= 0 &&
    attemptCount <
      IDEMPOTENCY_CONFIG.maximumRetryAttempts
  );
}

// Identify transaction age

export function getTransactionAgeMs(
  createdAt: string,
  now: number = Date.now()
): number {
  const timestamp =
    Date.parse(createdAt);

  if (
    !Number.isFinite(timestamp) ||
    !Number.isFinite(now) ||
    timestamp > now
  ) {
    return Number.POSITIVE_INFINITY;
  }

  return now - timestamp;
}

// Expiration indicates that reconciliation
// is needed. It does not authorize creating
// a replacement key for an unresolved order.

export function isTransactionExpired(
  createdAt: string,
  now: number = Date.now()
): boolean {
  return (
    getTransactionAgeMs(
      createdAt,
      now
    ) >=
    IDEMPOTENCY_CONFIG.keyLifetimeMs
  );
}

// Display a shortened transaction
// reference in the customer interface.

export function formatTransactionReference(
  key: string
): string {
  if (
    !isValidIdempotencyKey(key)
  ) {
    return "Invalid reference";
  }

  if (key.length <= 24) {
    return key;
  }

  return (
    key.slice(0, 12) +
    "..." +
    key.slice(-8)
  );
}

export default {
  createIdempotencyKey,
  createCorrelationId,
  validateIdempotencyKey,
  isValidIdempotencyKey,
  getOrCreateIdempotencyKey,
  createTransactionIdentity,
  createTransactionHeaders,
  createCheckoutFingerprint,
  matchesTransactionFingerprint,
  createTransactionAttempt,
  registerTransactionAttempt,
  calculateRetryDelay,
  hasRetryAttemptsRemaining,
  getTransactionAgeMs,
  isTransactionExpired,
  formatTransactionReference,
};