import React, {
  useState,
  useRef,
  useEffect,
} from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useRouter,
  type Href,
} from "expo-router";

import {
  Ionicons,
} from "@expo/vector-icons";

import {
  LinearGradient,
} from "expo-linear-gradient";

import {
  useAuth,
  AuthLoading,
} from "../../src/context/AuthContext";

import {
  isValidEmail,
  normalizeEmail,
} from "../../src/services/auth/authService";

import AppText from
  "../../src/components/common/AppText";

import Button from
  "../../src/components/common/Button";

import Input from
  "../../src/components/common/Input";

import Logo from
  "../../src/components/common/Logo";

import {
  colors,
  spacing,
  radius,
} from "../../src/theme";

// Password recovery configuration

const RECOVERY_CONFIG = {
  resendCooldownSeconds: 60,

  maximumEmailLength: 254,
} as const;

// Password recovery stages

type RecoveryStage =
  | "request"
  | "confirmation";

// Recovery instructions

const RECOVERY_STEPS = [
  {
    number: "01",

    icon: "mail-outline" as const,

    title: "Enter your email",

    description:
      "Use the email address associated with your AutoHeal account.",
  },

  {
    number: "02",

    icon: "link-outline" as const,

    title: "Open your recovery link",

    description:
      "Follow the password recovery instructions sent to your inbox.",
  },

  {
    number: "03",

    icon: "lock-closed-outline" as const,

    title: "Create a new password",

    description:
      "Choose a new, unique password to regain access to your account.",
  },
];

// Desktop recovery brand panel

function RecoveryBrandPanel() {
  return (
    <LinearGradient
      colors={[
        "#0B1829",
        "#122339",
        "#176B60",
      ]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.brandPanel}
    >
      <View style={styles.orbitOne} />

      <View style={styles.orbitTwo} />

      <View style={styles.brandContent}>
        <Logo
          size={34}
          variant="dark"
        />

        <View style={styles.brandHeading}>
          <View style={styles.brandBadge}>
            <View style={styles.brandDot} />

            <AppText
              variant="caption"
              color="#C8F169"
            >
              ACCOUNT RECOVERY
            </AppText>
          </View>

          <AppText
            variant="display"
            color="#FFFFFF"
          >
            A fresh start.
          </AppText>

          <AppText
            variant="display"
            color="#C8F169"
          >
            Without the worry.
          </AppText>

          <AppText
            variant="bodyLarge"
            color="#C7D8DD"
            style={styles.brandDescription}
          >
            Forgotten passwords shouldn't
            interrupt your shopping journey.
            Recover access to your account
            in a few simple steps.
          </AppText>
        </View>

        <View style={styles.recoverySteps}>
          {RECOVERY_STEPS.map(
            (step) => (
              <View
                key={step.number}
                style={styles.brandStep}
              >
                <View style={styles.brandStepIcon}>
                  <Ionicons
                    name={step.icon}
                    size={24}
                    color="#C8F169"
                  />
                </View>

                <View style={styles.flexContent}>
                  <AppText
                    variant="h4"
                    color="#FFFFFF"
                  >
                    {step.title}
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    color="#C7D8DD"
                  >
                    {step.description}
                  </AppText>
                </View>

                <AppText
                  variant="caption"
                  color="#C8F169"
                >
                  {step.number}
                </AppText>
              </View>
            )
          )}
        </View>

        <View style={styles.brandFooter}>
          <Ionicons
            name="shield-checkmark-outline"
            size={20}
            color="#C8F169"
          />

          <AppText
            variant="caption"
            color="#C7D8DD"
          >
            Your account recovery journey,
            simplified.
          </AppText>
        </View>
      </View>
    </LinearGradient>
  );
}

// Recovery progress indicator

