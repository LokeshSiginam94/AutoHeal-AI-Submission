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
  Share,
  Platform,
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
} from "../../../src/context/AuthContext";

import {
  getPassportById,
  getRecoveryTimeline,
  getRecoveryStatusLabel,
  getWorkflowLabel,
  isVerifiedRecoveryPassport,
} from "../../../src/services/api/recoveryService";

import type {
  RecoveryPassport,
  RecoveryTimelineEvent,
} from "../../../src/types/recovery";

import {
  formatDateTime,
  formatDuration,
} from "../../../src/utils/format";

import AppText from "../../../src/components/common/AppText";
import Button from "../../../src/components/common/Button";
import Logo from "../../../src/components/common/Logo";

import {
  colors,
  spacing,
  radius,
} from "../../../src/theme";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

const PALETTE = {
  navy: "#122339",
  dark: "#0B1829",
  teal: "#176B60",
  lime: "#C8F169",
  cream: "#F8F6F0",
  gold: "#C9A45C",
  success: "#16845B",
  warning: "#B7791F",
  error: "#C53030",
  purple: "#7554C8",
  blue: "#4263C7",
};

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

function IntegrityCard({
  title,
  description,
  value,
  icon,
}: {
  title: string;
  description: string;
  value: boolean | null;
  icon: IconName;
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
        styles.integrityCard,
        {
          backgroundColor: background,
        },
      ]}
    >
      <View style={styles.betweenRow}>
        <View style={styles.integrityIcon}>
          <Ionicons
            name={icon}
            size={27}
            color={accent}
          />
        </View>

        <Ionicons
          name={
            value === true
              ? "checkmark-circle"
              : value === false
                ? "close-circle"
                : "help-circle-outline"
          }
          size={27}
          color={accent}
        />
      </View>

      <AppText variant="h4">
        {title}
      </AppText>

      <AppText
        variant="caption"
        color={accent}
      >
        {value === true
          ? "REPORTED VERIFIED"
          : value === false
            ? "VERIFICATION FAILED"
            : "NOT ESTABLISHED"}
      </AppText>

      <AppText
        variant="bodySmall"
        muted
      >
        {description}
      </AppText>
    </View>
  );
}

function PassportCertificate({
  passport,
}: {
  passport: RecoveryPassport;
}) {
  const verified =
    isVerifiedRecoveryPassport(
      passport
    );

  return (
    <LinearGradient
      colors={[
        PALETTE.dark,
        PALETTE.navy,
        "#17483F",
      ]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.certificate}
    >
      <View style={styles.orbitOne} />

      <View style={styles.orbitTwo} />

      <View style={styles.certificateBorder}>
        <View style={styles.certificateTop}>
          <Logo
            size={32}
            variant="dark"
          />

          <View style={styles.documentLabel}>
            <Ionicons
              name="document-text-outline"
              size={18}
              color={PALETTE.gold}
            />

            <AppText
              variant="caption"
              color={PALETTE.gold}
            >
              RECOVERY RECORD
            </AppText>
          </View>
        </View>

        <View style={styles.certificateCenter}>
          <View style={styles.sealOuter}>
            <View style={styles.sealMiddle}>
              <View style={styles.sealInner}>
                <Ionicons
                  name={
                    verified
                      ? "shield-checkmark-outline"
                      : "document-text-outline"
                  }
                  size={56}
                  color={PALETTE.lime}
                />
              </View>
            </View>
          </View>

          <AppText
            variant="overline"
            color={PALETTE.gold}
            align="center"
          >
            THE AUTOHEAL SIGNATURE
          </AppText>

          <AppText
            variant="hero"
            color="#FFFFFF"
            align="center"
          >
            Recovery Passport
          </AppText>

          <AppText
            variant="body"
            color="#C7D8DD"
            align="center"
            style={styles.certificateDescription}
          >
            A transparent record of workflow
            recovery, recorded events and
            verification evidence.
          </AppText>

          <View style={styles.certificateStatus}>
            <Ionicons
              name={
                verified
                  ? "shield-checkmark"
                  : "information-circle-outline"
              }
              size={20}
              color={PALETTE.navy}
            />

            <AppText
              variant="label"
              color={PALETTE.navy}
            >
              {verified
                ? "Reported verified recovery"
                : getRecoveryStatusLabel(
                    passport.status
                  )}
            </AppText>
          </View>
        </View>

        <View style={styles.certificateDivider} />

        <View style={styles.certificateMetadata}>
          <View style={styles.metadataItem}>
            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              PASSPORT NUMBER
            </AppText>

            <AppText
              variant="h4"
              color="#FFFFFF"
              selectable
            >
              {passport.passportNumber}
            </AppText>
          </View>

          <View style={styles.metadataItem}>
            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              WORKFLOW
            </AppText>

            <AppText
              variant="h4"
              color="#FFFFFF"
            >
              {getWorkflowLabel(
                passport.workflow
              )}
            </AppText>
          </View>

          <View style={styles.metadataItem}>
            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              ISSUED ON
            </AppText>

            <AppText
              variant="label"
              color="#FFFFFF"
            >
              {formatDateTime(
                passport.issuedAt
              )}
            </AppText>
          </View>
        </View>

        <View style={styles.certificateDivider} />

        <View style={styles.certificateFooter}>
          <Ionicons
            name="pulse-outline"
            size={22}
            color={PALETTE.lime}
          />

          <AppText
            variant="caption"
            color="#C7D8DD"
            style={styles.flex}
          >
            AutoHeal recovery evidence record.
            This is not a cryptographically
            signed certificate.
          </AppText>
        </View>
      </View>
    </LinearGradient>
  );
}

