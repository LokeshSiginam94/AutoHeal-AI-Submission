import type {
  RealtimeChannel,
} from "@supabase/supabase-js";

import {
  getOptionalSupabaseClient,
  getCurrentUser,
  prepareRealtimeAuthentication,
  isRealtimeEnabled,
} from "../../lib/supabase";

import {
  getRecoveryIncident,
  getRecoveryPassport,
  getActiveRecoveryIncidents,
} from "../api/recoveryService";

import {
  useRecoveryStore,
} from "../../store/recoveryStore";

import {
  useAuthStore,
} from "../../store/authStore";

import {
  isRecoveryTerminal,
  type RecoveryIncident,
  type RecoveryPassport,
} from "../../types/recovery";

export type RecoveryConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "disabled"
  | "error";

export interface RecoveryRealtimeOptions {
  onIncident?: (
    incident: RecoveryIncident
  ) => void;

  onPassport?: (
    passport: RecoveryPassport
  ) => void;

  onConnectionChange?: (
    status: RecoveryConnectionStatus
  ) => void;

  onError?: (
    message: string
  ) => void;
}

export interface RecoveryConnectionSnapshot {
  status: RecoveryConnectionStatus;

  customerId: string | null;

  connectedAt: string | null;

  lastEventAt: string | null;

  reconnectAttempts: number;

  error: string | null;
}

export interface RecoveryRealtimeResult {
  success: boolean;

  message: string;

  status: RecoveryConnectionStatus;
}

export const RECOVERY_REALTIME_CONFIG = {
  schema: "public",

  incidentTable: "recovery_incidents",

  customerColumn: "user_id",

  channelPrefix: "autoheal-recovery",

  reconnectBaseDelayMs: 1500,

  maximumReconnectDelayMs: 30000,

  maximumReconnectAttempts: 5,

  eventDebounceMs: 350,

  maximumPendingIncidents: 100,

  connectionTimeoutMs: 15000,

  requestTimeoutMs: 15000,
} as const;

type Timer = ReturnType<typeof setTimeout>;

type ConnectionListener = (
  snapshot: RecoveryConnectionSnapshot
) => void;

let channel: RealtimeChannel | null =
  null;

let customerId: string | null =
  null;

let generation = 0;

let reconnectTimer: Timer | null =
  null;

let connectionTimer: Timer | null =
  null;

let reconnectAttempts = 0;

let intentionalDisconnect = true;

let connectionOptions:
  RecoveryRealtimeOptions = {};

let authUnsubscribe:
  (() => void) | null = null;

let connectionController:
  AbortController | null = null;

let snapshot: RecoveryConnectionSnapshot = {
  status: "idle",

  customerId: null,

  connectedAt: null,

  lastEventAt: null,

  reconnectAttempts: 0,

  error: null,
};

const listeners =
  new Set<ConnectionListener>();

const pendingTimers =
  new Map<string, Timer>();

const activeRequests =
  new Map<string, AbortController>();

const queuedIncidents =
  new Set<string>();

function safeCallback(
  callback: () => void
): void {
  try {
    callback();
  } catch {
    // Consumer callbacks must not
    // interrupt the realtime service.
  }
}

function publishSnapshot(): void {
  const current = {
    ...snapshot,
  };

  listeners.forEach(
    (listener) => {
      safeCallback(() => {
        listener(current);
      });
    }
  );
}

function setConnectionStatus(
  status: RecoveryConnectionStatus,
  error: string | null = null
): void {
  snapshot = {
    ...snapshot,

    status,

    customerId,

    reconnectAttempts,

    error,

    connectedAt:
      status === "connected"
        ? snapshot.connectedAt ??
          new Date().toISOString()
        : null,
  };

  useRecoveryStore
    .getState()
    .setConnected(
      status === "connected"
    );

  publishSnapshot();

  safeCallback(() => {
    connectionOptions
      .onConnectionChange?.(status);
  });

  if (error) {
    safeCallback(() => {
      connectionOptions
        .onError?.(error);
    });
  }
}

function clearReconnectTimer(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);

    reconnectTimer = null;
  }
}

