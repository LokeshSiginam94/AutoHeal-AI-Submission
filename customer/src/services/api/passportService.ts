
import { z } from "zod";

import {
  apiGet,
  type ApiRequestOptions,
} from "./client";

import {
  PASSPORT_ENDPOINTS,
  RECOVERY_ENDPOINTS,
  ORDER_ENDPOINTS,
} from "./endpoints";

// ============================================================
// AUTOHEAL AI 3.0
// LIVE CUSTOMER RECOVERY PASSPORT SERVICE
// ============================================================

const uuidSchema = z.string().uuid();

const hashSchema = z.string().regex(
  /^[a-f0-9]{64}$/
);

const timestampSchema = z.string().refine(
  (value) => Number.isFinite(Date.parse(value)),
  "Invalid timestamp"
);

const passportNumberSchema = z.string().regex(
  /^AHP-[A-F0-9]{32}$/
);

// ============================================================
// FINANCIAL INTEGRITY
// ============================================================

export const passportFinancialSchema = z.object({

  currency: z.literal("INR"),

  recoveredAmountMinor: z.number()
    .int()
    .positive()
    .max(Number.MAX_SAFE_INTEGER),

  paymentCount: z.literal(1),

  captureCount: z.literal(1),

  orderCount: z.literal(1),

  originalPaymentPreserved: z.literal(true),

  additionalPaymentCreated: z.literal(false),

  isSimulated: z.literal(true),

  realMoneyMoved: z.literal(false),

});

// ============================================================
// CONTENT INTEGRITY
// ============================================================

export const passportIntegritySchema = z.object({

  algorithm: z.literal("SHA-256"),

  contentHash: hashSchema,

  integrityVerified: z.literal(true),

});

// ============================================================
// INDEPENDENT VERIFICATION
// ============================================================

export const passportChecksSchema = z.object({

  checkoutCompleted: z.literal(true),

  singlePayment: z.literal(true),

  singleCapture: z.literal(true),

  paymentVerified: z.literal(true),

  singleOrder: z.literal(true),

  orderConfirmed: z.literal(true),

  paymentOrderLinked: z.literal(true),

  financialConsistency: z.literal(true),

  orderItemsVerified: z.literal(true),

  inventoryConsumed: z.literal(true),

  recoveryIdentityVerified: z.literal(true),

  guardianEvidenceVerified: z.literal(true),

  simulatedOnly: z.literal(true),

});

export const passportVerificationSchema = z.object({

  guardianApproved: z.literal(true),

  independentVerificationPassed: z.literal(true),

  inventoryConsumed: z.literal(true),

  checks: passportChecksSchema,

  verifiedAt: timestampSchema,

});

// ============================================================
// CUSTOMER-SAFE TIMELINE
// ============================================================

export const passportTimelineSchema = z.object({

  id: uuidSchema,

  title: z.string().min(1),

  description: z.string().nullable().optional(),

  stage: z.string().min(1),

  timestamp: timestampSchema,

});

// ============================================================
// PASSPORT SUMMARY
// ============================================================

export const passportSummarySchema = z.object({

  id: uuidSchema,

  passportNumber: passportNumberSchema,

  recoveryId: uuidSchema,

  checkoutId: uuidSchema,

  orderId: uuidSchema,

  status: z.literal("verified"),

  incidentType: z.string().min(1),

  schemaVersion: z.literal(1),

  recoveryDurationMs: z.number().int().nonnegative(),

  customerSummary: z.string().min(1),

  financialIntegrity: passportFinancialSchema,

  integrity: passportIntegritySchema,

  verifiedAt: timestampSchema,

  createdAt: timestampSchema,

  isSimulated: z.literal(true),

  realMoneyMoved: z.literal(false),

});

// ============================================================
// COMPLETE CUSTOMER PASSPORT
// ============================================================

export const livePassportSchema = (
  passportSummarySchema.extend({

    verification: passportVerificationSchema,

    timeline: z.array(passportTimelineSchema),

  })
);

// ============================================================
// PASSPORT LIST
// ============================================================

export const passportListSchema = z.object({

  passports: z.array(passportSummarySchema),

  total: z.number().int().nonnegative(),

  page: z.number().int().positive(),

  limit: z.number().int().min(1).max(100),

  totalPages: z.number().int().nonnegative(),

  hasNextPage: z.boolean(),

});

// ============================================================
// INTEGRITY RESPONSE
// ============================================================

export const passportIntegrityResponseSchema = z.object({

  passportId: uuidSchema,

  passportNumber: passportNumberSchema,

  recoveryId: uuidSchema,

  integrityVerified: z.literal(true),

  algorithm: z.literal("SHA-256"),

  contentHash: hashSchema,

  checkedAt: timestampSchema,

  isSimulated: z.literal(true),

  realMoneyMoved: z.literal(false),

});

// ============================================================
// TYPES
// ============================================================

export type LiveRecoveryPassport = z.infer<
  typeof livePassportSchema
>;

export type LivePassportSummary = z.infer<
  typeof passportSummarySchema
>;

export type LivePassportList = z.infer<
  typeof passportListSchema
>;

export type LivePassportTimelineEvent = z.infer<
  typeof passportTimelineSchema
>;

export type LivePassportIntegrityResult = z.infer<
  typeof passportIntegrityResponseSchema
>;

export type PassportRequestOptions = Pick<
  ApiRequestOptions,
  "signal" | "timeout"
>;

// ============================================================
// REQUEST CONFIGURATION
// ============================================================

function validateId(id: string): string {

  const result = uuidSchema.safeParse(id);

  if (!result.success) {

    throw new Error(
      "Invalid Recovery Passport reference."
    );

  }

  return result.data;

}