function PassportDashboard({
  passportId,
}: {
  passportId: string;
}) {
  const router = useRouter();

  const { width } =
    useWindowDimensions();

  const desktop = width >= 1050;

  const mobile = width < 768;

  const [passport, setPassport] =
    useState<RecoveryPassport | null>(
      null
    );

  const [timeline, setTimeline] = useState<RecoveryTimelineEvent[] | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [sharing, setSharing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [notice, setNotice] =
    useState<string | null>(null);

  const [fetchedAt, setFetchedAt] =
    useState<string | null>(null);

  const controllerRef =
    useRef<AbortController | null>(
      null
    );

  const versionRef = useRef(0);

  const requestLock = useRef(false);

  const shareLock = useRef(false);

  const mountedRef = useRef(true);

  const loadPassport = useCallback(
    async (
      refresh = false
    ): Promise<void> => {
      controllerRef.current?.abort();

      const controller =
        new AbortController();

      controllerRef.current =
        controller;

      const version =
        ++versionRef.current;

      requestLock.current = true;

      setLoading(!refresh);

      setRefreshing(refresh);

      setError(null);

      setNotice(null);

      try {
        if (
          !/^[A-Za-z0-9_-]{1,128}$/.test(
            passportId
          )
        ) {
          throw new Error(
            "Invalid passport reference."
          );
        }

        const result =
          await getPassportById(
            passportId,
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

        if (
          !result ||
          result.id !== passportId
        ) {
          throw new Error(
            "Passport reference mismatch."
          );
        }

        const events = await getRecoveryTimeline(result.incidentId, {
          signal: controller.signal,
        }).catch(() => null);
        if (controller.signal.aborted || version !== versionRef.current) return;
        setTimeline(events);
        setPassport(result);

        setFetchedAt(
          new Date().toISOString()
        );
      } catch {
        if (
          controller.signal.aborted ||
          version !== versionRef.current
        ) {
          return;
        }

        setTimeline(null);
        setPassport(null);

        setFetchedAt(null);

        setError(
          "The Recovery Passport could not be retrieved. The record may be unavailable, or the recovery service may not be connected."
        );
      } finally {
        if (
          !controller.signal.aborted &&
          version === versionRef.current
        ) {
          requestLock.current = false;

          setLoading(false);

          setRefreshing(false);
        }
      }
    },
    [passportId]
  );

  useEffect(() => {
    mountedRef.current = true;

    void loadPassport();

    return () => {
      mountedRef.current = false;

      versionRef.current += 1;

      controllerRef.current?.abort();

      requestLock.current = false;
    };
  }, [loadPassport]);

  function handleRefresh(): void {
    if (
      loading ||
      refreshing ||
      requestLock.current
    ) {
      return;
    }

    void loadPassport(true);
  }

  function handleBack(): void {
    if (passport?.incidentId) {
      router.replace(
        `/recovery/${encodeURIComponent(
          passport.incidentId
        )}` as Href
      );

      return;
    }

    router.replace(
      "/recovery" as Href
    );
  }

  async function handleShare(): Promise<void> {
    if (
      !passport ||
      sharing ||
      refreshing ||
      shareLock.current
    ) {
      return;
    }

    shareLock.current = true;

    setSharing(true);

    setNotice(null);

    const verified =
      isVerifiedRecoveryPassport(
        passport
      );

    const verification =
      passport.verification;

    const checks =
      verification?.checks ?? [];

    const passedChecks =
      checks.filter(
        (check) => check.passed
      ).length;

    const evidenceLabel = (
      value: boolean | null
    ): string =>
      value === true
        ? "Reported verified"
        : value === false
          ? "Failed"
          : "Not established";

    const message = [
      "AUTOHEAL AI",
      "Recovery Passport Summary",
      "",
      `Passport: ${passport.passportNumber}`,
      `Workflow: ${getWorkflowLabel(
        passport.workflow
      )}`,
      `Status: ${getRecoveryStatusLabel(
        passport.status
      )}`,
      `Recovery verification: ${
        verified
          ? "Reported verified"
          : "Not established"
      }`,
      `Recovery duration: ${
        passport.recoveryDurationMs !== null
          ? formatDuration(
              passport.recoveryDurationMs
            )
          : "Not recorded"
      }`,
      `Recorded checks passed: ${passedChecks}/${checks.length}`,
      `Payment verification: ${evidenceLabel(
        passport.paymentVerified
      )}`,
      `Duplicate charge prevention: ${evidenceLabel(
        passport.duplicateChargePrevented
      )}`,
      `Order integrity: ${evidenceLabel(
        passport.orderIntegrityVerified
      )}`,
      `Issued: ${formatDateTime(
        passport.issuedAt
      )}`,
      "",
      "Backend-reported recovery evidence.",
      "Not a cryptographically signed certificate.",
      "",
      "AutoHeal AI — Built for resilience.",
    ].join("\n");

    try {
      if (Platform.OS === "web") {
        if (typeof navigator === "undefined" || !navigator.clipboard) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(message);
        if (mountedRef.current) setNotice("Recovery Passport summary copied to clipboard.");
      } else {
        await Share.share({ title: "AutoHeal Recovery Passport", message });
      }
    } catch {
      if (mountedRef.current) {
        setNotice(
          "Sharing is unavailable on this device or browser. You can select the passport reference manually."
        );
      }
    } finally {
      shareLock.current = false;

      if (mountedRef.current) {
        setSharing(false);
      }
    }
  }

  function renderMetrics(
    current: RecoveryPassport
  ) {
    const checks =
      current.verification?.checks ?? [];

    const passed =
      checks.filter(
        (check) => check.passed
      ).length;

    const metrics: {
      title: string;
      value: string;
      icon: IconName;
      accent: string;
    }[] = [
      {
        title: "Recovery duration",

        value:
          current.recoveryDurationMs !== null
            ? formatDuration(
                current.recoveryDurationMs
              )
            : "Not recorded",

        icon: "timer-outline",

        accent: PALETTE.blue,
      },
      {
        title: "Recorded events",

        value:
          timeline === null ? "Unavailable" : String(timeline.length),

        icon: "git-branch-outline",

        accent: PALETTE.purple,
      },
      {
        title: "Passed checks",

        value:
          checks.length > 0
            ? `${passed}/${checks.length}`
            : "Unavailable",

        icon: "shield-checkmark-outline",

        accent: PALETTE.teal,
      },
      {
        title: "Recovery outcome",

        value: getRecoveryStatusLabel(
          current.status
        ),

        icon: "pulse-outline",

        accent:
          current.status === "recovered"
            ? PALETTE.success
            : PALETTE.warning,
      },
    ];

    return (
      <View style={styles.metricGrid}>
        {metrics.map((metric) => (
          <View
            key={metric.title}
            style={[
              styles.metricCard,
              {
                width:
                  mobile
                    ? "48.5%"
                    : "24%",
              },
            ]}
          >
            <View style={styles.metricIcon}>
              <Ionicons
                name={metric.icon}
                size={26}
                color={metric.accent}
              />
            </View>

            <AppText
              variant="caption"
              muted
            >
              {metric.title}
            </AppText>

            <AppText
              variant="h3"
              color={metric.accent}
            >
              {metric.value}
            </AppText>
          </View>
        ))}
      </View>
    );
  }

  function renderRecoveryStory(
    current: RecoveryPassport
  ) {
    return (
      <SectionCard
        title="The recovery story"
        icon="book-outline"
      >
        <View style={styles.storyCard}>
          <View style={styles.storyHeading}>
            <View style={styles.issueIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={25}
                color={PALETTE.warning}
              />
            </View>

            <View style={styles.flex}>
              <AppText
                variant="overline"
                color={PALETTE.warning}
              >
                CHAPTER 01
              </AppText>

              <AppText variant="h4">
                What went wrong
              </AppText>
            </View>
          </View>

          <AppText
            variant="body"
            muted
          >
            {current.issueSummary}
          </AppText>
        </View>

        <View style={styles.storyConnector}>
          <Ionicons
            name="arrow-down"
            size={23}
            color={PALETTE.teal}
          />
        </View>

        <View style={styles.storyCard}>
          <View style={styles.storyHeading}>
            <View style={styles.resolutionIcon}>
              <Ionicons
                name="pulse-outline"
                size={25}
                color={PALETTE.teal}
              />
            </View>

            <View style={styles.flex}>
              <AppText
                variant="overline"
                color={PALETTE.teal}
              >
                CHAPTER 02
              </AppText>

              <AppText variant="h4">
                Recovery response
              </AppText>
            </View>
          </View>

          <AppText
            variant="body"
            muted
          >
            {current.resolutionSummary}
          </AppText>
        </View>
      </SectionCard>
    );
  }

  function renderTimeline() {
    return (
      <SectionCard title="Recovery journey" icon="git-branch-outline">
        <AppText variant="bodySmall" muted>
          Recorded incident events, not individual execution actions.
        </AppText>
        {timeline === null || timeline.length === 0 ? (
          <AppText variant="bodySmall" muted>
            {timeline === null ? "Timeline unavailable. Refresh to retry." : "No events recorded."}
          </AppText>
        ) : timeline.map((event, index) => (
          <View key={event.id} style={styles.actionRow}>
            <View style={styles.actionRail}>
              <View style={styles.actionNumber}>
                <AppText variant="label">{index + 1}</AppText>
              </View>
              {index < timeline.length - 1 && <View style={styles.actionLine} />}
            </View>
            <View style={styles.actionContent}>
              <AppText variant="h4">{event.title}</AppText>
              <AppText variant="caption">{getRecoveryStatusLabel(event.status)}</AppText>
              <AppText variant="bodySmall" muted>{event.description}</AppText>
              <AppText variant="caption" muted>{formatDateTime(event.timestamp)}</AppText>
            </View>
          </View>
        ))}
      </SectionCard>
    );
  }

  function renderVerification(
    current: RecoveryPassport
  ) {
    const verification =
      current.verification;

    const checks =
      verification?.checks ?? [];

    const passed =
      checks.filter(
        (check) => check.passed
      ).length;

    const allPassed =
      verification?.passed === true &&
      checks.length > 0 &&
      passed === checks.length;

    const percentage =
      checks.length > 0
        ? (passed / checks.length) * 100
        : 0;

    return (
      <SectionCard
        title="Verification report"
        icon="shield-checkmark-outline"
      >
        <View
          style={[
            styles.verificationBanner,
            {
              backgroundColor:
                allPassed
                  ? "#EAF7ED"
                  : "#F7F8FA",
            },
          ]}
        >
          <Ionicons
            name={
              allPassed
                ? "shield-checkmark-outline"
                : "shield-outline"
            }
            size={38}
            color={
              allPassed
                ? PALETTE.success
                : colors.text.muted
            }
          />

          <View style={styles.flex}>
            <AppText variant="h4">
              {allPassed
                ? "Reported checks passed"
                : "Verification not established"}
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {checks.length > 0
                ? `${passed} of ${checks.length} checks passed`
                : "No verification checks recorded"}
            </AppText>
          </View>
        </View>

        {checks.length > 0 && (
          <View style={styles.progressSection}>
            <View style={styles.betweenRow}>
              <AppText
                variant="caption"
                muted
              >
                Recorded check pass rate
              </AppText>

              <AppText
                variant="label"
                color={PALETTE.teal}
              >
                {Math.round(percentage)}%
              </AppText>
            </View>

            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: percentage,
              }}
              style={styles.progressTrack}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${percentage}%`,
                  },
                ]}
              />
            </View>
          </View>
        )}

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
              size={25}
              color={
                check.passed
                  ? PALETTE.success
                  : PALETTE.error
              }
            />

            <View style={styles.flex}>
              <AppText variant="label">
{check.name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}
              </AppText>

              <AppText
                variant="bodySmall"
                muted
              >
                {check.message}
              </AppText>

              <AppText
                variant="caption"
                color={
                  check.passed
                    ? PALETTE.success
                    : PALETTE.error
                }
              >
                {check.passed
                  ? "PASSED"
                  : "FAILED"}
              </AppText>
            </View>
          </View>
        ))}

        {verification && (
          <DetailRow
            label="Verification recorded at"
            value={formatDateTime(
              verification.verifiedAt
            )}
          />
        )}
      </SectionCard>
    );
  }

  function renderIntegrity(
    current: RecoveryPassport
  ) {
    return (
      <SectionCard
        title="Transaction integrity"
        icon="lock-closed-outline"
      >
        <IntegrityCard
          title="Payment verification"
          description="Recorded evidence concerning the payment outcome."
          value={current.paymentVerified}
          icon="card-outline"
        />

        <IntegrityCard
          title="Duplicate charge prevention"
          description="Recorded evidence concerning prevention of repeated charges."
          value={
            current.duplicateChargePrevented
          }
          icon="copy-outline"
        />

        <IntegrityCard
          title="Order integrity"
          description="Recorded evidence concerning the consistency of the recovered order."
          value={
            current.orderIntegrityVerified
          }
          icon="cube-outline"
        />

        <AppText
          variant="caption"
          muted
        >
          Missing evidence is not treated
          as successful verification.
          These results are reported by
          the recovery backend.
        </AppText>
      </SectionCard>
    );
  }

  function renderDocumentDetails(
    current: RecoveryPassport
  ) {
    return (
      <SectionCard
        title="Passport information"
        icon="finger-print-outline"
      >
        <DetailRow
          label="Passport number"
          value={current.passportNumber}
        />

        <DetailRow
          label="Document reference"
          value={current.id}
        />

        <DetailRow
          label="Incident reference"
          value={current.incidentId}
        />

        <DetailRow
          label="Affected workflow"
          value={getWorkflowLabel(
            current.workflow
          )}
        />

        <DetailRow
          label="Recovery outcome"
          value={getRecoveryStatusLabel(
            current.status
          )}
        />

        <DetailRow
          label="Issued at"
          value={formatDateTime(
            current.issuedAt
          )}
        />

        <DetailRow
          label="Document type"
          value="Recovery evidence record"
        />

        <DetailRow
          label="Digital signature"
          value="Not implemented"
        />

        <Button
          title="View original incident"
          variant="outline"
          fullWidth
          onPress={handleBack}
          leftIcon={
            <Ionicons
              name="pulse-outline"
              size={20}
              color={PALETTE.teal}
            />
          }
        />
      </SectionCard>
    );
  }

  function renderEvidenceNotice() {
    return (
      <View style={styles.evidenceNotice}>
        <Ionicons
          name="information-circle-outline"
          size={28}
          color={PALETTE.teal}
        />

        <View style={styles.flex}>
          <AppText variant="h4">
            Evidence, not assumptions.
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            This passport presents recovery
            evidence retrieved from AutoHeal's
            backend. It does not independently
            prove settlement, guarantee future
            reliability or establish cryptographic
            authenticity.
          </AppText>
        </View>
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
            Recovery details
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
          <View style={styles.toolbar}>
            <View style={styles.flex}>
              <AppText
                variant="caption"
                muted
              >
                Home / Recovery / Passport
              </AppText>

              <AppText variant="h3">
                Recovery evidence document
              </AppText>
            </View>

            <View style={styles.toolbarActions}>
              <Button
                title="Refresh"
                variant="outline"
                size="sm"
                loading={refreshing}
                disabled={
                  loading ||
                  refreshing ||
                  sharing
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

              {passport && (
                <Button
                  title="Share summary"
                  size="sm"
                  loading={sharing}
                  disabled={
                    sharing ||
                    refreshing
                  }
                  onPress={() => {
                    void handleShare();
                  }}
                  leftIcon={
                    <Ionicons
                      name="share-social-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                  }
                />
              )}
            </View>
          </View>

          {notice && (
            <View
              accessibilityRole="alert"
              style={styles.noticeCard}
            >
              <Ionicons
                name="information-circle-outline"
                size={23}
                color={PALETTE.teal}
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

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator
                size="large"
                color={PALETTE.teal}
              />

              <AppText variant="h3">
                Retrieving Recovery Passport...
              </AppText>

              <AppText
                variant="bodySmall"
                muted
                align="center"
              >
                Loading recorded recovery
                and verification evidence.
              </AppText>
            </View>
          ) : error || !passport ? (
            <View style={styles.stateCard}>
              <Ionicons
                name="document-outline"
                size={58}
                color={PALETTE.warning}
              />

              <AppText
                variant="h2"
                align="center"
              >
                Passport unavailable
              </AppText>

              <AppText
                variant="bodySmall"
                muted
                align="center"
                style={styles.stateDescription}
              >
                {error ??
                  "No recovery evidence document was found."}
              </AppText>

              <Button
                title="Try again"
                onPress={() => {
                  void loadPassport();
                }}
              />

              <Button
                title="Back to Recovery Center"
                variant="outline"
                onPress={() => {
                  router.replace(
                    "/recovery" as Href
                  );
                }}
              />
            </View>
          ) : (
            <>
              <PassportCertificate
                passport={passport}
              />

              {renderMetrics(passport)}

              <View
                style={[
                  styles.contentLayout,
                  desktop &&
                    styles.contentDesktop,
                ]}
              >
                <View style={styles.mainColumn}>
                  {renderRecoveryStory(
                    passport
                  )}

                  {renderTimeline()}

                  {renderVerification(
                    passport
                  )}
                </View>

                <View
                  style={[
                    styles.sideColumn,
                    desktop &&
                      styles.sideColumnDesktop,
                  ]}
                >
                  {renderIntegrity(
                    passport
                  )}

                  {renderDocumentDetails(
                    passport
                  )}

                  {renderEvidenceNotice()}
                </View>
              </View>

              {fetchedAt && (
                <AppText
                  variant="caption"
                  muted
                  align="center"
                >
                  Evidence retrieved:{" "}
                  {formatDateTime(
                    fetchedAt
                  )}
                </AppText>
              )}

              <View style={styles.signatureBanner}>
                <Ionicons
                  name="pulse-outline"
                  size={34}
                  color={PALETTE.lime}
                />

                <View style={styles.flex}>
                  <AppText
                    variant="h3"
                    color="#FFFFFF"
                  >
                    Recovery deserves proof.
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    color="#C7D8DD"
                  >
                    Detect. Diagnose. Heal.
                    Verify. Document.
                  </AppText>
                </View>
              </View>
            </>
          )}

          <View style={styles.footer}>
            <Logo size={24} />

            <AppText
              variant="caption"
              muted
              align="center"
            >
              AutoHeal AI — Recovery Passport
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

export default function RecoveryPassportScreen() {
  const router = useRouter();

  const auth = useAuth();

  const params =
    useLocalSearchParams<{
      id: string;
    }>();

  const passportId =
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
        <PassportDashboard
          key={`${auth.user.id}:${passportId}`}
          passportId={passportId}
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

  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  toolbarActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },

  certificate: {
    padding: spacing.base,
    borderRadius: radius["3xl"],
    overflow: "hidden",
  },

  certificateBorder: {
    padding: spacing.lg,
    gap: spacing.xl,
    borderWidth: 1,
    borderColor:
      "rgba(201,164,92,0.55)",
    borderRadius: radius["2xl"],
  },

  certificateTop: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  documentLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor:
      "rgba(201,164,92,0.35)",
  },

  certificateCenter: {
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing["2xl"],
  },

  certificateDescription: {
    maxWidth: 580,
    lineHeight: 25,
  },

  sealOuter: {
    width: 152,
    height: 152,
    borderRadius: 76,
    borderWidth: 1,
    borderColor: PALETTE.gold,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.base,
  },

  sealMiddle: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1,
    borderColor:
      "rgba(201,164,92,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },

  sealInner: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor:
      "rgba(200,241,105,0.10)",
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },

  certificateStatus: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    backgroundColor: PALETTE.lime,
    marginTop: spacing.md,
  },

  certificateDivider: {
    width: "100%",
    height: 1,
    backgroundColor:
      "rgba(201,164,92,0.30)",
  },

  certificateMetadata: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: spacing.xl,
  },

  metadataItem: {
    flexGrow: 1,
    minWidth: 160,
    gap: spacing.sm,
  },

  certificateFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  orbitOne: {
    position: "absolute",
    width: 700,
    height: 700,
    borderRadius: 350,
    borderWidth: 1,
    borderColor:
      "rgba(201,164,92,0.13)",
    top: -350,
    right: -250,
  },

  orbitTwo: {
    position: "absolute",
    width: 550,
    height: 550,
    borderRadius: 275,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.10)",
    bottom: -300,
    left: -180,
  },

  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.md,
  },

  metricCard: {
    minHeight: 150,
    padding: spacing.base,
    gap: spacing.md,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  metricIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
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
    padding: spacing.lg,
    gap: spacing.base,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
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
    width: "100%",
    height: 1,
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

  betweenRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  storyCard: {
    padding: spacing.lg,
    gap: spacing.base,
    backgroundColor: "#F7F8FA",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  storyHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  issueIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: "#FFF5DD",
    alignItems: "center",
    justifyContent: "center",
  },

  resolutionIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  storyConnector: {
    alignItems: "center",
    justifyContent: "center",
  },

  actionRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.base,
  },

  actionRail: {
    width: 42,
    alignItems: "center",
  },

  actionNumber: {
    width: 40,
    height: 40,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  actionLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#D8E7DE",
  },

  actionContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },

  verificationBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.xl,
  },

  progressSection: {
    gap: spacing.sm,
  },

  progressTrack: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor: "#EDF1F5",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    backgroundColor: PALETTE.teal,
    borderRadius: radius.full,
  },

  checkRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },

  integrityCard: {
    padding: spacing.base,
    gap: spacing.md,
    borderRadius: radius.xl,
  },

  integrityIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  evidenceNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: "#EAF5EF",
    borderRadius: radius.xl,
  },

  neutralBox: {
    padding: spacing.base,
    backgroundColor: "#F7F8FA",
    borderRadius: radius.lg,
  },

  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    backgroundColor: "#EAF5EF",
    borderRadius: radius.lg,
  },

  stateCard: {
    minHeight: 360,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing["2xl"],
    gap: spacing.lg,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  stateDescription: {
    maxWidth: 480,
    lineHeight: 24,
  },

  signatureBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.xl,
    backgroundColor: PALETTE.navy,
    borderRadius: radius["2xl"],
  },

  footer: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing["3xl"],
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
});