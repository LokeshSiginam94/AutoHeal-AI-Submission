import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
} from "react-native";

import { SafeAreaView } from
  "react-native-safe-area-context";

import {
  useRouter,
  type Href,
} from "expo-router";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import {
  AuthGuard,
  useAuth,
} from "../../src/context/AuthContext";

import {
  getRecoveryIncidents,
  getRecoveryCustomerSummary,
  getRecoveryStatusLabel,
  getWorkflowLabel,
  type RecoveryCustomerSummary,
} from "../../src/services/api/recoveryService";

import {
  isRecoveryTerminal,
  type RecoveryIncident,
  type RecoveryStatus,
} from "../../src/types/recovery";

import {
  formatDateTime,
  formatDuration,
} from "../../src/utils/format";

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

type RecoveryFilter =
  | "all"
  | "active"
  | "recovered"
  | "attention";

interface StatusAppearance {
  color: string;
  background: string;
  icon: IconName;
}

const PAGE_SIZE = 20;

const STATUS_APPEARANCE: Record<
  RecoveryStatus,
  StatusAppearance
> = {
  detected: {
    color: "#B7791F",
    background: "#FFF5DD",
    icon: "alert-circle-outline",
  },

  diagnosing: {
    color: "#4263C7",
    background: "#EDF2FF",
    icon: "search-outline",
  },

  planning: {
    color: "#4263C7",
    background: "#EDF2FF",
    icon: "git-branch-outline",
  },

  awaiting_approval: {
    color: "#B7791F",
    background: "#FFF5DD",
    icon: "hand-left-outline",
  },

  healing: {
    color: "#7554C8",
    background: "#F0EBFF",
    icon: "pulse-outline",
  },

  verifying: {
    color: "#176B60",
    background: "#EAF5EF",
    icon: "shield-checkmark-outline",
  },

  recovered: {
    color: "#16845B",
    background: "#EAF7ED",
    icon: "checkmark-done-outline",
  },

  failed: {
    color: "#C53030",
    background: "#FFF1F1",
    icon: "close-circle-outline",
  },

  escalated: {
    color: "#B7791F",
    background: "#FFF5DD",
    icon: "people-outline",
  },

  rolled_back: {
    color: "#526174",
    background: "#EDF1F5",
    icon: "return-down-back-outline",
  },
};

const FILTERS: {
  id: RecoveryFilter;
  label: string;
}[] = [
  {
    id: "all",
    label: "All incidents",
  },
  {
    id: "active",
    label: "In progress",
  },
  {
    id: "recovered",
    label: "Recovered",
  },
  {
    id: "attention",
    label: "Needs attention",
  },
];

const RECOVERY_STAGES: {
  title: string;
  description: string;
  icon: IconName;
}[] = [
  {
    title: "Detect",
    description: "Identify workflow failures.",
    icon: "scan-outline",
  },
  {
    title: "Diagnose",
    description: "Investigate the root cause.",
    icon: "search-outline",
  },
  {
    title: "Plan",
    description: "Prepare a recovery strategy.",
    icon: "git-branch-outline",
  },
  {
    title: "Heal",
    description: "Execute permitted recovery actions.",
    icon: "pulse-outline",
  },
  {
    title: "Verify",
    description: "Check the resulting workflow state.",
    icon: "shield-checkmark-outline",
  },
  {
    title: "Document",
    description: "Record available recovery evidence.",
    icon: "document-text-outline",
  },
];

function needsAttention(
  incident: RecoveryIncident
): boolean {
  return (
    incident.customerActionRequired ||
    incident.status === "failed" ||
    incident.status === "escalated" ||
    incident.status === "rolled_back"
  );
}

function matchesFilter(
  incident: RecoveryIncident,
  filter: RecoveryFilter
): boolean {
  switch (filter) {
    case "active":
      return !isRecoveryTerminal(
        incident.status
      );

    case "recovered":
      return incident.status === "recovered";

    case "attention":
      return needsAttention(incident);

    default:
      return true;
  }
}

