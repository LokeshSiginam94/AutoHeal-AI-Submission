import React, { useState, useRef, useEffect } from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import {
  useAuth,
  AuthGuard,
} from "../src/context/AuthContext";

import { useWishlistStore } from "../src/store/wishlistStore";

import {
  isValidPhone,
  validatePassword,
  getPasswordStrength,
  authService,
} from "../src/services/auth/authService";

import AppText from "../src/components/common/AppText";
import Button from "../src/components/common/Button";
import Input from "../src/components/common/Input";
import Logo from "../src/components/common/Logo";

import { colors, spacing, radius } from "../src/theme";

type ProfileSection =
  | "overview"
  | "personal"
  | "security";

type IconName =
  React.ComponentProps<typeof Ionicons>["name"];

interface AccountShortcut {
  title: string;
  description: string;
  icon: IconName;
  backgroundColor: string;
  iconColor: string;
  destination: string;
}

interface PasswordErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

const ACCOUNT_SHORTCUTS: AccountShortcut[] = [
  {
    title: "My orders",
    description: "Track and manage your purchases.",
    icon: "cube-outline",
    backgroundColor: "#EAF5EF",
    iconColor: "#176B60",
    destination: "/orders",
  },
  {
    title: "Saved addresses",
    description: "Manage your delivery locations.",
    icon: "location-outline",
    backgroundColor: "#EDF2FF",
    iconColor: "#4263C7",
    destination: "/addresses",
  },
  {
    title: "My wishlist",
    description: "Rediscover the products you love.",
    icon: "heart-outline",
    backgroundColor: "#FFF0F3",
    iconColor: "#C64B70",
    destination: "/wishlist",
  },
  {
    title: "Recovery Passports",
    description: "Explore available verified recovery evidence.",
    icon: "document-text-outline",
    backgroundColor: "#F0EBFF",
    iconColor: "#7554C8",
    destination: "/recovery-passports",
  },
];

const PROFILE_SECTIONS: {
  id: ProfileSection;
  title: string;
  icon: IconName;
}[] = [
  {
    id: "overview",
    title: "Account overview",
    icon: "grid-outline",
  },
  {
    id: "personal",
    title: "Personal information",
    icon: "person-outline",
  },
  {
    id: "security",
    title: "Account security",
    icon: "shield-checkmark-outline",
  },
];

function ShortcutCard({
  shortcut,
  onPress,
  count,
}: {
  shortcut: AccountShortcut;
  onPress: () => void;
  count?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shortcut.title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.shortcutCard,
        pressed && { opacity: 0.75 },
      ]}
    >
      <View style={styles.shortcutTop}>
        <View
          style={[
            styles.shortcutIcon,
            {
              backgroundColor: shortcut.backgroundColor,
            },
          ]}
        >
          <Ionicons
            name={shortcut.icon}
            size={26}
            color={shortcut.iconColor}
          />
        </View>

        <Ionicons
          name="arrow-up-outline"
          size={20}
          color={colors.text.muted}
          style={{
            transform: [{ rotate: "45deg" }],
          }}
        />
      </View>

      {count !== undefined && (
        <AppText variant="h1" color={shortcut.iconColor}>
          {count}
        </AppText>
      )}

      <AppText variant="h4">
        {shortcut.title}
      </AppText>

      <AppText variant="bodySmall" muted>
        {shortcut.description}
      </AppText>
    </Pressable>
  );
}

function InformationRow({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.informationRow}>
      <View style={styles.informationIcon}>
        <Ionicons
          name={icon}
          size={20}
          color={colors.brand.secondary}
        />
      </View>

      <View style={styles.flexContent}>
        <AppText variant="caption" muted>
          {label}
        </AppText>

        <AppText variant="body" selectable>
          {value}
        </AppText>
      </View>
    </View>
  );
}

function PasswordStrengthPanel({
  password,
}: {
  password: string;
}) {
  if (!password) {
    return null;
  }

  const strength = getPasswordStrength(password);

  const strengthColors = {
    weak: "#C53030",
    fair: "#B7791F",
    good: "#2563EB",
    strong: "#16845B",
  };

  const activeColor = strengthColors[strength.label];

  const requirements = [
    {
      label: "At least 8 characters",
      passed: strength.requirements.minimumLength,
    },
    {
      label: "Uppercase letter",
      passed: strength.requirements.uppercase,
    },
    {
      label: "Lowercase letter",
      passed: strength.requirements.lowercase,
    },
    {
      label: "Number",
      passed: strength.requirements.number,
    },
    {
      label: "Special character",
      passed: strength.requirements.specialCharacter,
    },
  ];

  return (
    <View style={styles.strengthPanel}>
      <View style={styles.cardHeading}>
        <AppText variant="label">
          Password strength
        </AppText>

        <AppText variant="label" color={activeColor}>
          {strength.label.toUpperCase()}
        </AppText>
      </View>

      <View style={styles.strengthBars}>
        {[1, 2, 3, 4, 5].map((level) => (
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
        ))}
      </View>

      {requirements.map((requirement) => (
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
      ))}

      <AppText variant="caption" muted>
        Choose a long, unique password that you do
        not use for other accounts.
      </AppText>
    </View>
  );
}

