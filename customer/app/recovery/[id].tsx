import { Modal } from 'react-native';
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";

import { SafeAreaView } from
  "react-native-safe-area-context";

import {
  useRouter,
  useLocalSearchParams,
  type Href,
} from "expo-router";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import {
  AuthGuard,
  useAuth,
} from "../../src/context/AuthContext";

import {
  getRecoveryEvidence,
  getRecoveryStatusLabel,
  getWorkflowLabel,
  isVerifiedRecoveryPassport,
  type RecoveryEvidence,
} from "../../src/services/api/recoveryService";

import {
  isRecoveryTerminal,
  type RecoveryIncident,
  type RecoveryStatus,
  type RecoveryStage,
} from "../../src/types/recovery";

import {
  formatDateTime,
  formatDuration,
  formatStatus,
} from "../../src/utils/format";

import { refreshCheckoutStatus } from "../../src/services/api/checkoutService";
import { useCheckoutStore } from "../../src/store/checkoutStore";
import { useOrderStore } from "../../src/store/orderStore";

import AppText from "../../src/components/common/AppText";
import Button from "../../src/components/common/Button";
import Logo from "../../src/components/common/Logo";

import {
  colors,
  spacing,
  radius,
} from "../../src/theme";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

const PALETTE = {
  navy: "#122339",
  dark: "#0B1829",
  teal: "#176B60",
  lime: "#C8F169",
  purple: "#7554C8",
  success: "#16845B",
  warning: "#B7791F",
  error: "#C53030",
  blue: "#4263C7",
};

const STATUS_COLORS: Record<
  RecoveryStatus,
  string
> = {
  detected: PALETTE.warning,
  diagnosing: PALETTE.blue,
  planning: PALETTE.blue,
  awaiting_approval: PALETTE.warning,
  healing: PALETTE.purple,
  verifying: PALETTE.teal,
  recovered: PALETTE.success,
  failed: PALETTE.error,
  escalated: PALETTE.warning,
  rolled_back: "#526174",
};

const RECOVERY_STEPS: {
  stage: RecoveryStage;
  status: RecoveryStatus;
  title: string;
  description: string;
  icon: IconName;
}[] = [
  {
    stage: "detection",
    status: "detected",
    title: "Failure detection",
    description: "Identifying the transaction failure.",
    icon: "scan-outline",
  },
  {
    stage: "evidence_collection",
    status: "diagnosing",
    title: "Transaction evidence collection",
    description: "Checking payment and transaction records.",
    icon: "document-text-outline",
  },
  {
    stage: "diagnosis",
    status: "diagnosing",
    title: "Root cause diagnosis",
    description: "Investigating why the transaction failed.",
    icon: "search-outline",
  },
  {
    stage: "planning",
    status: "planning",
    title: "Recovery plan generation",
    description: "Preparing a safe recovery strategy.",
    icon: "git-branch-outline",
  },
  {
    stage: "simulation",
    status: "planning",
    title: "Recovery simulation",
    description: "Testing the proposed recovery strategy.",
    icon: "flask-outline",
  },
  {
    stage: "guardian",
    status: "awaiting_approval",
    title: "Guardian safety review",
    description: "Checking recovery safety before execution.",
    icon: "shield-checkmark-outline",
  },
  {
    stage: "execution",
    status: "healing",
    title: "Recovery execution",
    description: "Executing permitted recovery actions.",
    icon: "pulse-outline",
  },
  {
    stage: "verification",
    status: "verifying",
    title: "Independent verification",
    description: "Checking the resulting transaction state.",
    icon: "shield-checkmark-outline",
  },
  {
    stage: "completed",
    status: "recovered",
    title: "Recovery completed",
    description: "The backend has reported a recovered transaction.",
    icon: "checkmark-done-outline",
  },
];

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: IconName;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name={icon}
            size={24}
            color={PALETTE.teal}
          />
        </View>

        <AppText variant="h3">
          {title}
        </AppText>
      </View>

      <View style={styles.divider} />

      {children}
    </View>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <AppText
        variant="bodySmall"
        muted
        style={styles.flex}
      >
        {label}
      </AppText>

      <AppText
        variant="label"
        selectable
        style={styles.detailValue}
      >
        {value}
      </AppText>
    </View>
  );
}

function EvidenceIndicator({
  title,
  value,
}: {
  title: string;
  value: boolean | null;
}) {
  const accent =
    value === true
      ? PALETTE.success
      : value === false
        ? PALETTE.error
        : colors.text.muted;

  const background =
    value === true
      ? "#EAF7ED"
      : value === false
        ? "#FFF1F1"
        : "#F7F8FA";

  return (
    <View
      style={[
        styles.evidenceIndicator,
        {
          backgroundColor: background,
        },
      ]}
    >
      <Ionicons
        name={
          value === true
            ? "checkmark-circle-outline"
            : value === false
              ? "close-circle-outline"
              : "help-circle-outline"
        }
        size={25}
        color={accent}
      />

      <View style={styles.flex}>
        <AppText variant="label">
          {title}
        </AppText>

        <AppText
          variant="caption"
          color={accent}
        >
          {value === true
            ? "Reported verified"
            : value === false
              ? "Verification failed"
              : "Not established"}
        </AppText>
      </View>
    </View>
  );
}