function MetricCard({
  title,
  value,
  description,
  icon,
  accent,
  background,
}: {
  title: string;
  value: string;
  description: string;
  icon: IconName;
  accent: string;
  background: string;
}) {
  return (
    <View style={styles.metricCard}>
      <View
        style={[
          styles.metricIcon,
          {
            backgroundColor: background,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={25}
          color={accent}
        />
      </View>

      <AppText
        variant="caption"
        muted
      >
        {title}
      </AppText>

      <AppText
        variant="h1"
        color={accent}
      >
        {value}
      </AppText>

      <AppText
        variant="caption"
        muted
      >
        {description}
      </AppText>
    </View>
  );
}

function RecoveryStatusBadge({
  status,
}: {
  status: RecoveryStatus;
}) {
  const appearance =
    STATUS_APPEARANCE[status];

  return (
    <View
      style={[
        styles.statusBadge,
        {
          backgroundColor:
            appearance.background,
        },
      ]}
    >
      <Ionicons
        name={appearance.icon}
        size={16}
        color={appearance.color}
      />

      <AppText
        variant="caption"
        color={appearance.color}
      >
        {getRecoveryStatusLabel(status)}
      </AppText>
    </View>
  );
}

function RecoveryProgress({
  incident,
}: {
  incident: RecoveryIncident;
}) {
  const progress =
    Math.min(
      100,
      Math.max(
        0,
        Number.isFinite(incident.progress)
          ? incident.progress
          : 0
      )
    );

  const appearance =
    STATUS_APPEARANCE[incident.status];

  return (
    <View style={styles.progressSection}>
      <View style={styles.betweenRow}>
        <AppText
          variant="caption"
          muted
        >
          Reported recovery progress
        </AppText>

        <AppText
          variant="label"
          color={appearance.color}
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
              backgroundColor:
                appearance.color,
            },
          ]}
        />
      </View>
    </View>
  );
}

function IncidentCard({
  incident,
  onViewDetails,
}: {
  incident: RecoveryIncident;
  onViewDetails: () => void;
}) {
  const appearance =
    STATUS_APPEARANCE[incident.status];

  const active =
    !isRecoveryTerminal(
      incident.status
    );

  const latestEvent =
    [...incident.timeline].sort(
      (first, second) =>
        new Date(second.timestamp).getTime() -
        new Date(first.timestamp).getTime()
    )[0];

  return (
    <View style={styles.incidentCard}>
      <View style={styles.incidentHeader}>
        <View
          style={[
            styles.incidentIcon,
            {
              backgroundColor:
                appearance.background,
            },
          ]}
        >
          <Ionicons
            name={appearance.icon}
            size={27}
            color={appearance.color}
          />
        </View>

        <View style={styles.flex}>
          <AppText
            variant="caption"
            muted
          >
            {incident.incidentNumber}
          </AppText>

          <AppText variant="h4">
            {incident.title}
          </AppText>
        </View>
      </View>

      <View style={styles.metadataRow}>
        <RecoveryStatusBadge
          status={incident.status}
        />

        <View style={styles.neutralBadge}>
          <AppText variant="caption">
            {getWorkflowLabel(
              incident.workflow
            )}
          </AppText>
        </View>

        <View style={styles.neutralBadge}>
          <AppText variant="caption">
            {incident.severity.toUpperCase()}
          </AppText>
        </View>
      </View>

      <AppText
        variant="bodySmall"
        muted
      >
        {incident.customerMessage}
      </AppText>

      {active && (
        <RecoveryProgress
          incident={incident}
        />
      )}

      {latestEvent && (
        <View style={styles.latestEvent}>
          <View
            style={[
              styles.eventDot,
              {
                backgroundColor:
                  appearance.color,
              },
            ]}
          />

          <View style={styles.flex}>
            <AppText
              variant="caption"
              muted
            >
              LATEST RECORDED EVENT
            </AppText>

            <AppText variant="label">
              {latestEvent.title}
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {formatDateTime(
                latestEvent.timestamp
              )}
            </AppText>
          </View>
        </View>
      )}

      {incident.customerActionRequired && (
        <View style={styles.attentionBox}>
          <Ionicons
            name="alert-circle-outline"
            size={21}
            color="#B7791F"
          />

          <AppText
            variant="bodySmall"
            color="#B7791F"
            style={styles.flex}
          >
            Customer action is required.
            Review the incident details
            before proceeding.
          </AppText>
        </View>
      )}

      {incident.status === "recovered" && (
        <View style={styles.recoveredBox}>
          <Ionicons
            name="checkmark-circle-outline"
            size={22}
            color="#16845B"
          />

          <AppText
            variant="bodySmall"
            color="#16845B"
            style={styles.flex}
          >
            Recovery reported as completed.
            Review its Recovery Passport
            for verification evidence.
          </AppText>
        </View>
      )}

      <View style={styles.divider} />

      <AppText
        variant="caption"
        muted
      >
        Detected:{" "}
        {formatDateTime(
          incident.detectedAt
        )}
      </AppText>

      {incident.resolvedAt && (
        <AppText
          variant="caption"
          muted
        >
          Resolved:{" "}
          {formatDateTime(
            incident.resolvedAt
          )}
        </AppText>
      )}

      <Button
        title="View recovery details"
        variant="outline"
        fullWidth
        onPress={onViewDetails}
        rightIcon={
          <Ionicons
            name="arrow-forward"
            size={18}
            color="#176B60"
          />
        }
      />
    </View>
  );
}

