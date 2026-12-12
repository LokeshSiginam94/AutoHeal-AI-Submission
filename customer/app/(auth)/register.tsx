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
  validateRegistration,
  getPasswordStrength,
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

// Registration form types

interface RegistrationFields {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

type RegistrationErrors =
  Partial<
    Record<
      keyof RegistrationFields,
      string
    >
  >;

const INITIAL_FIELDS: RegistrationFields = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
};

// AutoHeal account benefits

const ACCOUNT_BENEFITS = [
  {
    number: "01",
    icon: "bag-check-outline" as const,
    title: "A smoother shopping journey",
    description:
      "Manage your orders and account from one place.",
  },
  {
    number: "02",
    icon: "pulse-outline" as const,
    title: "Recovery visibility",
    description:
      "Follow available recovery updates when a workflow encounters an issue.",
  },
  {
    number: "03",
    icon: "shield-checkmark-outline" as const,
    title: "Evidence, not just promises",
    description:
      "Access verified Recovery Passports when recovery evidence is available.",
  },
];

// Premium brand panel

function RegistrationBrandPanel() {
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
              A NEW KIND OF SHOPPING
            </AppText>
          </View>

          <AppText
            variant="display"
            color="#FFFFFF"
          >
            Your journey.
          </AppText>

          <AppText
            variant="display"
            color="#C8F169"
          >
            Our commitment.
          </AppText>

          <AppText
            variant="bodyLarge"
            color="#C7D8DD"
            style={styles.brandDescription}
          >
            Discover shopping designed
            around reliability, intelligent
            recovery and greater transparency.
          </AppText>
        </View>

        <View style={styles.benefitList}>
          {ACCOUNT_BENEFITS.map(
            (benefit) => (
              <View
                key={benefit.number}
                style={styles.benefitCard}
              >
                <View style={styles.benefitIcon}>
                  <Ionicons
                    name={benefit.icon}
                    size={25}
                    color="#C8F169"
                  />
                </View>

                <View style={styles.flexContent}>
                  <AppText
                    variant="h4"
                    color="#FFFFFF"
                  >
                    {benefit.title}
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    color="#C7D8DD"
                  >
                    {benefit.description}
                  </AppText>
                </View>

                <AppText
                  variant="caption"
                  color="#C8F169"
                >
                  {benefit.number}
                </AppText>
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

// Password strength indicator

function PasswordStrengthIndicator({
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
                size={16}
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
        Use a long, unique password.
        The additional checks are strength
        recommendations.
      </AppText>
    </View>
  );
}

// Main registration screen

export default function RegisterScreen() {
  const router =
    useRouter();

  const auth =
    useAuth();

  const { width } =
    useWindowDimensions();

  const isDesktop =
    width >= 1000;

  const [fields, setFields] =
    useState<RegistrationFields>(
      INITIAL_FIELDS
    );

  const [errors, setErrors] =
    useState<RegistrationErrors>({});

  const [feedback, setFeedback] =
    useState<string | null>(null);

  const [verificationPending, setVerificationPending] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  const [resending, setResending] =
    useState(false);

  const [resendMessage, setResendMessage] =
    useState<string | null>(null);

  const [showTerms, setShowTerms] =
    useState(false);

  const submissionLock =
    useRef(false);

  const resendLock =
    useRef(false);

  const isBusy =
    submitting ||
    resending ||
    auth.isLoading;

  // Update form fields

  function updateField<
    K extends keyof RegistrationFields
  >(
    field: K,
    value: RegistrationFields[K]
  ): void {
    setFields(
      (previous) => ({
        ...previous,
        [field]: value,
      })
    );

    setErrors(
      (previous) => ({
        ...previous,
        [field]: undefined,
        ...(field === "password"
          ? { confirmPassword: undefined }
          : {}),
      })
    );

    setFeedback(null);

    auth.clearError();
  }

  function handleHome(): void {
    router.replace("/");
  }

  function handleLogin(): void {
    router.replace(
      "/(auth)/login" as Href
    );
  }

  // Validate registration form

  function validateForm(): boolean {
    const validation =
      validateRegistration({
        fullName: fields.fullName,
        email: fields.email,
        phone:
          fields.phone.trim() ||
          undefined,
        password: fields.password,
        acceptTerms: fields.acceptTerms,
      });

    const nextErrors:
      RegistrationErrors = {};

    for (
      const error of validation.errors
    ) {
      switch (error.field) {
        case "fullName":
          nextErrors.fullName =
            error.message;
          break;

        case "email":
          nextErrors.email =
            error.message;
          break;

        case "phone":
          nextErrors.phone =
            error.message;
          break;

        case "password":
          nextErrors.password =
            error.message;
          break;

        case "acceptTerms":
          nextErrors.acceptTerms =
            error.message;
          break;
      }
    }

    if (
      !fields.confirmPassword
    ) {
      nextErrors.confirmPassword =
        "Confirm your password.";
    } else if (
      fields.password !==
      fields.confirmPassword
    ) {
      nextErrors.confirmPassword =
        "Passwords do not match.";
    }

    setErrors(nextErrors);

    return (
      validation.valid &&
      Object.keys(nextErrors).length === 0
    );
  }

  // Register customer account

  async function handleRegister():
    Promise<void> {
    if (
      submissionLock.current ||
      isBusy
    ) {
      return;
    }

    setFeedback(null);

    auth.clearError();

    if (!validateForm()) {
      return;
    }

    if (!auth.isConfigured) {
      setFeedback(
        "Account registration is not configured yet. You can continue shopping as a guest."
      );

      return;
    }

    submissionLock.current = true;

    setSubmitting(true);

    try {
      const result =
        await auth.register({
          fullName:
            fields.fullName.trim(),

          email:
            fields.email.trim(),

          phone:
            fields.phone.trim() ||
            undefined,

          password:
            fields.password,

          acceptTerms:
            fields.acceptTerms,
        });

      if (!result.success) {
        setFeedback(
          result.message
        );

        return;
      }

      // Remove passwords from
      // component state after success.

      setFields(
        (previous) => ({
          ...previous,
          password: "",
          confirmPassword: "",
        })
      );

      if (
        result.requiresEmailVerification
      ) {
        setVerificationPending(true);

        return;
      }

      if (
        result.session &&
        result.user
      ) {
        router.replace("/");

        return;
      }

      setFeedback(
        "Registration was submitted. Check your email or try signing in."
      );
    } catch {
      setFeedback(
        "Registration could not be completed. Please try again."
      );
    } finally {
      submissionLock.current = false;

      setSubmitting(false);
    }
  }

  // Resend verification email

  async function handleResend():
    Promise<void> {
    if (
      resendLock.current ||
      isBusy
    ) {
      return;
    }

    resendLock.current = true;

    setResending(true);

    setResendMessage(null);

    try {
      const result =
        await auth.resendVerificationEmail(
          fields.email.trim()
        );

      setResendMessage(
        result.message
      );
    } catch {
      setResendMessage(
        "Verification email could not be requested. Please try again later."
      );
    } finally {
      resendLock.current = false;

      setResending(false);
    }
  }

  // Authentication initialization

  if (!auth.isInitialized) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <AuthLoading
          title="Preparing your account"
          message="Checking authentication services."
        />
      </SafeAreaView>
    );
  }

  // Email verification experience

  if (verificationPending) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={
            styles.centeredScreen
          }
        >
          <View style={styles.resultCard}>
            <Logo size={34} />

            <View style={styles.resultIcon}>
              <Ionicons
                name="mail-unread-outline"
                size={48}
                color={colors.brand.secondary}
              />
            </View>

            <View style={styles.resultBadge}>
              <AppText
                variant="overline"
                color={colors.brand.secondary}
              >
                NEXT STEP
              </AppText>
            </View>

            <AppText
              variant="h1"
              align="center"
            >
              Check your inbox.
            </AppText>

            <AppText
              variant="body"
              muted
              align="center"
            >
              If registration is available
              for your email address,
              a verification link will be sent.
            </AppText>

            <View style={styles.emailCard}>
              <Ionicons
                name="mail-outline"
                size={20}
                color={colors.brand.secondary}
              />

              <AppText
                variant="label"
                selectable
                style={styles.flexContent}
              >
                {fields.email.trim()}
              </AppText>
            </View>

            <View style={styles.instructions}>
              {[
                "Open your email inbox.",
                "Follow the AutoHeal verification link.",
                "Return and sign in to your account.",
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

            {resendMessage && (
              <View style={styles.informationPanel}>
                <AppText
                  variant="bodySmall"
                  align="center"
                >
                  {resendMessage}
                </AppText>
              </View>
            )}

            <Button
              title="Go to sign in"
              fullWidth
              size="lg"
              onPress={handleLogin}
              disabled={isBusy}
            />

            <Button
              title="Resend verification email"
              variant="outline"
              fullWidth
              loading={resending}
              disabled={isBusy}
              onPress={() => {
                void handleResend();
              }}
            />

            <Pressable
              onPress={handleHome}
              accessibilityRole="button"
            >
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
              Can't find the email?
              Check your spam or junk folder.
            </AppText>
          </View>
        </ScrollView>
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
        <View style={styles.centeredScreen}>
          <View style={styles.resultCard}>
            <Logo size={34} />

            <View style={styles.resultIcon}>
              <Ionicons
                name="person-circle-outline"
                size={48}
                color={colors.brand.secondary}
              />
            </View>

            <AppText
              variant="h2"
              align="center"
            >
              You're already signed in.
            </AppText>

            <AppText
              variant="body"
              muted
              align="center"
            >
              Continue your shopping journey
              with your existing AutoHeal account.
            </AppText>

            <Button
              title="Continue shopping"
              fullWidth
              onPress={handleHome}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Registration form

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
            <RegistrationBrandPanel />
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
                onPress={handleHome}
                accessibilityRole="button"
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

              <View style={styles.accountBadge}>
                <Ionicons
                  name="person-add-outline"
                  size={15}
                  color={colors.brand.secondary}
                />

                <AppText
                  variant="caption"
                  color={colors.brand.secondary}
                >
                  New account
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
                  name="person-add-outline"
                  size={28}
                  color={colors.brand.secondary}
                />
              </View>

              <View style={styles.heading}>
                <AppText
                  variant="overline"
                  color={colors.brand.secondary}
                >
                  JOIN THE AUTOHEAL EXPERIENCE
                </AppText>

                <AppText variant="hero">
                  A better journey begins.
                </AppText>

                <AppText
                  variant="body"
                  muted
                >
                  Create your account and
                  discover a smarter way to shop.
                </AppText>
              </View>

              {!auth.isConfigured && (
                <View style={styles.demoNotice}>
                  <Ionicons
                    name="information-circle-outline"
                    size={22}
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
                      Live registration will become
                      available after Supabase
                      configuration.
                    </AppText>
                  </View>
                </View>
              )}

              <View style={styles.sectionHeading}>
                <View style={styles.stepNumber}>
                  <AppText
                    variant="label"
                    color={colors.brand.secondary}
                  >
                    1
                  </AppText>
                </View>

                <AppText variant="h4">
                  Your information
                </AppText>
              </View>

              <View style={styles.formFields}>
                <Input
                  label="Full name"
                  placeholder="Enter your full name"
                  value={fields.fullName}
                  onChangeText={(value) => {
                    updateField(
                      "fullName",
                      value
                    );
                  }}
                  error={errors.fullName}
                  autoCapitalize="words"
                  autoComplete="name"
                  maxLength={80}
                  editable={!isBusy}
                  required
                  leftIcon={
                    <Ionicons
                      name="person-outline"
                      size={20}
                      color={colors.text.muted}
                    />
                  }
                />

                <Input
                  label="Email address"
                  placeholder="you@example.com"
                  value={fields.email}
                  onChangeText={(value) => {
                    updateField(
                      "email",
                      value
                    );
                  }}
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
                  label="Mobile number (optional)"
                  placeholder="+91 98765 43210"
                  value={fields.phone}
                  onChangeText={(value) => {
                    updateField(
                      "phone",
                      value
                    );
                  }}
                  error={errors.phone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  editable={!isBusy}
                  maxLength={18}
                  leftIcon={
                    <Ionicons
                      name="call-outline"
                      size={20}
                      color={colors.text.muted}
                    />
                  }
                />
              </View>

              <View style={styles.divider} />

              <View style={styles.sectionHeading}>
                <View style={styles.stepNumber}>
                  <AppText
                    variant="label"
                    color={colors.brand.secondary}
                  >
                    2
                  </AppText>
                </View>

                <AppText variant="h4">
                  Secure your account
                </AppText>
              </View>

              <View style={styles.formFields}>
                <Input
                  label="Password"
                  placeholder="Create a password"
                  value={fields.password}
                  onChangeText={(value) => {
                    updateField(
                      "password",
                      value
                    );
                  }}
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

                <PasswordStrengthIndicator
                  password={fields.password}
                />

                <Input
                  label="Confirm password"
                  placeholder="Re-enter your password"
                  value={fields.confirmPassword}
                  onChangeText={(value) => {
                    updateField(
                      "confirmPassword",
                      value
                    );
                  }}
                  error={errors.confirmPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  maxLength={128}
                  editable={!isBusy}
                  required
                  leftIcon={
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={20}
                      color={colors.text.muted}
                    />
                  }
                />
              </View>

              <View style={styles.divider} />

              <View style={styles.sectionHeading}>
                <View style={styles.stepNumber}>
                  <AppText
                    variant="label"
                    color={colors.brand.secondary}
                  >
                    3
                  </AppText>
                </View>

                <AppText variant="h4">
                  Account agreement
                </AppText>
              </View>

              <View style={styles.termsCard}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: fields.acceptTerms,
                    disabled: isBusy,
                  }}
                  disabled={isBusy}
                  onPress={() => {
                    updateField(
                      "acceptTerms",
                      !fields.acceptTerms
                    );
                  }}
                  style={styles.checkboxRow}
                >
                  <View
                    style={[
                      styles.checkbox,
                      fields.acceptTerms &&
                        styles.checkboxChecked,
                    ]}
                  >
                    {fields.acceptTerms && (
                      <Ionicons
                        name="checkmark"
                        size={17}
                        color="#FFFFFF"
                      />
                    )}
                  </View>

                  <AppText
                    variant="bodySmall"
                    style={styles.flexContent}
                  >
                    I agree to the prototype
                    account agreement and
                    data-use notice.
                  </AppText>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setShowTerms(
                      (previous) => !previous
                    );
                  }}
                  accessibilityRole="button"
                  accessibilityState={{
                    expanded: showTerms,
                  }}
                  style={styles.termsToggle}
                >
                  <AppText
                    variant="label"
                    color={colors.brand.secondary}
                  >
                    {showTerms
                      ? "Hide agreement"
                      : "Read agreement"}
                  </AppText>

                  <Ionicons
                    name={
                      showTerms
                        ? "chevron-up"
                        : "chevron-down"
                    }
                    size={16}
                    color={colors.brand.secondary}
                  />
                </Pressable>

                {showTerms && (
                  <View style={styles.termsContent}>
                    <AppText variant="label">
                      Prototype account notice
                    </AppText>

                    <AppText
                      variant="bodySmall"
                      muted
                    >
                      AutoHeal Shop is a
                      demonstration application.
                      Account information is used
                      to support authentication
                      and prototype shopping
                      features.
                    </AppText>

                    <AppText
                      variant="bodySmall"
                      muted
                    >
                      Do not submit real payment
                      credentials. Demo transactions
                      must not be treated as actual
                      purchases or guaranteed
                      recovery outcomes.
                    </AppText>

                    <AppText
                      variant="bodySmall"
                      muted
                    >
                      Final production terms and
                      privacy policies must be
                      published before public
                      commercial use.
                    </AppText>
                  </View>
                )}

                {errors.acceptTerms && (
                  <AppText
                    variant="caption"
                    color={colors.status.error}
                  >
                    {errors.acceptTerms}
                  </AppText>
                )}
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
                    style={styles.flexContent}
                  >
                    {feedback}
                  </AppText>
                </View>
              )}

              <Button
                title="Create my AutoHeal account"
                size="lg"
                fullWidth
                loading={isBusy}
                disabled={
                  isBusy ||
                  !auth.isConfigured
                }
                onPress={() => {
                  void handleRegister();
                }}
                rightIcon={
                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    color="#FFFFFF"
                  />
                }
              />

              <View style={styles.loginRow}>
                <AppText
                  variant="bodySmall"
                  muted
                >
                  Already have an account?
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

              <View style={styles.identityCard}>
                <View style={styles.identityIcon}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={25}
                    color={colors.brand.secondary}
                  />
                </View>

                <View style={styles.flexContent}>
                  <AppText variant="label">
                    Your journey, connected.
                  </AppText>

                  <AppText
                    variant="caption"
                    muted
                  >
                    Account access, shopping
                    history and available recovery
                    records in one experience.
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

// Registration screen styles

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
    top: -260,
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

  benefitList: {
    gap: spacing.base,
  },

  benefitCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.base,
    padding: spacing.base,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },

  benefitIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(200,241,105,0.10)",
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

  accountBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.brand.light,
  },

  formContainer: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingVertical: spacing["3xl"],
    gap: spacing.xl,
  },

  mobileLogo: {
    alignItems: "center",
    marginBottom: spacing.base,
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

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  formFields: {
    gap: spacing.lg,
  },

  divider: {
    width: "100%",
    height: 1,
    backgroundColor: colors.border.light,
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

  termsCard: {
    padding: spacing.base,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  checkboxRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  checkbox: {
    width: 23,
    height: 23,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.border.dark,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  checkboxChecked: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },

  termsToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    alignSelf: "flex-start",
    marginLeft: 35,
  },

  termsContent: {
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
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

  loginRow: {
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
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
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
    backgroundColor: "#FFFFFF",
    borderRadius: radius["3xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  resultIcon: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  resultBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.brand.light,
  },

  emailCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: colors.brand.light,
  },

  instructions: {
    width: "100%",
    gap: spacing.md,
  },

  instructionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  informationPanel: {
    width: "100%",
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: colors.brand.light,
  },
});