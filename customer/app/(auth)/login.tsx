import React, {
  useState,
  useRef,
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
  validateLogin,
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

// Login form types

interface LoginErrors {
  email?: string;

  password?: string;
}

// AutoHeal identity features

const ACCOUNT_FEATURES = [
  {
    icon: "shield-checkmark-outline" as const,

    title: "Intelligent protection",

    description:
      "Designed to detect and recover from shopping workflow failures.",
  },

  {
    icon: "pulse-outline" as const,

    title: "Recovery transparency",

    description:
      "Follow recovery progress instead of wondering what went wrong.",
  },

  {
    icon: "document-text-outline" as const,

    title: "Your Recovery Passport",

    description:
      "Access recovery evidence when verified records are available.",
  },
];

// Desktop brand experience

function BrandPanel() {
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
      <View style={styles.decorativeCircleOne} />

      <View style={styles.decorativeCircleTwo} />

      <View style={styles.brandContent}>
        <Logo
          size={34}
          variant="dark"
        />

        <View style={styles.brandHeadline}>
          <View style={styles.brandBadge}>
            <View style={styles.brandDot} />

            <AppText
              variant="caption"
              color="#C8F169"
            >
              THE AUTOHEAL EXPERIENCE
            </AppText>
          </View>

          <AppText
            variant="display"
            color="#FFFFFF"
          >
            Shopping that
          </AppText>

          <AppText
            variant="display"
            color="#C8F169"
          >
            looks after you.
          </AppText>

          <AppText
            variant="bodyLarge"
            color="#C7D8DD"
            style={styles.brandDescription}
          >
            A smarter shopping experience,
            designed around reliability,
            transparency and intelligent
            recovery.
          </AppText>
        </View>

        <View style={styles.featureList}>
          {ACCOUNT_FEATURES.map(
            (feature) => (
              <View
                key={feature.title}
                style={styles.featureItem}
              >
                <View style={styles.featureIcon}>
                  <Ionicons
                    name={feature.icon}
                    size={23}
                    color="#C8F169"
                  />
                </View>

                <View style={styles.featureText}>
                  <AppText
                    variant="h4"
                    color="#FFFFFF"
                  >
                    {feature.title}
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    color="#C7D8DD"
                  >
                    {feature.description}
                  </AppText>
                </View>
              </View>
            )
          )}
        </View>

        <View style={styles.brandFooter}>
          <Ionicons
            name="heart-outline"
            size={18}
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

// Main login screen

export default function LoginScreen() {
  const router =
    useRouter();

  const auth =
    useAuth();

  const { width } =
    useWindowDimensions();

  const isDesktop =
    width >= 1000;

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [errors, setErrors] =
    useState<LoginErrors>({});

  const [feedback, setFeedback] =
    useState<string | null>(null);

  const [submitting, setSubmitting] =
    useState(false);

  const submissionLock =
    useRef(false);

  const isBusy =
    submitting ||
    auth.isLoading;

  // Clear individual field errors

  function handleEmailChange(
    value: string
  ): void {
    setEmail(value);

    setErrors(
      (previous) => ({
        ...previous,

        email: undefined,
      })
    );

    setFeedback(null);

    auth.clearError();
  }

  function handlePasswordChange(
    value: string
  ): void {
    setPassword(value);

    setErrors(
      (previous) => ({
        ...previous,

        password: undefined,
      })
    );

    setFeedback(null);

    auth.clearError();
  }

  // Return to shopping

  function handleHome(): void {
    router.replace("/");
  }

  // Registration navigation

  function handleRegister(): void {
    if (isBusy) {
      return;
    }

    router.push(
      "/(auth)/register" as Href
    );
  }

  // Password recovery navigation

  function handleForgotPassword(): void {
    if (isBusy) {
      return;
    }

    router.push(
      "/(auth)/forgot-password" as Href
    );
  }

  // Submit customer credentials

  async function handleLogin():
    Promise<void> {
    if (
      submissionLock.current ||
      isBusy
    ) {
      return;
    }

    setFeedback(null);

    auth.clearError();

    const validation =
      validateLogin({
        email,

        password,
      });

    if (!validation.valid) {
      const nextErrors:
        LoginErrors = {};

      for (
        const error of validation.errors
      ) {
        if (
          error.field === "email"
        ) {
          nextErrors.email =
            error.message;
        }

        if (
          error.field === "password"
        ) {
          nextErrors.password =
            error.message;
        }
      }

      setErrors(nextErrors);

      return;
    }

    if (!auth.isConfigured) {
      setFeedback(
        "Account authentication is not configured yet. You can continue shopping as a guest."
      );

      return;
    }

    submissionLock.current = true;

    setSubmitting(true);

    try {
      const result =
        await auth.login({
          email:
            email.trim(),

          password,
        });

      if (
        !result.success ||
        !result.session ||
        !result.user
      ) {
        setFeedback(
          result.message
        );

        return;
      }

      setPassword("");

      router.replace("/");
    } catch {
      setFeedback(
        "Sign-in could not be completed. Please try again."
      );
    } finally {
      submissionLock.current = false;

      setSubmitting(false);
    }
  }

  // Authentication initialization

  if (!auth.isInitialized) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <AuthLoading
          title="Preparing your account"
          message="Checking your existing session."
        />
      </SafeAreaView>
    );
  }

  // Existing authenticated customer

  if (
    auth.isAuthenticated &&
    auth.user
  ) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.signedInScreen}>
          <View style={styles.signedInCard}>
            <Logo size={34} />

            <View style={styles.successIcon}>
              <Ionicons
                name="checkmark-circle-outline"
                size={48}
                color={colors.brand.secondary}
              />
            </View>

            <AppText
              variant="h2"
              align="center"
            >
              Welcome back,
              {" "}
              {auth.customerFirstName}
            </AppText>

            <AppText
              variant="body"
              align="center"
              muted
            >
              You already have an active
              AutoHeal account session.
            </AppText>

            <Button
              title="Continue shopping"
              onPress={handleHome}
              fullWidth
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
    >
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
      >
        <View style={styles.page}>
          {isDesktop && <BrandPanel />}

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
                onPress={handleHome}
                accessibilityRole="button"
                accessibilityLabel="Back to shop"
                style={styles.backButton}
              >
                <Ionicons
                  name="arrow-back"
                  size={19}
                  color={colors.text.primary}
                />

                <AppText variant="bodySmall">
                  Back to shop
                </AppText>
              </Pressable>

              <View style={styles.secureBadge}>
                <Ionicons
                  name="lock-closed-outline"
                  size={14}
                  color={colors.brand.secondary}
                />

                <AppText
                  variant="caption"
                  color={colors.brand.secondary}
                >
                  Account access
                </AppText>
              </View>
            </View>

            <View style={styles.formContainer}>
              {!isDesktop && (
                <View style={styles.mobileLogo}>
                  <Logo size={34} />
                </View>
              )}

              <View style={styles.welcomeIcon}>
                <Ionicons
                  name="person-outline"
                  size={28}
                  color={colors.brand.secondary}
                />
              </View>

              <View style={styles.heading}>
                <AppText
                  variant="overline"
                  color={colors.brand.secondary}
                >
                  YOUR AUTOHEAL ACCOUNT
                </AppText>

                <AppText variant="hero">
                  Welcome back.
                </AppText>

                <AppText
                  variant="body"
                  muted
                >
                  Sign in to continue your
                  shopping journey.
                </AppText>
              </View>

              {!auth.isConfigured && (
                <View style={styles.demoNotice}>
                  <Ionicons
                    name="information-circle-outline"
                    size={22}
                    color={colors.status.warning}
                  />

                  <View style={styles.noticeText}>
                    <AppText variant="label">
                      Demo environment
                    </AppText>

                    <AppText
                      variant="bodySmall"
                      muted
                    >
                      Live account services
                      will be available after
                      Supabase configuration.
                    </AppText>
                  </View>
                </View>
              )}

              <View style={styles.formFields}>
                <Input
                  label="Email address"
                  placeholder="you@example.com"
                  value={email}
                  onChangeText={handleEmailChange}
                  error={errors.email}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  editable={!isBusy}
                  required
                  leftIcon={
                    <Ionicons
                      name="mail-outline"
                      size={20}
                      color={colors.text.muted}
                    />
                  }
                />

                <Input
                  label="Password"
                  placeholder="Enter your password"
                  value={password}
                  onChangeText={handlePasswordChange}
                  error={errors.password}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                  editable={!isBusy}
                  returnKeyType="go"
                  onSubmitEditing={() => {
                    void handleLogin();
                  }}
                  required
                  leftIcon={
                    <Ionicons
                      name="lock-closed-outline"
                      size={20}
                      color={colors.text.muted}
                    />
                  }
                />

                <Pressable
                  onPress={handleForgotPassword}
                  disabled={isBusy}
                  accessibilityRole="button"
                  style={styles.forgotPassword}
                >
                  <AppText
                    variant="label"
                    color={colors.brand.secondary}
                  >
                    Forgot password?
                  </AppText>
                </Pressable>
              </View>

              {feedback && (
                <View
                  style={styles.errorPanel}
                  accessibilityRole="alert"
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={22}
                    color={colors.status.error}
                  />

                  <AppText
                    variant="bodySmall"
                    color={colors.status.error}
                    style={styles.noticeText}
                  >
                    {feedback}
                  </AppText>
                </View>
              )}

              <Button
                title="Sign in to AutoHeal"
                size="lg"
                fullWidth
                loading={isBusy}
                disabled={
                  isBusy ||
                  !auth.isConfigured
                }
                onPress={() => {
                  void handleLogin();
                }}
                rightIcon={
                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    color="#FFFFFF"
                  />
                }
              />

              <View style={styles.orContainer}>
                <View style={styles.line} />

                <AppText
                  variant="caption"
                  muted
                >
                  OR
                </AppText>

                <View style={styles.line} />
              </View>

              <Button
                title="Continue as guest"
                variant="outline"
                size="lg"
                fullWidth
                disabled={isBusy}
                onPress={handleHome}
              />

              <View style={styles.registerRow}>
                <AppText
                  variant="bodySmall"
                  muted
                >
                  New to AutoHeal?
                </AppText>

                <Pressable
                  onPress={handleRegister}
                  disabled={isBusy}
                  accessibilityRole="button"
                >
                  <AppText
                    variant="label"
                    color={colors.brand.secondary}
                  >
                    Create an account
                  </AppText>
                </Pressable>
              </View>

              <View style={styles.identityCard}>
                <View style={styles.identityIcon}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={24}
                    color={colors.brand.secondary}
                  />
                </View>

                <View style={styles.noticeText}>
                  <AppText variant="label">
                    One account. More transparency.
                  </AppText>

                  <AppText
                    variant="caption"
                    muted
                  >
                    Your orders, account details
                    and available recovery records,
                    together in one place.
                  </AppText>
                </View>
              </View>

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

