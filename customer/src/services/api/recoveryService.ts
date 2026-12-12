/* AUTOHEAL_FINAL_PASSPORT_CONNECTIONS */

import {
  listLivePassports,
} from "./passportService";

/* AUTOHEAL_PASSPORT_COMPATIBILITY_V1 */

import {
  getLivePassport,
  getLivePassportByRecovery,
} from "./passportService";

import {
  adaptVerifiedPassport,
} from "./passportCompatibility";

import {
  apiGet,
  type ApiRequestOptions,
} from "./client";

import {
  RECOVERY_ENDPOINTS,
  PASSPORT_ENDPOINTS,
} from "./endpoints";

import type {
  RecoveryIncident,
  RecoveryPassport,
  RecoveryStatus,
  RecoveryTimelineEvent,
  RecoveryVerification,
  RecoveryEvent,
  RecoveryListResponse,
  WorkflowType,
  IncidentSeverity,
} from "../../types/recovery";

import {
  isRecoveryTerminal,
} from "../../types/recovery";

import {
  useRecoveryStore,
} from "../../store/recoveryStore";

// Recovery service configuration

export const RECOVERY_SERVICE_CONFIG = {
  defaultPage: 1,
  defaultLimit: 10,
  maximumLimit: 100,

  activePollingIntervalMs: 3000,

  maximumPollingDurationMs: 180000,

  maximumConsecutiveErrors: 3,

  requestTimeoutMs: 15000,
} as const;

// Service types

export interface RecoveryServiceOptions
  extends ApiRequestOptions {}

export interface RecoveryFilters {
  status?: RecoveryStatus;

  workflow?: WorkflowType;

  severity?: IncidentSeverity;

  orderId?: string;

  cartId?: string;

  page?: number;

  limit?: number;
}

export interface RecoveryStatusResponse {
  paymentSuccessOrderMissing?: boolean;

  incidentId: string;

  status: RecoveryStatus;

  progress: number;

  message: string;

  customerActionRequired: boolean;

  updatedAt: string;
}

export interface RecoveryPassportListResponse {
  passports: RecoveryPassport[];

  total: number;

  page: number;

  limit: number;

  hasNextPage: boolean;
}

export interface RecoveryEvidence {
  incident: RecoveryIncident;

  passport: RecoveryPassport | null;

  verification: RecoveryVerification | null;

  timeline: RecoveryTimelineEvent[];

  fetchedAt: string;
}

export interface RecoveryPollingOptions
  extends RecoveryServiceOptions {
  intervalMs?: number;

  maximumDurationMs?: number;

  onUpdate?: (
    incident: RecoveryIncident
  ) => void;

  onError?: (
    error: Error
  ) => void;
}

export interface RecoveryPollingResult {
  completed: boolean;

  reason:
    | "terminal"
    | "timeout"
    | "cancelled"
    | "error";

  incident: RecoveryIncident | null;

  passport: RecoveryPassport | null;

  message: string;
}

export interface RecoveryCustomerSummary {
  totalIncidents: number;

  activeIncidents: number;

  recoveredIncidents: number;

  failedIncidents: number;

  escalatedIncidents: number;

  rolledBackIncidents: number;

  verifiedPassports: number;

  averageRecoveryDurationMs:
    number | null;

  updatedAt: string;
}

// Supported recovery states

const RECOVERY_STATUSES:
  readonly RecoveryStatus[] = [
    "detected",
    "diagnosing",
    "planning",
    "awaiting_approval",
    "healing",
    "verifying",
    "recovered",
    "failed",
    "escalated",
    "rolled_back",
  ];

const WORKFLOW_TYPES:
  readonly WorkflowType[] = [
    "cart",
    "checkout",
    "payment",
    "inventory",
    "order",
    "notification",
    "authentication",
    "shipping",
  ];

const INCIDENT_SEVERITIES:
  readonly IncidentSeverity[] = [
    "low",
    "medium",
    "high",
    "critical",
  ];

// Customer-friendly recovery labels

