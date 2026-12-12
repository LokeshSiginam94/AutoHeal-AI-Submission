import { create } from "zustand";

import type {
  RecoveryIncident,
  RecoveryPassport,
  RecoveryEvent,
  RecoveryStatus,
  WorkflowType,
  IncidentSeverity,
} from "../types/recovery";

import {
  isRecoveryTerminal,
} from "../types/recovery";

export interface RecoveryActionResult {
  success: boolean;
  message: string;
}

export interface RecoveryStoreState {
  activeIncidents: RecoveryIncident[];

  completedIncidents: RecoveryIncident[];

  passports: RecoveryPassport[];

  events: RecoveryEvent[];

  selectedIncidentId: string | null;

  isLoading: boolean;

  isConnected: boolean;

  error: string | null;

  lastUpdatedAt: string | null;

  // Incident management

  upsertIncident: (
    incident: RecoveryIncident
  ) => RecoveryActionResult;

  replaceIncidents: (
    incidents: RecoveryIncident[]
  ) => RecoveryActionResult;

  getIncidentById: (
    incidentId: string
  ) => RecoveryIncident | undefined;

  getIncidentByNumber: (
    incidentNumber: string
  ) => RecoveryIncident | undefined;

  getIncidentByOrderId: (
    orderId: string
  ) => RecoveryIncident | undefined;

  getIncidentByCartId: (
    cartId: string
  ) => RecoveryIncident | undefined;

  getAllIncidents: () => RecoveryIncident[];

  getIncidentsByStatus: (
    status: RecoveryStatus
  ) => RecoveryIncident[];

  getIncidentsByWorkflow: (
    workflow: WorkflowType
  ) => RecoveryIncident[];

  getIncidentsBySeverity: (
    severity: IncidentSeverity
  ) => RecoveryIncident[];

  getActiveIncidentCount: () => number;

  getRecoveredIncidentCount: () => number;

  getCustomerActionRequired: () =>
    RecoveryIncident[];

  // Selected incident

  selectIncident: (
    incidentId: string | null
  ) => void;

  getSelectedIncident: () =>
    RecoveryIncident | undefined;

  // Live recovery events

  applyRecoveryEvent: (
    event: RecoveryEvent
  ) => RecoveryActionResult;

  getIncidentEvents: (
    incidentId: string
  ) => RecoveryEvent[];

  // Recovery Passport management

  upsertPassport: (
    passport: RecoveryPassport
  ) => RecoveryActionResult;

  getPassportById: (
    passportId: string
  ) => RecoveryPassport | undefined;

  getPassportByIncidentId: (
    incidentId: string
  ) => RecoveryPassport | undefined;

  getVerifiedPassports: () =>
    RecoveryPassport[];

  getPassportCount: () => number;

  // Recovery analytics

  getRecoverySuccessRate: () => number;

  getAverageRecoveryDuration: () =>
    number | null;

  getDuplicateChargePreventionCount: () =>
    number;

  getVerifiedOrderCount: () => number;

  // Application state

  setLoading: (
    value: boolean
  ) => void;

  setConnected: (
    value: boolean
  ) => void;

  setError: (
    message: string | null
  ) => void;

  clearError: () => void;

  clearRecoveryData: () => void;
}

const MAX_RECOVERY_EVENTS = 500;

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

function now(): string {
  return new Date().toISOString();
}

function success(
  message: string
): RecoveryActionResult {
  return {
    success: true,
    message,
  };
}

function failure(
  message: string
): RecoveryActionResult {
  return {
    success: false,
    message,
  };
}

// Validate recovery progress

function isValidProgress(
  progress: number
): boolean {
  return (
    Number.isFinite(progress) &&
    progress >= 0 &&
    progress <= 100
  );
}

// Validate incident records

function isValidIncident(
  incident: RecoveryIncident
): boolean {
  return (
    typeof incident.id === "string" &&
    incident.id.trim().length > 0 &&

    typeof incident.incidentNumber ===
      "string" &&
    incident.incidentNumber.trim().length > 0 &&

    RECOVERY_STATUSES.includes(
      incident.status
    ) &&

    WORKFLOW_TYPES.includes(
      incident.workflow
    ) &&

    INCIDENT_SEVERITIES.includes(
      incident.severity
    ) &&

    isValidProgress(
      incident.progress
    ) &&

    Number.isFinite(
      Date.parse(incident.detectedAt)
    ) &&

    Number.isFinite(
      Date.parse(incident.updatedAt)
    ) &&

    Array.isArray(
      incident.timeline
    ) &&

    (
      incident.status !== "recovered" ||
      incident.progress === 100
    )
  );
}