// Premium AutoHeal authentication styles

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

  decorativeCircleOne: {
    position: "absolute",

    width: 480,

    height: 480,

    borderRadius: 240,

    borderWidth: 1,

    borderColor: "rgba(200,241,105,0.12)",

    top: -220,

    right: -200,
  },

  decorativeCircleTwo: {
    position: "absolute",

    width: 600,

    height: 600,

    borderRadius: 300,

    borderWidth: 1,

    borderColor: "rgba(255,255,255,0.08)",

    bottom: -350,

    left: -200,
  },

  brandHeadline: {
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

  featureList: {
    gap: spacing.xl,
  },

  featureItem: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.base,
  },

  featureIcon: {
    width: 54,

    height: 54,

    borderRadius: radius.xl,

    backgroundColor: "rgba(255,255,255,0.08)",

    borderWidth: 1,

    borderColor: "rgba(255,255,255,0.12)",

    alignItems: "center",

    justifyContent: "center",
  },

  featureText: {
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
    width: "100%",

    flexDirection: "row",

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

  secureBadge: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.xs,

    paddingHorizontal: spacing.md,

    paddingVertical: spacing.sm,

    backgroundColor: colors.brand.light,

    borderRadius: radius.full,
  },

  formContainer: {
    flexGrow: 1,

    width: "100%",

    maxWidth: 460,

    alignSelf: "center",

    justifyContent: "center",

    paddingVertical: spacing["3xl"],

    gap: spacing.xl,
  },

  mobileLogo: {
    alignItems: "center",

    marginBottom: spacing.xl,
  },

  welcomeIcon: {
    width: 64,

    height: 64,

    borderRadius: radius["2xl"],

    backgroundColor: colors.brand.light,

    alignItems: "center",

    justifyContent: "center",
  },

  heading: {
    gap: spacing.sm,
  },

  formFields: {
    gap: spacing.lg,
  },

  forgotPassword: {
    alignSelf: "flex-end",

    paddingVertical: spacing.xs,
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

  noticeText: {
    flex: 1,

    gap: spacing.xs,
  },

  errorPanel: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.md,

    padding: spacing.base,

    borderRadius: radius.lg,

    backgroundColor: "#FFF1F1",

    borderWidth: 1,

    borderColor: "#F5C2C2",
  },

  orContainer: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.base,
  },

  line: {
    flex: 1,

    height: 1,

    backgroundColor: colors.border.light,
  },

  registerRow: {
    flexDirection: "row",

    flexWrap: "wrap",

    alignItems: "center",

    justifyContent: "center",

    gap: spacing.sm,
  },

  identityCard: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.md,

    padding: spacing.base,

    backgroundColor: "#F5F9F6",

    borderRadius: radius.xl,

    borderWidth: 1,

    borderColor: "#DFEAE2",
  },

  identityIcon: {
    width: 46,

    height: 46,

    borderRadius: radius.lg,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: colors.brand.light,
  },

  signedInScreen: {
    flex: 1,

    alignItems: "center",

    justifyContent: "center",

    padding: spacing.xl,

    backgroundColor: colors.background.secondary,
  },

  signedInCard: {
    width: "100%",

    maxWidth: 440,

    alignItems: "center",

    gap: spacing.xl,

    padding: spacing["2xl"],

    backgroundColor: "#FFFFFF",

    borderRadius: radius["3xl"],

    borderWidth: 1,

    borderColor: colors.border.light,
  },

  successIcon: {
    width: 88,

    height: 88,

    borderRadius: radius.full,

    backgroundColor: colors.brand.light,

    alignItems: "center",

    justifyContent: "center",
  },
});