export const RECOVERY_STATUS_LABELS:
  Record<RecoveryStatus, string> = {
    detected:
      "Issue detected",

    diagnosing:
      "Investigating the issue",

    planning:
      "Preparing a recovery plan",

    awaiting_approval:
      "Awaiting safety approval",

    healing:
      "Restoring your transaction",

    verifying:
      "Verifying the recovery",

    recovered:
      "Successfully recovered",

    failed:
      "Recovery unsuccessful",

    escalated:
      "Specialist assistance required",

    rolled_back:
      "Recovery changes rolled back",
  };

export const WORKFLOW_LABELS:
  Record<WorkflowType, string> = {
    cart:
      "Shopping cart",

    checkout:
      "Checkout",

    payment:
      "Payment processing",

    inventory:
      "Inventory management",

    order:
      "Order processing",

    notification:
      "Notifications",

    authentication:
      "Account authentication",

    shipping:
      "Shipping and delivery",
  };

// Validate recovery references

function validateReference(
  value: string
): string {
  const normalized =
    value.trim();

  if (
    !normalized ||

    !/^[A-Za-z0-9_-]+$/.test(
      normalized
    )
  ) {
    throw new Error(
      "Invalid recovery reference."
    );
  }

  return normalized;
}

// Timestamp validation

function isValidTimestamp(
  value: unknown
): boolean {
  return (
    typeof value === "string" &&

    Number.isFinite(
      Date.parse(value)
    )
  );
}

// Progress validation

function isValidProgress(
  progress: number
): boolean {
  return (
    Number.isFinite(progress) &&

    progress >= 0 &&

    progress <= 100
  );
}

// Normalize pagination

function normalizePage(
  page?: number
): number {
  return (
    page !== undefined &&

    Number.isSafeInteger(page) &&

    page >= 1
  )
    ? page
    : RECOVERY_SERVICE_CONFIG.defaultPage;
}

function normalizeLimit(
  limit?: number
): number {
  if (
    limit === undefined ||

    !Number.isSafeInteger(limit) ||

    limit < 1
  ) {
    return RECOVERY_SERVICE_CONFIG
      .defaultLimit;
  }

  return Math.min(
    limit,

    RECOVERY_SERVICE_CONFIG
      .maximumLimit
  );
}

// Validate recovery timeline

export function validateRecoveryTimeline(
  timeline: RecoveryTimelineEvent[]
): boolean {
  if (!Array.isArray(timeline)) {
    return false;
  }

  const ids =
    new Set<string>();

  for (const event of timeline) {
    if (
      !event ||

      typeof event.id !== "string" ||

      !event.id.trim() ||

      ids.has(event.id) ||

      !RECOVERY_STATUSES.includes(
        event.status
      ) ||

      typeof event.title !== "string" ||

      typeof event.description !==
        "string" ||

      !isValidTimestamp(
        event.timestamp
      )
    ) {
      return false;
    }

    ids.add(event.id);
  }

  return true;
}

// Validate recovery incidents

export function validateRecoveryIncident(
  incident: RecoveryIncident
): boolean {
  if (
    !incident ||

    typeof incident.id !== "string" ||

    !incident.id.trim() ||

    typeof incident.incidentNumber !==
      "string" ||

    !incident.incidentNumber.trim() ||

    !RECOVERY_STATUSES.includes(
      incident.status
    ) ||

    !WORKFLOW_TYPES.includes(
      incident.workflow
    ) ||

    !INCIDENT_SEVERITIES.includes(
      incident.severity
    ) ||

    !isValidProgress(
      incident.progress
    ) ||

    typeof incident.customerMessage !==
      "string" ||

    typeof incident.customerActionRequired !==
      "boolean" ||

    !isValidTimestamp(
      incident.detectedAt
    ) ||

    !isValidTimestamp(
      incident.updatedAt
    ) ||

    !validateRecoveryTimeline(
      incident.timeline
    )
  ) {
    return false;
  }

  if (
    Date.parse(incident.updatedAt) <
    Date.parse(incident.detectedAt)
  ) {
    return false;
  }

  if (
    incident.resolvedAt !== null
  ) {
    if (
      !isValidTimestamp(
        incident.resolvedAt
      ) ||

      Date.parse(incident.resolvedAt) <
        Date.parse(incident.detectedAt) ||

      Date.parse(incident.resolvedAt) >
        Date.parse(incident.updatedAt)
    ) {
      return false;
    }
  }

  if (
    incident.status === "recovered" &&

    (
      incident.progress !== 100 ||

      incident.resolvedAt === null
    )
  ) {
    return false;
  }

  return true;
}

