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
  getPasswordStrength,
  validatePassword,
  authService,
} from "../../src/services/auth/authService";

import {
  useAuthStore,
} from "../../src/store/authStore";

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

// Password reset types

interface ResetErrors {
  password?: string;
  confirmPassword?: string;
}

// Password security guidance

const SECURITY_GUIDELINES = [
  {
    icon: "lock-closed-outline" as const,
    title: "Make it unique",
    description:
      "Choose a password you do not use for other accounts.",
  },
  {
    icon: "shield-checkmark-outline" as const,
    title: "Make it stronger",
    description:
      "Use a long password with a combination of characters.",
  },
  {
    icon: "eye-off-outline" as const,
    title: "Keep it private",
    description:
      "Never share your password or account recovery links.",
  },
];

// Desktop brand panel

function ResetBrandPanel() {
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
              A FRESH START
            </AppText>
          </View>

          <AppText
            variant="display"
            color="#FFFFFF"
          >
            New password.
          </AppText>

          <AppText
            variant="display"
            color="#C8F169"
          >
            Renewed confidence.
          </AppText>

          <AppText
            variant="bodyLarge"
            color="#C7D8DD"
            style={styles.brandDescription}
          >
            Restore access to your account
            and continue your AutoHeal
            shopping journey.
          </AppText>
        </View>

        <View style={styles.guidelineList}>
          {SECURITY_GUIDELINES.map(
            (guideline) => (
              <View
                key={guideline.title}
                style={styles.guidelineCard}
              >
                <View style={styles.guidelineIcon}>
                  <Ionicons
                    name={guideline.icon}
                    size={24}
                    color="#C8F169"
                  />
                </View>

                <View style={styles.flexContent}>
                  <AppText
                    variant="h4"
                    color="#FFFFFF"
                  >
                    {guideline.title}
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    color="#C7D8DD"
                  >
                    {guideline.description}
                  </AppText>
                </View>
              </View>
            )
          )}
        </View>

        <View style={styles.brandFooter}>
          <Ionicons
            name="heart-outline"
            size={19}
            color="#C8F169"
          />

          <AppText
            variant="caption"
            color="#C7D8DD"
          >
            Built for people. Designed for resilience.
          </AppText>
        </View>
      </View>
    </LinearGradient>
  );
}

// Password strength component

function PasswordStrengthPanel({
  password,
}: {
  password: string;
}) {
  if (!password) {
    return null;
  }

  const strength =
    getPasswordStrength(password);

  const strengthColors = {
    weak: "#C53030",
    fair: "#B7791F",
    good: "#2563EB",
    strong: "#16845B",
  };

  const activeColor =
    strengthColors[strength.label];

  const requirements = [
    {
      label: "At least 8 characters",
      passed:
        strength.requirements.minimumLength,
    },
    {
      label: "Uppercase letter",
      passed:
        strength.requirements.uppercase,
    },
    {
      label: "Lowercase letter",
      passed:
        strength.requirements.lowercase,
    },
    {
      label: "Number",
      passed:
        strength.requirements.number,
    },
    {
      label: "Special character",
      passed:
        strength.requirements.specialCharacter,
    },
  ];

  return (
    <View style={styles.strengthPanel}>
      <View style={styles.strengthHeading}>
        <AppText variant="label">
          Password strength
        </AppText>

        <AppText
          variant="label"
          color={activeColor}
        >
          {strength.label.toUpperCase()}
        </AppText>
      </View>

      <View style={styles.strengthBars}>
        {[1, 2, 3, 4, 5].map(
          (level) => (
            <View
              key={level}
              style={[
                styles.strengthBar,
                {
                  backgroundColor:
                    level <= strength.score
                      ? activeColor
                      : colors.border.light,
                },
              ]}
            />
          )
        )}
      </View>

      <View style={styles.requirementList}>
        {requirements.map(
          (requirement) => (
            <View
              key={requirement.label}
              style={styles.requirementRow}
            >
              <Ionicons
                name={
                  requirement.passed
                    ? "checkmark-circle"
                    : "ellipse-outline"
                }
                size={17}
                color={
                  requirement.passed
                    ? colors.status.success
                    : colors.text.muted
                }
              />

              <AppText
                variant="caption"
                color={
                  requirement.passed
                    ? colors.status.success
                    : colors.text.muted
                }
              >
                {requirement.label}
              </AppText>
            </View>
          )
        )}
      </View>

      <AppText
        variant="caption"
        muted
      >
        A long, unique password is
        recommended. Character variety
        alone does not guarantee security.
      </AppText>
    </View>
  );
}

