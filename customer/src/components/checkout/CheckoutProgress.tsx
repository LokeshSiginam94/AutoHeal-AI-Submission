import React from "react";

import {
  View,
  Pressable,
  StyleSheet,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import AppText from "../common/AppText";

import { useCheckoutStore } from "../../store/checkoutStore";

import type {
  CheckoutStep,
} from "../../store/checkoutStore";

import { useResponsive } from "../../hooks/useResponsive";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

type JourneyStep =
  | "cart"
  | "address"
  | "payment"
  | "review"
  | "completed";

type StepStatus =
  | "completed"
  | "active"
  | "upcoming";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

interface JourneyStepConfig {
  id: JourneyStep;
  title: string;
  shortTitle: string;
  description: string;
  icon: IconName;
}

export interface CheckoutProgressProps {
  currentStep?: CheckoutStep;
  onStepPress?: (step: JourneyStep) => void;
  allowNavigation?: boolean;
  showDescription?: boolean;
}

const JOURNEY_STEPS: JourneyStepConfig[] = [
  {
    id: "cart",
    title: "Shopping cart",
    shortTitle: "Cart",
    description: "Review your products",
    icon: "bag-handle-outline",
  },
  {
    id: "address",
    title: "Delivery details",
    shortTitle: "Delivery",
    description: "Choose your address",
    icon: "location-outline",
  },
  {
    id: "payment",
    title: "Payment method",
    shortTitle: "Payment",
    description: "Choose how to pay",
    icon: "card-outline",
  },
  {
    id: "review",
    title: "Order review",
    shortTitle: "Review",
    description: "Confirm your order",
    icon: "receipt-outline",
  },
  {
    id: "completed",
    title: "Confirmation",
    shortTitle: "Done",
    description: "Order successfully placed",
    icon: "checkmark-done-outline",
  },
];

function getJourneyIndex(
  step: CheckoutStep
): number {
  switch (step) {
    case "cart":
      return 0;

    case "address":
      return 1;

    case "payment":
      return 2;

    case "review":
    case "processing":
    case "recovery":
      return 3;

    case "completed":
      return 4;

    default:
      return 0;
  }
}

function getStepStatus(
  index: number,
  currentIndex: number,
  isCompleted: boolean
): StepStatus {
  if (isCompleted) {
    return "completed";
  }

  if (index < currentIndex) {
    return "completed";
  }

  if (index === currentIndex) {
    return "active";
  }

  return "upcoming";
}

export function CheckoutProgress({
  currentStep,
  onStepPress,
  allowNavigation = true,
  showDescription = true,
}: CheckoutProgressProps) {
  const { width } = useResponsive();

  const compact = width < 768;

  // Reactive checkout state

  const storedStep = useCheckoutStore(
    (state) => state.step
  );

  const checkoutStatus = useCheckoutStore(
    (state) => state.status
  );

  const idempotencyKey = useCheckoutStore(
    (state) => state.idempotencyKey
  );

  const hasHydrated = useCheckoutStore(
    (state) => state.hasHydrated
  );

  const activeStep =
    currentStep ?? storedStep;

  const isProcessing =
    checkoutStatus === "processing" ||
    activeStep === "processing";

  const isRecovering =
    checkoutStatus === "recovering" ||
    activeStep === "recovery";

  const isCompleted =
    checkoutStatus === "completed" ||
    activeStep === "completed";

  const isFailed =
    checkoutStatus === "failed";

  const hasUnresolvedCheckout =
    isFailed && idempotencyKey !== null;

  const navigationLocked =
    !hasHydrated ||
    isProcessing ||
    isRecovering ||
    isCompleted ||
    hasUnresolvedCheckout;

  const currentIndex = getJourneyIndex(
    isCompleted
      ? "completed"
      : isProcessing || isRecovering
        ? "review"
        : activeStep
  );

  const completedSteps =
    isCompleted
      ? JOURNEY_STEPS.length
      : currentIndex;

  const progress =
    Math.round(
      (completedSteps /
        JOURNEY_STEPS.length) *
        100
    );

  const progressWidth =
    `${progress}%` as `${number}%`;

  // Dynamic journey status

  let statusTitle =
    "Your checkout journey";

  let statusDescription =
    "Complete each step to place your order.";

  let statusIcon: IconName =
    "navigate-outline";

  let statusColor = "#176B60";

  let statusBackground = "#EAF5EF";

  if (!hasHydrated) {
    statusTitle = "Restoring checkout";

    statusDescription =
      "Loading your saved checkout progress.";

    statusIcon = "time-outline";
  } else if (isCompleted) {
    statusTitle = "Journey completed";

    statusDescription =
      "Your checkout has been marked complete.";

    statusIcon =
      "checkmark-done-circle-outline";
  } else if (isRecovering) {
    statusTitle = "Recovery in progress";

    statusDescription =
      "Your interrupted checkout is being reviewed by the recovery workflow.";

    statusIcon = "refresh-circle-outline";

    statusColor = "#7C3AED";

    statusBackground = "#F3EDFF";
  } else if (isProcessing) {
    statusTitle = "Processing your order";

    statusDescription =
      "Please wait while your order is being processed.";

    statusIcon = "hourglass-outline";

    statusColor = "#2563EB";

    statusBackground = "#EFF6FF";
  } else if (isFailed) {
    statusTitle = "Checkout needs attention";

    statusDescription =
      hasUnresolvedCheckout
        ? "Your previous transaction requires reconciliation before continuing."
        : "Review your checkout details before trying again.";

    statusIcon = "alert-circle-outline";

    statusColor = "#B7791F";

    statusBackground = "#FFF7E6";
  }

  function handleStepPress(
    step: JourneyStep,
    index: number
  ) {
    if (
      !allowNavigation ||
      navigationLocked ||
      !onStepPress ||
      index >= currentIndex ||
      step === "completed"
    ) {
      return;
    }

    onStepPress(step);
  }

  return (
    <View style={styles.container}>
      {/* Journey heading */}

      <View style={styles.header}>
        <View
          style={[
            styles.headerIcon,
            {
              backgroundColor:
                statusBackground,
            },
          ]}
        >
          <Ionicons
            name={statusIcon}
            size={25}
            color={statusColor}
          />
        </View>

        <View style={styles.headerContent}>
          <AppText variant="h4">
            {statusTitle}
          </AppText>

          {showDescription && (
            <AppText
              variant="bodySmall"
              muted
            >
              {statusDescription}
            </AppText>
          )}
        </View>

        <View style={styles.progressBadge}>
          <AppText
            variant="h3"
            color={statusColor}
          >
            {progress}%
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            Complete
          </AppText>
        </View>
      </View>

      {/* Overall progress */}

      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Checkout progress"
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
              width: progressWidth,
              backgroundColor: statusColor,
            },
          ]}
        />
      </View>

      {/* Checkout journey steps */}

      <View style={styles.journeyRow}>
        {JOURNEY_STEPS.map(
          (step, index) => {
            const status = getStepStatus(
              index,
              currentIndex,
              isCompleted
            );

            const completed =
              status === "completed";

            const active =
              status === "active";

            const clickable =
              completed &&
              !navigationLocked &&
              allowNavigation &&
              !!onStepPress &&
              step.id !== "completed";

            return (
              <React.Fragment key={step.id}>
                {index > 0 && (
                  <View
                    style={[
                      styles.connector,
                      index <= currentIndex &&
                        styles.completedConnector,
                      compact &&
                        styles.compactConnector,
                    ]}
                  />
                )}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    `${step.title}, ${status}`
                  }
                  accessibilityState={{
                    selected: active,
                    disabled: !clickable,
                  }}
                  disabled={!clickable}
                  onPress={() =>
                    handleStepPress(
                      step.id,
                      index
                    )
                  }
                  style={styles.step}
                >
                  {/* Step icon */}

                  <View
                    style={[
                      styles.stepIcon,
                      compact &&
                        styles.compactStepIcon,
                      completed &&
                        styles.completedStepIcon,
                      active &&
                        styles.activeStepIcon,
                      active &&
                        isRecovering &&
                        styles.recoveryStepIcon,
                      active &&
                        isFailed &&
                        styles.failedStepIcon,
                    ]}
                  >
                    <Ionicons
                      name={
                        completed
                          ? "checkmark"
                          : active &&
                              isRecovering
                            ? "refresh-outline"
                            : active &&
                                isProcessing
                              ? "hourglass-outline"
                              : active &&
                                  isFailed
                                ? "alert-outline"
                                : step.icon
                      }
                      size={compact ? 19 : 24}
                      color={
                        completed || active
                          ? "#FFFFFF"
                          : colors.text.muted
                      }
                    />
                  </View>

                  {/* Step title */}

                  <AppText
                    variant={
                      compact
                        ? "caption"
                        : "label"
                    }
                    align="center"
                    color={
                      completed
                        ? colors.status.success
                        : active
                          ? statusColor
                          : colors.text.muted
                    }
                  >
                    {compact
                      ? step.shortTitle
                      : step.title}
                  </AppText>

                  {/* Desktop step description */}

                  {!compact &&
                    showDescription && (
                      <AppText
                        variant="caption"
                        muted
                        align="center"
                        numberOfLines={2}
                      >
                        {step.description}
                      </AppText>
                    )}

                  {/* Active stage indicator */}

                  {active && (
                    <View
                      style={[
                        styles.activeIndicator,
                        {
                          backgroundColor:
                            statusColor,
                        },
                      ]}
                    />
                  )}
                </Pressable>
              </React.Fragment>
            );
          }
        )}
      </View>

      {/* Dynamic recovery stage */}

      {isRecovering && (
        <View style={styles.recoveryPanel}>
          <View style={styles.recoveryIcon}>
            <Ionicons
              name="pulse-outline"
              size={28}
              color="#7C3AED"
            />
          </View>

          <View style={styles.noticeContent}>
            <AppText
              variant="overline"
              color="#7C3AED"
            >
              AUTOHEAL RECOVERY MODE
            </AppText>

            <AppText variant="h4">
              Recovery workflow active
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              Checkout navigation is paused
              while the recovery workflow
              resolves the interruption.
            </AppText>

            <View style={styles.recoveryStages}>
              {[
                "Detect",
                "Diagnose",
                "Heal",
                "Verify",
              ].map((stage, index) => (
                <React.Fragment key={stage}>
                  {index > 0 && (
                    <Ionicons
                      name="chevron-forward"
                      size={13}
                      color="#7C3AED"
                    />
                  )}

                  <View style={styles.stageTag}>
                    <AppText
                      variant="caption"
                      color="#7C3AED"
                    >
                      {stage}
                    </AppText>
                  </View>
                </React.Fragment>
              ))}
            </View>

            <AppText
              variant="caption"
              muted
            >
              Recovery stages illustrate the recovery workflow. Final recovery status depends on verified backend results.
            </AppText>
          </View>
        </View>
      )}

      {/* Processing notice */}

      {isProcessing && !isRecovering && (
        <View style={styles.processingPanel}>
          <Ionicons
            name="hourglass-outline"
            size={23}
            color="#2563EB"
          />

          <AppText
            variant="bodySmall"
            color="#2563EB"
            style={{ flex: 1 }}
          >
            Your checkout is processing.
            Avoid submitting another order
            until the current attempt is resolved.
          </AppText>
        </View>
      )}

      {/* Failed checkout notice */}

      {isFailed &&
        !isProcessing &&
        !isRecovering && (
          <View style={styles.warningPanel}>
            <Ionicons
              name="alert-circle-outline"
              size={23}
              color="#B7791F"
            />

            <AppText
              variant="bodySmall"
              color="#B7791F"
              style={{ flex: 1 }}
            >
              {hasUnresolvedCheckout
                ? "An unresolved transaction exists. Checkout navigation remains restricted."
                : "Your checkout requires attention. Review your details before continuing."}
            </AppText>
          </View>
        )}

      {/* Completion notice */}

      {isCompleted && (
        <View style={styles.completedPanel}>
          <Ionicons
            name="checkmark-circle"
            size={25}
            color="#176B60"
          />

          <View style={styles.noticeContent}>
            <AppText
              variant="label"
              color="#176B60"
            >
              Checkout journey completed
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              Order confirmation details will
              be available on the order screen.
            </AppText>
          </View>
        </View>
      )}

      {/* Protection footer */}

      <View style={styles.protectionFooter}>
        <Ionicons
          name="shield-checkmark-outline"
          size={17}
          color={colors.brand.secondary}
        />

        <AppText
          variant="caption"
          muted
          style={{ flex: 1 }}
        >
          AutoHeal checkout protection. Transactions are validated by the connected order service.
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor:
      colors.background.primary,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },

  headerContent: {
    flex: 1,
    minWidth: 110,
    gap: spacing.xs,
  },

  progressBadge: {
    alignItems: "flex-end",
    gap: spacing.xs,
  },

  progressTrack: {
    height: 7,
    borderRadius: radius.full,
    backgroundColor:
      colors.background.tertiary,
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: radius.full,
  },

  journeyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: spacing.md,
  },

  step: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: spacing.sm,
  },

  stepIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  compactStepIcon: {
    width: 36,
    height: 36,
  },

  completedStepIcon: {
    backgroundColor: "#16845B",
    borderColor: "#16845B",
  },

  activeStepIcon: {
    backgroundColor: "#122339",
    borderColor: "#122339",
  },

  recoveryStepIcon: {
    backgroundColor: "#7C3AED",
    borderColor: "#7C3AED",
  },

  failedStepIcon: {
    backgroundColor: "#B7791F",
    borderColor: "#B7791F",
  },

  connector: {
    flex: 0.35,
    height: 2,
    marginTop: 25,
    borderRadius: radius.full,
    backgroundColor:
      colors.border.default,
  },

  compactConnector: {
    flex: 0.2,
    marginTop: 17,
  },

  completedConnector: {
    backgroundColor: "#16845B",
  },

  activeIndicator: {
    width: 22,
    height: 3,
    borderRadius: radius.full,
  },

  recoveryPanel: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "#DDD0FA",
    backgroundColor: "#F3EDFF",
  },

  recoveryIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    backgroundColor: "#E7DCFC",
    alignItems: "center",
    justifyContent: "center",
  },

  noticeContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.sm,
  },

  recoveryStages: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs,
  },

  stageTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: "#E7DCFC",
  },

  processingPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#EFF6FF",
  },

  warningPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#FFF7E6",
  },

  completedPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
  },

  protectionFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
});

export default CheckoutProgress;