function RecoveryJourney({
  incident,
  timeline,
}: {
  incident: RecoveryIncident;
  timeline: RecoveryEvidence["timeline"];
}) {
  return (
    <View>
      {RECOVERY_STEPS.map(
        (step, index) => {
          const events =
            timeline.filter(
              (event) =>
                event.stage === step.stage
            );

          const event =
            events[events.length - 1];

          const current =
            incident.stage === step.stage &&
            incident.status === step.status;

          const recorded =
            Boolean(event) || current;

          const accent =
            recorded
              ? STATUS_COLORS[step.status]
              : colors.text.muted;

          return (
            <View
              key={step.stage}
              style={styles.journeyRow}
            >
              <View style={styles.journeyRail}>
                <View
                  style={[
                    styles.journeyNode,
                    {
                      backgroundColor:
                        recorded
                          ? accent
                          : "#EDF1F5",
                    },
                    current &&
                      styles.currentNode,
                  ]}
                >
                  <Ionicons
                    name={current && !isRecoveryTerminal(incident.status)
                      ? "sync-outline"
                      : step.icon}
                    size={22}
                    color={
                      recorded
                        ? "#FFFFFF"
                        : colors.text.muted
                    }
                  />
                </View>

                {index <
                  RECOVERY_STEPS.length - 1 && (
                    <View
                      style={styles.journeyLine}
                    />
                  )}
              </View>

              <View style={styles.journeyContent}>
                <AppText
                  variant="label"
                  color={
                    recorded
                      ? colors.text.primary
                      : colors.text.muted
                  }
                >
                  {step.title}
                </AppText>

                <AppText
                  variant="bodySmall"
                  muted
                >
                  {event?.description ??
                    step.description}
                </AppText>

                <AppText
                  variant="caption"
                  color={accent}
                >
                  {event
                    ? formatDateTime(
                        event.timestamp
                      )
                    : current
                      ? "Current reported stage"
                      : isRecoveryTerminal(incident.status)
                        ? "No recorded evidence"
                        : "Awaiting recorded evidence"}
                </AppText>

                {current && (
                  <View style={styles.currentBadge}>
                    <AppText
                      variant="caption"
                      color={PALETTE.teal}
                    >
                      CURRENT STAGE
                    </AppText>
                  </View>
                )}
              </View>
            </View>
          );
        }
      )}
    </View>
  );
}

