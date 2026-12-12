import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { AppState } from "react-native";

import { useAuth } from "../context/AuthContext";

import { useRecoveryStore } from "../store/recoveryStore";

import {
  recoveryRealtime,
  type RecoveryConnectionSnapshot,
  type RecoveryConnectionStatus,
} from "../services/realtime/recoveryRealtime";

import { isRealtimeEnabled } from "../lib/supabase";

import {
  getRecoveryIncident,
  getRecoveryPassport,
} from "../services/api/recoveryService";

import {
  isRecoveryTerminal,
  type RecoveryIncident,
  type RecoveryPassport,
} from "../types/recovery";

export interface UseRecoveryRealtimeOptions {
  enabled?: boolean;
  refreshOnForeground?: boolean;
}

export interface RecoveryRefreshResult {
  success: boolean;
  message: string;
}

export interface RecoveryConnectionAppearance {
  label: string;
  description: string;
  color: string;
  backgroundColor: string;
  animated: boolean;
}

const CONNECTION_APPEARANCE: Record<
  RecoveryConnectionStatus,
  RecoveryConnectionAppearance
> = {
  idle: {
    label: "Standby",
    description: "Live monitoring has not started.",
    color: "#718096",
    backgroundColor: "#EDF1F5",
    animated: false,
  },

  connecting: {
    label: "Connecting",
    description: "Establishing a recovery connection.",
    color: "#2563EB",
    backgroundColor: "#EFF6FF",
    animated: true,
  },

  connected: {
    label: "Live monitoring",
    description: "Connected to recovery updates.",
    color: "#16845B",
    backgroundColor: "#EAF5EF",
    animated: true,
  },

  reconnecting: {
    label: "Reconnecting",
    description: "Restoring the live connection.",
    color: "#B7791F",
    backgroundColor: "#FFF9ED",
    animated: true,
  },

  disconnected: {
    label: "Disconnected",
    description:
      "Refresh manually for current recovery information.",
    color: "#718096",
    backgroundColor: "#EDF1F5",
    animated: false,
  },

  disabled: {
    label: "Manual monitoring",
    description: "Realtime updates are disabled.",
    color: "#718096",
    backgroundColor: "#EDF1F5",
    animated: false,
  },

  error: {
    label: "Connection unavailable",
    description: "Reconnect or refresh manually.",
    color: "#C53030",
    backgroundColor: "#FFF1F1",
    animated: false,
  },
};

const EMPTY_SNAPSHOT: RecoveryConnectionSnapshot = {
  status: "idle",
  customerId: null,
  connectedAt: null,
  lastEventAt: null,
  reconnectAttempts: 0,
  error: null,
};

// Shared subscription ownership prevents
// multiple screens from opening competing
// recovery connections.

const consumers = new Map<symbol, string>();

let sharedCustomerId: string | null = null;

let lifecycleQueue: Promise<void> =
  Promise.resolve();

/**
 * Generic serialized lifecycle queue.
 *
 * Preserves the return type of each operation
 * while keeping the shared queue as Promise<void>.
 *
 * A failed operation does not prevent subsequent
 * lifecycle operations from executing.
 */

function queueLifecycle<T>(
  operation: () => Promise<T>
): Promise<T> {
  const next = lifecycleQueue.then(
    operation,
    operation
  );

  lifecycleQueue = next.then(
    () => undefined,
    () => undefined
  );

  return next;
}

function acquireSubscription(
  consumer: symbol,
  customerId: string
): Promise<void> {
  consumers.set(
    consumer,
    customerId
  );

  return queueLifecycle(async () => {
    if (
      consumers.get(consumer) !== customerId
    ) {
      return;
    }

    if (
      sharedCustomerId === customerId
    ) {
      return;
    }

    if (sharedCustomerId) {
      await recoveryRealtime.disconnect();

      sharedCustomerId = null;
    }

    if (
      consumers.get(consumer) !== customerId
    ) {
      return;
    }

    sharedCustomerId = customerId;

    try {
      const result =
        await recoveryRealtime.connect(
          customerId
        );

      if (!result.success) {
        sharedCustomerId = null;
      }
    } catch (error) {
      sharedCustomerId = null;

      throw error;
    }
  });
}