function RecoveryProgress({
  stage,
}: {
  stage: RecoveryStage;
}) {
  const steps = [
    {
      label: "Request",

      active: stage === "request",

      completed:
        stage === "confirmation",
    },

    {
      label: "Check email",

      active:
        stage === "confirmation",

      completed: false,
    },

    {
      label: "Reset password",

      active: false,

      completed: false,
    },
  ];

  return (
    <View style={styles.progressContainer}>
      {steps.map(
        (step, index) => (
          <React.Fragment
            key={step.label}
          >
            {index > 0 && (
              <View
                style={[
                  styles.progressLine,

                  stage === "confirmation" &&
                    index === 1 &&
                    styles.progressLineActive,
                ]}
              />
            )}

            <View style={styles.progressStep}>
              <View
                style={[
                  styles.progressCircle,

                  step.active &&
                    styles.progressCircleActive,

                  step.completed &&
                    styles.progressCircleCompleted,
                ]}
              >
                {step.completed ? (
                  <Ionicons
                    name="checkmark"
                    size={16}
                    color="#FFFFFF"
                  />
                ) : (
                  <AppText
                    variant="label"
                    color={
                      step.active
                        ? "#FFFFFF"
                        : colors.text.muted
                    }
                  >
                    {index + 1}
                  </AppText>
                )}
              </View>

              <AppText
                variant="caption"
                align="center"
                color={
                  step.active ||
                  step.completed
                    ? colors.brand.secondary
                    : colors.text.muted
                }
              >
                {step.label}
              </AppText>
            </View>
          </React.Fragment>
        )
      )}
    </View>
  );
}

// Main password recovery screen

