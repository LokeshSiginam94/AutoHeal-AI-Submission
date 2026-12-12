
import React, {
  useEffect,
  useState,
  useRef,
} from "react";

import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  Ionicons,
} from "@expo/vector-icons";

import {
  LinearGradient,
} from "expo-linear-gradient";

import {
  useRouter,
  type Href,
} from "expo-router";

import {
  useAuth,
} from "../src/context/AuthContext";

import {
  passportService,
  type LivePassportSummary,
  type LiveRecoveryPassport,
} from "../src/services/api/passportService";

// ============================================================
// AUTOHEAL AI 3.0
// CUSTOMER RECOVERY PASSPORT EXPERIENCE
// ============================================================

const C = {
  dark: "#0B1829",
  navy: "#122339",
  teal: "#176B60",
  lime: "#C8F169",
  white: "#FFFFFF",
  background: "#F4F6F8",
  border: "#E1E7EB",
  muted: "#657587",
  lightMuted: "#B7C9D4",
  green: "#EAF5EF",
  error: "#B42318",
  warning: "#FFF5DD",
};

const CHECK_LABELS: Record<string, string> = {
  checkoutCompleted: "Checkout completed",
  singlePayment: "Exactly one payment",
  singleCapture: "Exactly one capture",
  paymentVerified: "Payment verified",
  singleOrder: "Exactly one order",
  orderConfirmed: "Order confirmed",
  paymentOrderLinked: "Payment linked to order",
  financialConsistency: "Financial consistency",
  orderItemsVerified: "Order items verified",
  inventoryConsumed: "Inventory confirmed",
  recoveryIdentityVerified: "Recovery identity verified",
  guardianEvidenceVerified: "Guardian evidence verified",
  simulatedOnly: "Simulation safety enforced",
};