function releaseSubscription(
  consumer: symbol
): Promise<void> {
  consumers.delete(consumer);

  return queueLifecycle(async () => {
    if (!sharedCustomerId) {
      return;
    }

    const hasActiveConsumer =
      Array.from(
        consumers.values()
      ).some(
        (customerId) =>
          customerId === sharedCustomerId
      );

    if (!hasActiveConsumer) {
      sharedCustomerId = null;

      await recoveryRealtime.disconnect();
    }
  });
}

export function getRecoveryConnectionAppearance(
  status: RecoveryConnectionStatus
): RecoveryConnectionAppearance {
  return CONNECTION_APPEARANCE[status];
}

export function useRecoveryRealtime(
  options: UseRecoveryRealtimeOptions = {}
) {
  const {
    enabled = true,
    refreshOnForeground = true,
  } = options;

  const auth = useAuth();

  const customerId =
    auth.isAuthenticated &&
    auth.isEmailVerified
      ? auth.user?.id ?? null
      : null;

  const configured =
    isRealtimeEnabled();

  const shouldConnect =
    enabled &&
    configured &&
    auth.isInitialized &&
    customerId !== null;

  const [consumer] = useState(
    () => Symbol("recovery-consumer")
  );

  const [connection, setConnection] =
    useState<RecoveryConnectionSnapshot>(
      () => recoveryRealtime.getSnapshot()
    );

  const [reconnecting, setReconnecting] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [localError, setLocalError] =
    useState<string | null>(null);

  const activeIncidents =
    useRecoveryStore(
      (state) => state.activeIncidents
    );

  const completedIncidents =
    useRecoveryStore(
      (state) => state.completedIncidents
    );

  const passports =
    useRecoveryStore(
      (state) => state.passports
    );

  const storeError =
    useRecoveryStore(
      (state) => state.error
    );

  const lastUpdatedAt =
    useRecoveryStore(
      (state) => state.lastUpdatedAt
    );

  // Subscribe to connection state changes.

  useEffect(() => {
    return recoveryRealtime.subscribe(
      setConnection
    );
  }, []);

  // Acquire and release shared subscriptions.

  useEffect(() => {
    if (
      !shouldConnect ||
      !customerId
    ) {
      return;
    }

    let active = true;

    setLocalError(null);

    void acquireSubscription(
      consumer,
      customerId
    ).catch(() => {
      if (active) {
        setLocalError(
          "Live recovery monitoring could not be started."
        );
      }
    });

    return () => {
      active = false;

      void releaseSubscription(
        consumer
      ).catch(() => {});
    };
  }, [
    consumer,
    customerId,
    shouldConnect,
  ]);

  // Refresh or reconnect when the application
  // returns to the foreground.

  useEffect(() => {
    if (
      !shouldConnect ||
      !refreshOnForeground
    ) {
      return;
    }

    const subscription =
      AppState.addEventListener(
        "change",

        (nextState) => {
          if (
            nextState !== "active" ||
            sharedCustomerId !== customerId
          ) {
            return;
          }

          if (
            recoveryRealtime.isConnected()
          ) {
            void recoveryRealtime
              .refresh()
              .catch(() => {});
          } else {
            void queueLifecycle(
              async () => {
                if (
                  sharedCustomerId !== customerId
                ) {
                  return;
                }

                const status =
                  recoveryRealtime.getStatus();

                if (
                  status === "connecting" ||
                  status === "reconnecting" ||
                  status === "connected"
                ) {
                  return;
                }

                await recoveryRealtime.reconnect();
              }
            ).catch(() => {});
          }
        }
      );

    return () => {
      subscription.remove();
    };
  }, [
    customerId,
    shouldConnect,
    refreshOnForeground,
  ]);

  // Manually restore the realtime connection.

  const reconnect = useCallback(
    async (): Promise<RecoveryRefreshResult> => {
      if (
        !shouldConnect ||
        !customerId
      ) {
        return {
          success: false,

          message:
            "Realtime monitoring is unavailable.",
        };
      }

      setReconnecting(true);

      setLocalError(null);

      try {
        return await queueLifecycle<RecoveryRefreshResult>(
          async () => {
            if (
              consumers.get(consumer) !== customerId
            ) {
              return {
                success: false,

                message:
                  "The recovery subscription is no longer active.",
              };
            }

            if (
              sharedCustomerId &&
              sharedCustomerId !== customerId
            ) {
              await recoveryRealtime.disconnect();
            }

            sharedCustomerId = customerId;

            const result =
              await recoveryRealtime.connect(
                customerId
              );

            if (!result.success) {
              sharedCustomerId = null;
            }

            return {
              success: result.success,

              message: result.message,
            };
          }
        );
      } catch {
        sharedCustomerId = null;

        const message =
          "The recovery connection could not be restored.";

        setLocalError(message);

        return {
          success: false,

          message,
        };
      } finally {
        setReconnecting(false);
      }
    },
    [
      consumer,
      customerId,
      shouldConnect,
    ]
  );

  // Request a manual recovery refresh.

  const refresh = useCallback(
    async (): Promise<RecoveryRefreshResult> => {
      if (
        !customerId ||
        sharedCustomerId !== customerId ||
        !recoveryRealtime.isConnected()
      ) {
        return {
          success: false,

          message:
            "Live monitoring is unavailable. Refresh the recovery dashboard using its API.",
        };
      }

      setRefreshing(true);

      setLocalError(null);

      try {
        await recoveryRealtime.refresh();

        return {
          success: true,

          message:
            "Recovery refresh requested. Check the latest update timestamp for confirmation.",
        };
      } catch {
        const message =
          "Recovery refresh could not be completed.";

        setLocalError(message);

        return {
          success: false,

          message,
        };
      } finally {
        setRefreshing(false);
      }
    },
    [customerId]
  );

  // Only expose the connection belonging
  // to the current authenticated customer.

  const visibleConnection =
    useMemo<RecoveryConnectionSnapshot>(
      () => {
        if (!configured) {
          return {
            ...EMPTY_SNAPSHOT,

            status: "disabled",
          };
        }

        if (
          !enabled ||
          !customerId ||
          connection.customerId !== customerId
        ) {
          return EMPTY_SNAPSHOT;
        }

        return connection;
      },
      [
        configured,
        enabled,
        customerId,
        connection,
      ]
    );

  const appearance =
    getRecoveryConnectionAppearance(
      visibleConnection.status
    );

  // Combine and deduplicate recovery incidents.

  const allIncidents = useMemo(
    () => {
      if (!customerId) {
        return [];
      }

      const records =
        new Map<string, RecoveryIncident>();

      [
        ...activeIncidents,
        ...completedIncidents,
      ].forEach((incident) => {
        records.set(
          incident.id,
          incident
        );
      });

      return Array.from(
        records.values()
      ).sort(
        (first, second) =>
          Date.parse(second.updatedAt) -
          Date.parse(first.updatedAt)
      );
    },
    [
      customerId,
      activeIncidents,
      completedIncidents,
    ]
  );

  const recoveredCount =
    allIncidents.filter(
      (incident) =>
        incident.status === "recovered"
    ).length;

  const attentionCount =
    allIncidents.filter(
      (incident) =>
        incident.customerActionRequired ||
        incident.status === "failed" ||
        incident.status === "escalated"
    ).length;

  const activeCount =
    allIncidents.filter(
      (incident) =>
        !isRecoveryTerminal(
          incident.status
        )
    ).length;

  const clearError = useCallback(
    () => {
      setLocalError(null);
    },
    []
  );

  return {
    enabled,

    configured,

    customerId,

    connection: visibleConnection,

    status: visibleConnection.status,

    appearance,

    isConnected:
      visibleConnection.status === "connected",

    isConnecting:
      visibleConnection.status === "connecting",

    isReconnecting:
      reconnecting ||
      visibleConnection.status === "reconnecting",

    isRefreshing: refreshing,

    error:
      localError ??
      visibleConnection.error ??
      storeError,

    lastEventAt:
      visibleConnection.lastEventAt,

    lastUpdatedAt:
      customerId
        ? lastUpdatedAt
        : null,

    incidents: allIncidents,

    activeIncidents:
      customerId
        ? activeIncidents
        : [],

    completedIncidents:
      customerId
        ? completedIncidents
        : [],

    passports:
      customerId
        ? passports
        : [],

    activeCount,

    recoveredCount,

    attentionCount,

    reconnect,

    refresh,

    clearError,
  };
}