function clearConnectionTimer(): void {
  if (connectionTimer) {
    clearTimeout(connectionTimer);

    connectionTimer = null;
  }
}

function clearPendingWork(): void {
  pendingTimers.forEach(
    (timer) => {
      clearTimeout(timer);
    }
  );

  pendingTimers.clear();

  activeRequests.forEach(
    (controller) => {
      controller.abort();
    }
  );

  activeRequests.clear();

  queuedIncidents.clear();

  connectionController?.abort();

  connectionController = null;
}

function isValidIdentifier(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[A-Za-z0-9_-]{1,128}$/.test(value)
  );
}

function isCurrentConnection(
  version: number,
  expectedCustomerId: string
): boolean {
  return (
    !intentionalDisconnect &&
    version === generation &&
    customerId === expectedCustomerId &&
    useAuthStore
      .getState()
      .user?.id === expectedCustomerId &&
    useAuthStore
      .getState()
      .isAuthenticated
  );
}

async function removeCurrentChannel():
  Promise<void> {
  const previous = channel;

  channel = null;

  if (!previous) {
    return;
  }

  const client =
    getOptionalSupabaseClient();

  if (!client) {
    return;
  }

  try {
    await client.removeChannel(
      previous
    );
  } catch {
    // Local generation checks prevent
    // callbacks from obsolete channels.
  }
}

function recordEvent(): void {
  snapshot = {
    ...snapshot,

    lastEventAt:
      new Date().toISOString(),
  };

  publishSnapshot();
}

function getReconnectDelay(): number {
  const delay =
    RECOVERY_REALTIME_CONFIG
      .reconnectBaseDelayMs *
    Math.pow(
      2,
      Math.max(
        0,
        reconnectAttempts - 1
      )
    );

  const jitter =
    Math.floor(
      Math.random() * 500
    );

  return Math.min(
    delay + jitter,

    RECOVERY_REALTIME_CONFIG
      .maximumReconnectDelayMs
  );
}

async function refreshIncident(
  incidentId: string,
  version: number,
  expectedCustomerId: string
): Promise<void> {
  if (
    !isCurrentConnection(
      version,
      expectedCustomerId
    )
  ) {
    return;
  }

  if (
    activeRequests.has(incidentId)
  ) {
    queuedIncidents.add(
      incidentId
    );

    return;
  }

  const controller =
    new AbortController();

  activeRequests.set(
    incidentId,
    controller
  );

  try {
    const incident =
      await getRecoveryIncident(
        incidentId,
        {
          signal: controller.signal,

          timeout:
            RECOVERY_REALTIME_CONFIG
              .requestTimeoutMs,
        }
      );

    if (
      controller.signal.aborted ||
      !isCurrentConnection(
        version,
        expectedCustomerId
      )
    ) {
      return;
    }

    if (
      incident.id !== incidentId
    ) {
      throw new Error(
        "Recovery incident identity mismatch."
      );
    }

    const result =
      useRecoveryStore
        .getState()
        .upsertIncident(incident);

    if (!result.success) {
      return;
    }

    recordEvent();

    safeCallback(() => {
      connectionOptions
        .onIncident?.(incident);
    });

    if (
      isRecoveryTerminal(
        incident.status
      )
    ) {
      const passport =
        await getRecoveryPassport(
          incident.id,
          {
            signal: controller.signal,

            timeout:
              RECOVERY_REALTIME_CONFIG
                .requestTimeoutMs,
          }
        );

      if (
        controller.signal.aborted ||
        !isCurrentConnection(
          version,
          expectedCustomerId
        )
      ) {
        return;
      }

      if (
        passport &&
        passport.incidentId ===
          incident.id
      ) {
        const passportResult =
          useRecoveryStore
            .getState()
            .upsertPassport(
              passport
            );

        if (
          passportResult.success
        ) {
          safeCallback(() => {
            connectionOptions
              .onPassport?.(
                passport
              );
          });
        }
      }
    }
  } catch {
    if (
      !controller.signal.aborted &&
      isCurrentConnection(
        version,
        expectedCustomerId
      )
    ) {
      safeCallback(() => {
        connectionOptions
          .onError?.(
            "A recovery update could not be retrieved. Refresh the recovery dashboard to verify its current status."
          );
      });
    }
  } finally {
    if (
      activeRequests.get(
        incidentId
      ) === controller
    ) {
      activeRequests.delete(
        incidentId
      );
    }

    if (
      isCurrentConnection(
        version,
        expectedCustomerId
      ) &&
      queuedIncidents.has(
        incidentId
      )
    ) {
      queuedIncidents.delete(
        incidentId
      );

      scheduleIncidentRefresh(
        incidentId,
        version,
        expectedCustomerId
      );
    }
  }
}