function requestOptions(
  options: PassportRequestOptions = {}
): ApiRequestOptions {

  return {

    ...options,

    skipAuth: false,

    retry: false,

    timeout: options.timeout ?? 30000,

    

  };

}

function validateResponse<T>(
  schema: z.ZodType<T>,
  payload: unknown
): T {

  const result = schema.safeParse(payload);

  if (!result.success) {

    throw new Error(
      "Recovery Passport verification failed. " +
      "The server returned an invalid record."
    );

  }

  return result.data;

}

// ============================================================
// LIST CUSTOMER PASSPORTS
// ============================================================

export async function listLivePassports(

  page: number = 1,

  limit: number = 20,

  options: PassportRequestOptions = {}

): Promise<LivePassportList> {

  if (!Number.isSafeInteger(page) || page < 1) {

    throw new Error("Invalid Passport page.");

  }

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {

    throw new Error("Invalid Passport page size.");

  }

  const response = await apiGet<unknown>(

    PASSPORT_ENDPOINTS.LIST,

    { page, limit },

    requestOptions(options)

  );

  const result = validateResponse(
    passportListSchema,
    response
  );

  if (
    result.page !== page ||
    result.limit !== limit
  ) {

    throw new Error(
      "Passport pagination mismatch."
    );

  }

  return result;

}

// ============================================================
// GET PASSPORT BY ID
// ============================================================

export async function getLivePassport(

  passportId: string,

  options: PassportRequestOptions = {}

): Promise<LiveRecoveryPassport> {

  const id = validateId(passportId);

  const response = await apiGet<unknown>(

    PASSPORT_ENDPOINTS.DETAILS(id),

    undefined,

    requestOptions(options)

  );

  const passport = validateResponse(
    livePassportSchema,
    response
  );

  if (passport.id !== id.toLowerCase()) {

    throw new Error(
      "Recovery Passport identity mismatch."
    );

  }

  return passport;

}

// ============================================================
// GET PASSPORT BY RECOVERY INCIDENT
// ============================================================

export async function getLivePassportByRecovery(

  recoveryId: string,

  options: PassportRequestOptions = {}

): Promise<LiveRecoveryPassport> {

  const id = validateId(recoveryId);

  const response = await apiGet<unknown>(

    RECOVERY_ENDPOINTS.PASSPORT(id),

    undefined,

    requestOptions(options)

  );

  const passport = validateResponse(
    livePassportSchema,
    response
  );

  if (passport.recoveryId !== id.toLowerCase()) {

    throw new Error(
      "Recovery incident identity mismatch."
    );

  }

  return passport;

}

// ============================================================
// GET PASSPORT BY ORDER
// ============================================================

export async function getLivePassportByOrder(

  orderId: string,

  options: PassportRequestOptions = {}

): Promise<LiveRecoveryPassport> {

  const id = validateId(orderId);

  const response = await apiGet<unknown>(

    ORDER_ENDPOINTS.PASSPORT(id),

    undefined,

    requestOptions(options)

  );

  const passport = validateResponse(
    livePassportSchema,
    response
  );

  if (passport.orderId !== id.toLowerCase()) {

    throw new Error(
      "Passport order identity mismatch."
    );

  }

  return passport;

}

// ============================================================
// RECHECK SHA-256 INTEGRITY
// ============================================================

export async function verifyLivePassport(

  passportId: string,

  expectedHash: string,

  options: PassportRequestOptions = {}

): Promise<LivePassportIntegrityResult> {

  const id = validateId(passportId);

  if (!hashSchema.safeParse(expectedHash).success) {

    throw new Error(
      "Invalid expected Passport hash."
    );

  }

  const response = await apiGet<unknown>(

    `/recovery/passports/${id}/verify`,

    undefined,

    requestOptions(options)

  );

  const result = validateResponse(
    passportIntegrityResponseSchema,
    response
  );

  if (result.passportId !== id.toLowerCase()) {

    throw new Error(
      "Passport verification identity mismatch."
    );

  }

  if (result.contentHash !== expectedHash) {

    throw new Error(
      "Passport content hash has changed."
    );

  }

  return result;

}

// ============================================================
// DISPLAY HELPERS
// ============================================================

export function formatPassportAmount(

  amountMinor: number

): string {

  if (
    !Number.isSafeInteger(amountMinor) ||
    amountMinor < 0
  ) {

    throw new Error("Invalid Passport amount.");

  }

  return new Intl.NumberFormat("en-IN", {

    style: "currency",

    currency: "INR",

    minimumFractionDigits: 2,

  }).format(amountMinor / 100);

}

export function formatRecoveryDuration(

  durationMs: number

): string {

  if (
    !Number.isFinite(durationMs) ||
    durationMs < 0
  ) {

    return "Unavailable";

  }

  if (durationMs < 1000) {

    return `${durationMs} ms`;

  }

  if (durationMs < 60000) {

    return `${(durationMs / 1000).toFixed(2)} seconds`;

  }

  const minutes = Math.floor(durationMs / 60000);

  const seconds = Math.floor(
    (durationMs % 60000) / 1000
  );

  return `${minutes}m ${seconds}s`;

}

// ============================================================
// PUBLIC SERVICE INTERFACE
// ============================================================

export const passportService = {

  list: listLivePassports,

  getById: getLivePassport,

  getByRecovery: getLivePassportByRecovery,

  getByOrder: getLivePassportByOrder,

  verify: verifyLivePassport,

  formatAmount: formatPassportAmount,

  formatDuration: formatRecoveryDuration,

};

export default passportService;