function formatDate(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// ============================================================
// SHARED UI COMPONENTS
// ============================================================

function ActionButton({
  title,
  onPress,
  disabled = false,
  secondary = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        disabled && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          secondary && { color: C.teal },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function SafetyRow({
  title,
  dark = false,
}: {
  title: string;
  dark?: boolean;
}) {
  return (
    <View style={styles.safetyRow}>
      <Ionicons
        name="checkmark-circle"
        size={21}
        color={dark ? C.lime : C.teal}
      />

      <Text
        style={[
          styles.body,
          styles.flex,
          dark && { color: C.white },
        ]}
      >
        {title}
      </Text>
    </View>
  );
}

function Metric({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>
        {value}
      </Text>

      <Text style={styles.metricLabel}>
        {label}
      </Text>
    </View>
  );
}

function LoadingState() {
  return (
    <View style={styles.stateCard}>
      <ActivityIndicator
        size="large"
        color={C.teal}
      />

      <Text style={styles.sectionTitle}>
        Retrieving your recovery evidence
      </Text>

      <Text style={styles.muted}>
        Checking verified Passport records.
      </Text>
    </View>
  );
}

// ============================================================
// PASSPORT CERTIFICATE
// ============================================================

function PassportCertificate({
  passport,
}: {
  passport: LiveRecoveryPassport;
}) {
  const financial = passport.financialIntegrity;

  return (
    <LinearGradient
      colors={[
        C.dark,
        C.navy,
        "#164E49",
      ]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.certificate}
    >
      <View style={styles.certificateHeader}>
        <View style={styles.shield}>
          <Ionicons
            name="shield-checkmark-outline"
            size={35}
            color={C.lime}
          />
        </View>

        <View style={styles.flex}>
          <Text style={styles.eyebrow}>
            AUTOHEAL INTELLIGENCE
          </Text>

          <Text style={styles.certificateTitle}>
            Recovery Passport
          </Text>
        </View>
      </View>

      <View style={styles.verifiedBadge}>
        <Ionicons
          name="checkmark-circle"
          size={17}
          color={C.lime}
        />

        <Text style={styles.verifiedText}>
          INDEPENDENTLY VERIFIED
        </Text>
      </View>

      <View style={styles.darkDivider} />

      <Text style={styles.lightCaption}>
        SIMULATED TRANSACTION RECOVERED
      </Text>

      <Text style={styles.amount}>
        {passportService.formatAmount(
          financial.recoveredAmountMinor
        )}
      </Text>

      <Text style={styles.lightBody}>
        {passport.customerSummary}
      </Text>

      <View style={styles.metrics}>
        <Metric
          value={String(
            financial.paymentCount
          ).padStart(2, "0")}
          label="Payment"
        />

        <Metric
          value={String(
            financial.captureCount
          ).padStart(2, "0")}
          label="Capture"
        />

        <Metric
          value={String(
            financial.orderCount
          ).padStart(2, "0")}
          label="Order"
        />
      </View>

      <SafetyRow
        title="Original payment preserved"
        dark
      />

      <SafetyRow
        title="No additional payment created"
        dark
      />

      <SafetyRow
        title="Independent verification passed"
        dark
      />

      <View style={styles.darkDivider} />

      <Text style={styles.lightCaption}>
        PASSPORT NUMBER
      </Text>

      <Text
        selectable
        style={styles.reference}
      >
        {passport.passportNumber}
      </Text>

      <Text style={styles.lightCaption}>
        Verified {formatDate(passport.verifiedAt)}
      </Text>
    </LinearGradient>
  );
}

// ============================================================
// RECOVERY TIMELINE
// ============================================================

function RecoveryJourney({
  passport,
}: {
  passport: LiveRecoveryPassport;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrowDark}>
        TRANSPARENT RECOVERY
      </Text>

      <Text style={styles.sectionTitle}>
        Your recovery journey
      </Text>

      <Text style={styles.muted}>
        Customer-visible events from your
        verified recovery record.
      </Text>

      {passport.timeline.length === 0 && (
        <Text style={styles.muted}>
          No customer-visible events available.
        </Text>
      )}

      {passport.timeline.map((event, index) => (
        <View
          key={event.id}
          style={styles.timelineRow}
        >
          <View style={styles.timelineRail}>
            <View style={styles.timelineIcon}>
              <Ionicons
                name="checkmark"
                size={17}
                color={C.white}
              />
            </View>

            {index <
              passport.timeline.length - 1 && (
              <View style={styles.timelineLine} />
            )}
          </View>

          <View style={styles.timelineContent}>
            <Text style={styles.itemTitle}>
              {event.title}
            </Text>

            {!!event.description && (
              <Text style={styles.body}>
                {event.description}
              </Text>
            )}

            <Text style={styles.caption}>
              {formatDate(event.timestamp)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

// ============================================================
// SAFETY VERIFICATION
// ============================================================

function VerificationPanel({
  passport,
}: {
  passport: LiveRecoveryPassport;
}) {
  const [expanded, setExpanded] =
    useState(false);

  const checks = Object.entries(
    passport.verification.checks
  );

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Ionicons
          name="shield-checkmark-outline"
          size={28}
          color={C.teal}
        />

        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>
            Safety verification
          </Text>

          <Text style={styles.muted}>
            {checks.length}/{checks.length}
            {" checks passed"}
          </Text>
        </View>
      </View>

      <View style={styles.successPanel}>
        <SafetyRow title="Guardian approved" />

        <SafetyRow
          title="Independent verification passed"
        />

        <SafetyRow
          title="Inventory confirmed"
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() =>
          setExpanded((value) => !value)
        }
        style={styles.expandButton}
      >
        <Text style={styles.link}>
          {expanded
            ? "Hide verification checks"
            : "View all verification checks"}
        </Text>

        <Ionicons
          name={
            expanded
              ? "chevron-up"
              : "chevron-down"
          }
          size={20}
          color={C.teal}
        />
      </Pressable>

      {expanded && (
        <View style={styles.checkList}>
          {checks.map(([key]) => (
            <SafetyRow
              key={key}
              title={CHECK_LABELS[key] ?? key}
            />
          ))}
        </View>
      )}
    </View>
  );
}

// ============================================================
// INTERACTIVE SHA-256 VERIFICATION
// ============================================================

function IntegrityPanel({
  passport,
}: {
  passport: LiveRecoveryPassport;
}) {
  const [checking, setChecking] =
    useState(false);

  const [checkedAt, setCheckedAt] =
    useState<string | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const controllerRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  async function verify(): Promise<void> {
    if (controllerRef.current) {
      return;
    }

    const controller = new AbortController();

    controllerRef.current = controller;

    setChecking(true);
    setError(null);
    setCheckedAt(null);

    try {
      const result =
        await passportService.verify(
          passport.id,
          passport.integrity.contentHash,
          {
            signal: controller.signal,
          }
        );

      if (!controller.signal.aborted) {
        setCheckedAt(result.checkedAt);
      }
    } catch {
      if (!controller.signal.aborted) {
        setError(
          "Integrity could not be confirmed. " +
          "Please retry."
        );
      }
    } finally {
      if (
        controllerRef.current === controller
      ) {
        controllerRef.current = null;
      }

      if (!controller.signal.aborted) {
        setChecking(false);
      }
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Ionicons
          name="finger-print-outline"
          size={30}
          color={C.teal}
        />

        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>
            Content integrity
          </Text>

          <Text style={styles.muted}>
            SHA-256 verification
          </Text>
        </View>
      </View>

      <Text style={styles.body}>
        Recheck the stored recovery record
        against its original content hash.
      </Text>

      <View style={styles.hashBox}>
        <Text style={styles.caption}>
          SHA-256 CONTENT HASH
        </Text>

        <Text
          selectable
          style={styles.hash}
        >
          {passport.integrity.contentHash}
        </Text>
      </View>

      <ActionButton
        title={
          checking
            ? "Verifying integrity..."
            : "Verify Passport integrity"
        }
        disabled={checking}
        onPress={() => void verify()}
      />

      {!!checkedAt && (
        <View style={styles.successPanel}>
          <SafetyRow
            title="Content integrity confirmed"
          />

          <Text style={styles.caption}>
            {formatDate(checkedAt)}
          </Text>
        </View>
      )}

      {!!error && (
        <Text
          accessibilityLiveRegion="polite"
          style={styles.error}
        >
          {error}
        </Text>
      )}

      <Text style={styles.caption}>
        Server-side content integrity check.
        This is not a digital signature or
        independent third-party certification.
      </Text>
    </View>
  );
}

// ============================================================
// PASSPORT LIST ITEM
// ============================================================

function PassportListItem({
  passport,
  selected,
  onPress,
}: {
  passport: LivePassportSummary;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.listItem,
        selected && styles.selectedItem,
      ]}
    >
      <View style={styles.listIcon}>
        <Ionicons
          name="document-text-outline"
          size={25}
          color={C.teal}
        />
      </View>

      <View style={styles.flex}>
        <Text style={styles.itemTitle}>
          {passportService.formatAmount(
            passport.financialIntegrity
              .recoveredAmountMinor
          )}
        </Text>

        <Text style={styles.caption}>
          {formatDate(passport.verifiedAt)}
        </Text>

        <Text style={styles.smallVerified}>
          Verified recovery
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={20}
        color={C.muted}
      />
    </Pressable>
  );
}

// ============================================================
// AUTHENTICATED PASSPORT CONTENT
// ============================================================

function PassportContent() {
  const { width } = useWindowDimensions();

  const desktop = width >= 1000;

  const [records, setRecords] = useState<
    LivePassportSummary[]
  >([]);

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [passport, setPassport] =
    useState<LiveRecoveryPassport | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [detailLoading, setDetailLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [detailError, setDetailError] =
    useState<string | null>(null);

  const [revision, setRevision] =
    useState(0);

  const [detailRevision, setDetailRevision] =
    useState(0);

  const [page, setPage] = useState(1);

  const [hasNextPage, setHasNextPage] =
    useState(false);

  // Load Passport list from the real API.

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError(null);
    setRecords([]);
    setSelectedId(null);
    setPassport(null);
    setHasNextPage(false);

    async function load(): Promise<void> {
      try {
        const result =
          await passportService.list(
            page,
            20,
            {
              signal: controller.signal,
            }
          );

        if (controller.signal.aborted) {
          return;
        }

        setRecords(result.passports);

        setHasNextPage(result.hasNextPage);

        setSelectedId(
          result.passports[0]?.id ?? null
        );
      } catch {
        if (!controller.signal.aborted) {
          setError(
            "Unable to load your Recovery " +
            "Passports. Check your connection " +
            "and try again."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      controller.abort();
    };
  }, [revision, page]);

  // Load the selected full Passport.

  useEffect(() => {
    setPassport(null);
    setDetailError(null);

    if (!selectedId) {
      setDetailLoading(false);
      return;
    }

    const controller = new AbortController();

    setDetailLoading(true);

    async function loadDetail(): Promise<void> {
      try {
        const result =
          await passportService.getById(
            selectedId!,
            {
              signal: controller.signal,
            }
          );

        if (!controller.signal.aborted) {
          setPassport(result);
        }
      } catch {
        if (!controller.signal.aborted) {
          setDetailError(
            "This Passport could not be verified. " +
            "Please retry."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      }
    }

    void loadDetail();

    return () => {
      controller.abort();
    };
  }, [selectedId, detailRevision]);

  if (loading) {
    return <LoadingState />;
  }

  if (error) {
    return (
      <View style={styles.stateCard}>
        <Ionicons
          name="alert-circle-outline"
          size={42}
          color={C.error}
        />

        <Text style={styles.error}>
          {error}
        </Text>

        <ActionButton
          title="Try again"
          onPress={() =>
            setRevision((value) => value + 1)
          }
        />
      </View>
    );
  }

  if (records.length === 0) {
    return (
      <View style={styles.stateCard}>
        <Ionicons
          name="shield-outline"
          size={54}
          color={C.teal}
        />

        <Text style={styles.sectionTitle}>
          No Recovery Passports yet
        </Text>

        <Text style={styles.muted}>
          A Passport becomes available when
          an eligible interrupted transaction
          is successfully recovered and verified.
        </Text>

        {page > 1 && (
          <ActionButton
            title="Previous page"
            onPress={() =>
              setPage((value) => value - 1)
            }
          />
        )}

        <ActionButton
          title="Refresh Passports"
          secondary
          onPress={() =>
            setRevision((value) => value + 1)
          }
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.contentLayout,
        desktop && styles.desktopLayout,
      ]}
    >
      <View
        style={[
          styles.sidebar,
          desktop && { width: 300 },
        ]}
      >
        <View style={styles.card}>
          <View style={styles.row}>
            <Text
              style={[
                styles.sectionTitle,
                styles.flex,
              ]}
            >
              Your Passports
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh Passports"
              onPress={() =>
                setRevision(
                  (value) => value + 1
                )
              }
            >
              <Ionicons
                name="refresh-outline"
                size={23}
                color={C.teal}
              />
            </Pressable>
          </View>

          {records.map((record) => (
            <PassportListItem
              key={record.id}
              passport={record}
              selected={
                record.id === selectedId
              }
              onPress={() => {
                if (record.id !== selectedId) {
                  setPassport(null);
                  setSelectedId(record.id);
                }
              }}
            />
          ))}

          <Text style={styles.caption}>
            Page {page}
          </Text>

          {page > 1 && (
            <ActionButton
              title="Previous page"
              secondary
              onPress={() =>
                setPage((value) => value - 1)
              }
            />
          )}

          {hasNextPage && (
            <ActionButton
              title="Next page"
              secondary
              onPress={() =>
                setPage((value) => value + 1)
              }
            />
          )}
        </View>
      </View>

      <View style={styles.detailColumn}>
        {detailLoading && <LoadingState />}

        {!!detailError && (
          <View style={styles.stateCard}>
            <Text style={styles.error}>
              {detailError}
            </Text>

            <ActionButton
              title="Retry verification"
              onPress={() =>
                setDetailRevision(
                  (value) => value + 1
                )
              }
            />
          </View>
        )}

        {!detailLoading &&
          !detailError &&
          passport &&
          passport.id === selectedId && (
            <>
              <PassportCertificate
                passport={passport}
              />

              <View style={styles.card}>
                <View style={styles.row}>
                  <Ionicons
                    name="timer-outline"
                    size={30}
                    color={C.teal}
                  />

                  <View style={styles.flex}>
                    <Text style={styles.caption}>
                      RECOVERY DURATION
                    </Text>

                    <Text style={styles.duration}>
                      {passportService.formatDuration(
                        passport.recoveryDurationMs
                      )}
                    </Text>
                  </View>
                </View>

                <Text style={styles.caption}>
                  Time from incident detection
                  to verified resolution.
                </Text>

                <View style={styles.divider} />

                <Text style={styles.caption}>
                  ORDER REFERENCE
                </Text>

                <Text
                  selectable
                  style={styles.body}
                >
                  {passport.orderId}
                </Text>
              </View>

              <RecoveryJourney
                passport={passport}
              />

              <VerificationPanel
                key={passport.id}
                passport={passport}
              />

              <IntegrityPanel
                key={passport.id}
                passport={passport}
              />
            </>
          )}
      </View>
    </View>
  );
}

// ============================================================
// MAIN SCREEN
// ============================================================

export default function RecoveryPassportsScreen() {
  const router = useRouter();

  const auth = useAuth();

  const accountId =
    auth.isAuthenticated
      ? auth.user?.id ?? null
      : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={
          styles.scrollContent
        }
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backButton}
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/");
                }
              }}
            >
              <Ionicons
                name="arrow-back"
                size={24}
                color={C.navy}
              />
            </Pressable>

            <View style={styles.flex}>
              <Text style={styles.eyebrowDark}>
                AUTOHEAL SHOP
              </Text>

              <Text style={styles.headerTitle}>
                Recovery Passports
              </Text>
            </View>
          </View>

          <View style={styles.intro}>
            <Text style={styles.heroTitle}>
              Recovery you can verify.
            </Text>

            <Text style={styles.body}>
              Explore the evidence behind your
              successfully recovered transactions.
            </Text>
          </View>

          <View style={styles.demoBanner}>
            <Ionicons
              name="flask-outline"
              size={23}
              color="#946200"
            />

            <Text style={styles.demoText}>
              Sandbox environment. All payments
              are simulated. No real money moved.
            </Text>
          </View>

          {!auth.isInitialized ||
          auth.isLoading ? (
            <LoadingState />
          ) : !accountId ? (
            <View style={styles.stateCard}>
              <Ionicons
                name="lock-closed-outline"
                size={42}
                color={C.teal}
              />

              <Text style={styles.sectionTitle}>
                Sign in to continue
              </Text>

              <Text style={styles.muted}>
                Recovery Passports are private
                to your customer account.
              </Text>

              <ActionButton
                title="Sign in"
                onPress={() =>
                  router.push(
                    "/(auth)/login" as Href
                  )
                }
              />
            </View>
          ) : (
            <PassportContent key={accountId} />
          )}

          <Text style={styles.footer}>
            AutoHeal AI · Transparent workflow
            recovery
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================
// RESPONSIVE DESIGN SYSTEM
// ============================================================

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.background,
  },

  scrollContent: {
    paddingBottom: 40,
  },

  container: {
    width: "100%",
    maxWidth: 1280,
    alignSelf: "center",
    padding: 20,
    gap: 20,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  backButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
  },

  headerTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: C.navy,
  },

  intro: {
    paddingVertical: 12,
    gap: 10,
  },

  heroTitle: {
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: -1.2,
    color: C.navy,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: C.lime,
  },

  eyebrowDark: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: C.teal,
  },

  demoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.warning,
    borderRadius: 14,
    padding: 15,
  },

  demoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    color: "#805500",
  },

  contentLayout: {
    gap: 20,
  },

  desktopLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  sidebar: {
    gap: 16,
  },

  detailColumn: {
    flex: 1,
    minWidth: 0,
    gap: 20,
  },

  flex: {
    flex: 1,
    minWidth: 0,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  card: {
    padding: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    gap: 15,
  },

  certificate: {
    borderRadius: 25,
    padding: 24,
    gap: 17,
    overflow: "hidden",
  },

  certificateHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  shield: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: "#253E48",
    alignItems: "center",
    justifyContent: "center",
  },

  certificateTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: C.white,
    marginTop: 5,
  },

  verifiedBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#24443C",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },

  verifiedText: {
    color: C.lime,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  amount: {
    fontSize: 40,
    fontWeight: "800",
    letterSpacing: -1,
    color: C.lime,
  },

  lightCaption: {
    color: C.lightMuted,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 18,
  },

  lightBody: {
    color: "#DFE9ED",
    fontSize: 15,
    lineHeight: 24,
  },

  metrics: {
    flexDirection: "row",
    gap: 9,
  },

  metric: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    backgroundColor: "#203A46",
    borderRadius: 15,
    paddingVertical: 18,
    paddingHorizontal: 5,
    gap: 6,
  },

  metricValue: {
    color: C.white,
    fontSize: 26,
    fontWeight: "800",
  },

  metricLabel: {
    color: C.lightMuted,
    fontSize: 12,
  },

  darkDivider: {
    height: 1,
    backgroundColor: "#39515A",
  },

  divider: {
    height: 1,
    backgroundColor: C.border,
  },

  reference: {
    fontSize: 12,
    lineHeight: 21,
    fontWeight: "600",
    color: C.white,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: C.navy,
  },

  itemTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: C.navy,
  },

  body: {
    fontSize: 14,
    lineHeight: 22,
    color: C.navy,
  },

  muted: {
    fontSize: 13,
    lineHeight: 21,
    color: C.muted,
  },

  caption: {
    fontSize: 11,
    lineHeight: 18,
    color: C.muted,
  },

  duration: {
    fontSize: 27,
    fontWeight: "800",
    color: C.teal,
  },

  safetyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  successPanel: {
    backgroundColor: C.green,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },

  timelineRow: {
    flexDirection: "row",
    gap: 14,
  },

  timelineRail: {
    width: 30,
    alignItems: "center",
  },

  timelineIcon: {
    width: 29,
    height: 29,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.teal,
  },

  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#C9E0D9",
    marginTop: 4,
  },

  timelineContent: {
    flex: 1,
    paddingBottom: 20,
    gap: 5,
  },

  expandButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },

  link: {
    color: C.teal,
    fontSize: 14,
    fontWeight: "700",
  },

  checkList: {
    gap: 12,
  },

  hashBox: {
    backgroundColor: C.background,
    borderRadius: 13,
    padding: 15,
    gap: 10,
  },

  hash: {
    fontSize: 12,
    lineHeight: 21,
    letterSpacing: 0.6,
    color: C.navy,
  },

  listItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
  },

  selectedItem: {
    borderColor: C.teal,
    backgroundColor: "#F0F8F4",
  },

  listIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: C.green,
    alignItems: "center",
    justifyContent: "center",
  },

  smallVerified: {
    fontSize: 11,
    color: C.teal,
    fontWeight: "700",
    marginTop: 3,
  },

  button: {
    minHeight: 48,
    borderRadius: 13,
    paddingHorizontal: 18,
    paddingVertical: 13,
    backgroundColor: C.teal,
    alignItems: "center",
    justifyContent: "center",
  },

  secondaryButton: {
    backgroundColor: C.green,
    borderWidth: 1,
    borderColor: "#C9E0D9",
  },

  buttonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },

  stateCard: {
    padding: 30,
    borderRadius: 22,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    gap: 18,
  },

  error: {
    fontSize: 14,
    lineHeight: 22,
    color: C.error,
  },

  footer: {
    paddingVertical: 20,
    textAlign: "center",
    fontSize: 12,
    color: C.muted,
  },
});