function scheduleIncidentRefresh(
  incidentId: string,
  version: number,
  expectedCustomerId: string
): void {
  if (
    !isValidIdentifier(
      incidentId
    ) ||
    !isCurrentConnection(
      version,
      expectedCustomerId
    )
  ) {
    return;
  }

  if (
    activeRequests.has(incidentId)
  ) {
    queuedIncidents.add(
      incidentId
    );

    return;
  }

  const existingTimer =
    pendingTimers.get(
      incidentId
    );

  if (existingTimer) {
    clearTimeout(
      existingTimer
    );
  }

  if (
    !existingTimer &&
    pendingTimers.size +
      activeRequests.size >=
      RECOVERY_REALTIME_CONFIG
        .maximumPendingIncidents
  ) {
    safeCallback(() => {
      connectionOptions
        .onError?.(
          "Recovery update queue is full. Refresh the dashboard for the latest records."
        );
    });

    return;
  }

  const timer = setTimeout(
    () => {
      pendingTimers.delete(
        incidentId
      );

      void refreshIncident(
        incidentId,
        version,
        expectedCustomerId
      );
    },

    RECOVERY_REALTIME_CONFIG
      .eventDebounceMs
  );

  pendingTimers.set(
    incidentId,
    timer
  );
}

async function synchronizeActiveIncidents(
  version: number,
  expectedCustomerId: string
): Promise<void> {
  connectionController?.abort();

  const controller =
    new AbortController();

  connectionController =
    controller;

  try {
    const incidents =
      await getActiveRecoveryIncidents({
        signal: controller.signal,

        timeout:
          RECOVERY_REALTIME_CONFIG
            .requestTimeoutMs,
      });

    if (
      controller.signal.aborted ||
      !isCurrentConnection(
        version,
        expectedCustomerId
      )
    ) {
      return;
    }

    incidents.forEach(
      (incident) => {
        const result =
          useRecoveryStore
            .getState()
            .upsertIncident(
              incident
            );

        if (result.success) {
          safeCallback(() => {
            connectionOptions
              .onIncident?.(
                incident
              );
          });
        }
      }
    );

    recordEvent();
  } catch {
    if (
      !controller.signal.aborted &&
      isCurrentConnection(
        version,
        expectedCustomerId
      )
    ) {
      safeCallback(() => {
        connectionOptions
          .onError?.(
            "Initial recovery synchronization failed."
          );
      });
    }
  } finally {
    if (
      connectionController ===
      controller
    ) {
      connectionController = null;
    }
  }
}

function scheduleReconnect(
  version: number,
  expectedCustomerId: string
): void {
  if (
    !isCurrentConnection(
      version,
      expectedCustomerId
    ) ||
    reconnectTimer
  ) {
    return;
  }

  clearConnectionTimer();

  if (
    reconnectAttempts >=
    RECOVERY_REALTIME_CONFIG
      .maximumReconnectAttempts
  ) {
    setConnectionStatus(
      "error",

      "Live recovery updates are unavailable. Manual refresh is required."
    );

    return;
  }

  reconnectAttempts += 1;

  setConnectionStatus(
    "reconnecting"
  );

  reconnectTimer = setTimeout(
    () => {
      reconnectTimer = null;

      if (
        isCurrentConnection(
          version,
          expectedCustomerId
        )
      ) {
        void openConnection(
          expectedCustomerId
        );
      }
    },

    getReconnectDelay()
  );
}