// Validate verification evidence

export function validateRecoveryVerification(
  verification: RecoveryVerification
): boolean {
  if (
    !verification ||

    typeof verification.passed !==
      "boolean" ||

    !Array.isArray(
      verification.checks
    ) ||

    verification.checks.length === 0 ||

    !isValidTimestamp(
      verification.verifiedAt
    )
  ) {
    return false;
  }

  const validChecks =
    verification.checks.every(
      (check) =>
        check &&

        typeof check.name === "string" &&

        check.name.trim().length > 0 &&

        typeof check.passed ===
          "boolean" &&

        typeof check.message ===
          "string"
    );

  if (!validChecks) {
    return false;
  }

  return (
    verification.passed ===

    verification.checks.every(
      (check) => check.passed
    )
  );
}

// Validate Recovery Passports

export function validateRecoveryPassport(
  passport: RecoveryPassport
): boolean {
  if (
    !passport ||

    typeof passport.id !== "string" ||

    !passport.id.trim() ||

    typeof passport.incidentId !==
      "string" ||

    !passport.incidentId.trim() ||

    typeof passport.passportNumber !==
      "string" ||

    !passport.passportNumber.trim() ||

    !RECOVERY_STATUSES.includes(
      passport.status
    ) ||

    !WORKFLOW_TYPES.includes(
      passport.workflow
    ) ||

    !Array.isArray(
      passport.actions
    ) ||

    !isValidTimestamp(
      passport.issuedAt
    )
  ) {
    return false;
  }

  if (
    passport.recoveryDurationMs !== null &&

    (
      !Number.isFinite(
        passport.recoveryDurationMs
      ) ||

      passport.recoveryDurationMs < 0
    )
  ) {
    return false;
  }

  const validActions =
    passport.actions.every(
      (action) =>
        action &&

        typeof action.id === "string" &&

        action.id.trim().length > 0 &&

        typeof action.name === "string" &&

        [
          "pending",
          "running",
          "completed",
          "failed",
          "skipped",
          "rolled_back",
        ].includes(action.status) &&

        (
          action.startedAt === null ||

          isValidTimestamp(
            action.startedAt
          )
        ) &&

        (
          action.completedAt === null ||

          isValidTimestamp(
            action.completedAt
          )
        )
    );

  if (!validActions) {
    return false;
  }

  if (
    new Set(
      passport.actions.map(
        (action) => action.id
      )
    ).size !== passport.actions.length
  ) {
    return false;
  }

  if (
    passport.verification !== null &&

    !validateRecoveryVerification(
      passport.verification
    )
  ) {
    return false;
  }

  if (
    passport.status === "recovered" &&

    passport.verification?.passed !== true
  ) {
    return false;
  }

  return true;
}

// Synchronize incident with local store

function synchronizeIncident(
  incident: RecoveryIncident
): RecoveryIncident {
  if (
    !validateRecoveryIncident(
      incident
    )
  ) {
    throw new Error(
      "Invalid recovery incident received."
    );
  }

  const result =
    useRecoveryStore
      .getState()
      .upsertIncident(
        incident
      );

  if (!result.success) {
    throw new Error(
      result.message
    );
  }

  return (
    useRecoveryStore
      .getState()
      .getIncidentById(
        incident.id
      ) ?? incident
  );
}

// Synchronize Recovery Passport

function synchronizePassport(
  passport: RecoveryPassport,

  incident: RecoveryIncident
): RecoveryPassport {
  if (
    !validateRecoveryPassport(
      passport
    )
  ) {
    throw new Error(
      "Invalid Recovery Passport received."
    );
  }

  if (
    passport.incidentId !==
      incident.id ||

    passport.workflow !==
      incident.workflow
  ) {
    throw new Error(
      "Recovery Passport identity mismatch."
    );
  }

  if (
    passport.status === "recovered" &&

    incident.status !== "recovered"
  ) {
    throw new Error(
      "Recovery outcome has not been confirmed."
    );
  }

  const result =
    useRecoveryStore
      .getState()
      .upsertPassport(
        passport
      );

  if (!result.success) {
    throw new Error(
      result.message
    );
  }

  return passport;
}

