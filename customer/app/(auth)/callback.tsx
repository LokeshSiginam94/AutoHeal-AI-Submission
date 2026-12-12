import React, {
  useEffect,
  useState,
} from "react";

import {
  View,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useRouter,
  useLocalSearchParams,
  type Href,
} from "expo-router";

import {
  Ionicons,
} from "@expo/vector-icons";

import {
  LinearGradient,
} from "expo-linear-gradient";

import {
  getOptionalSupabaseClient,
} from "../../src/lib/supabase";

import {
  useAuth,
} from "../../src/context/AuthContext";

import {
  useAuthStore,
} from "../../src/store/authStore";

import {
  authService,
} from "../../src/services/auth/authService";

import AppText from
  "../../src/components/common/AppText";

import Button from
  "../../src/components/common/Button";

import Logo from
  "../../src/components/common/Logo";

import {
  colors,
  spacing,
  radius,
} from "../../src/theme";

// Authentication callback types

type CallbackStatus =
  | "processing"
  | "verified"
  | "recovery"
  | "failed"
  | "unconfigured";

interface CallbackResult {
  status: CallbackStatus;

  title: string;

  message: string;
}

interface CallbackParameters {
  code?: string;

  type?: string;

  error?: string;

  error_code?: string;

  error_description?: string;
}

// Prevent duplicate authentication
// exchanges during component remounts.

const activeExchanges = new Map<
  string,
  Promise<CallbackResult>
>();

const INITIAL_RESULT: CallbackResult = {
  status: "processing",

  title: "Connecting your account.",

  message:
    "Please wait while AutoHeal securely processes your authentication link.",
};

// Read route parameters safely.

function readParameter(
  value: string | string[] | undefined
): string | undefined {
  return typeof value === "string"
    ? value
    : undefined;
}

// Remove sensitive authentication
// parameters from the browser URL.

function clearBrowserParameters(): void {
  if (
    Platform.OS !== "web" ||
    typeof window === "undefined"
  ) {
    return;
  }

  try {
    const url = new URL(
      window.location.href
    );

    const sensitiveParameters = [
      "code",
      "type",
      "access_token",
      "refresh_token",
      "token",
      "token_hash",
      "expires_at",
      "expires_in",
      "token_type",
      "provider_token",
      "provider_refresh_token",
      "error",
      "error_code",
      "error_description",
    ];

    for (
      const parameter of sensitiveParameters
    ) {
      url.searchParams.delete(
        parameter
      );
    }

    url.hash = "";

    window.history.replaceState(
      window.history.state,

      "",

      url.pathname + url.search
    );
  } catch {
    // URL cleanup is best effort.
    // Never log authentication secrets.
  }
}

// Create a safe callback failure.

function createFailure(
  message: string
): CallbackResult {
  return {
    status: "failed",

    title:
      "This link couldn't be completed.",

    message,
  };
}

// Create a verified recovery result.

function createRecoveryResult():
  CallbackResult {
  return {
    status: "recovery",

    title:
      "Let's secure your account.",

    message:
      "Your password recovery link has been verified. Create a new password to regain access to your AutoHeal account.",
  };
}

// Cancel an incomplete or invalid
// authentication session.

async function rejectEstablishedSession(
  message: string
): Promise<CallbackResult> {
  const store =
    useAuthStore.getState();

  // Block normal application access
  // before attempting session cleanup.

  store.beginPasswordRecovery();

  try {
    const result =
      await authService
        .cancelPasswordRecovery();

    useAuthStore
      .getState()
      .synchronizeRecoveryState();

    if (!result.success) {
      return createFailure(
        "The authentication session could not be safely closed. Cancel the pending recovery session before continuing."
      );
    }
  } catch {
    useAuthStore
      .getState()
      .synchronizeRecoveryState();

    return createFailure(
      "The authentication session could not be safely closed. Please retry cancellation."
    );
  }

  return createFailure(message);
}

// Process a PKCE authentication callback.
//
// Supabase SDK 2.120.0 emits
// PASSWORD_RECOVERY when the stored
// PKCE verifier identifies a recovery flow.
//
// A URL parameter alone must never
// authorize a password reset.