async function openConnection(
  expectedCustomerId: string
): Promise<void> {
  const version =
    ++generation;

  clearReconnectTimer();

  clearConnectionTimer();

  clearPendingWork();

  await removeCurrentChannel();

  if (
    !isCurrentConnection(
      version,
      expectedCustomerId
    )
  ) {
    return;
  }

  const client =
    getOptionalSupabaseClient();

  if (!client) {
    setConnectionStatus(
      "disabled",

      "Supabase is not configured."
    );

    return;
  }

  setConnectionStatus(
    reconnectAttempts > 0
      ? "reconnecting"
      : "connecting"
  );

  try {
    const verifiedUser =
      await getCurrentUser();

    if (
      !isCurrentConnection(
        version,
        expectedCustomerId
      )
    ) {
      return;
    }

    if (
      !verifiedUser ||
      verifiedUser.id !==
        expectedCustomerId
    ) {
      setConnectionStatus(
        "error",

        "Customer identity could not be verified."
      );

      return;
    }

    await prepareRealtimeAuthentication();

    if (
      !isCurrentConnection(
        version,
        expectedCustomerId
      )
    ) {
      return;
    }

    const channelName =
      `${RECOVERY_REALTIME_CONFIG.channelPrefix}:${expectedCustomerId}:${version}`;

    const nextChannel =
      client.channel(
        channelName
      );

    channel = nextChannel;

    nextChannel.on(
      "postgres_changes",

      {
        event: "*",

        schema:
          RECOVERY_REALTIME_CONFIG
            .schema,

        table:
          RECOVERY_REALTIME_CONFIG
            .incidentTable,

        filter:
          `${RECOVERY_REALTIME_CONFIG.customerColumn}=eq.${expectedCustomerId}`,
      },

      (payload) => {
        if (
          !isCurrentConnection(
            version,
            expectedCustomerId
          )
        ) {
          return;
        }

        if (
          payload.eventType ===
          "DELETE"
        ) {
          return;
        }

        const record =
          payload.new as Record<
            string,
            unknown
          >;

        if (
          record.user_id !==
            expectedCustomerId ||
          !isValidIdentifier(
            record.id
          )
        ) {
          return;
        }

        // Realtime payloads are signals.
        // The authenticated API provides
        // the actual recovery record.

        scheduleIncidentRefresh(
          record.id,

          version,

          expectedCustomerId
        );
      }
    );

    connectionTimer = setTimeout(
      () => {
        if (
          isCurrentConnection(
            version,
            expectedCustomerId
          ) &&
          snapshot.status !==
            "connected"
        ) {
          scheduleReconnect(
            version,
            expectedCustomerId
          );
        }
      },

      RECOVERY_REALTIME_CONFIG
        .connectionTimeoutMs
    );

    nextChannel.subscribe(
      (status) => {
        if (
          !isCurrentConnection(
            version,
            expectedCustomerId
          ) ||
          channel !== nextChannel
        ) {
          return;
        }

        if (
          status === "SUBSCRIBED"
        ) {
          clearConnectionTimer();

          clearReconnectTimer();

          reconnectAttempts = 0;

          setConnectionStatus(
            "connected"
          );

          void synchronizeActiveIncidents(
            version,

            expectedCustomerId
          );

          return;
        }

        if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          clearConnectionTimer();

          scheduleReconnect(
            version,

            expectedCustomerId
          );
        }
      }
    );
  } catch {
    if (
      isCurrentConnection(
        version,
        expectedCustomerId
      )
    ) {
      scheduleReconnect(
        version,

        expectedCustomerId
      );
    }
  }
}

export async function disconnectRecoveryRealtime():
  Promise<void> {
  intentionalDisconnect = true;

  generation += 1;

  clearReconnectTimer();

  clearConnectionTimer();

  clearPendingWork();

  authUnsubscribe?.();

  authUnsubscribe = null;

  customerId = null;

  reconnectAttempts = 0;

  snapshot = {
    status: "disconnected",

    customerId: null,

    connectedAt: null,

    lastEventAt: null,

    reconnectAttempts: 0,

    error: null,
  };

  setConnectionStatus(
    "disconnected"
  );

  connectionOptions = {};

  await removeCurrentChannel();
}