// Normalize recovery filters

export function normalizeRecoveryFilters(
  filters: RecoveryFilters = {}
): RecoveryFilters {
  if (
    filters.status &&

    !RECOVERY_STATUSES.includes(
      filters.status
    )
  ) {
    throw new Error(
      "Unsupported recovery status."
    );
  }

  if (
    filters.workflow &&

    !WORKFLOW_TYPES.includes(
      filters.workflow
    )
  ) {
    throw new Error(
      "Unsupported recovery workflow."
    );
  }

  if (
    filters.severity &&

    !INCIDENT_SEVERITIES.includes(
      filters.severity
    )
  ) {
    throw new Error(
      "Unsupported incident severity."
    );
  }

  return {
    ...filters,

    orderId:
      filters.orderId
        ? validateReference(
            filters.orderId
          )
        : undefined,

    cartId:
      filters.cartId
        ? validateReference(
            filters.cartId
          )
        : undefined,

    page:
      normalizePage(
        filters.page
      ),

    limit:
      normalizeLimit(
        filters.limit
      ),
  };
}

// Retrieve recovery incidents

export async function getRecoveryIncidents(
  filters: RecoveryFilters = {},

  options: RecoveryServiceOptions = {}
): Promise<RecoveryListResponse> {
  const normalized =
    normalizeRecoveryFilters(
      filters
    );

  const response =
    await apiGet<RecoveryListResponse>(
      RECOVERY_ENDPOINTS.INCIDENTS,

      {
        ...normalized,
      },

      options
    );

  if (
    !response ||

    !Array.isArray(
      response.incidents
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
      "Invalid recovery incident list."
    );
  }

  const ids =
    new Set<string>();

  for (
    const incident of response.incidents
  ) {
    if (
      !validateRecoveryIncident(
        incident
      ) ||

      ids.has(incident.id)
    ) {
      throw new Error(
        "Invalid or duplicate recovery incident."
      );
    }

    ids.add(incident.id);
  }

  return {
    ...response,

    incidents:
      response.incidents.map(
        synchronizeIncident
      ),
  };
}

// Retrieve active recovery incidents

export async function getActiveRecoveryIncidents(
  options: RecoveryServiceOptions = {}
): Promise<RecoveryIncident[]> {
  const incidents =
    await apiGet<RecoveryIncident[]>(
      RECOVERY_ENDPOINTS.ACTIVE,

      undefined,

      {
        ...options,

        headers: {
          ...options.headers,

        },
      }
    );

  if (
    !Array.isArray(incidents) ||

    incidents.some(
      (incident) =>
        !validateRecoveryIncident(
          incident
        ) ||

        isRecoveryTerminal(
          incident.status
        )
    )
  ) {
    throw new Error(
      "Invalid active recovery records."
    );
  }

  return incidents.map(
    synchronizeIncident
  );
}

// Retrieve a specific incident