function ProfileDashboard() {
  const router = useRouter();
  const auth = useAuth();

  const { width } = useWindowDimensions();

  const isDesktop = width >= 1024;
  const isCompact = width < 600;

  const wishlistCount = useWishlistStore(
    (state) => state.items.length
  );

  const [section, setSection] =
    useState<ProfileSection>("overview");

  const [fullName, setFullName] =
    useState(auth.user?.fullName ?? "");

  const [phone, setPhone] =
    useState(auth.user?.phone ?? "");

  const [nameError, setNameError] =
    useState<string | undefined>();

  const [phoneError, setPhoneError] =
    useState<string | undefined>();

  const [feedback, setFeedback] =
    useState<string | null>(null);

  const [feedbackType, setFeedbackType] =
    useState<"success" | "error">("success");

  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const [showPasswordForm, setShowPasswordForm] =
    useState(false);

  const [currentPassword, setCurrentPassword] =
    useState("");

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [passwordErrors, setPasswordErrors] =
    useState<PasswordErrors>({});

  const [changingPassword, setChangingPassword] =
    useState(false);

  const [startingRecovery, setStartingRecovery] =
    useState(false);

  const [confirmRecovery, setConfirmRecovery] =
    useState(false);

  const actionLock = useRef(false);
  const mountedRef = useRef(true);

  const isBusy =
    saving ||
    signingOut ||
    refreshing ||
    changingPassword ||
    startingRecovery ||
    auth.isLoading;

  const canChangePassword =
    auth.isConfigured &&
    auth.isInitialized &&
    auth.isAuthenticated &&
    auth.isEmailVerified &&
    auth.user !== null &&
    !auth.recoveryRequired;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setFullName(auth.user?.fullName ?? "");
    setPhone(auth.user?.phone ?? "");
    setNameError(undefined);
    setPhoneError(undefined);
  }, [
    auth.user?.id,
    auth.user?.fullName,
    auth.user?.phone,
  ]);

  useEffect(() => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordErrors({});
    setShowPasswordForm(false);
    setConfirmRecovery(false);
  }, [auth.user?.id]);

  useEffect(() => {
    if (
      !auth.isAuthenticated ||
      auth.recoveryRequired
    ) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors({});
      setShowPasswordForm(false);
    }
  }, [
    auth.isAuthenticated,
    auth.recoveryRequired,
  ]);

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

  function clearPasswordForm(): void {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordErrors({});
  }

  function handleHome(): void {
    if (isBusy || actionLock.current) {
      return;
    }

    clearPasswordForm();
    router.replace("/");
  }

  function handleSection(
    nextSection: ProfileSection
  ): void {
    if (isBusy || actionLock.current) {
      return;
    }

    clearPasswordForm();
    setShowPasswordForm(false);
    setConfirmRecovery(false);
    setSection(nextSection);
    setFeedback(null);
    setConfirmLogout(false);
    auth.clearError();
  }

  function handleShortcut(
    shortcut: AccountShortcut
  ): void {
    // AUTOHEAL_SHORTCUT_NAVIGATION_V2

    if (
      actionLock.current ||
      saving ||
      signingOut ||
      changingPassword ||
      startingRecovery ||
      !auth.isInitialized ||
      !auth.isAuthenticated ||
      !auth.isEmailVerified ||
      !auth.user ||
      auth.recoveryRequired
    ) {
      return;
    }

    const allowedRoutes = [
      "/orders",
      "/addresses",
      "/wishlist",
      "/recovery-passports",
    ];

    if (!allowedRoutes.includes(shortcut.destination)) {
      showFeedback(
        "This destination is not available.",
        "error"
      );
      return;
    }

    setFeedback(null);
    router.push(shortcut.destination as Href);
  }

  function validateProfile(): boolean {
    let valid = true;

    const normalizedName = fullName.trim();
    const normalizedPhone = phone.trim();

    setNameError(undefined);
    setPhoneError(undefined);

    if (
      normalizedName.length < 2 ||
      normalizedName.length > 80
    ) {
      setNameError(
        "Enter a name between 2 and 80 characters."
      );

      valid = false;
    }

    if (
      normalizedPhone &&
      !isValidPhone(normalizedPhone)
    ) {
      setPhoneError("Enter a valid mobile number.");
      valid = false;
    }

    return valid;
  }

  async function handleSaveProfile(): Promise<void> {
    if (
      actionLock.current ||
      isBusy ||
      auth.recoveryRequired ||
      authService.isPasswordRecoveryActive()
    ) {
      return;
    }

    setFeedback(null);
    auth.clearError();

    if (!validateProfile()) {
      return;
    }

    actionLock.current = true;
    setSaving(true);

    try {
      const result = await auth.updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
      });

      if (!mountedRef.current) {
        return;
      }

      if (!result.success) {
        showFeedback(result.message, "error");
        return;
      }

      showFeedback(
        "Your profile information has been updated.",
        "success"
      );
    } catch {
      showFeedback(
        "Your profile could not be updated. Please try again.",
        "error"
      );
    } finally {
      actionLock.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
    }
  }

  function handleDiscardChanges(): void {
    setFullName(auth.user?.fullName ?? "");
    setPhone(auth.user?.phone ?? "");
    setNameError(undefined);
    setPhoneError(undefined);
    setFeedback(null);
    auth.clearError();
  }

  async function handleRefreshAccount(): Promise<void> {
    if (
      actionLock.current ||
      isBusy ||
      auth.recoveryRequired ||
      authService.isPasswordRecoveryActive()
    ) {
      return;
    }

    actionLock.current = true;
    setRefreshing(true);
    setFeedback(null);

    try {
      const result = await auth.refreshSession();

      showFeedback(
        result.success
          ? "Your account session has been refreshed."
          : result.message,
        result.success ? "success" : "error"
      );
    } catch {
      showFeedback(
        "Account information could not be refreshed.",
        "error"
      );
    } finally {
      actionLock.current = false;

      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }

  // Signed-in password change

  function handleOpenPasswordForm(): void {
    if (
      actionLock.current ||
      isBusy ||
      !canChangePassword ||
      authService.isPasswordRecoveryActive()
    ) {
      return;
    }

    clearPasswordForm();
    setFeedback(null);
    setConfirmLogout(false);
    setConfirmRecovery(false);
    setShowPasswordForm(true);
    auth.clearError();
  }

  function handleCancelPasswordChange(): void {
    if (isBusy || actionLock.current) {
      return;
    }

    clearPasswordForm();
    setShowPasswordForm(false);
    setFeedback(null);
    auth.clearError();
  }

  function validatePasswordForm(): boolean {
    const nextErrors: PasswordErrors = {};

    if (!currentPassword) {
      nextErrors.currentPassword =
        "Enter your current password.";
    }

    const validation = validatePassword(newPassword);

    if (!validation.valid) {
      nextErrors.newPassword =
        validation.errors[0]?.message ??
        "Enter a valid new password.";
    } else if (newPassword === currentPassword) {
      nextErrors.newPassword =
        "Choose a password different from your current password.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword =
        "Confirm your new password.";
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword =
        "Passwords do not match.";
    }

    setPasswordErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  }

  async function handleChangePassword(): Promise<void> {
    if (
      actionLock.current ||
      isBusy ||
      !showPasswordForm
    ) {
      return;
    }

    setFeedback(null);
    auth.clearError();

    if (
      !canChangePassword ||
      authService.isPasswordRecoveryActive()
    ) {
      clearPasswordForm();

      showFeedback(
        "A verified signed-in account is required to change your password.",
        "error"
      );

      return;
    }

    if (!validatePasswordForm()) {
      return;
    }

    actionLock.current = true;
    setChangingPassword(true);

    try {
      const result = await auth.changePassword({
        currentPassword,
        newPassword,
      });

      if (!mountedRef.current) {
        return;
      }

      if (!result.success) {
        clearPasswordForm();

        showFeedback(
          result.message ||
            "Your password could not be changed.",
          "error"
        );

        return;
      }

      clearPasswordForm();
      setShowPasswordForm(false);

      showFeedback(
        "Your password has been successfully changed.",
        "success"
      );
    } catch {
      clearPasswordForm();

      showFeedback(
        "The password change could not be confirmed. Please check your account before trying again.",
        "error"
      );
    } finally {
      actionLock.current = false;

      if (mountedRef.current) {
        setChangingPassword(false);
      }
    }
  }

  // Forgotten password recovery.
  //
  // A signed-in customer must leave the
  // normal session before entering the
  // guest-only forgot-password screen.

  function handlePasswordRecovery(): void {
    if (isBusy || actionLock.current) {
      return;
    }

    clearPasswordForm();
    setShowPasswordForm(false);
    setConfirmLogout(false);
    setFeedback(null);
    setConfirmRecovery(true);
  }

  async function handleStartRecovery(): Promise<void> {
    if (
      actionLock.current ||
      isBusy ||
      !confirmRecovery
    ) {
      return;
    }

    actionLock.current = true;
    setStartingRecovery(true);
    setFeedback(null);

    clearPasswordForm();

    try {
      if (
        auth.recoveryRequired ||
        authService.isPasswordRecoveryActive()
      ) {
        router.replace(
          "/(auth)/reset-password" as Href
        );

        return;
      }

      const result = await auth.logout();

      if (!result.success) {
        showFeedback(
          result.message ||
            "Your current session could not be closed.",
          "error"
        );

        return;
      }

      if (mountedRef.current) {
        setConfirmRecovery(false);
      }

      router.replace(
        "/(auth)/forgot-password" as Href
      );
    } catch {
      showFeedback(
        "Password recovery could not be started. Please try again.",
        "error"
      );
    } finally {
      actionLock.current = false;

      if (mountedRef.current) {
        setStartingRecovery(false);
      }
    }
  }

  function handleConfirmLogout(): void {
    if (isBusy || actionLock.current) {
      return;
    }

    clearPasswordForm();
    setShowPasswordForm(false);
    setConfirmRecovery(false);
    setFeedback(null);
    setConfirmLogout(true);
  }

  async function handleLogout(): Promise<void> {
    if (actionLock.current || isBusy) {
      return;
    }

    actionLock.current = true;
    setSigningOut(true);
    setFeedback(null);

    clearPasswordForm();

    try {
      const result = await auth.logout();

      if (!result.success) {
        showFeedback(result.message, "error");
        return;
      }

      if (mountedRef.current) {
        setConfirmLogout(false);
      }

      router.replace("/");
    } catch {
      showFeedback(
        "Sign-out could not be completed. Please try again.",
        "error"
      );
    } finally {
      actionLock.current = false;

      if (mountedRef.current) {
        setSigningOut(false);
      }
    }
  }

  const hasProfileChanges =
    fullName.trim() !== (auth.user?.fullName ?? "") ||
    phone.trim() !== (auth.user?.phone ?? "");

  function renderHero() {
    return (
      <LinearGradient
        colors={["#0B1829", "#122339", "#176B60"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroOrbit} />

        <View style={styles.heroBadge}>
          <View style={styles.heroDot} />

          <AppText variant="caption" color="#C8F169">
            YOUR AUTOHEAL SPACE
          </AppText>
        </View>

        <View
          style={[
            styles.heroIdentity,
            isCompact && styles.heroIdentityMobile,
          ]}
        >
          <View style={styles.avatarOuter}>
            <View style={styles.avatar}>
              <AppText variant="h1" color="#122339">
                {auth.customerInitials}
              </AppText>
            </View>

            {auth.isEmailVerified && (
              <View style={styles.verifiedIcon}>
                <Ionicons
                  name="checkmark"
                  size={17}
                  color="#FFFFFF"
                />
              </View>
            )}
          </View>

          <View style={styles.flexContent}>
            <AppText variant="h1" color="#FFFFFF">
              Hello, {auth.customerFirstName}.
            </AppText>

            <AppText variant="body" color="#C7D8DD">
              Welcome to your personal AutoHeal experience.
            </AppText>

            <AppText variant="caption" color="#C7D8DD">
              {auth.user?.email}
            </AppText>
          </View>
        </View>

        <View style={styles.heroFooter}>
          <Ionicons
            name="shield-checkmark-outline"
            size={20}
            color="#C8F169"
          />

          <AppText
            variant="bodySmall"
            color="#C7D8DD"
            style={styles.flexContent}
          >
            {auth.isEmailVerified
              ? "Email verified - AutoHeal customer"
              : "Email verification pending"}
          </AppText>
        </View>
      </LinearGradient>
    );
  }

  function renderNavigation() {
    return (
      <View
        style={[
          styles.navigationCard,
          isDesktop && styles.desktopNavigation,
        ]}
      >
        <AppText variant="h4">
          My account
        </AppText>

        <View style={styles.divider} />

        {PROFILE_SECTIONS.map((item) => {
          const active = section === item.id;

          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              disabled={isBusy}
              onPress={() => handleSection(item.id)}
              style={[
                styles.navigationItem,
                active && styles.navigationItemActive,
              ]}
            >
              <Ionicons
                name={item.icon}
                size={21}
                color={
                  active
                    ? colors.brand.secondary
                    : colors.text.muted
                }
              />

              <AppText
                variant="label"
                color={
                  active
                    ? colors.brand.secondary
                    : colors.text.primary
                }
                style={styles.flexContent}
              >
                {item.title}
              </AppText>

              <Ionicons
                name="chevron-forward"
                size={16}
                color={
                  active
                    ? colors.brand.secondary
                    : colors.text.muted
                }
              />
            </Pressable>
          );
        })}

        <View style={styles.divider} />

        <Pressable
          accessibilityRole="button"
          disabled={isBusy}
          onPress={handleConfirmLogout}
          style={styles.navigationItem}
        >
          <Ionicons
            name="log-out-outline"
            size={22}
            color={colors.status.error}
          />

          <AppText
            variant="label"
            color={colors.status.error}
          >
            Sign out
          </AppText>
        </Pressable>
      </View>
    );
  }

  function renderOverview() {
    return (
      <>
        <View style={styles.sectionHeading}>
          <AppText
            variant="overline"
            color={colors.brand.secondary}
          >
            YOUR SHOPPING JOURNEY
          </AppText>

          <AppText variant="h2">
            Everything in one place.
          </AppText>

          <AppText variant="body" muted>
            Manage your account, purchases and available
            recovery records.
          </AppText>
        </View>

        <View style={styles.shortcutGrid}>
          {ACCOUNT_SHORTCUTS.map((shortcut) => (
            <View
              key={shortcut.title}
              style={{
                width: isCompact ? "100%" : "48.5%",
              }}
            >
              <ShortcutCard
                shortcut={shortcut}
                count={
                  shortcut.destination === "/wishlist"
                    ? wishlistCount
                    : undefined
                }
                onPress={() => handleShortcut(shortcut)}
              />
            </View>
          ))}
        </View>

        <View style={styles.protectionCard}>
          <View style={styles.protectionIcon}>
            <Ionicons
              name="pulse-outline"
              size={32}
              color="#176B60"
            />
          </View>

          <View style={styles.flexContent}>
            <AppText variant="overline" color="#176B60">
              THE AUTOHEAL DIFFERENCE
            </AppText>

            <AppText variant="h3">
              Reliability meets transparency.
            </AppText>

            <AppText variant="bodySmall" muted>
              AutoHeal is designed to detect workflow
              failures, coordinate recovery actions
              and provide evidence of verified outcomes.
            </AppText>

            <AppText variant="caption" muted>
              Live recovery monitoring depends on
              the connected backend.
            </AppText>
          </View>
        </View>

        <View style={styles.contentCard}>
          <View style={styles.cardHeading}>
            <AppText variant="h3">
              Account information
            </AppText>

            <Pressable
              accessibilityRole="button"
              disabled={isBusy}
              onPress={() => handleSection("personal")}
            >
              <AppText
                variant="label"
                color={colors.brand.secondary}
              >
                Edit profile
              </AppText>
            </Pressable>
          </View>

          <InformationRow
            icon="person-outline"
            label="Full name"
            value={auth.user?.fullName || "Not provided"}
          />

          <InformationRow
            icon="mail-outline"
            label="Email address"
            value={auth.user?.email || "Not provided"}
          />

          <InformationRow
            icon="call-outline"
            label="Mobile number"
            value={auth.user?.phone || "Not provided"}
          />
        </View>
      </>
    );
  }

  function renderPersonalInformation() {
    return (
      <>
        <View style={styles.sectionHeading}>
          <AppText
            variant="overline"
            color={colors.brand.secondary}
          >
            MAKE IT YOURS
          </AppText>

          <AppText variant="h2">
            Personal information
          </AppText>

          <AppText variant="body" muted>
            Keep your customer profile accurate
            and up to date.
          </AppText>
        </View>

        <View style={styles.contentCard}>
          <View style={styles.editAvatarRow}>
            <View style={styles.editAvatar}>
              <AppText
                variant="h1"
                color={colors.brand.secondary}
              >
                {auth.customerInitials}
              </AppText>
            </View>

            <View style={styles.flexContent}>
              <AppText variant="h4">
                Your profile
              </AppText>

              <AppText variant="bodySmall" muted>
                Your initials are generated from
                your account name.
              </AppText>
            </View>
          </View>

          <View style={styles.divider} />

          <Input
            label="Full name"
            placeholder="Enter your full name"
            value={fullName}
            error={nameError}
            autoCapitalize="words"
            maxLength={80}
            editable={!isBusy}
            required
            onChangeText={(value) => {
              setFullName(value);
              setNameError(undefined);
              setFeedback(null);
            }}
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
            value={auth.user?.email ?? ""}
            editable={false}
            helperText="Email changes require a separate verification workflow."
            leftIcon={
              <Ionicons
                name="mail-outline"
                size={20}
                color={colors.text.muted}
              />
            }
          />

          <Input
            label="Mobile number"
            placeholder="+91 98765 43210"
            value={phone}
            error={phoneError}
            keyboardType="phone-pad"
            maxLength={18}
            editable={!isBusy}
            onChangeText={(value) => {
              setPhone(value);
              setPhoneError(undefined);
              setFeedback(null);
            }}
            leftIcon={
              <Ionicons
                name="call-outline"
                size={20}
                color={colors.text.muted}
              />
            }
          />

          <View style={styles.divider} />

          <View
            style={[
              styles.formActions,
              isCompact && styles.formActionsMobile,
            ]}
          >
            <Button
              title="Discard changes"
              variant="outline"
              disabled={isBusy || !hasProfileChanges}
              onPress={handleDiscardChanges}
            />

            <Button
              title="Save changes"
              loading={saving}
              disabled={isBusy || !hasProfileChanges}
              onPress={() => {
                void handleSaveProfile();
              }}
              leftIcon={
                <Ionicons
                  name="checkmark"
                  size={19}
                  color="#FFFFFF"
                />
              }
            />
          </View>
        </View>
      </>
    );
  }

  function renderPasswordChangeForm() {
    if (!showPasswordForm) {
      return null;
    }

    return (
      <View style={styles.passwordForm}>
        <View style={styles.cardHeading}>
          <AppText variant="h3">
            Change your password
          </AppText>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close password change form"
            disabled={isBusy}
            onPress={handleCancelPasswordChange}
          >
            <Ionicons
              name="close-circle-outline"
              size={24}
              color={colors.text.muted}
            />
          </Pressable>
        </View>

        <AppText variant="bodySmall" muted>
          Verify your current password before choosing
          a new password for your account.
        </AppText>

        <Input
          label="Current password"
          placeholder="Enter your current password"
          value={currentPassword}
          error={passwordErrors.currentPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          maxLength={128}
          editable={!isBusy}
          required
          onChangeText={(value) => {
            setCurrentPassword(value);

            setPasswordErrors((previous) => ({
              ...previous,
              currentPassword: undefined,
              newPassword: undefined,
            }));

            setFeedback(null);
            auth.clearError();
          }}
          leftIcon={
            <Ionicons
              name="key-outline"
              size={20}
              color={colors.text.muted}
            />
          }
        />

        <Input
          label="New password"
          placeholder="Create a new password"
          value={newPassword}
          error={passwordErrors.newPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          maxLength={128}
          editable={!isBusy}
          required
          onChangeText={(value) => {
            setNewPassword(value);

            setPasswordErrors((previous) => ({
              ...previous,
              newPassword: undefined,
              confirmPassword: undefined,
            }));

            setFeedback(null);
            auth.clearError();
          }}
          leftIcon={
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color={colors.text.muted}
            />
          }
        />

        <PasswordStrengthPanel password={newPassword} />

        <Input
          label="Confirm new password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          error={passwordErrors.confirmPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          maxLength={128}
          editable={!isBusy}
          required
          returnKeyType="go"
          onSubmitEditing={() => {
            void handleChangePassword();
          }}
          onChangeText={(value) => {
            setConfirmPassword(value);

            setPasswordErrors((previous) => ({
              ...previous,
              confirmPassword: undefined,
            }));

            setFeedback(null);
            auth.clearError();
          }}
          leftIcon={
            <Ionicons
              name="shield-checkmark-outline"
              size={20}
              color={colors.text.muted}
            />
          }
        />

        {newPassword.length > 0 &&
          newPassword === confirmPassword && (
            <View style={styles.requirementRow}>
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

        <View style={styles.passwordNotice}>
          <Ionicons
            name="shield-checkmark-outline"
            size={24}
            color={colors.brand.secondary}
          />

          <AppText
            variant="caption"
            muted
            style={styles.flexContent}
          >
            Your current password must be verified
            before the password update can be completed.
            Never share your passwords with anyone.
          </AppText>
        </View>

        <Button
          title="Update password"
          size="lg"
          fullWidth
          loading={changingPassword}
          disabled={isBusy || !canChangePassword}
          onPress={() => {
            void handleChangePassword();
          }}
          leftIcon={
            <Ionicons
              name="lock-closed-outline"
              size={19}
              color="#FFFFFF"
            />
          }
        />

        <Button
          title="Cancel"
          variant="outline"
          fullWidth
          disabled={isBusy}
          onPress={handleCancelPasswordChange}
        />
      </View>
    );
  }

  function renderRecoveryConfirmation() {
    if (!confirmRecovery) {
      return null;
    }

    return (
      <View style={styles.recoveryConfirmation}>
        <View style={styles.securityRow}>
          <View style={styles.securityIcon}>
            <Ionicons
              name="mail-outline"
              size={25}
              color={colors.brand.secondary}
            />
          </View>

          <View style={styles.flexContent}>
            <AppText variant="h4">
              Recover your password
            </AppText>

            <AppText variant="bodySmall" muted>
              You will be signed out before continuing
              to email-based password recovery.
            </AppText>
          </View>
        </View>

        <AppText variant="bodySmall" muted>
          Request a recovery link using your registered
          email address. You can sign in again after
          successfully updating your password.
        </AppText>

        <Button
          title="Sign out and recover password"
          fullWidth
          loading={startingRecovery}
          disabled={isBusy}
          onPress={() => {
            void handleStartRecovery();
          }}
        />

        <Button
          title="Stay signed in"
          variant="outline"
          fullWidth
          disabled={isBusy}
          onPress={() => {
            setConfirmRecovery(false);
            setFeedback(null);
          }}
        />
      </View>
    );
  }

  function renderSecurity() {
    return (
      <>
        <View style={styles.sectionHeading}>
          <AppText
            variant="overline"
            color={colors.brand.secondary}
          >
            YOUR ACCOUNT, YOUR CONTROL
          </AppText>

          <AppText variant="h2">
            Account security
          </AppText>

          <AppText variant="body" muted>
            Manage account access and
            authentication settings.
          </AppText>
        </View>

        <View style={styles.contentCard}>
          <View style={styles.securityRow}>
            <View style={styles.securityIcon}>
              <Ionicons
                name="mail-outline"
                size={25}
                color={colors.brand.secondary}
              />
            </View>

            <View style={styles.flexContent}>
              <AppText variant="h4">
                Email verification
              </AppText>

              <AppText variant="bodySmall" muted>
                {auth.isEmailVerified
                  ? "Your email address is verified."
                  : "Your email address is awaiting verification."}
              </AppText>
            </View>

            <View
              style={[
                styles.verificationBadge,
                {
                  backgroundColor: auth.isEmailVerified
                    ? "#EAF7ED"
                    : "#FFF5DD",
                },
              ]}
            >
              <AppText
                variant="caption"
                color={
                  auth.isEmailVerified
                    ? colors.status.success
                    : colors.status.warning
                }
              >
                {auth.isEmailVerified
                  ? "Verified"
                  : "Pending"}
              </AppText>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.securityRow}>
            <View style={styles.securityIcon}>
              <Ionicons
                name="key-outline"
                size={25}
                color={colors.brand.secondary}
              />
            </View>

            <View style={styles.flexContent}>
              <AppText variant="h4">
                Password management
              </AppText>

              <AppText variant="bodySmall" muted>
                Change your password using your
                current password.
              </AppText>
            </View>
          </View>

          {!showPasswordForm && (
            <Button
              title="Change password"
              variant="outline"
              fullWidth
              disabled={isBusy || !canChangePassword}
              onPress={handleOpenPasswordForm}
              leftIcon={
                <Ionicons
                  name="lock-closed-outline"
                  size={19}
                  color={colors.brand.secondary}
                />
              }
            />
          )}

          {renderPasswordChangeForm()}

          <View style={styles.divider} />

          <View style={styles.securityRow}>
            <View style={styles.securityIcon}>
              <Ionicons
                name="help-circle-outline"
                size={25}
                color={colors.brand.secondary}
              />
            </View>

            <View style={styles.flexContent}>
              <AppText variant="h4">
                Forgot your password?
              </AppText>

              <AppText variant="bodySmall" muted>
                If you cannot remember your current
                password, recover your account using
                your registered email address.
              </AppText>
            </View>
          </View>

          {!confirmRecovery && (
            <Button
              title="Recover forgotten password"
              variant="outline"
              fullWidth
              disabled={isBusy}
              onPress={handlePasswordRecovery}
              leftIcon={
                <Ionicons
                  name="mail-outline"
                  size={19}
                  color={colors.brand.secondary}
                />
              }
            />
          )}

          {renderRecoveryConfirmation()}

          <View style={styles.divider} />

          <View style={styles.securityRow}>
            <View style={styles.securityIcon}>
              <Ionicons
                name="refresh-outline"
                size={25}
                color={colors.brand.secondary}
              />
            </View>

            <View style={styles.flexContent}>
              <AppText variant="h4">
                Current session
              </AppText>

              <AppText variant="bodySmall" muted>
                Refresh your authentication session
                and account status.
              </AppText>
            </View>
          </View>

          <Button
            title="Refresh account session"
            variant="outline"
            fullWidth
            loading={refreshing}
            disabled={isBusy}
            onPress={() => {
              void handleRefreshAccount();
            }}
          />
        </View>

        <View style={styles.signOutCard}>
          <View style={styles.securityRow}>
            <View style={styles.signOutIcon}>
              <Ionicons
                name="log-out-outline"
                size={25}
                color={colors.status.error}
              />
            </View>

            <View style={styles.flexContent}>
              <AppText variant="h4">
                Sign out of AutoHeal
              </AppText>

              <AppText variant="bodySmall" muted>
                End your current account session
                on this device.
              </AppText>
            </View>
          </View>

          <Button
            title="Sign out"
            variant="danger"
            fullWidth
            disabled={isBusy}
            onPress={handleConfirmLogout}
          />
        </View>
      </>
    );
  }

  function renderFeedback() {
    if (!feedback) {
      return null;
    }

    const successful = feedbackType === "success";

    return (
      <View
        accessibilityRole="alert"
        style={[
          styles.feedbackPanel,
          {
            backgroundColor: successful
              ? "#EDF9F1"
              : "#FFF1F1",

            borderColor: successful
              ? "#B9E4C9"
              : "#F5C2C2",
          },
        ]}
      >
        <Ionicons
          name={
            successful
              ? "information-circle-outline"
              : "alert-circle-outline"
          }
          size={23}
          color={
            successful
              ? colors.status.success
              : colors.status.error
          }
        />

        <AppText
          variant="bodySmall"
          style={styles.flexContent}
          color={
            successful
              ? colors.status.success
              : colors.status.error
          }
        >
          {feedback}
        </AppText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss message"
          onPress={() => setFeedback(null)}
        >
          <Ionicons
            name="close"
            size={20}
            color={colors.text.muted}
          />
        </Pressable>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AutoHeal homepage"
          disabled={isBusy}
          onPress={handleHome}
        >
          <Logo size={28} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={isBusy}
          onPress={handleHome}
          style={styles.backButton}
        >
          <Ionicons
            name="arrow-back"
            size={18}
            color={colors.brand.secondary}
          />

          <AppText
            variant="label"
            color={colors.brand.secondary}
          >
            Back to shop
          </AppText>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={true}
      >
        <View style={styles.container}>
          <View style={styles.breadcrumb}>
            <Pressable
              accessibilityRole="button"
              disabled={isBusy}
              onPress={handleHome}
            >
              <AppText variant="caption" muted>
                Home
              </AppText>
            </Pressable>

            <Ionicons
              name="chevron-forward"
              size={13}
              color={colors.text.muted}
            />

            <AppText
              variant="caption"
              color={colors.brand.secondary}
            >
              My account
            </AppText>
          </View>

          {renderHero()}

          <View
            style={[
              styles.dashboardLayout,
              isDesktop && styles.dashboardDesktop,
            ]}
          >
            {renderNavigation()}

            <View style={styles.mainContent}>
              {renderFeedback()}

              {confirmLogout && (
                <View style={styles.logoutConfirmation}>
                  <AppText variant="h3">
                    Sign out of your account?
                  </AppText>

                  <AppText variant="bodySmall" muted>
                    You can sign in again whenever
                    you want to access your account.
                  </AppText>

                  <Button
                    title="Yes, sign out"
                    variant="danger"
                    fullWidth
                    loading={signingOut}
                    disabled={isBusy}
                    onPress={() => {
                      void handleLogout();
                    }}
                  />

                  <Button
                    title="Stay signed in"
                    variant="outline"
                    fullWidth
                    disabled={isBusy}
                    onPress={() => {
                      setConfirmLogout(false);
                    }}
                  />
                </View>
              )}

              {section === "overview" && renderOverview()}

              {section === "personal" &&
                renderPersonalInformation()}

              {section === "security" && renderSecurity()}
            </View>
          </View>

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
              Built for people. Designed for resilience.
            </AppText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const auth = useAuth();

  return (
    <AuthGuard
      requireVerifiedEmail={true}
      onSignIn={() => {
        router.push("/(auth)/login" as Href);
      }}
      onContinueShopping={() => {
        router.replace("/");
      }}
      onContinueRecovery={() => {
        router.replace(
          "/(auth)/reset-password" as Href
        );
      }}
    >
      <ProfileDashboard
        key={auth.user?.id ?? "unauthenticated"}
      />
    </AuthGuard>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.base,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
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
    borderRadius: radius["3xl"],
    padding: spacing["2xl"],
    gap: spacing.xl,
  },

  heroOrbit: {
    position: "absolute",
    width: 500,
    height: 500,
    borderRadius: 250,
    borderWidth: 1,
    borderColor: "rgba(200,241,105,0.15)",
    top: -260,
    right: -80,
  },

  heroBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: "rgba(200,241,105,0.10)",
    borderWidth: 1,
    borderColor: "rgba(200,241,105,0.18)",
  },

  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#C8F169",
  },

  heroIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
  },

  heroIdentityMobile: {
    flexDirection: "column",
    alignItems: "flex-start",
  },

  avatarOuter: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    backgroundColor: "rgba(200,241,105,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },

  avatar: {
    width: 78,
    height: 78,
    borderRadius: radius.full,
    backgroundColor: "#C8F169",
    alignItems: "center",
    justifyContent: "center",
  },

  verifiedIcon: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: colors.status.success,
    borderWidth: 3,
    borderColor: "#122339",
    alignItems: "center",
    justifyContent: "center",
  },

  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
    paddingTop: spacing.base,
  },

  flexContent: {
    flex: 1,
    gap: spacing.xs,
  },

  dashboardLayout: {
    gap: spacing.xl,
  },

  dashboardDesktop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  navigationCard: {
    gap: spacing.sm,
    padding: spacing.base,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  desktopNavigation: {
    width: 270,
  },

  navigationItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
  },

  navigationItemActive: {
    backgroundColor: colors.brand.light,
  },

  divider: {
    width: "100%",
    height: 1,
    backgroundColor: colors.border.light,
  },

  mainContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xl,
  },

  sectionHeading: {
    gap: spacing.sm,
  },

  shortcutGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.base,
  },

  shortcutCard: {
    flex: 1,
    minHeight: 170,
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  shortcutTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  shortcutIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
  },

  protectionCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.base,
    padding: spacing.xl,
    borderRadius: radius["2xl"],
    backgroundColor: "#EAF5EF",
    borderWidth: 1,
    borderColor: "#D5E8DC",
  },

  protectionIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.xl,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  contentCard: {
    gap: spacing.xl,
    padding: spacing.xl,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  cardHeading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  informationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  informationIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  editAvatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.base,
  },

  editAvatar: {
    width: 76,
    height: 76,
    borderRadius: radius.full,
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  formActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: spacing.md,
  },

  formActionsMobile: {
    flexDirection: "column",
  },

  securityRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.md,
  },

  securityIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  verificationBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },

  passwordForm: {
    width: "100%",
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  strengthPanel: {
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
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

  requirementRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  passwordNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    borderWidth: 1,
    borderColor: "#D5E8DC",
  },

  recoveryConfirmation: {
    gap: spacing.base,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: "#FFF9EC",
    borderWidth: 1,
    borderColor: "#EEDCB4",
  },

  signOutCard: {
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0D0D0",
  },

  signOutIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    backgroundColor: "#FFF1F1",
    alignItems: "center",
    justifyContent: "center",
  },

  logoutConfirmation: {
    gap: spacing.base,
    padding: spacing.xl,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFF8F8",
    borderWidth: 1,
    borderColor: "#F0D0D0",
  },

  feedbackPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
  },

  footer: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing["3xl"],
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
});