export async function connectRecoveryRealtime(
  requestedCustomerId: string,

  options: RecoveryRealtimeOptions = {}
): Promise<RecoveryRealtimeResult> {
  await disconnectRecoveryRealtime();

  connectionOptions = options;

  if (!isRealtimeEnabled()) {
    setConnectionStatus(
      "disabled"
    );

    return {
      success: false,

      message:
        "Realtime recovery updates are disabled.",

      status: "disabled",
    };
  }

  if (
    !isValidIdentifier(
      requestedCustomerId
    )
  ) {
    setConnectionStatus(
      "error",

      "Invalid customer identifier."
    );

    return {
      success: false,

      message:
        "Invalid customer identifier.",

      status: "error",
    };
  }

  const auth =
    useAuthStore.getState();

  if (
    !auth.isAuthenticated ||
    auth.user?.id !==
      requestedCustomerId ||
    !auth.user.emailVerified
  ) {
    setConnectionStatus(
      "error",

      "A verified customer account is required."
    );

    return {
      success: false,

      message:
        "Customer authentication is required.",

      status: "error",
    };
  }

  customerId =
    requestedCustomerId;

  intentionalDisconnect = false;

  reconnectAttempts = 0;

  authUnsubscribe =
    useAuthStore.subscribe(
      (state) => {
        if (
          !state.isAuthenticated ||
          state.user?.id !==
            requestedCustomerId ||
          !state.user.emailVerified
        ) {
          void disconnectRecoveryRealtime();

          useRecoveryStore
            .getState()
            .clearRecoveryData();
        }
      }
    );

  await openConnection(
    requestedCustomerId
  );

  const started =
    snapshot.status === "connecting" ||
    snapshot.status === "connected" ||
    snapshot.status === "reconnecting";

  return {
    success: started,

    message:
      started
        ? "Recovery subscription initiated."
        : snapshot.error ??
          "Recovery subscription could not be initiated.",

    status: snapshot.status,
  };
}

export async function reconnectRecoveryRealtime():
  Promise<RecoveryRealtimeResult> {
  const currentCustomerId =
    customerId;

  const options = {
    ...connectionOptions,
  };

  if (!currentCustomerId) {
    return {
      success: false,

      message:
        "No active customer subscription.",

      status: snapshot.status,
    };
  }

  return connectRecoveryRealtime(
    currentCustomerId,

    options
  );
}

export function getRecoveryConnectionSnapshot():
  RecoveryConnectionSnapshot {
  return {
    ...snapshot,
  };
}

export function getRecoveryConnectionStatus():
  RecoveryConnectionStatus {
  return snapshot.status;
}

export function isRecoveryRealtimeConnected():
  boolean {
  return (
    snapshot.status ===
    "connected"
  );
}

export function subscribeToRecoveryConnection(
  listener: ConnectionListener
): () => void {
  listeners.add(listener);

  safeCallback(() => {
    listener(
      getRecoveryConnectionSnapshot()
    );
  });

  return () => {
    listeners.delete(listener);
  };
}

export async function refreshRealtimeRecoveryIncident(
  incidentId: string
): Promise<void> {
  if (
    !customerId ||
    !isValidIdentifier(
      incidentId
    )
  ) {
    return;
  }

  await refreshIncident(
    incidentId,

    generation,

    customerId
  );
}

export async function refreshRealtimeRecovery():
  Promise<void> {
  if (!customerId) {
    return;
  }

  await synchronizeActiveIncidents(
    generation,

    customerId
  );
}

export const recoveryRealtime = {
  connect:
    connectRecoveryRealtime,

  disconnect:
    disconnectRecoveryRealtime,

  reconnect:
    reconnectRecoveryRealtime,

  getSnapshot:
    getRecoveryConnectionSnapshot,

  getStatus:
    getRecoveryConnectionStatus,

  isConnected:
    isRecoveryRealtimeConnected,

  subscribe:
    subscribeToRecoveryConnection,

  refreshIncident:
    refreshRealtimeRecoveryIncident,

  refresh:
    refreshRealtimeRecovery,
};

export default recoveryRealtime;