export async function getRecoveryIncident(
  incidentId: string,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryIncident> {
  const reference =
    validateReference(
      incidentId
    );

  const incident =
    await apiGet<RecoveryIncident>(
      RECOVERY_ENDPOINTS.DETAILS(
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
    !incident ||

    incident.id !== reference
  ) {
    throw new Error(
      "Recovery incident identity mismatch."
    );
  }

  const synchronized = synchronizeIncident(incident);

  return {
    ...synchronized,
    paymentSuccessOrderMissing:
      "paymentSuccessOrderMissing" in incident &&
      incident.paymentSuccessOrderMissing === true,
  } as RecoveryIncident;
}

// Retrieve lightweight recovery status

export async function getRecoveryStatus(
  incidentId: string,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryStatusResponse> {
  const reference =
    validateReference(
      incidentId
    );

  const response =
    await apiGet<RecoveryStatusResponse>(
      RECOVERY_ENDPOINTS.STATUS(
        reference
      ),

      undefined,

      {
        ...options,

        retry: false,

        headers: {
          ...options.headers,

        },
      }
    );

  if (
    !response ||

    response.incidentId !==
      reference ||

    !RECOVERY_STATUSES.includes(
      response.status
    ) ||

    !isValidProgress(
      response.progress
    ) ||

    typeof response.message !==
      "string" ||

    typeof response.customerActionRequired !==
      "boolean" ||

    !isValidTimestamp(
      response.updatedAt
    )
  ) {
    throw new Error(
      "Invalid recovery status response."
    );
  }

  return response;
}

// Retrieve recovery timeline

export async function getRecoveryTimeline(
  incidentId: string,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryTimelineEvent[]> {
  const reference =
    validateReference(
      incidentId
    );

  const timeline =
    await apiGet<RecoveryTimelineEvent[]>(
      RECOVERY_ENDPOINTS.TIMELINE(
        reference
      ),

      undefined,

      options
    );

  if (
    !validateRecoveryTimeline(
      timeline
    )
  ) {
    throw new Error(
      "Invalid recovery timeline."
    );
  }

  return [...timeline].sort(
    (first, second) =>
      Date.parse(first.timestamp) -

      Date.parse(second.timestamp)
  );
}

// Retrieve recovery event stream records

export async function getRecoveryEvents(
  incidentId: string,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryEvent[]> {
  const reference =
    validateReference(
      incidentId
    );

  const events =
    await apiGet<RecoveryEvent[]>(
      RECOVERY_ENDPOINTS.EVENTS(
        reference
      ),

      undefined,

      options
    );

  if (
    !Array.isArray(events)
  ) {
    throw new Error(
      "Invalid recovery event response."
    );
  }

  const ids =
    new Set<string>();

  for (const event of events) {
    if (
      !event ||

      event.incidentId !== reference ||

      typeof event.id !== "string" ||

      !event.id.trim() ||

      ids.has(event.id) ||

      !RECOVERY_STATUSES.includes(
        event.status
      ) ||

      !isValidProgress(
        event.progress
      ) ||

      typeof event.message !==
        "string" ||

      !isValidTimestamp(
        event.timestamp
      )
    ) {
      throw new Error(
        "Invalid recovery event."
      );
    }

    ids.add(event.id);
  }

  return [...events].sort(
    (first, second) =>
      Date.parse(first.timestamp) -

      Date.parse(second.timestamp)
  );
}

// Retrieve verification evidence

export async function getRecoveryVerification(
  incidentId: string,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryVerification | null> {
  const reference =
    validateReference(
      incidentId
    );

  const verification =
    await apiGet<
      RecoveryVerification | null
    >(
      RECOVERY_ENDPOINTS.VERIFICATION(
        reference
      ),

      undefined,

      options
    );

  if (verification === null) {
    return null;
  }

  if (
    !validateRecoveryVerification(
      verification
    )
  ) {
    throw new Error(
      "Invalid recovery verification evidence."
    );
  }

  return verification;
}

// Retrieve Recovery Passport by incident

export async function getRecoveryPassport(
  incidentId: string,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryPassport | null> {

    const reference = validateReference(incidentId);

    const incident = await getRecoveryIncident(
      reference,
      options
    );

    if (incident.status !== "recovered") {
      return null;
    }

    const live = await getLivePassportByRecovery(
      reference,
      {
        signal: options.signal,
        timeout: options.timeout,
      }
    );

    const passport = adaptVerifiedPassport(
      live,
      incident
    );

    if (!validateRecoveryPassport(passport)) {
      throw new Error(
        "Invalid compatible Recovery Passport."
      );
    }

    return synchronizePassport(
      passport,
      incident
    );
  
}

// Retrieve Recovery Passport by ID

export async function getPassportById(
  passportId: string,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryPassport> {

    const reference = validateReference(passportId);

    const live = await getLivePassport(
      reference,
      {
        signal: options.signal,
        timeout: options.timeout,
      }
    );

    const incident = await getRecoveryIncident(
      live.recoveryId,
      options
    );

    const passport = adaptVerifiedPassport(
      live,
      incident
    );

    if (!validateRecoveryPassport(passport)) {
      throw new Error(
        "Invalid compatible Recovery Passport."
      );
    }

    return synchronizePassport(
      passport,
      incident
    );
  
}

// Retrieve customer Recovery Passports

export async function getRecoveryPassports(
  page = 1,

  limit = 10,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryPassportListResponse> {

  const response = await listLivePassports(
    normalizePage(page),
    normalizeLimit(limit),
    {
      signal: options.signal,
      timeout: options.timeout,
    }
  );

  const ids = new Set<string>();

  for (const summary of response.passports) {

    if (ids.has(summary.id)) {
      throw new Error(
        "Duplicate Recovery Passport detected."
      );
    }

    ids.add(summary.id);
  }

  const passports: RecoveryPassport[] = [];

  for (const summary of response.passports) {

    const live = await getLivePassport(
      summary.id,
      {
        signal: options.signal,
        timeout: options.timeout,
      }
    );

    if (
      live.recoveryId !== summary.recoveryId ||
      live.orderId !== summary.orderId ||
      live.integrity.contentHash !==
        summary.integrity.contentHash
    ) {
      throw new Error(
        "Recovery Passport list integrity mismatch."
      );
    }

    const incident = await getRecoveryIncident(
      live.recoveryId,
      options
    );

    const passport = adaptVerifiedPassport(
      live,
      incident
    );

    if (!validateRecoveryPassport(passport)) {
      throw new Error(
        "Invalid compatible Recovery Passport."
      );
    }

    passports.push(
      synchronizePassport(passport, incident)
    );
  }

  return {
    ...response,
    passports,
  };

}

// Retrieve complete recovery evidence

export async function getRecoveryEvidence(
  incidentId: string,

  options: RecoveryServiceOptions = {}
): Promise<RecoveryEvidence> {
  const reference =
    validateReference(
      incidentId
    );

  const incident = await getRecoveryIncident(
    reference,
    options
  );

  const timeline = [...incident.timeline].sort(
    (a, b) =>
      Date.parse(a.timestamp) - Date.parse(b.timestamp)
  );

  let passport: RecoveryPassport | null = null;
  let verification: RecoveryVerification | null = null;

  if (incident.status === "recovered") {
    const [live, verified] = await Promise.all([
      getLivePassportByRecovery(reference, {
        signal: options.signal,
        timeout: options.timeout,
      }),
      getRecoveryVerification(reference, options),
    ]);

    passport = synchronizePassport(
      adaptVerifiedPassport(live, incident),
      incident
    );

    verification = verified;
  } else if (isRecoveryTerminal(incident.status)) {
    verification = await getRecoveryVerification(
      reference,
      options
    );
  }

  if (
    passport &&

    passport.status === "recovered" &&

    (
      incident.status !== "recovered" ||

      verification?.passed !== true
    )
  ) {
    throw new Error(
      "Recovery evidence is inconsistent. Refresh the incident before displaying a verified outcome."
    );
  }

  return {
    incident,

    passport,

    verification,

    timeline,

    fetchedAt:
      new Date().toISOString(),
  };
}

// Determine whether a passport contains
// a consistent successful recovery record.
//
// This validates the returned evidence
// structure, not a cryptographic signature.

export function isVerifiedRecoveryPassport(
  passport: RecoveryPassport
): boolean {
  return (
    validateRecoveryPassport(
      passport
    ) &&

    passport.status === "recovered" &&

    passport.verification?.passed === true &&

    passport.paymentVerified !== false &&

    passport.duplicateChargePrevented !== false &&

    passport.orderIntegrityVerified !== false
  );
}

// Retrieve customer recovery statistics

export async function getRecoveryCustomerSummary(
  options: RecoveryServiceOptions = {}
): Promise<RecoveryCustomerSummary> {
  const summary =
    await apiGet<
      RecoveryCustomerSummary
    >(
      RECOVERY_ENDPOINTS.CUSTOMER_SUMMARY,

      undefined,

      options
    );

  if (!summary) {
    throw new Error(
      "Recovery summary is unavailable."
    );
  }

  const counts = [
    summary.totalIncidents,

    summary.activeIncidents,

    summary.recoveredIncidents,

    summary.failedIncidents,

    summary.escalatedIncidents,

    summary.rolledBackIncidents,

    summary.verifiedPassports,
  ];

  if (
    counts.some(
      (count) =>
        !Number.isSafeInteger(count) ||

        count < 0
    ) ||

    !isValidTimestamp(
      summary.updatedAt
    )
  ) {
    throw new Error(
      "Invalid recovery summary."
    );
  }

  if (
    summary.averageRecoveryDurationMs !==
      null &&

    (
      !Number.isFinite(
        summary.averageRecoveryDurationMs
      ) ||

      summary.averageRecoveryDurationMs < 0
    )
  ) {
    throw new Error(
      "Invalid recovery duration."
    );
  }

  return summary;
}

// Abort-aware polling delay

function waitForNextPoll(
  durationMs: number,

  signal?: AbortSignal
): Promise<boolean> {
  return new Promise(
    (resolve) => {
      if (signal?.aborted) {
        resolve(false);

        return;
      }

      const handleAbort = () => {
        clearTimeout(timer);

        signal?.removeEventListener(
          "abort",

          handleAbort
        );

        resolve(false);
      };

      const timer =
        setTimeout(
          () => {
            signal?.removeEventListener(
              "abort",

              handleAbort
            );

            resolve(true);
          },

          durationMs
        );

      signal?.addEventListener(
        "abort",

        handleAbort,

        { once: true }
      );
    }
  );
}

// Track active polling sessions.
//
// Prevent duplicate polling loops
// for the same recovery incident.

const activePollingSessions =
  new Map<string, AbortController>();

// Stop a recovery polling session

export function stopRecoveryPolling(
  incidentId: string
): void {
  activePollingSessions
    .get(incidentId)
    ?.abort();
}

// Stop all recovery polling sessions

export function stopAllRecoveryPolling():
  void {
  for (
    const controller of
    activePollingSessions.values()
  ) {
    controller.abort();
  }
}

// Monitor recovery until a terminal
// state is reported by the backend.
//
// Polling never executes healing actions.

export async function pollRecoveryUntilResolved(
  incidentId: string,

  options: RecoveryPollingOptions = {}
): Promise<RecoveryPollingResult> {
  const reference =
    validateReference(
      incidentId
    );

  if (
    activePollingSessions.has(
      reference
    )
  ) {
    return {
      completed: false,

      reason: "error",

      incident: null,

      passport: null,

      message:
        "Recovery monitoring is already active.",
    };
  }

  const controller =
    new AbortController();

  const externalSignal =
    options.signal;

  const abortFromExternal = () => {
    controller.abort();
  };

  if (
    externalSignal?.aborted
  ) {
    controller.abort();
  }

  externalSignal?.addEventListener(
    "abort",

    abortFromExternal,

    { once: true }
  );

  activePollingSessions.set(
    reference,

    controller
  );

  const requestedInterval =
    options.intervalMs ??
    RECOVERY_SERVICE_CONFIG
      .activePollingIntervalMs;

  const intervalMs =
    Number.isFinite(
      requestedInterval
    )
      ? Math.min(
          30000,

          Math.max(
            1000,

            requestedInterval
          )
        )
      : RECOVERY_SERVICE_CONFIG
          .activePollingIntervalMs;

  const requestedDuration =
    options.maximumDurationMs ??
    RECOVERY_SERVICE_CONFIG
      .maximumPollingDurationMs;

  const maximumDurationMs =
    Number.isFinite(
      requestedDuration
    )
      ? Math.min(
          600000,

          Math.max(
            1000,

            requestedDuration
          )
        )
      : RECOVERY_SERVICE_CONFIG
          .maximumPollingDurationMs;

  const startedAt =
    Date.now();

  let latestIncident:
    RecoveryIncident | null = null;

  let consecutiveErrors = 0;

  const deadlineTimer =
    setTimeout(
      () => controller.abort(),

      maximumDurationMs
    );

  try {
    while (
      !controller.signal.aborted &&

      Date.now() - startedAt <
        maximumDurationMs
    ) {
      try {
        const remainingMs =
          maximumDurationMs -
          (Date.now() - startedAt);

        if (remainingMs <= 0) {
          break;
        }

        latestIncident =
          await getRecoveryIncident(
            reference,

            {
              ...options,

              signal:
                controller.signal,

              retry: false,

              timeout:
                Math.min(
                  remainingMs,

                  RECOVERY_SERVICE_CONFIG
                    .requestTimeoutMs
                ),
            }
          );

        consecutiveErrors = 0;

        options.onUpdate?.(
          latestIncident
        );

        if (
          isRecoveryTerminal(
            latestIncident.status
          )
        ) {
          let passport:
            RecoveryPassport | null =
              null;

          try {
            passport =
              await getRecoveryPassport(
                reference,

                {
                  ...options,

                  signal:
                    controller.signal,

                  retry: false,
                }
              );
          } catch (error) {
            options.onError?.(
              error instanceof Error
                ? error
                : new Error(
                    "Recovery Passport is not available yet."
                  )
            );
          }

          return {
            completed: true,

            reason: "terminal",

            incident:
              latestIncident,

            passport,

            message:
              latestIncident
                .customerMessage,
          };
        }
      } catch (error) {
        if (
          controller.signal.aborted
        ) {
          break;
        }

        consecutiveErrors += 1;

        const normalizedError =
          error instanceof Error
            ? error
            : new Error(
                "Recovery status could not be refreshed."
              );

        options.onError?.(
          normalizedError
        );

        if (
          consecutiveErrors >=
          RECOVERY_SERVICE_CONFIG
            .maximumConsecutiveErrors
        ) {
          return {
            completed: false,

            reason: "error",

            incident:
              latestIncident,

            passport: null,

            message:
              "Recovery monitoring was interrupted. The backend recovery outcome remains unconfirmed.",
          };
        }
      }

      const remainingMs =
        maximumDurationMs -
        (Date.now() - startedAt);

      if (remainingMs <= 0) {
        break;
      }

      const shouldContinue =
        await waitForNextPoll(
          Math.min(
            intervalMs *
              Math.max(
                1,

                consecutiveErrors
              ),

            remainingMs
          ),

          controller.signal
        );

      if (!shouldContinue) {
        break;
      }
    }

    const timedOut =
      Date.now() - startedAt >=
        maximumDurationMs;

    return {
      completed: false,

      reason:
        timedOut
          ? "timeout"
          : "cancelled",

      incident:
        latestIncident,

      passport: null,

      message:
        timedOut
          ? "Monitoring timed out. Recovery may still be running on the server."
          : "Recovery monitoring stopped. The backend operation was not cancelled.",
    };
  } finally {
    clearTimeout(
      deadlineTimer
    );

    externalSignal?.removeEventListener(
      "abort",

      abortFromExternal
    );

    activePollingSessions.delete(
      reference
    );
  }
}

// Customer-friendly helper functions

export function getRecoveryStatusLabel(
  status: RecoveryStatus
): string {
  return (
    RECOVERY_STATUS_LABELS[status] ??
    "Unknown recovery status"
  );
}

export function getWorkflowLabel(
  workflow: WorkflowType
): string {
  return (
    WORKFLOW_LABELS[workflow] ??
    "Unknown workflow"
  );
}

export function isRecoverySuccessful(
  incident: RecoveryIncident,

  passport: RecoveryPassport | null
): boolean {
  return (
    validateRecoveryIncident(
      incident
    ) &&

    incident.status === "recovered" &&

    passport !== null &&

    passport.incidentId === incident.id &&

    passport.workflow === incident.workflow &&

    isVerifiedRecoveryPassport(
      passport
    )
  );
}

// Public recovery service interface

export const recoveryService = {
  validateRecoveryTimeline,

  validateRecoveryIncident,

  validateRecoveryVerification,

  validateRecoveryPassport,

  normalizeRecoveryFilters,

  getRecoveryIncidents,

  getActiveRecoveryIncidents,

  getRecoveryIncident,

  getRecoveryStatus,

  getRecoveryTimeline,

  getRecoveryEvents,

  getRecoveryVerification,

  getRecoveryPassport,

  getPassportById,

  getRecoveryPassports,

  getRecoveryEvidence,

  getRecoveryCustomerSummary,

  isVerifiedRecoveryPassport,

  pollRecoveryUntilResolved,

  stopRecoveryPolling,

  stopAllRecoveryPolling,

  getRecoveryStatusLabel,

  getWorkflowLabel,

  isRecoverySuccessful,
};

export default recoveryService;