// Main password reset screen

export default function ResetPasswordScreen() {
  const router = useRouter();

  const auth = useAuth();

  const { width } =
    useWindowDimensions();

  const isDesktop =
    width >= 1000;

  const [password, setPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [errors, setErrors] =
    useState<ResetErrors>({});

  const [feedback, setFeedback] =
    useState<string | null>(null);

  const [submitting, setSubmitting] =
    useState(false);

  const [completed, setCompleted] =
    useState(false);

  const [signingOut, setSigningOut] =
    useState(false);

  const [sessionRejected, setSessionRejected] =
    useState(false);

  const submissionLock =
    useRef(false);

  const mountedRef =
    useRef(true);

  const isBusy =
    submitting ||
    signingOut ||
    auth.isLoading;

  // Recovery eligibility is independent
  // of ordinary customer authentication.
  //
  // A recovery session intentionally
  // exposes no normal customer identity.

  const hasVerifiedRecoverySession =
    auth.recoveryRequired &&
    auth.recoverySessionVerified;

  const canResetPassword =
    auth.canResetPassword &&
    hasVerifiedRecoverySession &&
    !sessionRejected;

  const passwordsMatch =
    password.length > 0 &&
    confirmPassword.length > 0 &&
    password === confirmPassword;

  // Component lifecycle

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Clear sensitive form values whenever
  // the verified recovery session is lost.
  //
  // Do not interrupt an ongoing password
  // update or its completion screen.

  useEffect(() => {
    if (
      auth.isInitialized &&
      !hasVerifiedRecoverySession &&
      !submitting &&
      !completed
    ) {
      setPassword("");
      setConfirmPassword("");
      setErrors({});
    }
  }, [
    auth.isInitialized,
    hasVerifiedRecoverySession,
    submitting,
    completed,
  ]);

  // Safely leave password recovery.
  //
  // Cancel the recovery session before
  // returning to ordinary account screens.

  async function leaveRecovery(
    destination: Href
  ): Promise<void> {
    if (
      submissionLock.current ||
      isBusy
    ) {
      return;
    }

    submissionLock.current = true;

    setSigningOut(true);

    setFeedback(null);

    setPassword("");

    setConfirmPassword("");

    setErrors({});

    try {
      const currentStore =
        useAuthStore.getState();

      const recoveryActive =
        currentStore.recoveryRequired ||
        authService.isPasswordRecoveryActive();

      if (recoveryActive) {
        const result =
          await auth.cancelPasswordRecovery();

        if (!mountedRef.current) {
          return;
        }

        if (!result.success) {
          setFeedback(
            result.message ||
            "The recovery session could not be closed. Please try again."
          );

          return;
        }
      }

      useAuthStore
        .getState()
        .synchronizeRecoveryState();

      const latestStore =
        useAuthStore.getState();

      if (
        latestStore.recoveryRequired ||
        authService.isPasswordRecoveryActive()
      ) {
        setFeedback(
          "Password recovery is still active. Please retry cancellation."
        );

        return;
      }

      if (mountedRef.current) {
        router.replace(destination);
      }
    } catch {
      if (mountedRef.current) {
        setFeedback(
          "The recovery session could not be closed. Please try again."
        );
      }
    } finally {
      submissionLock.current = false;

      if (mountedRef.current) {
        setSigningOut(false);
      }
    }
  }

  // Navigation handlers

  function handleLogin(): void {
    void leaveRecovery(
      "/(auth)/login" as Href
    );
  }

  function handleRequestLink(): void {
    void leaveRecovery(
      "/(auth)/forgot-password" as Href
    );
  }

  function handleHome(): void {
    void leaveRecovery(
      "/" as Href
    );
  }

  // Password field changes

  function handlePasswordChange(
    value: string
  ): void {
    setPassword(value);

    setErrors(
      (previous) => ({
        ...previous,
        password: undefined,
        confirmPassword: undefined,
      })
    );

    setFeedback(null);

    auth.clearError();
  }

  function handleConfirmPasswordChange(
    value: string
  ): void {
    setConfirmPassword(value);

    setErrors(
      (previous) => ({
        ...previous,
        confirmPassword: undefined,
      })
    );

    setFeedback(null);

    auth.clearError();
  }

  // Validate password reset form

  function validateForm(): boolean {
    const validation =
      validatePassword(password);

    const nextErrors:
      ResetErrors = {};

    if (!validation.valid) {
      nextErrors.password =
        validation.errors[0]?.message ??
        "Enter a valid password.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword =
        "Confirm your new password.";
    } else if (
      password !== confirmPassword
    ) {
      nextErrors.confirmPassword =
        "Passwords do not match.";
    }

    setErrors(nextErrors);

    return (
      Object.keys(nextErrors).length === 0
    );
  }

  // Submit password reset.
  //
  // Check the current store and service
  // immediately before the password update.
  //
  // A normal signed-in session alone
  // does not authorize password recovery.

  async function handleReset():
    Promise<void> {
    if (
      submissionLock.current ||
      isBusy ||
      completed
    ) {
      return;
    }

    setFeedback(null);

    auth.clearError();

    if (!auth.isConfigured) {
      setFeedback(
        "Password reset is not configured yet."
      );

      return;
    }

    const currentStore =
      useAuthStore.getState();

    if (
      !canResetPassword ||
      !currentStore.recoveryRequired ||
      !currentStore.recoverySessionVerified ||
      !authService.hasVerifiedRecoverySession()
    ) {
      setSessionRejected(true);

      setPassword("");

      setConfirmPassword("");

      setErrors({});

      setFeedback(
        "Your password recovery session is no longer verified. Please request a new recovery link."
      );

      return;
    }

    if (!validateForm()) {
      return;
    }

    submissionLock.current = true;

    setSubmitting(true);

    try {
      const result =
        await auth.resetPassword({
          newPassword: password,
        });

      if (!mountedRef.current) {
        return;
      }

      if (!result.success) {
        useAuthStore
          .getState()
          .synchronizeRecoveryState();

        if (
          result.error?.code ===
            "RECOVERY_SESSION_REQUIRED" ||
          !authService.hasVerifiedRecoverySession()
        ) {
          setSessionRejected(true);

          setPassword("");

          setConfirmPassword("");

          setErrors({});
        }

        setFeedback(
          result.message
        );

        return;
      }

      // The authentication service
      // confirmed the password update.
      //
      // Remove all password values
      // from the visible form.

      setPassword("");

      setConfirmPassword("");

      setErrors({});

      setSessionRejected(false);

      setCompleted(true);

      useAuthStore
        .getState()
        .synchronizeRecoveryState();
    } catch {
      if (mountedRef.current) {
        setFeedback(
          "Your password update could not be confirmed. Please check your recovery session before trying again."
        );
      }
    } finally {
      submissionLock.current = false;

      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  // Complete password recovery.
  //
  // The recovery service may already
  // have signed out after the update.
  //
  // If any session remains, close it
  // before returning to normal login.

  async function handleComplete():
    Promise<void> {
    if (
      submissionLock.current ||
      isBusy ||
      !completed
    ) {
      return;
    }

    submissionLock.current = true;

    setSigningOut(true);

    setFeedback(null);

    try {
      const currentStore =
        useAuthStore.getState();

      if (
        currentStore.recoveryRequired ||
        authService.isPasswordRecoveryActive()
      ) {
        const result =
          await auth.cancelPasswordRecovery();

        if (!mountedRef.current) {
          return;
        }

        if (!result.success) {
          setFeedback(
            "Your password was updated, but the recovery session could not be closed. Please try again."
          );

          return;
        }
      }

      useAuthStore
        .getState()
        .synchronizeRecoveryState();

      const latestStore =
        useAuthStore.getState();

      if (
        latestStore.isAuthenticated ||
        latestStore.session !== null
      ) {
        const result =
          await auth.logout();

        if (!mountedRef.current) {
          return;
        }

        if (!result.success) {
          setFeedback(
            "Your password was updated, but the current session could not be closed. Please try again."
          );

          return;
        }
      }

      useAuthStore
        .getState()
        .synchronizeRecoveryState();

      const finalStore =
        useAuthStore.getState();

      if (
        finalStore.recoveryRequired ||
        finalStore.isAuthenticated ||
        finalStore.session !== null ||
        authService.isPasswordRecoveryActive()
      ) {
        setFeedback(
          "Your password was updated. Please retry closing the remaining authentication session."
        );

        return;
      }

      if (mountedRef.current) {
        router.replace(
          "/(auth)/login" as Href
        );
      }
    } catch {
      if (mountedRef.current) {
        setFeedback(
          "Your password was updated. Please retry signing out before signing in again."
        );
      }
    } finally {
      submissionLock.current = false;

      if (mountedRef.current) {
        setSigningOut(false);
      }
    }
  }

  // Feedback panel

  function renderFeedback() {
    if (!feedback) {
      return null;
    }

    return (
      <View
        style={styles.errorPanel}
        accessibilityRole="alert"
      >
        <Ionicons
          name="alert-circle-outline"
          size={23}
          color={colors.status.error}
        />

        <AppText
          variant="bodySmall"
          color={colors.status.error}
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
          title="Preparing password reset"
          message="Checking your password recovery session."
        />
      </SafeAreaView>
    );
  }

  // Successful password reset

  if (completed) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={
            styles.centeredScreen
          }
        >
          <View style={styles.resultCard}>
            <Logo size={34} />

            <View style={styles.successOuter}>
              <View style={styles.successInner}>
                <Ionicons
                  name="checkmark"
                  size={54}
                  color="#FFFFFF"
                />
              </View>
            </View>

            <View style={styles.successBadge}>
              <View style={styles.successDot} />

              <AppText
                variant="overline"
                color={colors.status.success}
              >
                PASSWORD UPDATED
              </AppText>
            </View>

            <AppText
              variant="h1"
              align="center"
            >
              You're ready to go.
            </AppText>

            <AppText
              variant="body"
              muted
              align="center"
            >
              Your password has been
              successfully updated.
              Sign in again using your
              new password.
            </AppText>

            <View style={styles.completionCard}>
              <View style={styles.completionRow}>
                <Ionicons
                  name="checkmark-circle"
                  size={21}
                  color={colors.status.success}
                />

                <AppText
                  variant="bodySmall"
                  style={styles.flexContent}
                >
                  Password update confirmed
                </AppText>
              </View>

              <View style={styles.completionRow}>
                <Ionicons
                  name="checkmark-circle"
                  size={21}
                  color={colors.status.success}
                />

                <AppText
                  variant="bodySmall"
                  style={styles.flexContent}
                >
                  Password cleared from the form
                </AppText>
              </View>

              <View style={styles.completionRow}>
                <Ionicons
                  name="arrow-forward-circle-outline"
                  size={21}
                  color={colors.brand.secondary}
                />

                <AppText
                  variant="bodySmall"
                  style={styles.flexContent}
                >
                  Continue to secure sign in
                </AppText>
              </View>
            </View>

            {renderFeedback()}

            <Button
              title="Continue to sign in"
              size="lg"
              fullWidth
              loading={signingOut}
              disabled={isBusy}
              onPress={() => {
                void handleComplete();
              }}
              rightIcon={
                <Ionicons
                  name="arrow-forward"
                  size={20}
                  color="#FFFFFF"
                />
              }
            />

            <AppText
              variant="caption"
              muted
              align="center"
            >
              Keep your new password private
              and avoid reusing it on other websites.
            </AppText>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Keep the screen stable while
  // the password update is processing.

  if (submitting) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <AuthLoading
          title="Updating your password"
          message="Please keep this page open while your password update is completed."
        />
      </SafeAreaView>
    );
  }

  // Wait for an ongoing recovery
  // verification before rejecting it.

  if (
    auth.isLoading &&
    !hasVerifiedRecoverySession &&
    !signingOut &&
    !sessionRejected
  ) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <AuthLoading
          title="Verifying recovery"
          message="Checking your password recovery session."
        />
      </SafeAreaView>
    );
  }

  // Missing or rejected recovery session.
  //
  // Ordinary customer authentication
  // does not satisfy this condition.

  if (
    !auth.isConfigured ||
    !hasVerifiedRecoverySession ||
    sessionRejected
  ) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={
            styles.centeredScreen
          }
        >
          <View style={styles.resultCard}>
            <Logo size={34} />

            <View style={styles.warningIcon}>
              <Ionicons
                name="link-outline"
                size={44}
                color={colors.status.warning}
              />
            </View>

            <View style={styles.warningBadge}>
              <AppText
                variant="overline"
                color={colors.status.warning}
              >
                {
                  !auth.isConfigured
                    ? "DEMO ENVIRONMENT"
                    : "RECOVERY LINK REQUIRED"
                }
              </AppText>
            </View>

            <AppText
              variant="h2"
              align="center"
            >
              {
                !auth.isConfigured
                  ? "Account services are not configured"
                  : "Let's get a fresh recovery link."
              }
            </AppText>

            <AppText
              variant="body"
              muted
              align="center"
            >
              {
                !auth.isConfigured
                  ? "Password recovery will become available after Supabase configuration."
                  : "A verified password recovery session is required. Your link may have expired, or the recovery session may no longer be available."
              }
            </AppText>

            {renderFeedback()}

            <Button
              title="Request a recovery link"
              size="lg"
              fullWidth
              loading={signingOut}
              disabled={
                !auth.isConfigured ||
                isBusy
              }
              onPress={handleRequestLink}
            />

            <Button
              title="Back to sign in"
              variant="outline"
              fullWidth
              disabled={isBusy}
              onPress={handleLogin}
            />

            <Pressable
              onPress={handleHome}
              disabled={isBusy}
              accessibilityRole="button"
            >
              <AppText
                variant="label"
                color={colors.brand.secondary}
              >
                Continue shopping
              </AppText>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Verified password recovery form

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
            <ResetBrandPanel />
          )}

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={[
              styles.formScrollContent,

              !isDesktop &&
                styles.mobileScrollContent,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}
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
                  Password recovery
                </AppText>
              </View>
            </View>

            <View style={styles.formContainer}>
              {!isDesktop && (
                <View style={styles.mobileLogo}>
                  <Logo size={34} />
                </View>
              )}

              <View style={styles.progressCard}>
                <View style={styles.progressHeader}>
                  <AppText
                    variant="caption"
                    color={colors.brand.secondary}
                  >
                    ACCOUNT RECOVERY
                  </AppText>

                  <AppText variant="label">
                    Step 3 of 3
                  </AppText>
                </View>

                <View style={styles.progressBars}>
                  {[1, 2, 3].map(
                    (step) => (
                      <View
                        key={step}
                        style={[
                          styles.progressBar,
                          {
                            backgroundColor:
                              step === 3
                                ? colors.brand.secondary
                                : "#A8D7B8",
                          },
                        ]}
                      />
                    )
                  )}
                </View>

                <AppText
                  variant="caption"
                  muted
                >
                  Create your new password
                </AppText>
              </View>

              <View style={styles.welcomeIcon}>
                <Ionicons
                  name="lock-closed-outline"
                  size={32}
                  color={colors.brand.secondary}
                />
              </View>

              <View style={styles.heading}>
                <AppText
                  variant="overline"
                  color={colors.brand.secondary}
                >
                  YOUR FRESH START
                </AppText>

                <AppText variant="hero">
                  Create a new password.
                </AppText>

                <AppText
                  variant="body"
                  muted
                >
                  Choose a new, unique password
                  for your AutoHeal account.
                </AppText>
              </View>

              <View style={styles.accountCard}>
                <View style={styles.accountIcon}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={24}
                    color={colors.brand.secondary}
                  />
                </View>

                <View style={styles.flexContent}>
                  <AppText
                    variant="label"
                    color={colors.brand.secondary}
                  >
                    Verified recovery session
                  </AppText>

                  <AppText
                    variant="caption"
                    muted
                  >
                    Your recovery link is verified.
                    Normal account access remains
                    restricted during password recovery.
                  </AppText>
                </View>
              </View>

              <View style={styles.formFields}>
                <Input
                  label="New password"
                  placeholder="Create your new password"
                  value={password}
                  onChangeText={
                    handlePasswordChange
                  }
                  error={errors.password}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  maxLength={128}
                  editable={!isBusy}
                  required
                  leftIcon={
                    <Ionicons
                      name="lock-closed-outline"
                      size={20}
                      color={colors.text.muted}
                    />
                  }
                />

                <PasswordStrengthPanel
                  password={password}
                />

                <Input
                  label="Confirm new password"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChangeText={
                    handleConfirmPasswordChange
                  }
                  error={errors.confirmPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  maxLength={128}
                  editable={!isBusy}
                  returnKeyType="go"
                  onSubmitEditing={() => {
                    void handleReset();
                  }}
                  required
                  leftIcon={
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={20}
                      color={colors.text.muted}
                    />
                  }
                />

                {passwordsMatch && (
                  <View style={styles.matchRow}>
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color={colors.status.success}
                    />

                    <AppText
                      variant="bodySmall"
                      color={colors.status.success}
                    >
                      Passwords match
                    </AppText>
                  </View>
                )}
              </View>

              {renderFeedback()}

              <Button
                title="Update my password"
                size="lg"
                fullWidth
                loading={submitting}
                disabled={
                  isBusy ||
                  !canResetPassword
                }
                onPress={() => {
                  void handleReset();
                }}
                rightIcon={
                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    color="#FFFFFF"
                  />
                }
              />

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
                    Your account comes first.
                  </AppText>

                  <AppText
                    variant="caption"
                    muted
                  >
                    Password updates require
                    an authorized recovery session.
                    Never share your recovery link.
                    Sign in again after updating
                    your password.
                  </AppText>
                </View>
              </View>

              <Pressable
                onPress={handleRequestLink}
                disabled={isBusy}
                accessibilityRole="button"
                style={styles.requestLink}
              >
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color={colors.brand.secondary}
                />

                <AppText
                  variant="label"
                  color={colors.brand.secondary}
                >
                  Request a new recovery link
                </AppText>
              </Pressable>

              <Pressable
                onPress={handleLogin}
                disabled={isBusy}
                accessibilityRole="button"
                style={styles.requestLink}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={18}
                  color={colors.text.muted}
                />

                <AppText
                  variant="label"
                  muted
                >
                  Cancel password recovery
                </AppText>
              </Pressable>

              <AppText
                variant="caption"
                muted
                align="center"
              >
                AutoHeal Shop - Good things. Zero worries.
              </AppText>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Premium AutoHeal reset styles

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
    borderColor: "rgba(200,241,105,0.14)",
    top: -250,
    right: -230,
  },

  orbitTwo: {
    position: "absolute",
    width: 680,
    height: 680,
    borderRadius: 340,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: "rgba(200,241,105,0.10)",
    borderWidth: 1,
    borderColor: "rgba(200,241,105,0.20)",
    marginBottom: spacing.lg,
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

  guidelineList: {
    gap: spacing.base,
  },

  guidelineCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.base,
    padding: spacing.base,
    borderRadius: radius.xl,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },

  guidelineIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.xl,
    backgroundColor: "rgba(200,241,105,0.10)",
    alignItems: "center",
    justifyContent: "center",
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
    borderTopColor: "rgba(255,255,255,0.12)",
  },

  formScroll: {
    flex: 1,
  },

  formScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 48,
    paddingVertical: spacing.xl,
  },

  mobileScrollContent: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.base,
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
    paddingVertical: spacing.md,
  },

  recoveryBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.brand.light,
  },

  formContainer: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    justifyContent: "center",
    paddingVertical: spacing["3xl"],
    gap: spacing.xl,
  },

  mobileLogo: {
    alignItems: "center",
    marginBottom: spacing.base,
  },

  progressCard: {
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.xl,
    backgroundColor: colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  progressBars: {
    flexDirection: "row",
    gap: spacing.sm,
  },

  progressBar: {
    flex: 1,
    height: 6,
    borderRadius: radius.full,
  },

  welcomeIcon: {
    width: 76,
    height: 76,
    borderRadius: radius["2xl"],
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  heading: {
    gap: spacing.sm,
  },

  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    backgroundColor: colors.brand.light,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "#D5E8DC",
  },

  accountIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  formFields: {
    gap: spacing.lg,
  },

  strengthPanel: {
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  strengthHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  strengthBars: {
    flexDirection: "row",
    gap: spacing.xs,
  },

  strengthBar: {
    flex: 1,
    height: 5,
    borderRadius: radius.full,
  },

  requirementList: {
    gap: spacing.sm,
  },

  requirementRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  matchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  errorPanel: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#FFF1F1",
    borderWidth: 1,
    borderColor: "#F5C2C2",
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
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  requestLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },

  centeredScreen: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    backgroundColor: colors.background.secondary,
  },

  resultCard: {
    width: "100%",
    maxWidth: 480,
    alignItems: "center",
    gap: spacing.xl,
    padding: spacing["2xl"],
    borderRadius: radius["3xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  successOuter: {
    width: 120,
    height: 120,
    borderRadius: radius.full,
    backgroundColor: "#EAF7ED",
    alignItems: "center",
    justifyContent: "center",
  },

  successInner: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    backgroundColor: colors.status.success,
    alignItems: "center",
    justifyContent: "center",
  },

  successBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: "#EAF7ED",
  },

  successDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.status.success,
  },

  completionCard: {
    width: "100%",
    gap: spacing.lg,
    padding: spacing.base,
    borderRadius: radius.xl,
    backgroundColor: colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  completionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  warningIcon: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    backgroundColor: "#FFF5DD",
    alignItems: "center",
    justifyContent: "center",
  },

  warningBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: "#FFF5DD",
  },
});