export default function ForgotPasswordScreen() {
  const router =
    useRouter();

  const auth =
    useAuth();

  const { width } =
    useWindowDimensions();

  const isDesktop =
    width >= 1000;

  const [stage, setStage] =
    useState<RecoveryStage>(
      "request"
    );

  const [email, setEmail] =
    useState("");

  const [submittedEmail, setSubmittedEmail] =
    useState("");

  const [emailError, setEmailError] =
    useState<string | undefined>();

  const [feedback, setFeedback] =
    useState<string | null>(null);

  const [feedbackType, setFeedbackType] =
    useState<"success" | "error">(
      "error"
    );

  const [submitting, setSubmitting] =
    useState(false);

  const [resendAvailableAt, setResendAvailableAt] =
    useState(0);

  const [cooldown, setCooldown] =
    useState(0);

  const submissionLock =
    useRef(false);

  const mountedRef =
    useRef(true);

  const isBusy =
    submitting ||
    auth.isLoading;

  // Track component lifecycle

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Resend countdown timer.
  //
  // Use an absolute timestamp so
  // backgrounding the application
  // does not incorrectly extend
  // the countdown.

  useEffect(() => {
    if (!resendAvailableAt) {
      setCooldown(0);

      return;
    }

    function updateCooldown() {
      const remaining =
        Math.max(
          0,

          Math.ceil(
            (
              resendAvailableAt -
              Date.now()
            ) / 1000
          )
        );

      setCooldown(remaining);
    }

    updateCooldown();

    const timer =
      setInterval(
        updateCooldown,

        1000
      );

    return () => {
      clearInterval(timer);
    };
  }, [resendAvailableAt]);

  // Navigation handlers

  function handleLogin(): void {
    router.replace(
      "/(auth)/login" as Href
    );
  }

  function handleHome(): void {
    router.replace("/");
  }

  // Update email field

  function handleEmailChange(
    value: string
  ): void {
    setEmail(value);

    setEmailError(undefined);

    setFeedback(null);

    auth.clearError();
  }

  // Display customer feedback

  function showFeedback(
    message: string,

    type: "success" | "error"
  ): void {
    if (!mountedRef.current) {
      return;
    }

    setFeedback(message);

    setFeedbackType(type);
  }

  // Begin resend cooldown

  function startCooldown(): void {
    setCooldown(
      RECOVERY_CONFIG
        .resendCooldownSeconds
    );

    setResendAvailableAt(
      Date.now() +

      RECOVERY_CONFIG
        .resendCooldownSeconds *
        1000
    );
  }

  // Submit password recovery request

  async function requestRecovery(
    resend = false
  ): Promise<void> {
    if (
      submissionLock.current ||
      isBusy
    ) {
      return;
    }

    if (
      resend &&
      Date.now() < resendAvailableAt
    ) {
      return;
    }

    const targetEmail =
      normalizeEmail(
        resend
          ? submittedEmail
          : email
      );

    setFeedback(null);

    setEmailError(undefined);

    auth.clearError();

    if (
      !isValidEmail(targetEmail)
    ) {
      setEmailError(
        "Enter a valid email address."
      );

      return;
    }

    if (!auth.isConfigured) {
      showFeedback(
        "Password recovery is not configured yet. Please try again after account services are enabled.",

        "error"
      );

      return;
    }

    submissionLock.current = true;

    setSubmitting(true);

    try {
      const result =
        await auth.forgotPassword({
          email: targetEmail,
        });

      if (!mountedRef.current) {
        return;
      }

      if (!result.success) {
        showFeedback(
          result.message,

          "error"
        );

        return;
      }

      setSubmittedEmail(
        targetEmail
      );

      setStage(
        "confirmation"
      );

      startCooldown();

      if (resend) {
        showFeedback(
          "If an account exists for this email, another recovery email will be sent.",

          "success"
        );
      }
    } catch {
      showFeedback(
        "Password recovery could not be requested. Please try again.",

        "error"
      );
    } finally {
      submissionLock.current = false;

      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  // Change recovery email address

  function handleChangeEmail(): void {
    if (isBusy) {
      return;
    }

    setStage("request");

    setFeedback(null);

    setEmailError(undefined);

    auth.clearError();
  }

  // Feedback component

  function renderFeedback() {
    if (!feedback) {
      return null;
    }

    const successful =
      feedbackType === "success";

    return (
      <View
        accessibilityRole="alert"
        style={[
          styles.feedbackPanel,

          successful
            ? styles.successPanel
            : styles.errorPanel,
        ]}
      >
        <Ionicons
          name={
            successful
              ? "checkmark-circle-outline"
              : "alert-circle-outline"
          }
          size={22}
          color={
            successful
              ? colors.status.success
              : colors.status.error
          }
        />

        <AppText
          variant="bodySmall"
          color={
            successful
              ? colors.status.success
              : colors.status.error
          }
          style={styles.flexContent}
        >
          {feedback}
        </AppText>
      </View>
    );
  }

  // Authentication initialization

  if (!auth.isInitialized) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <AuthLoading
          title="Preparing account recovery"
          message="Checking account services."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
      >
        <View style={styles.page}>
          {isDesktop && (
            <RecoveryBrandPanel />
          )}

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={[
              styles.formScrollContent,

              !isDesktop &&
                styles.mobileScrollContent,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topNavigation}>
              <Pressable
                onPress={handleLogin}
                disabled={isBusy}
                accessibilityRole="button"
                style={styles.backButton}
              >
                <Ionicons
                  name="arrow-back"
                  size={19}
                  color={colors.text.primary}
                />

                <AppText variant="bodySmall">
                  Back to sign in
                </AppText>
              </Pressable>

              <View style={styles.recoveryBadge}>
                <Ionicons
                  name="key-outline"
                  size={15}
                  color={colors.brand.secondary}
                />

                <AppText
                  variant="caption"
                  color={colors.brand.secondary}
                >
                  Account recovery
                </AppText>
              </View>
            </View>

            <View style={styles.formContainer}>
              {!isDesktop && (
                <View style={styles.mobileLogo}>
                  <Logo size={34} />
                </View>
              )}

              <RecoveryProgress
                stage={stage}
              />

              {stage === "request" ? (
                <>
                  <View style={styles.welcomeIcon}>
                    <Ionicons
                      name="key-outline"
                      size={32}
                      color={colors.brand.secondary}
                    />
                  </View>

                  <View style={styles.heading}>
                    <AppText
                      variant="overline"
                      color={colors.brand.secondary}
                    >
                      LET'S GET YOU BACK
                    </AppText>

                    <AppText variant="hero">
                      Forgot your password?
                    </AppText>

                    <AppText
                      variant="body"
                      muted
                    >
                      Enter your registered email
                      address to request a password
                      recovery link.
                    </AppText>
                  </View>

                  {!auth.isConfigured && (
                    <View style={styles.demoNotice}>
                      <Ionicons
                        name="information-circle-outline"
                        size={23}
                        color={colors.status.warning}
                      />

                      <View style={styles.flexContent}>
                        <AppText variant="label">
                          Demo environment
                        </AppText>

                        <AppText
                          variant="bodySmall"
                          muted
                        >
                          Password recovery will
                          become available after
                          Supabase configuration.
                        </AppText>
                      </View>
                    </View>
                  )}

                  <Input
                    label="Email address"
                    placeholder="you@example.com"
                    value={email}
                    onChangeText={
                      handleEmailChange
                    }
                    error={emailError}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    maxLength={
                      RECOVERY_CONFIG
                        .maximumEmailLength
                    }
                    editable={!isBusy}
                    returnKeyType="go"
                    onSubmitEditing={() => {
                      void requestRecovery();
                    }}
                    required
                    leftIcon={
                      <Ionicons
                        name="mail-outline"
                        size={21}
                        color={colors.text.muted}
                      />
                    }
                  />

                  {renderFeedback()}

                  <Button
                    title="Send recovery link"
                    size="lg"
                    fullWidth
                    loading={isBusy}
                    disabled={
                      isBusy ||
                      !auth.isConfigured
                    }
                    onPress={() => {
                      void requestRecovery();
                    }}
                    rightIcon={
                      <Ionicons
                        name="arrow-forward"
                        size={20}
                        color="#FFFFFF"
                      />
                    }
                  />

                  <View style={styles.divider} />

                  <View style={styles.loginRow}>
                    <AppText
                      variant="bodySmall"
                      muted
                    >
                      Remember your password?
                    </AppText>

                    <Pressable
                      onPress={handleLogin}
                      disabled={isBusy}
                      accessibilityRole="button"
                    >
                      <AppText
                        variant="label"
                        color={colors.brand.secondary}
                      >
                        Sign in
                      </AppText>
                    </Pressable>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.confirmationIcon}>
                    <Ionicons
                      name="mail-unread-outline"
                      size={44}
                      color={colors.brand.secondary}
                    />

                    <View style={styles.iconAccent}>
                      <Ionicons
                        name="checkmark"
                        size={17}
                        color="#FFFFFF"
                      />
                    </View>
                  </View>

                  <View style={styles.heading}>
                    <AppText
                      variant="overline"
                      color={colors.brand.secondary}
                    >
                      REQUEST SUBMITTED
                    </AppText>

                    <AppText variant="hero">
                      Check your inbox.
                    </AppText>

                    <AppText
                      variant="body"
                      muted
                    >
                      If an account exists for
                      the email below, password
                      recovery instructions will
                      be sent to you.
                    </AppText>
                  </View>

                  <View style={styles.emailCard}>
                    <View style={styles.emailIcon}>
                      <Ionicons
                        name="mail-outline"
                        size={23}
                        color={colors.brand.secondary}
                      />
                    </View>

                    <View style={styles.flexContent}>
                      <AppText
                        variant="caption"
                        muted
                      >
                        Recovery email
                      </AppText>

                      <AppText
                        variant="label"
                        selectable
                      >
                        {submittedEmail}
                      </AppText>
                    </View>

                    <Pressable
                      onPress={handleChangeEmail}
                      disabled={isBusy}
                      accessibilityRole="button"
                      style={styles.changeEmail}
                    >
                      <AppText
                        variant="caption"
                        color={colors.brand.secondary}
                      >
                        Change
                      </AppText>
                    </Pressable>
                  </View>

                  <View style={styles.instructionCard}>
                    <AppText variant="h4">
                      What happens next?
                    </AppText>

                    {[
                      "Open your email inbox.",

                      "Find the AutoHeal password recovery email.",

                      "Follow the recovery link to choose a new password.",
                    ].map(
                      (instruction, index) => (
                        <View
                          key={instruction}
                          style={styles.instructionRow}
                        >
                          <View style={styles.stepNumber}>
                            <AppText
                              variant="label"
                              color={colors.brand.secondary}
                            >
                              {index + 1}
                            </AppText>
                          </View>

                          <AppText
                            variant="bodySmall"
                            style={styles.flexContent}
                          >
                            {instruction}
                          </AppText>
                        </View>
                      )
                    )}
                  </View>

                  {renderFeedback()}

                  <Button
                    title="Back to sign in"
                    size="lg"
                    fullWidth
                    disabled={isBusy}
                    onPress={handleLogin}
                  />

                  <Button
                    title={
                      cooldown > 0
                        ? `Resend email in ${cooldown}s`
                        : "Resend recovery email"
                    }
                    variant="outline"
                    size="lg"
                    fullWidth
                    loading={submitting}
                    disabled={
                      isBusy ||
                      cooldown > 0 ||
                      !auth.isConfigured
                    }
                    onPress={() => {
                      void requestRecovery(true);
                    }}
                    leftIcon={
                      <Ionicons
                        name="refresh-outline"
                        size={19}
                        color={colors.brand.secondary}
                      />
                    }
                  />

                  <AppText
                    variant="caption"
                    muted
                    align="center"
                  >
                    Didn't receive an email?
                    Check your spam or junk folder
                    before requesting another link.
                  </AppText>
                </>
              )}

              <View style={styles.securityCard}>
                <View style={styles.securityIcon}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={26}
                    color={colors.brand.secondary}
                  />
                </View>

                <View style={styles.flexContent}>
                  <AppText variant="label">
                    Keep your account protected
                  </AppText>

                  <AppText
                    variant="caption"
                    muted
                  >
                    Never share your password
                    or recovery link with anyone.
                    AutoHeal will not ask you
                    to disclose your password.
                  </AppText>
                </View>
              </View>

              <Pressable
                onPress={handleHome}
                disabled={isBusy}
                accessibilityRole="button"
                style={styles.homeLink}
              >
                <Ionicons
                  name="bag-handle-outline"
                  size={18}
                  color={colors.brand.secondary}
                />

                <AppText
                  variant="label"
                  color={colors.brand.secondary}
                >
                  Continue shopping
                </AppText>
              </Pressable>

              <AppText
                variant="caption"
                muted
                align="center"
              >
                AutoHeal Shop · Good things. Zero worries.
              </AppText>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Premium password recovery styles

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,

    backgroundColor: "#FFFFFF",
  },

  keyboardView: {
    flex: 1,
  },

  page: {
    flex: 1,

    flexDirection: "row",

    backgroundColor: "#FFFFFF",
  },

  brandPanel: {
    flex: 1,

    overflow: "hidden",

    justifyContent: "center",

    padding: 48,
  },

  brandContent: {
    width: "100%",

    maxWidth: 560,

    alignSelf: "center",

    gap: 40,
  },

  orbitOne: {
    position: "absolute",

    width: 540,

    height: 540,

    borderRadius: 270,

    borderWidth: 1,

    borderColor:
      "rgba(200,241,105,0.14)",

    top: -250,

    right: -230,
  },

  orbitTwo: {
    position: "absolute",

    width: 680,

    height: 680,

    borderRadius: 340,

    borderWidth: 1,

    borderColor:
      "rgba(255,255,255,0.08)",

    bottom: -380,

    left: -240,
  },

  brandHeading: {
    gap: spacing.sm,
  },

  brandBadge: {
    alignSelf: "flex-start",

    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,

    paddingHorizontal:
      spacing.md,

    paddingVertical:
      spacing.sm,

    borderRadius:
      radius.full,

    backgroundColor:
      "rgba(200,241,105,0.10)",

    borderWidth: 1,

    borderColor:
      "rgba(200,241,105,0.20)",

    marginBottom:
      spacing.lg,
  },

  brandDot: {
    width: 7,

    height: 7,

    borderRadius: 4,

    backgroundColor: "#C8F169",
  },

  brandDescription: {
    maxWidth: 440,

    marginTop: spacing.lg,

    lineHeight: 28,
  },

  recoverySteps: {
    gap: spacing.base,
  },

  brandStep: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.base,

    padding: spacing.base,

    borderRadius: radius.xl,

    backgroundColor:
      "rgba(255,255,255,0.05)",

    borderWidth: 1,

    borderColor:
      "rgba(255,255,255,0.10)",
  },

  brandStepIcon: {
    width: 54,

    height: 54,

    borderRadius: radius.xl,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor:
      "rgba(200,241,105,0.10)",
  },

  flexContent: {
    flex: 1,

    gap: spacing.xs,
  },

  brandFooter: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,

    paddingTop: spacing.xl,

    borderTopWidth: 1,

    borderTopColor:
      "rgba(255,255,255,0.12)",
  },

  formScroll: {
    flex: 1,
  },

  formScrollContent: {
    flexGrow: 1,

    paddingHorizontal: 48,

    paddingVertical:
      spacing.xl,
  },

  mobileScrollContent: {
    paddingHorizontal:
      spacing.xl,

    paddingVertical:
      spacing.base,
  },

  topNavigation: {
    flexDirection: "row",

    flexWrap: "wrap",

    alignItems: "center",

    justifyContent: "space-between",

    gap: spacing.sm,
  },

  backButton: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,

    paddingVertical:
      spacing.md,
  },

  recoveryBadge: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.xs,

    paddingHorizontal:
      spacing.md,

    paddingVertical:
      spacing.sm,

    borderRadius:
      radius.full,

    backgroundColor:
      colors.brand.light,
  },

  formContainer: {
    flexGrow: 1,

    width: "100%",

    maxWidth: 480,

    alignSelf: "center",

    justifyContent: "center",

    paddingVertical:
      spacing["3xl"],

    gap: spacing.xl,
  },

  mobileLogo: {
    alignItems: "center",

    marginBottom:
      spacing.base,
  },

  progressContainer: {
    flexDirection: "row",

    alignItems: "flex-start",

    paddingVertical:
      spacing.base,
  },

  progressStep: {
    flex: 1,

    alignItems: "center",

    gap: spacing.sm,
  },

  progressCircle: {
    width: 34,

    height: 34,

    borderRadius:
      radius.full,

    backgroundColor:
      colors.background.tertiary,

    alignItems: "center",

    justifyContent: "center",
  },

  progressCircleActive: {
    backgroundColor:
      colors.brand.secondary,
  },

  progressCircleCompleted: {
    backgroundColor:
      colors.status.success,
  },

  progressLine: {
    flex: 0.5,

    height: 2,

    marginTop: 16,

    backgroundColor:
      colors.border.light,
  },

  progressLineActive: {
    backgroundColor:
      colors.brand.secondary,
  },

  welcomeIcon: {
    width: 76,

    height: 76,

    borderRadius:
      radius["2xl"],

    backgroundColor:
      colors.brand.light,

    alignItems: "center",

    justifyContent: "center",
  },

  confirmationIcon: {
    width: 94,

    height: 94,

    borderRadius:
      radius["3xl"],

    backgroundColor:
      colors.brand.light,

    alignItems: "center",

    justifyContent: "center",
  },

  iconAccent: {
    position: "absolute",

    right: -4,

    bottom: -4,

    width: 30,

    height: 30,

    borderRadius:
      radius.full,

    backgroundColor:
      colors.status.success,

    borderWidth: 3,

    borderColor: "#FFFFFF",

    alignItems: "center",

    justifyContent: "center",
  },

  heading: {
    gap: spacing.sm,
  },

  demoNotice: {
    flexDirection: "row",

    alignItems: "flex-start",

    gap: spacing.md,

    padding: spacing.base,

    backgroundColor: "#FFF9E8",

    borderRadius: radius.lg,

    borderWidth: 1,

    borderColor: "#F0DEAD",
  },

  feedbackPanel: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.md,

    padding: spacing.base,

    borderRadius: radius.lg,

    borderWidth: 1,
  },

  successPanel: {
    backgroundColor: "#EDF9F1",

    borderColor: "#B9E4C9",
  },

  errorPanel: {
    backgroundColor: "#FFF1F1",

    borderColor: "#F5C2C2",
  },

  divider: {
    width: "100%",

    height: 1,

    backgroundColor:
      colors.border.light,
  },

  loginRow: {
    flexDirection: "row",

    flexWrap: "wrap",

    alignItems: "center",

    justifyContent: "center",

    gap: spacing.sm,
  },

  emailCard: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.md,

    padding: spacing.base,

    borderRadius: radius.xl,

    backgroundColor:
      colors.brand.light,

    borderWidth: 1,

    borderColor: "#D5E8DC",
  },

  emailIcon: {
    width: 44,

    height: 44,

    borderRadius: radius.lg,

    backgroundColor: "#FFFFFF",

    alignItems: "center",

    justifyContent: "center",
  },

  changeEmail: {
    paddingVertical:
      spacing.sm,

    paddingHorizontal:
      spacing.xs,
  },

  instructionCard: {
    gap: spacing.base,

    padding: spacing.base,

    borderRadius: radius.xl,

    backgroundColor:
      colors.background.secondary,

    borderWidth: 1,

    borderColor:
      colors.border.light,
  },

  instructionRow: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.md,
  },

  stepNumber: {
    width: 30,

    height: 30,

    borderRadius:
      radius.full,

    backgroundColor:
      colors.brand.light,

    alignItems: "center",

    justifyContent: "center",
  },

  securityCard: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.md,

    padding: spacing.base,

    borderRadius: radius.xl,

    backgroundColor: "#F5F9F6",

    borderWidth: 1,

    borderColor: "#DFEAE2",
  },

  securityIcon: {
    width: 48,

    height: 48,

    borderRadius: radius.lg,

    backgroundColor:
      colors.brand.light,

    alignItems: "center",

    justifyContent: "center",
  },

  homeLink: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: spacing.sm,

    paddingVertical:
      spacing.sm,
  },
});