function RecoveryDashboard({
  customerId,
}: {
  customerId: string;
}) {
  const router = useRouter();

  const { width } =
    useWindowDimensions();

  const mobile = width < 768;

  const desktop = width >= 1100;

  const [incidents, setIncidents] =
    useState<RecoveryIncident[]>([]);

  const [summary, setSummary] =
    useState<RecoveryCustomerSummary | null>(
      null
    );

  const [filter, setFilter] =
    useState<RecoveryFilter>("all");

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [loadingMore, setLoadingMore] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [summaryError, setSummaryError] =
    useState(false);

  const [notice, setNotice] =
    useState<string | null>(null);

  const [page, setPage] =
    useState(1);

  const [total, setTotal] =
    useState(0);

  const [hasNextPage, setHasNextPage] =
    useState(false);

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(null);

  const controllerRef =
    useRef<AbortController | null>(
      null
    );

  const versionRef =
    useRef(0);

  const requestLock =
    useRef(false);

  const busy =
    loading ||
    refreshing ||
    loadingMore;

  const loadRecovery = useCallback(
    async (
      requestedPage = 1,
      mode:
        | "initial"
        | "refresh"
        | "more" = "initial"
    ): Promise<void> => {
      if (!customerId) {
        return;
      }

      controllerRef.current?.abort();

      const controller =
        new AbortController();

      controllerRef.current =
        controller;

      const version =
        ++versionRef.current;

      requestLock.current = true;

      setLoading(mode === "initial");

      setRefreshing(mode === "refresh");

      setLoadingMore(mode === "more");

      setError(null);

      try {
        const response =
          await getRecoveryIncidents(
            {
              page: requestedPage,
              limit: PAGE_SIZE,
            },
            {
              signal: controller.signal,
            }
          );

        if (
          controller.signal.aborted ||
          version !== versionRef.current
        ) {
          return;
        }

        setIncidents((previous) => {
          const combined =
            mode === "more"
              ? [
                  ...previous,
                  ...response.incidents,
                ]
              : response.incidents;

          const unique =
            new Map<
              string,
              RecoveryIncident
            >();

          for (
            const incident of combined
          ) {
            unique.set(
              incident.id,
              incident
            );
          }

          return Array.from(
            unique.values()
          ).sort(
            (first, second) =>
              new Date(
                second.detectedAt
              ).getTime() -
              new Date(
                first.detectedAt
              ).getTime()
          );
        });

        setPage(response.page);

        setTotal(response.total);

        setHasNextPage(
          response.hasNextPage
        );

        setLastUpdated(
          new Date().toISOString()
        );

        // Display recovery records immediately.
        // Account-wide statistics can finish separately.
        setLoading(false);

        if (mode !== "more") {
          try {
            const result =
              await getRecoveryCustomerSummary({
                signal: controller.signal,
              });

            if (
              controller.signal.aborted ||
              version !== versionRef.current
            ) {
              return;
            }

            setSummary(result);

            setSummaryError(false);
          } catch {
            if (
              !controller.signal.aborted &&
              version === versionRef.current
            ) {
              setSummary(null);

              setSummaryError(true);
            }
          }
        }
      } catch {
        if (
          controller.signal.aborted ||
          version !== versionRef.current
        ) {
          return;
        }

        setError(
          "Recovery records could not be retrieved. Check your connection or try again when the recovery service is available."
        );
      } finally {
        if (
          !controller.signal.aborted &&
          version === versionRef.current
        ) {
          requestLock.current = false;

          setLoading(false);

          setRefreshing(false);

          setLoadingMore(false);
        }
      }
    },
    [customerId]
  );

  useEffect(() => {
    void loadRecovery();

    return () => {
      versionRef.current += 1;

      controllerRef.current?.abort();

      requestLock.current = false;
    };
  }, [loadRecovery]);

  const displayedIncidents =
    useMemo(
      () =>
        incidents.filter(
          (incident) =>
            matchesFilter(
              incident,
              filter
            )
        ),
      [incidents, filter]
    );

  const activeCount =
    incidents.filter(
      (incident) =>
        !isRecoveryTerminal(
          incident.status
        )
    ).length;

  const attentionCount =
    incidents.filter(
      needsAttention
    ).length;

  function handleRefresh(): void {
    if (
      busy ||
      requestLock.current
    ) {
      return;
    }

    void loadRecovery(
      1,
      "refresh"
    );
  }

  function handleLoadMore(): void {
    if (
      busy ||
      requestLock.current ||
      !hasNextPage
    ) {
      return;
    }

    void loadRecovery(
      page + 1,
      "more"
    );
  }

  function handleIncident(
    incident: RecoveryIncident
  ): void {
    const incidentId = incident.id?.trim();

    if (!incidentId) {
      setNotice(
        "Recovery record ID is unavailable. Please refresh and try again."
      );
      return;
    }

    setNotice(null);

    router.push({
      pathname: "/recovery/[id]",
      params: {
        id: incidentId,
      },
    });
  }

  function renderHero() {
    return (
      <LinearGradient
        colors={[
          "#0B1829",
          "#122339",
          "#176B60",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.orbitOne} />

        <View style={styles.orbitTwo} />

        <View
          style={[
            styles.heroLayout,
            mobile &&
              styles.heroMobile,
          ]}
        >
          <View style={styles.heroText}>
            <View style={styles.heroBadge}>
              <Ionicons
                name="pulse-outline"
                size={18}
                color="#C8F169"
              />

              <AppText
                variant="caption"
                color="#C8F169"
              >
                AUTOHEAL RECOVERY CENTER
              </AppText>
            </View>

            <AppText
              variant="hero"
              color="#FFFFFF"
            >
              When things break.
            </AppText>

            <AppText
              variant="hero"
              color="#C8F169"
            >
              Recovery begins.
            </AppText>

            <AppText
              variant="body"
              color="#C7D8DD"
              style={styles.heroDescription}
            >
              Follow your workflow recovery
              journey, understand what happened
              and explore the evidence behind
              reported recovery outcomes.
            </AppText>

            <View style={styles.heroTags}>
              {[
                "Detect",
                "Heal",
                "Verify",
              ].map((label) => (
                <View
                  key={label}
                  style={styles.heroTag}
                >
                  <AppText
                    variant="caption"
                    color="#C7D8DD"
                  >
                    {label}
                  </AppText>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.heroArtwork}>
            <View style={styles.radarOuter}>
              <View style={styles.radarMiddle}>
                <View style={styles.radarInner}>
                  <Ionicons
                    name="pulse-outline"
                    size={72}
                    color="#C8F169"
                  />
                </View>
              </View>

              <View style={styles.radarDotOne} />

              <View style={styles.radarDotTwo} />
            </View>

            <View style={styles.heroArtworkLabel}>
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color="#176B60"
              />

              <AppText
                variant="label"
                color="#122339"
              >
                Evidence-first recovery
              </AppText>
            </View>
          </View>
        </View>
      </LinearGradient>
    );
  }

  function renderMetrics() {
    const metrics: {
      title: string;
      value: string;
      description: string;
      icon: IconName;
      accent: string;
      background: string;
    }[] = [
      {
        title: "Active recoveries",

        value:
          summary
            ? String(
                summary.activeIncidents
              )
            : String(activeCount),

        description:
          summary
            ? "Customer recovery summary"
            : "From loaded incidents",

        icon: "pulse-outline",

        accent: "#7554C8",

        background: "#F0EBFF",
      },

      {
        title: "Recovered incidents",

        value:
          summary
            ? String(
                summary.recoveredIncidents
              )
            : String(
                incidents.filter(
                  (incident) =>
                    incident.status ===
                    "recovered"
                ).length
              ),

        description:
          summary
            ? "Reported by recovery service"
            : "From loaded incidents",

        icon: "checkmark-done-outline",

        accent: "#16845B",

        background: "#EAF7ED",
      },

      {
        title: "Verified passports",

        value:
          summary
            ? String(
                summary.verifiedPassports
              )
            : "—",

        description:
          "Reported verified evidence",

        icon: "document-text-outline",

        accent: "#176B60",

        background: "#EAF5EF",
      },

      {
        title: "Average recovery time",

        value:
          summary?.averageRecoveryDurationMs
            != null
            ? formatDuration(
                summary.averageRecoveryDurationMs
              )
            : "—",

        description:
          "Reported recovery duration",

        icon: "timer-outline",

        accent: "#4263C7",

        background: "#EDF2FF",
      },
    ];

    return (
      <View style={styles.metricGrid}>
        {metrics.map((metric) => (
          <View
            key={metric.title}
            style={{
              width:
                mobile
                  ? "49%"
                  : "24%",
            }}
          >
            <MetricCard {...metric} />
          </View>
        ))}
      </View>
    );
  }

  function renderLifecycle() {
    return (
      <View style={styles.lifecycleCard}>
        <View style={styles.sectionHeading}>
          <AppText
            variant="overline"
            color="#176B60"
          >
            THE RECOVERY ENGINE
          </AppText>

          <AppText variant="h2">
            From failure to evidence.
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            AutoHeal's intended recovery
            lifecycle. Actual incident
            progress is displayed separately.
          </AppText>
        </View>

        <View style={styles.lifecycleGrid}>
          {RECOVERY_STAGES.map(
            (stage, index) => (
              <View
                key={stage.title}
                style={[
                  styles.stageCard,
                  {
                    width:
                      desktop
                        ? "15.5%"
                        : mobile
                          ? "48%"
                          : "32%",
                  },
                ]}
              >
                <View style={styles.stageTop}>
                  <View style={styles.stageIcon}>
                    <Ionicons
                      name={stage.icon}
                      size={25}
                      color="#176B60"
                    />
                  </View>

                  <AppText
                    variant="caption"
                    muted
                  >
                    0{index + 1}
                  </AppText>
                </View>

                <AppText variant="h4">
                  {stage.title}
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  {stage.description}
                </AppText>
              </View>
            )
          )}
        </View>
      </View>
    );
  }

  function renderToolbar() {
    return (
      <View style={styles.toolbar}>
        <View style={styles.betweenRow}>
          <View style={styles.flex}>
            <AppText
              variant="overline"
              color="#176B60"
            >
              RECOVERY ACTIVITY
            </AppText>

            <AppText variant="h2">
              Your recovery records
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {displayedIncidents.length}
              {" of "}
              {incidents.length}
              {" loaded incidents"}
            </AppText>
          </View>

          <Button
            title="Refresh"
            variant="outline"
            size="sm"
            loading={refreshing}
            disabled={busy}
            onPress={handleRefresh}
            leftIcon={
              <Ionicons
                name="refresh-outline"
                size={18}
                color="#176B60"
              />
            }
          />
        </View>

        <View style={styles.filterRow}>
          {FILTERS.map((option) => {
            const selected =
              filter === option.id;

            const count =
              incidents.filter(
                (incident) =>
                  matchesFilter(
                    incident,
                    option.id
                  )
              ).length;

            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityState={{
                  selected,
                }}
                onPress={() => {
                  setFilter(option.id);
                }}
                style={[
                  styles.filterButton,

                  selected &&
                    styles.filterSelected,
                ]}
              >
                <AppText
                  variant="label"
                  color={
                    selected
                      ? "#FFFFFF"
                      : colors.text.primary
                  }
                >
                  {option.label} ({count})
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {hasNextPage && (
          <AppText
            variant="caption"
            muted
          >
            Filters apply to loaded records.
            Load more to include additional
            incidents.
          </AppText>
        )}
      </View>
    );
  }

  function renderEmpty() {
    const filtered =
      filter !== "all";

    return (
      <View style={styles.stateCard}>
        <View style={styles.emptyIconOuter}>
          <View style={styles.emptyIconInner}>
            <Ionicons
              name={
                filtered
                  ? "search-outline"
                  : "shield-checkmark-outline"
              }
              size={52}
              color="#176B60"
            />
          </View>
        </View>

        <AppText
          variant="h2"
          align="center"
        >
          {filtered
            ? "No matching loaded incidents"
            : "No recovery incidents recorded."}
        </AppText>

        <AppText
          variant="body"
          muted
          align="center"
          style={styles.emptyDescription}
        >
          {filtered
            ? "Choose another filter or load additional recovery records."
            : "When a workflow failure is recorded for your account, its recovery information will appear here."}
        </AppText>

        <Button
          title={
            filtered
              ? "Show all incidents"
              : "Continue shopping"
          }
          onPress={() => {
            if (filtered) {
              setFilter("all");
            } else {
              router.replace("/");
            }
          }}
        />
      </View>
    );
  }

  function renderPassportPreview() {
    return (
      <LinearGradient
        colors={[
          "#122339",
          "#0B1829",
        ]}
        style={styles.passportCard}
      >
        <View
          style={[
            styles.passportLayout,
            mobile &&
              styles.passportMobile,
          ]}
        >
          <View style={styles.passportArtwork}>
            <View style={styles.passportIcon}>
              <Ionicons
                name="document-text-outline"
                size={54}
                color="#C8F169"
              />
            </View>

            <View style={styles.passportSeal}>
              <Ionicons
                name="shield-checkmark"
                size={26}
                color="#122339"
              />
            </View>
          </View>

          <View style={styles.flex}>
            <AppText
              variant="overline"
              color="#C8F169"
            >
              THE AUTOHEAL SIGNATURE
            </AppText>

            <AppText
              variant="h1"
              color="#FFFFFF"
            >
              Recovery Passport
            </AppText>

            <AppText
              variant="body"
              color="#C7D8DD"
            >
              A recovery evidence record
              designed to explain the failure,
              recovery actions and verification
              results.
            </AppText>

            <View style={styles.passportDivider} />

            {[
              "Recovery action history",
              "Verification check results",
              "Payment and order integrity evidence",
              "Recorded recovery duration",
            ].map((label) => (
              <View
                key={label}
                style={styles.passportFeature}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={20}
                  color="#C8F169"
                />

                <AppText
                  variant="bodySmall"
                  color="#C7D8DD"
                  style={styles.flex}
                >
                  {label}
                </AppText>
              </View>
            ))}

            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              Evidence availability depends
              on the recovery workflow and
              its verification results.
            </AppText>
          </View>
        </View>
      </LinearGradient>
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

        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to shop"
            style={styles.headerButton}
            onPress={() => {
              router.replace("/");
            }}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color="#176B60"
            />

            {!mobile && (
              <AppText
                variant="label"
                color="#176B60"
              >
                Back to shop
              </AppText>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My account"
            style={styles.profileButton}
            onPress={() => {
              router.push(
                "/profile" as Href
              );
            }}
          >
            <Ionicons
              name="person-outline"
              size={23}
              color="#176B60"
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#176B60"
          />
        }
      >
        <View style={styles.container}>
          <View style={styles.breadcrumb}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                router.replace("/");
              }}
            >
              <AppText
                variant="caption"
                muted
              >
                Home
              </AppText>
            </Pressable>

            <Ionicons
              name="chevron-forward"
              size={14}
              color={colors.text.muted}
            />

            <AppText
              variant="caption"
              color="#176B60"
            >
              Recovery Center
            </AppText>
          </View>

          {renderHero()}

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator
                size="large"
                color="#176B60"
              />

              <AppText variant="h3">
                Loading recovery records...
              </AppText>

              <AppText
                variant="bodySmall"
                muted
              >
                Connecting to the recovery service.
              </AppText>
            </View>
          ) : (
            <>
              {error && (
                <View
                  accessibilityRole="alert"
                  style={styles.errorCard}
                >
                  <Ionicons
                    name="cloud-offline-outline"
                    size={34}
                    color="#B7791F"
                  />

                  <View style={styles.flex}>
                    <AppText variant="h3">
                      Recovery service unavailable
                    </AppText>

                    <AppText
                      variant="bodySmall"
                      muted
                    >
                      {error}
                    </AppText>

                    {incidents.length > 0 && (
                      <AppText
                        variant="caption"
                        color="#B7791F"
                      >
                        Previously loaded records
                        may be outdated.
                      </AppText>
                    )}

                    <Button
                      title="Try again"
                      variant="outline"
                      disabled={busy}
                      onPress={handleRefresh}
                    />
                  </View>
                </View>
              )}

              {(!error ||
                incidents.length > 0) && (
                <>
                  {renderMetrics()}

                  {summaryError && (
                    <AppText
                      variant="caption"
                      color="#B7791F"
                    >
                      Account-wide recovery
                      statistics are unavailable.
                      Loaded incident counts
                      are shown where possible.
                    </AppText>
                  )}

                  {attentionCount > 0 && (
                    <View style={styles.attentionBanner}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={28}
                        color="#B7791F"
                      />

                      <View style={styles.flex}>
                        <AppText variant="h4">
                          Recovery records need attention
                        </AppText>

                        <AppText
                          variant="bodySmall"
                          muted
                        >
                          {attentionCount}
                          {" loaded incident(s) require review."}
                        </AppText>
                      </View>

                      <Button
                        title="Review"
                        variant="outline"
                        size="sm"
                        onPress={() => {
                          setFilter("attention");
                        }}
                      />
                    </View>
                  )}

                  {renderToolbar()}

                  {notice && (
                    <View
                      accessibilityRole="alert"
                      style={styles.noticeCard}
                    >
                      <Ionicons
                        name="information-circle-outline"
                        size={23}
                        color="#176B60"
                      />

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

                  {displayedIncidents.length > 0 ? (
                    <View style={styles.incidentGrid}>
                      {displayedIncidents.map(
                        (incident) => (
                          <View
                            key={incident.id}
                            style={{
                              width:
                                desktop
                                  ? "49%"
                                  : "100%",
                            }}
                          >
                            <IncidentCard
                              incident={incident}
                              onViewDetails={() => {
                                handleIncident(
                                  incident
                                );
                              }}
                            />
                          </View>
                        )
                      )}
                    </View>
                  ) : (
                    renderEmpty()
                  )}

                  {hasNextPage && (
                    <View style={styles.pagination}>
                      <AppText
                        variant="caption"
                        muted
                      >
                        {incidents.length}
                        {" of "}
                        {total}
                        {" incidents loaded"}
                      </AppText>

                      <Button
                        title="Load more incidents"
                        variant="outline"
                        loading={loadingMore}
                        disabled={busy}
                        onPress={handleLoadMore}
                      />
                    </View>
                  )}

                  {lastUpdated && (
                    <AppText
                      variant="caption"
                      muted
                      align="center"
                    >
                      Last fetched:{" "}
                      {formatDateTime(
                        lastUpdated
                      )}
                      {" · Manual refresh"}
                    </AppText>
                  )}
                </>
              )}
            </>
          )}

          {renderLifecycle()}

          {renderPassportPreview()}

          <View style={styles.footer}>
            <Logo size={24} />

            <AppText
              variant="caption"
              muted
              align="center"
            >
              Good things. Zero worries.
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
    </SafeAreaView>
  );
}

export default function RecoveryScreen() {
  const router = useRouter();

  const auth = useAuth();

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
        <RecoveryDashboard
          key={auth.user.id}
          customerId={auth.user.id}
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
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.base,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },

  headerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  profileButton: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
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

  breadcrumb: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  hero: {
    overflow: "hidden",
    padding: spacing["2xl"],
    borderRadius: radius["3xl"],
  },

  heroLayout: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing["2xl"],
  },

  heroMobile: {
    flexDirection: "column",
    alignItems: "stretch",
  },

  heroText: {
    flex: 1,
    minWidth: 0,
    gap: spacing.sm,
  },

  heroBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor:
      "rgba(200,241,105,0.10)",
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.20)",
    marginBottom: spacing.base,
  },

  heroDescription: {
    maxWidth: 540,
    lineHeight: 25,
    marginTop: spacing.base,
  },

  heroTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.base,
  },

  heroTag: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor:
      "rgba(255,255,255,0.15)",
  },

  orbitOne: {
    position: "absolute",
    width: 620,
    height: 620,
    borderRadius: 310,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.13)",
    top: -280,
    right: -160,
  },

  orbitTwo: {
    position: "absolute",
    width: 460,
    height: 460,
    borderRadius: 230,
    borderWidth: 1,
    borderColor:
      "rgba(255,255,255,0.08)",
    bottom: -270,
    left: -220,
  },

  heroArtwork: {
    alignSelf: "center",
    alignItems: "center",
    gap: spacing.lg,
  },

  radarOuter: {
    width: 218,
    height: 218,
    borderRadius: 109,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },

  radarMiddle: {
    width: 174,
    height: 174,
    borderRadius: 87,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },

  radarInner: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor:
      "rgba(200,241,105,0.13)",
    alignItems: "center",
    justifyContent: "center",
  },

  radarDotOne: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#C8F169",
    top: 28,
    right: 28,
  },

  radarDotTwo: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FFFFFF",
    bottom: 35,
    left: 20,
  },

  heroArtworkLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.full,
    backgroundColor: "#C8F169",
  },

  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.md,
  },

  metricCard: {
    flex: 1,
    minHeight: 176,
    gap: spacing.sm,
    padding: spacing.base,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  metricIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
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

  toolbar: {
    padding: spacing.lg,
    gap: spacing.lg,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  filterButton: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    backgroundColor: "#F7F8FA",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  filterSelected: {
    backgroundColor: "#176B60",
    borderColor: "#176B60",
  },

  incidentGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.base,
  },

  incidentCard: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.base,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  incidentHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  incidentIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
  },

  metadataRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },

  neutralBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: "#EDF1F5",
  },

  progressSection: {
    gap: spacing.sm,
  },

  progressTrack: {
    height: 9,
    borderRadius: radius.full,
    backgroundColor: "#EDF1F5",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: radius.full,
  },

  latestEvent: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#F7F8FA",
  },

  eventDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
  },

  attentionBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#FFF5DD",
  },

  recoveredBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#EAF7ED",
  },

  divider: {
    width: "100%",
    height: 1,
    backgroundColor: colors.border.light,
  },

  lifecycleCard: {
    padding: spacing.xl,
    gap: spacing.xl,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  sectionHeading: {
    gap: spacing.sm,
  },

  lifecycleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.md,
  },

  stageCard: {
    minHeight: 150,
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: "#F7F8FA",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  stageTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  stageIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  passportCard: {
    padding: spacing["2xl"],
    borderRadius: radius["3xl"],
    overflow: "hidden",
  },

  passportLayout: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing["2xl"],
  },

  passportMobile: {
    flexDirection: "column",
    alignItems: "stretch",
  },

  passportArtwork: {
    width: 160,
    height: 184,
    alignSelf: "center",
    borderRadius: radius["2xl"],
    backgroundColor: "#176B60",
    borderWidth: 2,
    borderColor:
      "rgba(200,241,105,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },

  passportIcon: {
    width: 110,
    height: 110,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(200,241,105,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },

  passportSeal: {
    position: "absolute",
    right: -10,
    bottom: -10,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#C8F169",
    borderWidth: 4,
    borderColor: "#122339",
    alignItems: "center",
    justifyContent: "center",
  },

  passportDivider: {
    height: 1,
    backgroundColor:
      "rgba(255,255,255,0.15)",
    marginVertical: spacing.md,
  },

  passportFeature: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },

  stateCard: {
    minHeight: 340,
    padding: spacing["2xl"],
    gap: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius["3xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  emptyIconOuter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#F1F8F3",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyIconInner: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyDescription: {
    maxWidth: 460,
    lineHeight: 25,
  },

  errorCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.base,
    padding: spacing.lg,
    backgroundColor: "#FFF9ED",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: "#F0DFB6",
  },

  attentionBanner: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: "#FFF9ED",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "#F0DFB6",
  },

  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
  },

  pagination: {
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.xl,
  },

  footer: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing["3xl"],
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
});