async function processCallback(
  parameters: CallbackParameters
): Promise<CallbackResult> {
  const client =
    getOptionalSupabaseClient();

  if (!client) {
    return {
      status: "unconfigured",

      title:
        "Account services are not ready.",

      message:
        "Authentication callbacks will become available after Supabase configuration.",
    };
  }

  if (
    parameters.error ||
    parameters.error_code ||
    parameters.error_description
  ) {
    return createFailure(
      "Your authentication link may have expired, already been used, or been rejected. Please request a fresh link."
    );
  }

  const code =
    parameters.code;

  if (
    !code ||
    code.length > 2048 ||
    /\s/.test(code)
  ) {
    return createFailure(
      "A valid authentication code was not received. Please open a fresh link from your email."
    );
  }

  const recoveryRequested =
    parameters.type === "recovery";

  let sessionEstablished = false;

  try {
    // The URL type is only a restrictive
    // hint. It cannot authorize recovery.

    if (recoveryRequested) {
      useAuthStore
        .getState()
        .beginPasswordRecovery();
    }

    // Exchange the authorization code
    // against the stored PKCE verifier.
    //
    // Supabase emits the appropriate
    // authentication event.

    const { data, error } =
      await client.auth
        .exchangeCodeForSession(
          code
        );

    if (
      error ||
      !data.session ||
      !data.user
    ) {
      return createFailure(
        "The authentication code could not be exchanged. Request a fresh link and open it using the same browser or device where you originally requested it."
      );
    }

    sessionEstablished = true;

    // Synchronize the authentication
    // store after the Supabase event.

    useAuthStore
      .getState()
      .synchronizeRecoveryState();

    const verifiedRecoveryEvent =
      authService
        .hasVerifiedRecoverySession();

    const recoveryActive =
      authService
        .isPasswordRecoveryActive();

    // A recovery URL without a verified
    // recovery event must fail closed.

    if (
      recoveryRequested &&
      !verifiedRecoveryEvent
    ) {
      return await rejectEstablishedSession(
        "This link did not establish a verified password recovery session. Please request a new recovery link."
      );
    }

    // Do not expose an ordinary session
    // while recovery restrictions remain.

    if (
      recoveryActive &&
      !verifiedRecoveryEvent
    ) {
      return await rejectEstablishedSession(
        "The authentication session could not be safely classified. Please request a fresh link."
      );
    }

    // Verify the exact exchanged identity
    // against the Supabase Auth server.

    const {
      data: verifiedData,

      error: verificationError,
    } = await client.auth.getUser(
      data.session.access_token
    );

    if (
      verificationError ||
      !verifiedData.user ||
      verifiedData.user.id !==
        data.user.id ||
      data.session.user.id !==
        data.user.id
    ) {
      return await rejectEstablishedSession(
        "Your account identity could not be verified. Please request a fresh authentication link."
      );
    }

    // Confirm that the currently active
    // session still belongs to the
    // exchanged authentication session.

    const {
      data: currentData,

      error: currentError,
    } = await client.auth.getSession();

    if (
      currentError ||
      !currentData.session ||
      currentData.session.user.id !==
        verifiedData.user.id ||
      currentData.session.access_token !==
        data.session.access_token
    ) {
      return await rejectEstablishedSession(
        "Your authentication session changed during verification. Please request a fresh link."
      );
    }

    useAuthStore
      .getState()
      .synchronizeRecoveryState();

    const currentStore =
      useAuthStore.getState();

    // Verified password recovery.
    //
    // Recovery authorization comes from
    // the SDK event, not the route type.

    if (verifiedRecoveryEvent) {
      if (
        !currentStore.recoveryRequired ||
        !currentStore.recoverySessionVerified ||
        !authService.hasVerifiedRecoverySession()
      ) {
        return await rejectEstablishedSession(
          "The password recovery session could not be verified. Please request a fresh recovery link."
        );
      }

      return createRecoveryResult();
    }

    // Ordinary email verification.

    if (
      authService.isPasswordRecoveryActive()
    ) {
      return await rejectEstablishedSession(
        "A pending recovery session prevents normal account access."
      );
    }

    if (
      !verifiedData.user.email_confirmed_at
    ) {
      return await rejectEstablishedSession(
        "Email confirmation is not available yet. Please request a new verification link."
      );
    }

    return {
      status: "verified",

      title:
        "Your email is verified.",

      message:
        "Your account email has been confirmed. You can now continue to AutoHeal Shop.",
    };
  } catch {
    if (sessionEstablished) {
      return await rejectEstablishedSession(
        "Authentication could not be completed safely. Please request a fresh link."
      );
    }

    return createFailure(
      "Authentication could not be completed. Please request a new link and try again."
    );
  }
}