function RecoveryDetailsDashboard({
  incidentId,
}: {
  incidentId: string;
}) {
  const router = useRouter();

  const { width } =
    useWindowDimensions();

  const desktop =
    width >= 1050;

  const [evidence, setEvidence] =
    useState<RecoveryEvidence | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [notice, setNotice] =
    useState<string | null>(null);

  const controllerRef =
    useRef<AbortController | null>(
      null
    );

  const requestVersion =
    useRef(0);

  const requestLock =
    useRef(false);

  const loadEvidence = useCallback(
    async (
      refresh = false,
      background = false
    ): Promise<void> => {
      if (requestLock.current) return;

      controllerRef.current?.abort();

      const controller =
        new AbortController();

      controllerRef.current =
        controller;

      const version =
        ++requestVersion.current;

      requestLock.current = true;

      if (!background) {
        setLoading(!refresh);
        setRefreshing(refresh);
        setError(null);
      }

      try {
        if (
          !/^[A-Za-z0-9_-]{1,128}$/.test(
            incidentId
          )
        ) {
          throw new Error(
            "Invalid incident reference."
          );
        }

        const result =
          await getRecoveryEvidence(
            incidentId,
            {
              signal: controller.signal,
            }
          );

        if (
          controller.signal.aborted ||
          version !== requestVersion.current
        ) {
          return;
        }

        if (
          result.incident.id !== incidentId
        ) {
          throw new Error(
            "Recovery reference mismatch."
          );
        }

        if (
          result.passport &&
          (
            result.passport.incidentId !==
              incidentId ||
            result.passport.workflow !==
              result.incident.workflow ||
            result.passport.status !==
              result.incident.status
          )
        ) {
          throw new Error(
            "Recovery evidence mismatch."
          );
        }

        setEvidence(result);
        setError(null);
      } catch (error) {
        if (!controller.signal.aborted &&
            version === requestVersion.current &&
            __DEV__) {
          console.warn(
            "[AUTOHEAL RECOVERY DIAGNOSTIC]",
            error instanceof Error
              ? error.message
              : "Unknown recovery error"
          );
        }

        if (
          controller.signal.aborted ||
          version !== requestVersion.current
        ) {
          return;
        }

        setEvidence(null);

        setError(
          "Recovery evidence could not be retrieved. The incident may be unavailable, or the recovery service may not be connected."
        );
      } finally {
        if (
          !controller.signal.aborted &&
          version === requestVersion.current
        ) {
          requestLock.current = false;

          setLoading(false);

          setRefreshing(false);
        }
      }
    },
    [incidentId]
  );

  useEffect(() => {
    void loadEvidence();

    return () => {
      requestVersion.current += 1;

      controllerRef.current?.abort();

      requestLock.current = false;
    };
  }, [loadEvidence]);

  const recoveryFinished =
    evidence !== null &&
    isRecoveryTerminal(evidence.incident.status) &&
    (
      evidence.incident.status !== "recovered" ||
      (
        evidence.passport !== null &&
        isVerifiedRecoveryPassport(evidence.passport)
      )
    );

  useEffect(() => {
    if (recoveryFinished) return;

    const timer = setInterval(() => {
      if (!requestLock.current) {
        void loadEvidence(true, true);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [loadEvidence, recoveryFinished]);

  const [successDismissed, setSuccessDismissed] =
    useState(false);

  // AUTOHEAL_RECOVERY_CHECKOUT_SYNC

  const auth = useAuth();

  const [checkoutSynced, setCheckoutSynced] =
    useState(false);

  const verifiedOrderId =
    evidence?.incident.status === "recovered" &&
    evidence.passport &&
    isVerifiedRecoveryPassport(evidence.passport)
      ? evidence.incident.orderId
      : null;

  useEffect(() => {
    setCheckoutSynced(false);

    if (!verifiedOrderId || !auth.user?.id) {
      return;
    }

    const customerId = auth.user.id;

    let stopped = false;
    let running = false;

    async function synchronizeCheckout() {
      if (stopped || running) return;

      const checkout = useCheckoutStore.getState();
      const orders = useOrderStore.getState();

      if (
        !checkout.hasHydrated ||
        !orders.hasHydrated ||
        checkout.customerId !== customerId ||
        orders.customerId !== customerId
      ) {
        return;
      }

      if (
        checkout.recoveryId !== incidentId ||
        !checkout.idempotencyKey
      ) {
        // Historical recovery: do not modify another checkout.
        if (!orders.hasUnresolvedTransactions()) {
          setCheckoutSynced(true);
        }
        return;
      }

      if (
        checkout.status === "completed" &&
        checkout.orderId === verifiedOrderId &&
        !orders.hasUnresolvedTransactions()
      ) {
        setCheckoutSynced(true);
        return;
      }

      running = true;

      try {
        await refreshCheckoutStatus(
          checkout.idempotencyKey
        );

        const updated = useCheckoutStore.getState();

        if (
          !stopped &&
          updated.customerId === customerId &&
          updated.recoveryId === incidentId &&
          updated.status === "completed" &&
          updated.orderId === verifiedOrderId &&
          !useOrderStore.getState().hasUnresolvedTransactions()
        ) {
          setCheckoutSynced(true);
        }
      } catch {
        // Preserve transaction protection and retry.
      } finally {
        running = false;
      }
    }

    void synchronizeCheckout();

    const timer = setInterval(() => {
      void synchronizeCheckout();
    }, 2000);

    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [verifiedOrderId, incidentId, auth.user?.id]);

  // AUTOHEAL_LIVE_TIMER

  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    if (recoveryFinished) return;

    const timer = setInterval(() => {
      setClock(Date.now());
    }, 250);

    return () => clearInterval(timer);
  }, [recoveryFinished]);

  function getElapsedRecovery(
    data: RecoveryEvidence
  ): string {
    const duration =
      data.passport?.recoveryDurationMs;

    if (
      typeof duration === "number" &&
      Number.isFinite(duration) &&
      duration >= 0
    ) {
      return `${(duration / 1000).toFixed(1)}s`;
    }

    const start = Date.parse(
      data.incident.detectedAt
    );

    const terminal = isRecoveryTerminal(
      data.incident.status
    );

    const end = terminal
      ? Date.parse(
          data.incident.resolvedAt ??
          data.incident.updatedAt
        )
      : clock;

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end)
    ) {
      return "Unavailable";
    }

    return `${(
      Math.max(0, end - start) / 1000
    ).toFixed(1)}s`;
  }

  function handleRefresh(): void {
    if (
      loading ||
      refreshing ||
      requestLock.current
    ) {
      return;
    }

    void loadEvidence(true);
  }

  function handleBack(): void {
    router.replace(
      "/recovery" as Href
    );
  }

  function renderHero(
    data: RecoveryEvidence
  ) {
    const incident =
      data.incident;

    const terminal =
      isRecoveryTerminal(
        incident.status
      );

    const progress =
      Math.max(
        0,
        Math.min(
          100,
          Number.isFinite(
            incident.progress
          )
            ? incident.progress
            : 0
        )
      );

    return (
      <LinearGradient
        colors={[
          PALETTE.dark,
          PALETTE.navy,
          PALETTE.teal,
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroOrbit} />

        <View style={styles.heroLabel}>
          <Ionicons
            name="pulse-outline"
            size={20}
            color={PALETTE.lime}
          />

          <AppText
            variant="overline"
            color={PALETTE.lime}
          >
            RECOVERY INTELLIGENCE
          </AppText>
        </View>

        <AppText
          variant="caption"
          color="#C7D8DD"
          selectable
        >
          {incident.incidentNumber}
        </AppText>

        <AppText
          variant="h1"
          color="#FFFFFF"
        >
          {incident.title}
        </AppText>

        <AppText
          variant="body"
          color="#C7D8DD"
          style={styles.heroDescription}
        >
          {incident.customerMessage}
        </AppText>

        <View style={styles.heroTags}>
          <View style={styles.heroStatus}>
            <Ionicons
              name={
                incident.status === "recovered"
                  ? "checkmark-circle-outline"
                  : "pulse-outline"
              }
              size={20}
              color={PALETTE.navy}
            />

            <AppText
              variant="label"
              color={PALETTE.navy}
            >
              {getRecoveryStatusLabel(
                incident.status
              )}
            </AppText>
          </View>

          <View style={styles.heroTag}>
            <AppText
              variant="caption"
              color="#FFFFFF"
            >
              {getWorkflowLabel(
                incident.workflow
              )}
            </AppText>
          </View>

          <View style={styles.heroTag}>
            <AppText
              variant="caption"
              color="#FFFFFF"
            >
              {incident.severity.toUpperCase()}
              {" SEVERITY"}
            </AppText>
          </View>
        </View>

        <View style={styles.heroProgress}>

          <View style={styles.betweenRow}>
            <View style={styles.flex}>
              <AppText
                variant="caption"
                color="#C7D8DD"
              >
                {terminal
                  ? "Recorded recovery duration"
                  : "Live recovery elapsed time"}
              </AppText>

              <AppText
                variant="h1"
                color={PALETTE.lime}
              >
                {getElapsedRecovery(data)}
              </AppText>
            </View>

            {!terminal && (
              <ActivityIndicator
                size="large"
                color={PALETTE.lime}
              />
            )}
          </View>

          <AppText
            variant="label"
            color="#FFFFFF"
          >
            Current stage:{" "}
            {getRecoveryStatusLabel(
              incident.status
            )}
          </AppText>

          <View style={styles.betweenRow}>
            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              Reported recovery progress
            </AppText>

            <AppText
              variant="h2"
              color={PALETTE.lime}
            >
              {Math.round(progress)}%
            </AppText>
          </View>

          <View
            accessibilityRole="progressbar"
            accessibilityValue={{
              min: 0,
              max: 100,
              now: progress,
            }}
            style={styles.progressTrack}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progress}%`,
                },
              ]}
            />
          </View>

          <AppText
            variant="caption"
            color="#C7D8DD"
          >
            {terminal
              ? "Terminal recovery status reported"
              : "Recovery workflow remains active"}
          </AppText>
        </View>
      </LinearGradient>
    );
  }

  function renderAttention(
    incident: RecoveryIncident
  ) {
    const unsuccessful =
      incident.status === "failed" ||
      incident.status === "escalated" ||
      incident.status === "rolled_back";

    if (
      !incident.customerActionRequired &&
      !unsuccessful
    ) {
      return null;
    }

    return (
      <View style={styles.warningCard}>
        <Ionicons
          name="alert-circle-outline"
          size={30}
          color={PALETTE.warning}
        />

        <View style={styles.flex}>
          <AppText variant="h4">
            {incident.customerActionRequired
              ? "Customer action required"
              : "Recovery requires review"}
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            {incident.customerMessage}
          </AppText>

          <AppText
            variant="caption"
            color={PALETTE.warning}
          >
            Do not repeat an uncertain payment
            until its transaction outcome has
            been confirmed.
          </AppText>
        </View>
      </View>
    );
  }

  function renderIncidentInformation(
    incident: RecoveryIncident
  ) {
    return (
      <SectionCard
        title="Incident information"
        icon="information-circle-outline"
      >
        <DetailRow
          label="Incident reference"
          value={incident.incidentNumber}
        />

        <DetailRow
          label="Affected workflow"
          value={getWorkflowLabel(
            incident.workflow
          )}
        />

        <DetailRow
          label="Severity"
          value={formatStatus(
            incident.severity
          )}
        />

        <DetailRow
          label="Recovery status"
          value={getRecoveryStatusLabel(
            incident.status
          )}
        />

        <DetailRow
          label="Detected at"
          value={formatDateTime(
            incident.detectedAt
          )}
        />

        <DetailRow
          label="Last updated"
          value={formatDateTime(
            incident.updatedAt
          )}
        />

        <DetailRow
          label="Resolved at"
          value={
            incident.resolvedAt
              ? formatDateTime(
                  incident.resolvedAt
                )
              : "Not recorded"
          }
        />

        {incident.cartId && (
          <DetailRow
            label="Cart reference"
            value={incident.cartId}
          />
        )}

        {incident.orderId && (
          <>
            <DetailRow
              label="Order reference"
              value={incident.orderId}
            />

            <Button
              title="View associated order"
              variant="outline"
              fullWidth
              onPress={() => {
                router.push({
                  pathname: "/order/[id]",
                  params: {
                    id: incident.orderId!,
                  },
                });
              }}
            />
          </>
        )}
      </SectionCard>
    );
  }

  function renderTimeline(
    data: RecoveryEvidence
  ) {
    const events =
      [...data.timeline].sort(
        (first, second) =>
          new Date(
            first.timestamp
          ).getTime() -
          new Date(
            second.timestamp
          ).getTime()
      );

    return (
      <SectionCard
        title="Recorded recovery timeline"
        icon="time-outline"
      >
        {events.length === 0 ? (
          <AppText
            variant="bodySmall"
            muted
          >
            No recovery timeline events
            are available.
          </AppText>
        ) : (
          events.map((event) => (
            <View
              key={event.id}
              style={styles.eventRow}
            >
              <View
                style={[
                  styles.eventDot,
                  {
                    backgroundColor:
                      STATUS_COLORS[
                        event.status
                      ],
                  },
                ]}
              />

              <View style={styles.flex}>
                <AppText
                  variant="caption"
                  color={
                    STATUS_COLORS[
                      event.status
                    ]
                  }
                >
                  {getRecoveryStatusLabel(
                    event.status
                  )}
                </AppText>

                <AppText variant="label">
                  {event.title}
                </AppText>

                <AppText
                  variant="bodySmall"
                  muted
                >
                  {event.description}
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  {formatDateTime(
                    event.timestamp
                  )}
                </AppText>
              </View>
            </View>
          ))
        )}
      </SectionCard>
    );
  }

  function renderActions(
    data: RecoveryEvidence
  ) {
    const actions =
      data.passport?.actions ?? [];

    return (
      <SectionCard
        title="Recovery action history"
        icon="git-branch-outline"
      >
        {actions.length === 0 ? (
          <View style={styles.neutralBox}>
            <Ionicons
              name="information-circle-outline"
              size={23}
              color={colors.text.muted}
            />

            <AppText
              variant="bodySmall"
              muted
              style={styles.flex}
            >
              No action evidence has been
              retrieved for this incident.
            </AppText>
          </View>
        ) : (
          actions.map((action, index) => {
            const completed =
              action.status === "completed";

            const failed =
              action.status === "failed";

            const accent =
              completed
                ? PALETTE.success
                : failed
                  ? PALETTE.error
                  : PALETTE.purple;

            return (
              <View
                key={action.id}
                style={styles.actionCard}
              >
                <View style={styles.actionHeader}>
                  <View style={styles.actionNumber}>
                    <AppText
                      variant="label"
                      color={PALETTE.teal}
                    >
                      {index + 1}
                    </AppText>
                  </View>

                  <View style={styles.flex}>
                    <AppText variant="label">
                      {action.name}
                    </AppText>

                    <AppText
                      variant="caption"
                      color={accent}
                    >
                      {formatStatus(
                        action.status
                      )}
                    </AppText>
                  </View>

                  <Ionicons
                    name={
                      completed
                        ? "checkmark-circle-outline"
                        : failed
                          ? "close-circle-outline"
                          : "time-outline"
                    }
                    size={25}
                    color={accent}
                  />
                </View>

                <AppText
                  variant="bodySmall"
                  muted
                >
                  {action.description}
                </AppText>

                {action.startedAt && (
                  <AppText
                    variant="caption"
                    muted
                  >
                    Started:{" "}
                    {formatDateTime(
                      action.startedAt
                    )}
                  </AppText>
                )}

                {action.completedAt && (
                  <AppText
                    variant="caption"
                    muted
                  >
                    Finished:{" "}
                    {formatDateTime(
                      action.completedAt
                    )}
                  </AppText>
                )}
              </View>
            );
          })
        )}
      </SectionCard>
    );
  }

  function renderVerification(
    data: RecoveryEvidence
  ) {
    const verification =
      data.verification;

    const passport =
      data.passport;

    const checks =
      verification?.checks ?? [];

    const passedCount =
      checks.filter(
        (check) => check.passed
      ).length;

    const verified =
      verification?.passed === true &&
      checks.length > 0 &&
      passedCount === checks.length;

    return (
      <SectionCard
        title="Verification evidence"
        icon="shield-checkmark-outline"
      >
        <View
          style={[
            styles.verificationBanner,
            {
              backgroundColor:
                verified
                  ? "#EAF7ED"
                  : "#F7F8FA",
            },
          ]}
        >
          <Ionicons
            name={
              verified
                ? "shield-checkmark-outline"
                : "shield-outline"
            }
            size={36}
            color={
              verified
                ? PALETTE.success
                : colors.text.muted
            }
          />

          <View style={styles.flex}>
            <AppText variant="h4">
              {verified
                ? "Reported checks passed"
                : verification
                  ? "Verification not established"
                  : "Awaiting verification evidence"}
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {checks.length > 0
                ? `${passedCount} of ${checks.length} recorded checks passed`
                : "No verification checks available"}
            </AppText>
          </View>
        </View>

        {checks.map((check, index) => (
          <View
            key={`${check.name}-${index}`}
            style={styles.checkRow}
          >
            <Ionicons
              name={
                check.passed
                  ? "checkmark-circle-outline"
                  : "close-circle-outline"
              }
              size={24}
              color={
                check.passed
                  ? PALETTE.success
                  : PALETTE.error
              }
            />

            <View style={styles.flex}>
              <AppText variant="label">
                {check.name}
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                {check.message}
              </AppText>
            </View>
          </View>
        ))}

        {verification && (
          <DetailRow
            label="Verification recorded"
            value={formatDateTime(
              verification.verifiedAt
            )}
          />
        )}

        <View style={styles.divider} />

        <EvidenceIndicator
          title="Payment verification"
          value={
            passport?.paymentVerified ??
            null
          }
        />

        <EvidenceIndicator
          title="Duplicate charge prevention"
          value={
            passport?.duplicateChargePrevented ??
            null
          }
        />

        <EvidenceIndicator
          title="Order integrity verification"
          value={
            passport?.orderIntegrityVerified ??
            null
          }
        />

        <AppText
          variant="caption"
          muted
        >
          These indicators reflect retrieved
          backend evidence, not independent
          verification by the customer application.
        </AppText>
      </SectionCard>
    );
  }

  function renderPassport(
    data: RecoveryEvidence
  ) {
    const passport =
      data.passport;

    const verified =
      passport !== null &&
      data.incident.status === "recovered" &&
      isVerifiedRecoveryPassport(
        passport
      );

    return (
      <LinearGradient
        colors={[
          PALETTE.navy,
          PALETTE.dark,
        ]}
        style={styles.passportCard}
      >
        <View style={styles.passportHeader}>
          <View style={styles.passportIcon}>
            <Ionicons
              name="document-text-outline"
              size={34}
              color={PALETTE.lime}
            />
          </View>

          <View style={styles.flex}>
            <AppText
              variant="overline"
              color={PALETTE.lime}
            >
              AUTOHEAL SIGNATURE
            </AppText>

            <AppText
              variant="h3"
              color="#FFFFFF"
            >
              Recovery Passport
            </AppText>
          </View>
        </View>

        <View style={styles.passportDivider} />

        {passport ? (
          <>
            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              PASSPORT REFERENCE
            </AppText>

            <AppText
              variant="h3"
              color="#FFFFFF"
              selectable
            >
              {passport.passportNumber}
            </AppText>

            <View style={styles.passportStatus}>
              <Ionicons
                name={
                  verified
                    ? "shield-checkmark-outline"
                    : "document-outline"
                }
                size={22}
                color={PALETTE.lime}
              />

              <AppText
                variant="label"
                color={PALETTE.lime}
                style={styles.flex}
              >
                {verified
                  ? "Reported verified recovery"
                  : "Recovery evidence available"}
              </AppText>
            </View>

            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              ISSUE SUMMARY
            </AppText>

            <AppText
              variant="bodySmall"
              color="#FFFFFF"
            >
              {passport.issueSummary}
            </AppText>

            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              RESOLUTION SUMMARY
            </AppText>

            <AppText
              variant="bodySmall"
              color="#FFFFFF"
            >
              {passport.resolutionSummary}
            </AppText>

            <View style={styles.passportDivider} />

            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              RECOVERY DURATION
            </AppText>

            <AppText
              variant="h2"
              color={PALETTE.lime}
            >
              {passport.recoveryDurationMs !== null
                ? formatDuration(
                    passport.recoveryDurationMs
                  )
                : "Not recorded"}
            </AppText>

            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              Issued:{" "}
              {formatDateTime(
                passport.issuedAt
              )}
            </AppText>

            <Button
              title="Open Recovery Passport"
              variant="secondary"
              fullWidth
              onPress={() => {
                router.push(
                  `/recovery/passport/${encodeURIComponent(
                    passport.id
                  )}` as Href
                );
              }}
              rightIcon={
                <Ionicons
                  name="arrow-forward"
                  size={19}
                  color={PALETTE.navy}
                />
              }
            />
          </>
        ) : (
          <>
            <AppText
              variant="h4"
              color="#FFFFFF"
            >
              Passport not available yet
            </AppText>

            <AppText
              variant="bodySmall"
              color="#C7D8DD"
            >
              A Recovery Passport will appear
              when the backend makes its
              recovery evidence available.
            </AppText>

            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              A completed incident does not
              automatically establish successful
              verification.
            </AppText>
          </>
        )}
      </LinearGradient>
    );
  }

  function renderRecoverySummary(
    data: RecoveryEvidence
  ) {
    const incident =
      data.incident;

    const duration =
      data.passport?.recoveryDurationMs ??
      null;

    const metrics: {
      label: string;
      value: string;
      icon: IconName;
      color: string;
    }[] = [
      {
        label: "Recovery status",
        value: getRecoveryStatusLabel(
          incident.status
        ),
        icon: "pulse-outline",
        color:
          STATUS_COLORS[incident.status],
      },
      {
        label: "Recovery duration",
        value:
          duration !== null
            ? formatDuration(duration)
            : "Not recorded",
        icon: "timer-outline",
        color: PALETTE.blue,
      },
      {
        label: "Recorded events",
        value: String(
          data.timeline.length
        ),
        icon: "time-outline",
        color: PALETTE.purple,
      },
      {
        label: "Verification checks",
        value:
          data.verification
            ? String(
                data.verification.checks.length
              )
            : "Unavailable",
        icon: "shield-checkmark-outline",
        color: PALETTE.teal,
      },
    ];

    return (
      <View style={styles.metricGrid}>
        {metrics.map((metric) => (
          <View
            key={metric.label}
            style={[
              styles.metricCard,
              {
                width:
                  desktop
                    ? "24%"
                    : "48.5%",
              },
            ]}
          >
            <Ionicons
              name={metric.icon}
              size={27}
              color={metric.color}
            />

            <AppText
              variant="caption"
              muted
            >
              {metric.label}
            </AppText>

            <AppText
              variant="h4"
              color={metric.color}
            >
              {metric.value}
            </AppText>
          </View>
        ))}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AutoHeal homepage"
          onPress={() => {
            router.replace("/");
          }}
        >
          <Logo size={28} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={handleBack}
          style={styles.backButton}
        >
          <Ionicons
            name="arrow-back"
            size={20}
            color={PALETTE.teal}
          />

          <AppText
            variant="label"
            color={PALETTE.teal}
          >
            Recovery Center
          </AppText>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.betweenRow}>
            <AppText
              variant="caption"
              muted
            >
              Home / Recovery / Incident
            </AppText>

            <Button
              title="Refresh"
              variant="outline"
              size="sm"
              loading={refreshing}
              disabled={
                loading || refreshing
              }
              onPress={handleRefresh}
              leftIcon={
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color={PALETTE.teal}
                />
              }
            />
          </View>

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator
                size="large"
                color={PALETTE.teal}
              />

              <AppText variant="h3">
                Retrieving recovery evidence...
              </AppText>

              <AppText
                variant="bodySmall"
                muted
                align="center"
              >
                Connecting to the recovery service.
              </AppText>
            </View>
          ) : error || !evidence ? (
            <View style={styles.stateCard}>
              <Ionicons
                name="cloud-offline-outline"
                size={54}
                color={PALETTE.warning}
              />

              <AppText
                variant="h2"
                align="center"
              >
                Recovery evidence unavailable
              </AppText>

              <AppText
                variant="bodySmall"
                muted
                align="center"
                style={styles.stateDescription}
              >
                {error ??
                  "This recovery record is unavailable."}
              </AppText>

              <Button
                title="Try again"
                onPress={() => {
                  void loadEvidence();
                }}
              />

              <Button
                title="Back to Recovery Center"
                variant="outline"
                onPress={handleBack}
              />
            </View>
          ) : (
            <>
              <View style={styles.neutralBox}>
                <Ionicons
                  name={
                    recoveryFinished
                      ? "checkmark-circle-outline"
                      : "pulse-outline"
                  }
                  size={24}
                  color={PALETTE.teal}
                />

                <View style={styles.flex}>
                  <AppText
                    variant="label"
                    color={PALETTE.teal}
                  >
                    {recoveryFinished
                      ? "Recovery monitoring complete"
                      : "LIVE RECOVERY MONITORING"}
                  </AppText>

                  <AppText variant="caption" muted>
                    {recoveryFinished
                      ? "Final recovery evidence received."
                      : "Automatically checking backend evidence every second."}
                  </AppText>
                </View>

                {!recoveryFinished && (
                  <ActivityIndicator
                    size="small"
                    color={PALETTE.teal}
                  />
                )}
              </View>

              {renderHero(evidence)}

              {evidence.incident.status === "recovered" &&
                evidence.incident.orderId &&
                evidence.passport &&
                isVerifiedRecoveryPassport(evidence.passport) && (
                  <View style={styles.card}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={42}
                      color={PALETTE.success}
                    />

                    <AppText
                      variant="h2"
                      color={PALETTE.success}
                    >
                      Recovery successful
                    </AppText>

                    <AppText variant="bodySmall">
                      Your order has been recovered.
                      Verified recovery evidence is available.

                      {checkoutSynced
                        ? " Your checkout is synchronized."
                        : " Synchronizing your original checkout."}
                    </AppText>

                    <Button
                      title="View recovered order"
                      fullWidth
                      onPress={() => {
                        router.push({
                          pathname: "/order/[id]",
                          params: {
                            id: evidence.incident.orderId!,
                          },
                        });
                      }}
                    />

                    <Button
                      title={checkoutSynced
                        ? "Continue shopping"
                        : "Synchronizing checkout..."}
                      variant="outline"
                      fullWidth
                      disabled={!checkoutSynced}
                      onPress={() => router.replace("/")}
                    />
                  </View>
                )}

              {renderAttention(
                evidence.incident
              )}

              {renderRecoverySummary(
                evidence
              )}

              {notice && (
                <View style={styles.neutralBox}>
                  <AppText
                    variant="bodySmall"
                    style={styles.flex}
                  >
                    {notice}
                  </AppText>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss notice"
                    onPress={() => {
                      setNotice(null);
                    }}
                  >
                    <Ionicons
                      name="close"
                      size={22}
                      color={colors.text.muted}
                    />
                  </Pressable>
                </View>
              )}

              <View
                style={[
                  styles.contentLayout,
                  desktop &&
                    styles.contentDesktop,
                ]}
              >
                <View style={styles.mainColumn}>
                  <SectionCard
                    title="Recovery journey"
                    icon="pulse-outline"
                  >
                    <AppText
                      variant="bodySmall"
                      muted
                    >
                      Recorded stages are highlighted.
                      Missing events are not assumed
                      to have completed.
                    </AppText>

                    <RecoveryJourney
                      incident={
                        evidence.incident
                      }
                      timeline={
                        evidence.timeline
                      }
                    />
                  </SectionCard>

                  {renderTimeline(evidence)}

                  {renderActions(evidence)}
                </View>

                <View
                  style={[
                    styles.sideColumn,
                    desktop &&
                      styles.sideColumnDesktop,
                  ]}
                >
                  {renderPassport(evidence)}

                  {renderVerification(evidence)}

                  {renderIncidentInformation(
                    evidence.incident
                  )}
                </View>
              </View>

              <AppText
                variant="caption"
                muted
                align="center"
              >
                Evidence retrieved:{" "}
                {formatDateTime(
                  evidence.fetchedAt
                )}
                {recoveryFinished
                  ? " · Monitoring complete"
                  : " · Automatic live updates"}
              </AppText>
            </>
          )}

          <View style={styles.footer}>
            <Logo size={24} />

            <AppText
              variant="caption"
              muted
              align="center"
            >
              Every failure has a story.
              Every recovery needs evidence.
            </AppText>

            <AppText
              variant="caption"
              muted
              align="center"
            >
              Built for people.
              Designed for resilience.
            </AppText>
          </View>
        </View>
      </ScrollView>

      <Modal
        transparent
        animationType="fade"
        visible={Boolean(verifiedOrderId) && !successDismissed}
        onRequestClose={() => setSuccessDismissed(true)}
      >
        <View style={{
          flex: 1,
          backgroundColor: "rgba(11,24,41,0.72)",
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}>
          <View style={{
            width: "100%",
            maxWidth: 480,
            backgroundColor: "#FFFFFF",
            borderRadius: 28,
            padding: 28,
            gap: 18,
          }}>
            <View style={{
              alignItems: "center",
              gap: 12,
            }}>
              <Ionicons
                name="checkmark-circle"
                size={82}
                color="#16845B"
              />

              <AppText
                variant="h2"
                color="#16845B"
                align="center"
              >
                Problem resolved!
              </AppText>

              <AppText variant="h3" align="center">
                Order placed successfully
              </AppText>

              <AppText variant="bodySmall" align="center">
                Your existing simulated transaction has been
                recovered and independently verified.
              </AppText>
            </View>

            <View style={{
              backgroundColor: "#EAF5EF",
              padding: 16,
              borderRadius: 14,
              gap: 8,
            }}>
              <AppText variant="label" color="#176B60">
                No additional payment required
              </AppText>

              <AppText variant="bodySmall">
                Recovery Passport available.
              </AppText>
            </View>

            <Button
              title="View recovered order"
              fullWidth
              onPress={() => {
                if (!verifiedOrderId) return;

                setSuccessDismissed(true);

                router.push({
                  pathname: "/order/[id]",
                  params: {id: verifiedOrderId},
                });
              }}
            />

            <Button
              title={checkoutSynced
                ? "Continue shopping"
                : "Synchronizing checkout..."}
              variant="outline"
              fullWidth
              disabled={!checkoutSynced}
              onPress={() => {
                setSuccessDismissed(true);
                router.replace("/");
              }}
            />

            <Button
              title="View recovery evidence"
              variant="ghost"
              fullWidth
              onPress={() => setSuccessDismissed(true)}
            />
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

export default function RecoveryDetailsScreen() {
  const router = useRouter();

  const auth = useAuth();

  const params =
    useLocalSearchParams<{
      id: string;
    }>();

  const incidentId =
    typeof params.id === "string"
      ? params.id
      : "";

  return (
    <AuthGuard
      requireVerifiedEmail={true}
      onSignIn={() => {
        router.push(
          "/(auth)/login" as Href
        );
      }}
      onContinueShopping={() => {
        router.replace("/");
      }}
    >
      {auth.user && (
        <RecoveryDetailsDashboard
          key={
            `${auth.user.id}:${incidentId}`
          }
          incidentId={incidentId}
        />
      )}
    </AuthGuard>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F7F8FA",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.base,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
    gap: spacing.sm,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  scrollContent: {
    flexGrow: 1,
    padding: spacing.base,
  },

  container: {
    width: "100%",
    maxWidth: 1280,
    alignSelf: "center",
    gap: spacing.xl,
  },

  flex: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  betweenRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  hero: {
    overflow: "hidden",
    padding: spacing["2xl"],
    borderRadius: radius["3xl"],
    gap: spacing.md,
  },

  heroOrbit: {
    position: "absolute",
    width: 640,
    height: 640,
    borderRadius: 320,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.15)",
    top: -330,
    right: -180,
  },

  heroLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  heroDescription: {
    maxWidth: 760,
    lineHeight: 25,
  },

  heroTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },

  heroStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    backgroundColor: PALETTE.lime,
  },

  heroTag: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor:
      "rgba(255,255,255,0.18)",
    backgroundColor:
      "rgba(255,255,255,0.06)",
  },

  heroProgress: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor:
      "rgba(255,255,255,0.15)",
  },

  progressTrack: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: radius.full,
    backgroundColor: PALETTE.lime,
  },

  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.md,
  },

  metricCard: {
    minHeight: 130,
    padding: spacing.base,
    gap: spacing.md,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  contentLayout: {
    gap: spacing.xl,
  },

  contentDesktop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  mainColumn: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xl,
  },

  sideColumn: {
    gap: spacing.xl,
  },

  sideColumnDesktop: {
    width: 410,
  },

  card: {
    gap: spacing.base,
    padding: spacing.lg,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  sectionHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.md,
  },

  sectionIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  divider: {
    height: 1,
    width: "100%",
    backgroundColor: colors.border.light,
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  detailValue: {
    flexShrink: 1,
    maxWidth: "60%",
    textAlign: "right",
  },

  journeyRow: {
    flexDirection: "row",
    gap: spacing.base,
    minHeight: 94,
  },

  journeyRail: {
    width: 44,
    alignItems: "center",
  },

  journeyNode: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },

  currentNode: {
    borderWidth: 3,
    borderColor: PALETTE.lime,
  },

  journeyLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#E8ECF0",
  },

  journeyContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
  },

  currentBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: "#EAF5EF",
    borderRadius: radius.full,
  },

  eventRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },

  eventDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
  },

  actionCard: {
    padding: spacing.base,
    gap: spacing.md,
    backgroundColor: "#F7F8FA",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  actionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  actionNumber: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  verificationBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
  },

  checkRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },

  evidenceIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
  },

  passportCard: {
    padding: spacing.lg,
    gap: spacing.base,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: PALETTE.teal,
  },

  passportHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  passportIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.xl,
    backgroundColor:
      "rgba(200,241,105,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },

  passportDivider: {
    height: 1,
    backgroundColor:
      "rgba(255,255,255,0.15)",
  },

  passportStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor:
      "rgba(200,241,105,0.08)",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.15)",
  },

  warningCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: "#FFF9ED",
    borderWidth: 1,
    borderColor: "#F0DFB6",
  },

  neutralBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#F7F8FA",
  },

  stateCard: {
    minHeight: 340,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing["2xl"],
    gap: spacing.lg,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  stateDescription: {
    maxWidth: 460,
    lineHeight: 24,
  },

  footer: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing["3xl"],
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
});