/**
 * Individual recovery incident monitoring.
 */

export interface UseLiveRecoveryIncidentOptions {
  enabled?: boolean;

  fetchOnMount?: boolean;
}

export function useLiveRecoveryIncident(
  incidentId: string | null,

  options: UseLiveRecoveryIncidentOptions = {}
) {
  const {
    enabled = true,

    fetchOnMount = true,
  } = options;

  const realtime =
    useRecoveryRealtime({
      enabled,
    });

  const customerId =
    realtime.customerId;

  const [requestVersion, setRequestVersion] =
    useState(0);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [evidenceError, setEvidenceError] =
    useState<string | null>(null);

  const incident =
    realtime.incidents.find(
      (item) =>
        item.id === incidentId
    ) ?? null;

  const passport =
    realtime.passports.find(
      (item) =>
        item.incidentId === incidentId
    ) ?? null;

  const validIncidentId =
    typeof incidentId === "string" &&
    /^[A-Za-z0-9_-]{1,128}$/.test(
      incidentId
    );

  // Fetch recovery details and available
  // evidence from the backend.

  useEffect(() => {
    if (
      !enabled ||
      !customerId ||
      !incidentId ||
      !validIncidentId ||
      (
        !fetchOnMount &&
        requestVersion === 0
      )
    ) {
      setLoading(false);

      return;
    }

    const controller =
      new AbortController();

    let active = true;

    setLoading(true);

    setError(null);

    setEvidenceError(null);

    async function loadIncident() {
      try {
        const result =
          await getRecoveryIncident(
            incidentId!,
            {
              signal: controller.signal,
            }
          );

        if (
          !active ||
          controller.signal.aborted
        ) {
          return;
        }

        if (
          result.id !== incidentId
        ) {
          throw new Error(
            "Recovery incident identity mismatch."
          );
        }

        useRecoveryStore
          .getState()
          .upsertIncident(result);

        // Fetch the recovery passport when
        // the incident reaches a terminal state.

        if (
          isRecoveryTerminal(
            result.status
          )
        ) {
          try {
            const evidence =
              await getRecoveryPassport(
                result.id,

                {
                  signal: controller.signal,
                }
              );

            if (
              !active ||
              controller.signal.aborted
            ) {
              return;
            }

            if (
              evidence &&
              evidence.incidentId === result.id
            ) {
              useRecoveryStore
                .getState()
                .upsertPassport(evidence);
            }
          } catch {
            if (
              active &&
              !controller.signal.aborted
            ) {
              setEvidenceError(
                "Recovery evidence could not be retrieved."
              );
            }
          }
        }
      } catch {
        if (
          active &&
          !controller.signal.aborted
        ) {
          setError(
            "Recovery details could not be retrieved."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadIncident();

    return () => {
      active = false;

      controller.abort();
    };
  }, [
    enabled,
    customerId,
    incidentId,
    validIncidentId,
    fetchOnMount,
    requestVersion,
  ]);

  // Trigger a fresh API request.

  const refreshIncident = useCallback(
    () => {
      setRequestVersion(
        (previous) => previous + 1
      );
    },
    []
  );

  // Keep progress within the valid UI range.

  const progress =
    incident
      ? Math.max(
          0,
          Math.min(
            100,
            incident.progress
          )
        )
      : 0;

  const terminal =
    incident
      ? isRecoveryTerminal(
          incident.status
        )
      : false;

  // Preserve existing recovery verification
  // conditions for the customer interface.

  const verified =
    incident?.status === "recovered" &&
    passport?.status === "recovered" &&
    passport.verification?.passed === true &&
    passport.verification.checks.length > 0 &&
    passport.verification.checks.every(
      (check) => check.passed
    ) &&
    passport.paymentVerified !== false &&
    passport.duplicateChargePrevented !== false &&
    passport.orderIntegrityVerified !== false;

  return {
    incident:
      incident as RecoveryIncident | null,

    passport:
      passport as RecoveryPassport | null,

    progress,

    loading,

    error,

    evidenceError,

    terminal,

    verified,

    isRecovered:
      incident?.status === "recovered",

    customerActionRequired:
      incident?.customerActionRequired ?? false,

    isConnected:
      realtime.isConnected,

    connectionStatus:
      realtime.status,

    connectionAppearance:
      realtime.appearance,

    lastEventAt:
      realtime.lastEventAt,

    refreshIncident,

    reconnect:
      realtime.reconnect,
  };
}

export default useRecoveryRealtime;