// Validate recovery events

function isValidRecoveryEvent(
  event: RecoveryEvent
): boolean {
  return (
    typeof event.id === "string" &&
    event.id.trim().length > 0 &&

    typeof event.incidentId === "string" &&
    event.incidentId.trim().length > 0 &&

    RECOVERY_STATUSES.includes(
      event.status
    ) &&

    isValidProgress(
      event.progress
    ) &&

    typeof event.message === "string" &&

    Number.isFinite(
      Date.parse(event.timestamp)
    ) &&

    (
      event.status !== "recovered" ||
      event.progress === 100
    )
  );
}

// Validate Recovery Passport records

function isValidPassport(
  passport: RecoveryPassport
): boolean {
  if (
    typeof passport.id !== "string" ||
    !passport.id.trim() ||

    typeof passport.incidentId !== "string" ||
    !passport.incidentId.trim() ||

    typeof passport.passportNumber !==
      "string" ||
    !passport.passportNumber.trim() ||

    !WORKFLOW_TYPES.includes(
      passport.workflow
    ) ||

    !RECOVERY_STATUSES.includes(
      passport.status
    ) ||

    !Array.isArray(
      passport.actions
    ) ||

    !Number.isFinite(
      Date.parse(passport.issuedAt)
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

  if (
    passport.verification !== null
  ) {
    if (
      !Array.isArray(
        passport.verification.checks
      ) ||

      !Number.isFinite(
        Date.parse(
          passport.verification.verifiedAt
        )
      )
    ) {
      return false;
    }

    if (
      passport.verification.passed &&
      (
        passport.verification.checks.length === 0 ||
        passport.verification.checks.some(
          (check) => !check.passed
        )
      )
    ) {
      return false;
    }
  }

  if (
    passport.status === "recovered" &&
    passport.verification?.passed !== true
  ) {
    return false;
  }

  return true;
}

// Sort incidents by latest update

function sortIncidents(
  incidents: readonly RecoveryIncident[]
): RecoveryIncident[] {
  return [...incidents].sort(
    (first, second) =>
      Date.parse(second.updatedAt) -
      Date.parse(first.updatedAt)
  );
}

// Sort Recovery Passports

function sortPassports(
  passports: readonly RecoveryPassport[]
): RecoveryPassport[] {
  return [...passports].sort(
    (first, second) =>
      Date.parse(second.issuedAt) -
      Date.parse(first.issuedAt)
  );
}

// Separate active and terminal incidents

function partitionIncidents(
  incidents: readonly RecoveryIncident[]
): {
  activeIncidents: RecoveryIncident[];
  completedIncidents: RecoveryIncident[];
} {
  return {
    activeIncidents:
      sortIncidents(
        incidents.filter(
          (incident) =>
            !isRecoveryTerminal(
              incident.status
            )
        )
      ),

    completedIncidents:
      sortIncidents(
        incidents.filter(
          (incident) =>
            isRecoveryTerminal(
              incident.status
            )
        )
      ),
  };
}

// Merge incident records without duplicates

function mergeIncident(
  incidents: readonly RecoveryIncident[],
  incoming: RecoveryIncident
): RecoveryIncident[] {
  return sortIncidents([
    ...incidents.filter(
      (incident) =>
        incident.id !== incoming.id
    ),

    incoming,
  ]);
}

// Human-readable recovery stage titles

const RECOVERY_STAGE_TITLES:
  Record<RecoveryStatus, string> = {
    detected:
      "Workflow interruption detected",

    diagnosing:
      "Analyzing root cause",

    planning:
      "Preparing recovery plan",

    awaiting_approval:
      "Awaiting recovery approval",

    healing:
      "Executing recovery actions",

    verifying:
      "Verifying workflow integrity",

    recovered:
      "Recovery completed",

    failed:
      "Recovery unsuccessful",

    escalated:
      "Incident escalated",

    rolled_back:
      "Recovery changes rolled back",
  };

// Customer-side event transition guard.
//
// The backend remains authoritative.

const ALLOWED_TRANSITIONS:
  Record<
    RecoveryStatus,
    readonly RecoveryStatus[]
  > = {
    detected: [
      "detected",
      "diagnosing",
      "failed",
      "escalated",
    ],

    diagnosing: [
      "diagnosing",
      "planning",
      "failed",
      "escalated",
    ],

    planning: [
      "planning",
      "awaiting_approval",
      "healing",
      "failed",
      "escalated",
    ],

    awaiting_approval: [
      "awaiting_approval",
      "healing",
      "failed",
      "escalated",
    ],

    healing: [
      "healing",
      "verifying",
      "failed",
      "escalated",
      "rolled_back",
    ],

    verifying: [
      "verifying",
      "recovered",
      "healing",
      "failed",
      "escalated",
      "rolled_back",
    ],

    recovered: [
      "recovered",
    ],

    failed: [
      "failed",
    ],

    escalated: [
      "escalated",
    ],

    rolled_back: [
      "rolled_back",
    ],
  };

export const useRecoveryStore =
  create<RecoveryStoreState>()(
    (set, get) => ({
      activeIncidents: [],

      completedIncidents: [],

      passports: [],

      events: [],

      selectedIncidentId: null,

      isLoading: false,

      isConnected: false,

      error: null,

      lastUpdatedAt: null,

      // Insert or update an incident

      upsertIncident: (incident) => {
        if (
          !isValidIncident(incident)
        ) {
          return failure(
            "Invalid recovery incident."
          );
        }

        const allIncidents =
          get().getAllIncidents();

        const existing =
          allIncidents.find(
            (record) =>
              record.id === incident.id
          );

        const duplicateNumber =
          allIncidents.some(
            (record) =>
              record.incidentNumber ===
                incident.incidentNumber &&
              record.id !== incident.id
          );

        if (duplicateNumber) {
          return failure(
            "Duplicate recovery incident number detected."
          );
        }

        if (
          existing &&
          Date.parse(existing.updatedAt) >
            Date.parse(incident.updatedAt)
        ) {
          return success(
            "Older recovery update ignored."
          );
        }

        if (
          existing &&
          isRecoveryTerminal(
            existing.status
          ) &&
          existing.status !==
            incident.status
        ) {
          return failure(
            "A terminal incident cannot be reopened through an incremental update."
          );
        }

        const updatedIncidents =
          mergeIncident(
            allIncidents,
            incident
          );

        set({
          ...partitionIncidents(
            updatedIncidents
          ),

          error: null,

          lastUpdatedAt: now(),
        });

        return success(
          "Recovery incident synchronized."
        );
      },

      // Replace incidents from a complete
      // authoritative server snapshot

      replaceIncidents: (incidents) => {
        const ids =
          new Set<string>();

        const numbers =
          new Set<string>();

        for (const incident of incidents) {
          if (
            !isValidIncident(incident)
          ) {
            return failure(
              "Invalid recovery incident in server response."
            );
          }

          if (
            ids.has(incident.id) ||
            numbers.has(
              incident.incidentNumber
            )
          ) {
            return failure(
              "Duplicate recovery incidents detected."
            );
          }

          ids.add(incident.id);

          numbers.add(
            incident.incidentNumber
          );
        }

        set((state) => ({
          ...partitionIncidents(
            incidents
          ),

          selectedIncidentId:
            state.selectedIncidentId &&
            ids.has(
              state.selectedIncidentId
            )
              ? state.selectedIncidentId
              : null,

          events:
            state.events.filter(
              (event) =>
                ids.has(
                  event.incidentId
                )
            ),

          passports:
            state.passports.filter(
              (passport) =>
                ids.has(
                  passport.incidentId
                )
            ),

          error: null,

          lastUpdatedAt: now(),
        }));

        return success(
          "Recovery incidents synchronized."
        );
      },

      // Incident queries

      getAllIncidents: () =>
        sortIncidents([
          ...get().activeIncidents,
          ...get().completedIncidents,
        ]),

      getIncidentById: (incidentId) =>
        get()
          .getAllIncidents()
          .find(
            (incident) =>
              incident.id === incidentId
          ),

      getIncidentByNumber: (
        incidentNumber
      ) =>
        get()
          .getAllIncidents()
          .find(
            (incident) =>
              incident.incidentNumber ===
              incidentNumber
          ),

      getIncidentByOrderId: (
        orderId
      ) =>
        get()
          .getAllIncidents()
          .find(
            (incident) =>
              incident.orderId === orderId
          ),

      getIncidentByCartId: (
        cartId
      ) =>
        get()
          .getAllIncidents()
          .find(
            (incident) =>
              incident.cartId === cartId
          ),

      getIncidentsByStatus: (
        status
      ) =>
        get()
          .getAllIncidents()
          .filter(
            (incident) =>
              incident.status === status
          ),

      getIncidentsByWorkflow: (
        workflow
      ) =>
        get()
          .getAllIncidents()
          .filter(
            (incident) =>
              incident.workflow === workflow
          ),

      getIncidentsBySeverity: (
        severity
      ) =>
        get()
          .getAllIncidents()
          .filter(
            (incident) =>
              incident.severity === severity
          ),

      getActiveIncidentCount: () =>
        get().activeIncidents.length,

      getRecoveredIncidentCount: () =>
        get().completedIncidents.filter(
          (incident) =>
            incident.status === "recovered"
        ).length,

      getCustomerActionRequired: () =>
        get().activeIncidents.filter(
          (incident) =>
            incident.customerActionRequired
        ),

      // Selected recovery incident

      selectIncident: (
        incidentId
      ) => {
        if (
          incidentId === null
        ) {
          set({
            selectedIncidentId: null,
          });

          return;
        }

        if (
          get().getIncidentById(
            incidentId
          )
        ) {
          set({
            selectedIncidentId:
              incidentId,
          });
        }
      },

      getSelectedIncident: () => {
        const incidentId =
          get().selectedIncidentId;

        if (!incidentId) {
          return undefined;
        }

        return get().getIncidentById(
          incidentId
        );
      },

      // Process incoming live events

      applyRecoveryEvent: (event) => {
        if (
          !isValidRecoveryEvent(event)
        ) {
          return failure(
            "Invalid recovery event."
          );
        }

        const duplicate =
          get().events.find(
            (record) =>
              record.id === event.id
          );

        if (duplicate) {
          if (
            duplicate.incidentId !==
              event.incidentId ||
            duplicate.status !==
              event.status ||
            duplicate.progress !==
              event.progress ||
            duplicate.timestamp !==
              event.timestamp ||
            duplicate.message !==
              event.message
          ) {
            return failure(
              "Conflicting recovery event detected."
            );
          }

          return success(
            "Duplicate recovery event ignored."
          );
        }

        const incident =
          get().getIncidentById(
            event.incidentId
          );

        if (!incident) {
          return failure(
            "Recovery incident not found. Fetch the incident snapshot first."
          );
        }

        if (
          incident.timeline.some(
            (entry) =>
              entry.id === event.id
          )
        ) {
          return success(
            "Recovery event already exists in the timeline."
          );
        }

        if (
          Date.parse(event.timestamp) <
          Date.parse(incident.updatedAt)
        ) {
          return success(
            "Outdated recovery event ignored."
          );
        }

        if (
          !ALLOWED_TRANSITIONS[
            incident.status
          ].includes(event.status)
        ) {
          return failure(
            "Unexpected recovery transition. Fetch the authoritative incident snapshot."
          );
        }

        const isTerminal =
          isRecoveryTerminal(
            event.status
          );

        const updatedIncident:
          RecoveryIncident = {
            ...incident,

            status:
              event.status,

            progress:
              event.progress,

            customerMessage:
              event.message,

            customerActionRequired:
              isTerminal
                ? false
                : event.status ===
                    "awaiting_approval"
                  ? incident.customerActionRequired
                  : false,

            updatedAt:
              event.timestamp,

            resolvedAt:
              isTerminal
                ? incident.resolvedAt ??
                  event.timestamp
                : null,

            timeline: [
              ...incident.timeline,

              {
                id:
                  event.id,

                status:
                  event.status,

                title:
                  RECOVERY_STAGE_TITLES[
                    event.status
                  ],

                description:
                  event.message,

                timestamp:
                  event.timestamp,
              },
            ],
          };

        const incidents =
          mergeIncident(
            get().getAllIncidents(),
            updatedIncident
          );

        set((state) => ({
          ...partitionIncidents(
            incidents
          ),

          events: [
            event,
            ...state.events,
          ].slice(
            0,
            MAX_RECOVERY_EVENTS
          ),

          error: null,

          lastUpdatedAt: now(),
        }));

        return success(
          "Recovery progress updated."
        );
      },

      getIncidentEvents: (
        incidentId
      ) =>
        get()
          .events.filter(
            (event) =>
              event.incidentId ===
              incidentId
          )
          .sort(
            (first, second) =>
              Date.parse(first.timestamp) -
              Date.parse(second.timestamp)
          ),

      // Recovery Passport management

      upsertPassport: (passport) => {
        if (
          !isValidPassport(passport)
        ) {
          return failure(
            "Invalid Recovery Passport."
          );
        }

        const incident =
          get().getIncidentById(
            passport.incidentId
          );

        if (!incident) {
          return failure(
            "Passport incident reference not found."
          );
        }

        if (
          passport.workflow !==
          incident.workflow
        ) {
          return failure(
            "Passport workflow does not match the recovery incident."
          );
        }

        if (
          !isRecoveryTerminal(
            incident.status
          ) ||
          passport.status !==
            incident.status
        ) {
          return failure(
            "Passport status does not match the terminal incident state."
          );
        }

        const duplicate =
          get().passports.some(
            (record) =>
              (
                record.passportNumber ===
                  passport.passportNumber ||
                record.incidentId ===
                  passport.incidentId
              ) &&
              record.id !== passport.id
          );

        if (duplicate) {
          return failure(
            "Conflicting Recovery Passport detected."
          );
        }

        const existing =
          get().getPassportById(
            passport.id
          );

        if (
          existing &&
          (
            existing.incidentId !==
              passport.incidentId ||
            existing.passportNumber !==
              passport.passportNumber
          )
        ) {
          return failure(
            "Recovery Passport identity cannot be changed."
          );
        }

        if (
          existing &&
          Date.parse(existing.issuedAt) >
            Date.parse(passport.issuedAt)
        ) {
          return success(
            "Older passport record ignored."
          );
        }

        set((state) => ({
          passports:
            sortPassports([
              ...state.passports.filter(
                (record) =>
                  record.id !== passport.id
              ),

              passport,
            ]),

          error: null,

          lastUpdatedAt: now(),
        }));

        return success(
          "Recovery Passport synchronized."
        );
      },

      getPassportById: (
        passportId
      ) =>
        get().passports.find(
          (passport) =>
            passport.id === passportId
        ),

      getPassportByIncidentId: (
        incidentId
      ) =>
        get().passports.find(
          (passport) =>
            passport.incidentId ===
            incidentId
        ),

      getVerifiedPassports: () =>
        get().passports.filter(
          (passport) =>
            passport.status ===
              "recovered" &&
            passport.verification?.passed ===
              true &&
            get().getIncidentById(
              passport.incidentId
            )?.status === "recovered"
        ),

      getPassportCount: () =>
        get().passports.length,

      // Recovery analytics

      getRecoverySuccessRate: () => {
        const completed =
          get().completedIncidents;

        if (completed.length === 0) {
          return 0;
        }

        const recovered =
          completed.filter(
            (incident) =>
              incident.status ===
              "recovered"
          ).length;

        return (
          Math.round(
            (
              recovered /
              completed.length
            ) * 10000
          ) / 100
        );
      },

      getAverageRecoveryDuration: () => {
        const durations =
          get()
            .getVerifiedPassports()
            .map(
              (passport) =>
                passport.recoveryDurationMs
            )
            .filter(
              (duration): duration is number =>
                duration !== null &&
                Number.isFinite(duration) &&
                duration >= 0
            );

        if (durations.length === 0) {
          return null;
        }

        const total =
          durations.reduce(
            (sum, duration) =>
              sum + duration,
            0
          );

        return Math.round(
          total / durations.length
        );
      },

      getDuplicateChargePreventionCount:
        () =>
          get()
            .getVerifiedPassports()
            .filter(
              (passport) =>
                passport.duplicateChargePrevented ===
                true
            ).length,

      getVerifiedOrderCount: () => {
        const orderIds =
          new Set<string>();

        for (
          const passport of
          get().getVerifiedPassports()
        ) {
          if (
            passport.orderIntegrityVerified !==
            true
          ) {
            continue;
          }

          const incident =
            get().getIncidentById(
              passport.incidentId
            );

          if (incident?.orderId) {
            orderIds.add(
              incident.orderId
            );
          }
        }

        return orderIds.size;
      },

      // Application state

      setLoading: (value) =>
        set({
          isLoading: value,
        }),

      setConnected: (value) =>
        set({
          isConnected: value,
        }),

      setError: (message) =>
        set({
          error: message,
        }),

      clearError: () =>
        set({
          error: null,
        }),

      // Clear customer-specific recovery
      // information on logout or session change

      clearRecoveryData: () =>
        set({
          activeIncidents: [],

          completedIncidents: [],

          passports: [],

          events: [],

          selectedIncidentId: null,

          isLoading: false,

          isConnected: false,

          error: null,

          lastUpdatedAt: null,
        }),
    })
  );

export default useRecoveryStore;