// Share an in-flight exchange between
// repeated component mounts.

function exchangeOnce(
  parameters: CallbackParameters
): Promise<CallbackResult> {
  const code =
    parameters.code;

  if (
    !code ||
    parameters.error ||
    parameters.error_code ||
    parameters.error_description
  ) {
    return processCallback(
      parameters
    );
  }

  const existing =
    activeExchanges.get(code);

  if (existing) {
    return existing;
  }

  const exchange =
    processCallback(parameters);

  activeExchanges.set(
    code,

    exchange
  );

  // Keep the completed result briefly
  // to prevent duplicate code exchanges
  // during immediate component remounts.

  const cleanup = () => {
    setTimeout(() => {
      if (
        activeExchanges.get(code) ===
        exchange
      ) {
        activeExchanges.delete(code);
      }
    }, 30000);
  };

  void exchange.then(
    cleanup,

    cleanup
  );

  return exchange;
}

// Authentication progress visualization.

function CallbackProgress({
  status,
}: {
  status: CallbackStatus;
}) {
  const successful =
    status === "verified" ||
    status === "recovery";

  const processing =
    status === "processing";

  const recovery =
    status === "recovery";

  const steps = [
    {
      title:
        "Authentication link",

      description:
        "Read the incoming authentication request.",

      completed:
        successful,

      active:
        processing,
    },

    {
      title:
        "Session verification",

      description:
        "Exchange the code and verify your account identity.",

      completed:
        successful,

      active:
        false,
    },

    {
      title:
        recovery
          ? "Create a new password"
          : "Continue your journey",

      description:
        recovery
          ? "Secure your account before signing in."
          : "Return to AutoHeal Shop.",

      completed:
        false,

      active:
        successful,
    },
  ];

  return (
    <View style={styles.progressCard}>
      <AppText variant="h4">
        Authentication progress
      </AppText>

      {steps.map(
        (step, index) => (
          <View
            key={step.title}
            style={styles.progressRow}
          >
            <View
              style={[
                styles.stepIcon,

                step.completed &&
                  styles.stepCompleted,

                step.active &&
                  styles.stepActive,
              ]}
            >
              {step.completed ? (
                <Ionicons
                  name="checkmark"
                  size={19}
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

            <View style={styles.flexContent}>
              <AppText variant="label">
                {step.title}
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                {step.description}
              </AppText>
            </View>

            {step.active && (
              <View
                style={styles.activeDot}
              />
            )}
          </View>
        )
      )}
    </View>
  );
}

// Main authentication callback screen.

export default function AuthCallbackScreen() {
  const router =
    useRouter();

  const auth =
    useAuth();

  const params =
    useLocalSearchParams<{
      code?: string;

      type?: string;

      error?: string;

      error_code?: string;

      error_description?: string;
    }>();

  // Capture the initial callback
  // parameters before URL cleanup.

  const [parameters] =
    useState<CallbackParameters>(() => ({
      code:
        readParameter(
          params.code
        ),

      type:
        readParameter(
          params.type
        ),

      error:
        readParameter(
          params.error
        ),

      error_code:
        readParameter(
          params.error_code
        ),

      error_description:
        readParameter(
          params.error_description
        ),
    }));

  const [result, setResult] =
    useState<CallbackResult>(
      INITIAL_RESULT
    );

  const [retrying, setRetrying] =
    useState(false);

  // Process the authentication callback
  // after the provider has initialized.

  useEffect(() => {
    if (!auth.isInitialized) {
      return;
    }

    let cancelled = false;

    async function initializeCallback() {
      let callbackResult:
        CallbackResult;

      try {
        callbackResult =
          await exchangeOnce(
            parameters
          );
      } catch {
        callbackResult =
          createFailure(
            "Authentication could not be completed. Please request a fresh link."
          );
      }

      clearBrowserParameters();

      useAuthStore
        .getState()
        .synchronizeRecoveryState();

      if (!cancelled) {
        setResult(
          callbackResult
        );
      }
    }

    void initializeCallback();

    return () => {
      cancelled = true;
    };
  }, [
    auth.isInitialized,

    parameters,
  ]);

  const processing =
    result.status === "processing";

  const successful =
    result.status === "verified" ||
    result.status === "recovery";

  const recovery =
    result.status === "recovery";

  const failed =
    result.status === "failed";

  const unconfigured =
    result.status === "unconfigured";

  // Ordinary authentication and
  // recovery have separate eligibility.

  const canContinue =
    recovery
      ? (
          auth.recoveryRequired &&
          auth.recoverySessionVerified &&
          auth.canResetPassword
        )
      : (
          auth.isAuthenticated &&
          auth.isEmailVerified &&
          !auth.recoveryRequired
        );

  const busy =
    retrying ||
    auth.isLoading;

  // Safely leave the callback screen.
  //
  // Pending recovery sessions must be
  // cancelled before normal navigation.

  async function leaveCallback(
    destination: Href
  ): Promise<void> {
    if (busy || processing) {
      return;
    }

    setRetrying(true);

    try {
      if (
        authService
          .isPasswordRecoveryActive()
      ) {
        const cancellation =
          await auth
            .cancelPasswordRecovery();

        if (!cancellation.success) {
          setResult(
            createFailure(
              cancellation.message
            )
          );

          return;
        }
      }

      clearBrowserParameters();

      router.replace(
        destination
      );
    } catch {
      setResult(
        createFailure(
          "The pending authentication session could not be closed. Please try again."
        )
      );
    } finally {
      setRetrying(false);
    }
  }

  // Navigation handlers.

  function handleHome(): void {
    void leaveCallback(
      "/" as Href
    );
  }

  function handleLogin(): void {
    void leaveCallback(
      "/(auth)/login" as Href
    );
  }

  function handleRecovery(): void {
    void leaveCallback(
      "/(auth)/forgot-password" as Href
    );
  }

  function handleRegister(): void {
    void leaveCallback(
      "/(auth)/register" as Href
    );
  }

  // Continue to the appropriate screen.
  //
  // A recovery session does not require
  // ordinary customer authentication.

  function handleContinue(): void {
    if (
      busy ||
      !successful
    ) {
      return;
    }

    const currentStore =
      useAuthStore.getState();

    if (recovery) {
      if (
        !currentStore.recoveryRequired ||
        !currentStore.recoverySessionVerified ||
        !authService.hasVerifiedRecoverySession()
      ) {
        setResult(
          createFailure(
            "Your password recovery session is no longer verified. Please request a fresh recovery link."
          )
        );

        return;
      }

      // Keep recovery mode active.
      // Do not sign out before resetting.

      clearBrowserParameters();

      router.replace(
        "/(auth)/reset-password" as Href
      );

      return;
    }

    if (
      !currentStore.isAuthenticated ||
      !currentStore.user?.emailVerified ||
      currentStore.recoveryRequired ||
      authService.isPasswordRecoveryActive()
    ) {
      setResult(
        createFailure(
          "Your verified account session is not available. Please sign in again."
        )
      );

      return;
    }

    clearBrowserParameters();

    router.replace(
      "/" as Href
    );
  }

  // Callback status presentation.

  const statusColor =
    successful
      ? colors.status.success
      : failed || unconfigured
        ? colors.status.warning
        : colors.brand.secondary;

  const statusBackground =
    successful
      ? "#EAF7ED"
      : failed || unconfigured
        ? "#FFF5DD"
        : colors.brand.light;

  const statusLabel =
    processing
      ? "PROCESSING AUTHENTICATION"
      : recovery
        ? "VERIFIED RECOVERY SESSION"
        : successful
          ? "EMAIL CONFIRMED"
          : unconfigured
            ? "DEMO ENVIRONMENT"
            : "ACTION REQUIRED";

  return (
    <SafeAreaView
      style={styles.safeArea}
    >
      <LinearGradient
        colors={[
          "#0B1829",

          "#122339",

          "#176B60",
        ]}

        start={{
          x: 0,
          y: 0,
        }}

        end={{
          x: 1,
          y: 1,
        }}

        style={styles.background}
      >
        <View
          style={styles.orbitOne}
        />

        <View
          style={styles.orbitTwo}
        />

        <ScrollView
          contentContainerStyle={
            styles.scrollContent
          }

          showsVerticalScrollIndicator={
            true
          }

          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandHeader}>
            <Logo
              size={36}

              variant="dark"
            />

            <AppText
              variant="caption"

              color="#C7D8DD"

              align="center"
            >
              Good things. Zero worries.
            </AppText>
          </View>

          <View style={styles.callbackCard}>
            <View
              style={[
                styles.statusBadge,

                {
                  backgroundColor:
                    statusBackground,
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,

                  {
                    backgroundColor:
                      statusColor,
                  },
                ]}
              />

              <AppText
                variant="caption"

                color={statusColor}
              >
                {statusLabel}
              </AppText>
            </View>

            <View style={styles.iconOuter}>
              <View
                style={[
                  styles.iconInner,

                  {
                    backgroundColor:
                      statusBackground,
                  },
                ]}
              >
                {processing ? (
                  <ActivityIndicator
                    size="large"

                    color={
                      colors.brand.secondary
                    }
                  />
                ) : (
                  <Ionicons
                    name={
                      recovery
                        ? "key-outline"
                        : successful
                          ? "shield-checkmark-outline"
                          : unconfigured
                            ? "settings-outline"
                            : "alert-circle-outline"
                    }

                    size={48}

                    color={statusColor}
                  />
                )}
              </View>
            </View>

            <View style={styles.heading}>
              <AppText
                variant="h1"

                align="center"
              >
                {result.title}
              </AppText>

              <AppText
                variant="body"

                muted

                align="center"

                style={styles.description}
              >
                {result.message}
              </AppText>
            </View>

            {!failed && !unconfigured && (
              <CallbackProgress
                status={result.status}
              />
            )}

            {successful &&
              !recovery &&
              auth.user && (
                <View style={styles.accountCard}>
                  <View style={styles.accountIcon}>
                    <Ionicons
                      name="person-outline"

                      size={23}

                      color={
                        colors.brand.secondary
                      }
                    />
                  </View>

                  <View style={styles.flexContent}>
                    <AppText
                      variant="caption"

                      muted
                    >
                      Connected account
                    </AppText>

                    <AppText
                      variant="label"

                      selectable
                    >
                      {auth.user.email}
                    </AppText>
                  </View>
                </View>
              )}

            {recovery && (
              <View style={styles.recoveryCard}>
                <View style={styles.accountIcon}>
                  <Ionicons
                    name="lock-closed-outline"

                    size={24}

                    color={
                      colors.brand.secondary
                    }
                  />
                </View>

                <View style={styles.flexContent}>
                  <AppText variant="label">
                    Restricted recovery session
                  </AppText>

                  <AppText
                    variant="caption"

                    muted
                  >
                    Set a new password before
                    accessing your customer account.
                    You will need to sign in again
                    after resetting your password.
                  </AppText>
                </View>
              </View>
            )}

            {processing && (
              <View style={styles.informationCard}>
                <Ionicons
                  name="information-circle-outline"

                  size={23}

                  color={
                    colors.brand.secondary
                  }
                />

                <AppText
                  variant="bodySmall"

                  muted

                  style={styles.flexContent}
                >
                  Please keep this page open
                  while the authentication
                  request is being processed.
                </AppText>
              </View>
            )}

            {successful && (
              <Button
                title={
                  recovery
                    ? "Create a new password"
                    : "Continue to AutoHeal"
                }

                size="lg"

                fullWidth

                loading={busy}

                disabled={
                  busy ||
                  !canContinue
                }

                onPress={
                  handleContinue
                }

                rightIcon={
                  <Ionicons
                    name="arrow-forward"

                    size={20}

                    color="#FFFFFF"
                  />
                }
              />
            )}

            {recovery && (
              <Button
                title="Cancel password recovery"

                variant="outline"

                fullWidth

                disabled={busy}

                onPress={
                  handleLogin
                }
              />
            )}

            {successful &&
              !canContinue &&
              !busy && (
                <Button
                  title={
                    recovery
                      ? "Request a new recovery link"
                      : "Continue to sign in"
                  }

                  variant="outline"

                  fullWidth

                  onPress={
                    recovery
                      ? handleRecovery
                      : handleLogin
                  }
                />
              )}

            {failed && (
              <View style={styles.actionGroup}>
                <Button
                  title="Back to sign in"

                  size="lg"

                  fullWidth

                  loading={retrying}

                  disabled={busy}

                  onPress={
                    handleLogin
                  }
                />

                <Button
                  title="Request a recovery link"

                  variant="outline"

                  fullWidth

                  disabled={busy}

                  onPress={
                    handleRecovery
                  }
                />

                <Button
                  title="Return to registration"

                  variant="ghost"

                  fullWidth

                  disabled={busy}

                  onPress={
                    handleRegister
                  }
                />
              </View>
            )}

            {unconfigured && (
              <Button
                title="Continue shopping"

                size="lg"

                fullWidth

                onPress={
                  handleHome
                }
              />
            )}

            <View style={styles.securityCard}>
              <View style={styles.securityIcon}>
                <Ionicons
                  name="shield-checkmark-outline"

                  size={24}

                  color={
                    colors.brand.secondary
                  }
                />
              </View>

              <View style={styles.flexContent}>
                <AppText variant="label">
                  Your identity matters.
                </AppText>

                <AppText
                  variant="caption"

                  muted
                >
                  Authentication codes are
                  intended for one-time use.
                  Never share verification or
                  recovery links with anyone.
                </AppText>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <Ionicons
              name="heart-outline"

              size={18}

              color="#C8F169"
            />

            <AppText
              variant="caption"

              color="#C7D8DD"

              align="center"
            >
              Built for people. Designed for resilience.
            </AppText>
          </View>
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

// Premium authentication callback styles.

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,

    backgroundColor:
      "#0B1829",
  },

  background: {
    flex: 1,

    overflow:
      "hidden",
  },

  orbitOne: {
    position:
      "absolute",

    width: 700,

    height: 700,

    borderRadius: 350,

    borderWidth: 1,

    borderColor:
      "rgba(200,241,105,0.12)",

    top: -360,

    right: -250,
  },

  orbitTwo: {
    position:
      "absolute",

    width: 800,

    height: 800,

    borderRadius: 400,

    borderWidth: 1,

    borderColor:
      "rgba(255,255,255,0.08)",

    bottom: -400,

    left: -300,
  },

  scrollContent: {
    flexGrow: 1,

    alignItems:
      "center",

    justifyContent:
      "center",

    paddingHorizontal:
      spacing.xl,

    paddingVertical:
      spacing["4xl"],

    gap:
      spacing["2xl"],
  },

  brandHeader: {
    alignItems:
      "center",

    gap:
      spacing.sm,
  },

  callbackCard: {
    width:
      "100%",

    maxWidth: 540,

    alignItems:
      "center",

    gap:
      spacing.xl,

    padding:
      spacing["2xl"],

    backgroundColor:
      "#FFFFFF",

    borderRadius:
      radius["3xl"],

    borderWidth: 1,

    borderColor:
      "rgba(255,255,255,0.2)",
  },

  statusBadge: {
    flexDirection:
      "row",

    alignItems:
      "center",

    gap:
      spacing.sm,

    paddingHorizontal:
      spacing.md,

    paddingVertical:
      spacing.sm,

    borderRadius:
      radius.full,
  },

  statusDot: {
    width: 7,

    height: 7,

    borderRadius: 4,
  },

  iconOuter: {
    width: 124,

    height: 124,

    borderRadius:
      radius.full,

    backgroundColor:
      colors.background.secondary,

    alignItems:
      "center",

    justifyContent:
      "center",
  },

  iconInner: {
    width: 100,

    height: 100,

    borderRadius:
      radius.full,

    alignItems:
      "center",

    justifyContent:
      "center",
  },

  heading: {
    width:
      "100%",

    gap:
      spacing.md,

    alignItems:
      "center",
  },

  description: {
    lineHeight: 24,
  },

  progressCard: {
    width:
      "100%",

    gap:
      spacing.lg,

    padding:
      spacing.base,

    backgroundColor:
      colors.background.secondary,

    borderRadius:
      radius.xl,

    borderWidth: 1,

    borderColor:
      colors.border.light,
  },

  progressRow: {
    flexDirection:
      "row",

    alignItems:
      "center",

    gap:
      spacing.md,
  },

  stepIcon: {
    width: 36,

    height: 36,

    borderRadius:
      radius.full,

    backgroundColor:
      colors.background.tertiary,

    alignItems:
      "center",

    justifyContent:
      "center",
  },

  stepCompleted: {
    backgroundColor:
      colors.status.success,
  },

  stepActive: {
    backgroundColor:
      colors.brand.secondary,
  },

  activeDot: {
    width: 8,

    height: 8,

    borderRadius: 4,

    backgroundColor:
      colors.brand.secondary,
  },

  flexContent: {
    flex: 1,

    gap:
      spacing.xs,
  },

  accountCard: {
    width:
      "100%",

    flexDirection:
      "row",

    alignItems:
      "center",

    gap:
      spacing.md,

    padding:
      spacing.base,

    borderRadius:
      radius.xl,

    backgroundColor:
      colors.brand.light,

    borderWidth: 1,

    borderColor:
      "#D5E8DC",
  },

  accountIcon: {
    width: 44,

    height: 44,

    borderRadius:
      radius.lg,

    backgroundColor:
      "#FFFFFF",

    alignItems:
      "center",

    justifyContent:
      "center",
  },

  recoveryCard: {
    width:
      "100%",

    flexDirection:
      "row",

    alignItems:
      "center",

    gap:
      spacing.md,

    padding:
      spacing.base,

    borderRadius:
      radius.xl,

    backgroundColor:
      "#EAF7ED",

    borderWidth: 1,

    borderColor:
      "#D5E8DC",
  },

  informationCard: {
    width:
      "100%",

    flexDirection:
      "row",

    alignItems:
      "center",

    gap:
      spacing.md,

    padding:
      spacing.base,

    borderRadius:
      radius.lg,

    backgroundColor:
      colors.brand.light,
  },

  actionGroup: {
    width:
      "100%",

    gap:
      spacing.md,
  },

  securityCard: {
    width:
      "100%",

    flexDirection:
      "row",

    alignItems:
      "center",

    gap:
      spacing.md,

    padding:
      spacing.base,

    backgroundColor:
      "#F5F9F6",

    borderRadius:
      radius.xl,

    borderWidth: 1,

    borderColor:
      "#DFEAE2",
  },

  securityIcon: {
    width: 46,

    height: 46,

    borderRadius:
      radius.lg,

    backgroundColor:
      colors.brand.light,

    alignItems:
      "center",

    justifyContent:
      "center",
  },

  footer: {
    flexDirection:
      "row",

    alignItems:
      "center",

    justifyContent:
      "center",

    flexWrap:
      "wrap",

    gap:
      spacing.sm,
  },
});