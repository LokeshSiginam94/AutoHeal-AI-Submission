import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useCallback,
  type ReactNode,
} from "react";

import {
  View,
  ActivityIndicator,
  StyleSheet,
} from "react-native";

import {
  useAuthStore,
} from "../store/authStore";

import {
  isSupabaseConfigured,
} from "../lib/supabase";

import {
  colors,
  spacing,
  radius,
} from "../theme";

import AppText from
  "../components/common/AppText";

import Button from
  "../components/common/Button";

import Logo from
  "../components/common/Logo";

import type {
  User,
  AuthSession,
  AuthError,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  ChangePasswordRequest,
} from "../types/user";

import type {
  AuthActionResult,
  AuthServiceOptions,
} from "../services/auth/authService";

// Authentication context types

export interface AuthContextValue {
  user: User | null;

  session: AuthSession | null;

  isAuthenticated: boolean;

  isLoading: boolean;

  isInitialized: boolean;

  isConfigured: boolean;

  isGuest: boolean;

  isEmailVerified: boolean;

  requiresEmailVerification: boolean;

  recoveryRequired: boolean;

  recoverySessionVerified: boolean;

  canResetPassword: boolean;

  error: AuthError | null;

  customerName: string;

  customerFirstName: string;

  customerInitials: string;

  login: (
    request: LoginRequest
  ) => Promise<AuthResponse>;

  register: (
    request: RegisterRequest,
    options?: AuthServiceOptions
  ) => Promise<AuthResponse>;

  logout: () => Promise<AuthActionResult>;

  refreshSession: () => Promise<AuthResponse>;

  updateProfile: (
    request: UpdateProfileRequest
  ) => Promise<AuthResponse>;

  forgotPassword: (
    request: ForgotPasswordRequest,
    options?: AuthServiceOptions
  ) => Promise<AuthActionResult>;

  resetPassword: (
    request: ResetPasswordRequest
  ) => Promise<AuthActionResult>;

  changePassword: (
    request: ChangePasswordRequest
  ) => Promise<AuthActionResult>;

  resendVerificationEmail: (
    email: string,
    options?: AuthServiceOptions
  ) => Promise<AuthActionResult>;

  beginPasswordRecovery: () => void;

  synchronizeRecoveryState: () => void;

  cancelPasswordRecovery:
    () => Promise<AuthActionResult>;

  getAccessToken:
    () => Promise<string | null>;

  clearError: () => void;

  retryInitialization:
    () => Promise<void>;
}

export interface AuthProviderProps {
  children: ReactNode;
}

export interface AuthGuardProps {
  children: ReactNode;

  fallback?: ReactNode;

  requireVerifiedEmail?: boolean;

  onSignIn?: () => void;

  onContinueShopping?: () => void;

  onContinueRecovery?: () => void;
}

export interface GuestGuardProps {
  children: ReactNode;

  fallback?: ReactNode;

  onContinueRecovery?: () => void;
}

export interface AuthLoadingProps {
  title?: string;

  message?: string;
}

export interface RecoveryGuardProps {
  children: ReactNode;

  fallback?: ReactNode;

  onRequestNewLink?: () => void;

  onReturnToSignIn?: () => void;
}

// Global authentication context

const AuthContext =
  createContext<AuthContextValue | null>(
    null
  );

// Authentication provider

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const storedUser =
    useAuthStore(
      (state) => state.user
    );

  const storedSession =
    useAuthStore(
      (state) => state.session
    );

  const storedAuthenticated =
    useAuthStore(
      (state) =>
        state.isAuthenticated
    );

  const isLoading =
    useAuthStore(
      (state) =>
        state.isLoading
    );

  const isInitialized =
    useAuthStore(
      (state) =>
        state.isInitialized
    );

  const error =
    useAuthStore(
      (state) => state.error
    );

  const storedRequiresEmailVerification =
    useAuthStore(
      (state) =>
        state.requiresEmailVerification
    );

  const recoveryRequired =
    useAuthStore(
      (state) =>
        state.recoveryRequired
    );

  const recoverySessionVerified =
    useAuthStore(
      (state) =>
        state.recoverySessionVerified
    );

  const initialize =
    useAuthStore(
      (state) => state.initialize
    );

  const login =
    useAuthStore(
      (state) => state.login
    );

  const register =
    useAuthStore(
      (state) => state.register
    );

  const logout =
    useAuthStore(
      (state) => state.logout
    );

  const refreshSession =
    useAuthStore(
      (state) =>
        state.refreshSession
    );

  const updateProfile =
    useAuthStore(
      (state) =>
        state.updateProfile
    );

  const forgotPassword =
    useAuthStore(
      (state) =>
        state.forgotPassword
    );

  const resetPassword =
    useAuthStore(
      (state) =>
        state.resetPassword
    );

  const changePassword =
    useAuthStore(
      (state) =>
        state.changePassword
    );

  const resendVerificationEmail =
    useAuthStore(
      (state) =>
        state.resendVerificationEmail
    );

  const beginPasswordRecovery =
    useAuthStore(
      (state) =>
        state.beginPasswordRecovery
    );

  const synchronizeRecoveryState =
    useAuthStore(
      (state) =>
        state.synchronizeRecoveryState
    );

  const cancelPasswordRecovery =
    useAuthStore(
      (state) =>
        state.cancelPasswordRecovery
    );

  const getAccessToken =
    useAuthStore(
      (state) =>
        state.getAccessToken
    );

  const clearError =
    useAuthStore(
      (state) =>
        state.clearError
    );

  // Initialize authentication once
  // when the application starts.
  //
  // Public shopping screens remain
  // accessible during initialization.

  useEffect(() => {
    void initialize().catch(() => {
      // Authentication errors are
      // managed by the auth store.
    });
  }, [initialize]);

  // Authentication is application-scoped.
  //
  // Avoid disposing the singleton during
  // temporary React Strict Mode remounts.

  const isConfigured =
    isSupabaseConfigured();

  // Recovery sessions must never be
  // exposed as ordinary customer sessions.

  const isAuthenticated =
    !recoveryRequired &&

    storedAuthenticated &&

    storedUser !== null &&

    storedSession !== null &&

    storedUser.id ===
      storedSession.user.id;

  const user =
    isAuthenticated
      ? storedUser
      : null;

  const session =
    isAuthenticated
      ? storedSession
      : null;

  const isEmailVerified =
    !recoveryRequired &&

    user?.emailVerified === true;

  const requiresEmailVerification =
    !recoveryRequired &&

    storedRequiresEmailVerification;

  // A recovery session is neither
  // a normal customer nor a normal guest.

  const isGuest =
    isInitialized &&

    !isAuthenticated &&

    !recoveryRequired;

  // Password reset eligibility.

  const canResetPassword =
    isConfigured &&

    isInitialized &&

    !isLoading &&

    recoveryRequired &&

    recoverySessionVerified;

  const customerName =
    user?.fullName.trim() ||
    "Guest";

  const customerFirstName =
    customerName.split(/\s+/)[0] ||
    "Guest";

  const customerInitials =
    useMemo(() => {
      return customerName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(
          (part) =>
            part.charAt(0)
              .toUpperCase()
        )
        .join("") || "G";
    }, [customerName]);

  // Retry session initialization
  // without creating a new account
  // or revoking the current session.

  const retryInitialization =
    useCallback(async () => {
      const state =
        useAuthStore.getState();

      if (state.isLoading) {
        return;
      }

      state.clearError();

      state.synchronizeRecoveryState();

      useAuthStore.setState({
        isInitialized: false,
      });

      await state.initialize();
    }, []);

  // Memoized context value

  const value =
    useMemo<AuthContextValue>(
      () => ({
        user,

        session,

        isAuthenticated,

        isLoading,

        isInitialized,

        isConfigured,

        isGuest,

        isEmailVerified,

        requiresEmailVerification,

        recoveryRequired,

        recoverySessionVerified,

        canResetPassword,

        error,

        customerName,

        customerFirstName,

        customerInitials,

        login,

        register,

        logout,

        refreshSession,

        updateProfile,

        forgotPassword,

        resetPassword,

        changePassword,

        resendVerificationEmail,

        beginPasswordRecovery,

        synchronizeRecoveryState,

        cancelPasswordRecovery,

        getAccessToken,

        clearError,

        retryInitialization,
      }),

      [
        user,
        session,
        isAuthenticated,
        isLoading,
        isInitialized,
        isConfigured,
        isGuest,
        isEmailVerified,
        requiresEmailVerification,
        recoveryRequired,
        recoverySessionVerified,
        canResetPassword,
        error,
        customerName,
        customerFirstName,
        customerInitials,
        login,
        register,
        logout,
        refreshSession,
        updateProfile,
        forgotPassword,
        resetPassword,
        changePassword,
        resendVerificationEmail,
        beginPasswordRecovery,
        synchronizeRecoveryState,
        cancelPasswordRecovery,
        getAccessToken,
        clearError,
        retryInitialization,
      ]
    );

  return (
    <AuthContext.Provider
      value={value}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Primary authentication hook

export function useAuth():
  AuthContextValue {
  const context =
    useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider."
    );
  }

  return context;
}

// Optional authentication hook.
//
// Useful for reusable components
// that may render outside the provider.

export function useOptionalAuth():
  AuthContextValue | null {
  return useContext(
    AuthContext
  );
}

// Authentication loading screen

export function AuthLoading({
  title =
    "Preparing your experience",

  message =
    "Checking your account and restoring your session.",
}: AuthLoadingProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.panel}>
        <View style={styles.logoContainer}>
          <Logo size={48} iconOnly />
        </View>

        <ActivityIndicator
          size="large"
          color={colors.brand.secondary}
        />

        <AppText
          variant="h3"
          align="center"
        >
          {title}
        </AppText>

        <AppText
          variant="body"
          align="center"
          muted
        >
          {message}
        </AppText>

        <View style={styles.statusPill}>
          <View style={styles.statusDot} />

          <AppText
            variant="caption"
            color={colors.brand.secondary}
          >
            AutoHeal Shop
          </AppText>
        </View>
      </View>
    </View>
  );
}

// Reusable protected screen panel

interface AccessPanelProps {
  eyebrow: string;

  title: string;

  message: string;

  primaryTitle?: string;

  onPrimary?: () => void;

  secondaryTitle?: string;

  onSecondary?: () => void;

  loading?: boolean;
}

function AccessPanel({
  eyebrow,

  title,

  message,

  primaryTitle,

  onPrimary,

  secondaryTitle,

  onSecondary,

  loading = false,
}: AccessPanelProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.panel}>
        <View style={styles.logoContainer}>
          <Logo
            size={48}
            iconOnly
          />
        </View>

        <View style={styles.eyebrow}>
          <AppText
            variant="overline"
            color={colors.brand.secondary}
            align="center"
          >
            {eyebrow}
          </AppText>
        </View>

        <AppText
          variant="h2"
          align="center"
        >
          {title}
        </AppText>

        <AppText
          variant="body"
          align="center"
          muted
        >
          {message}
        </AppText>

        <View style={styles.actions}>
          {primaryTitle &&
            onPrimary && (
              <Button
                title={primaryTitle}
                onPress={onPrimary}
                loading={loading}
                fullWidth
              />
            )}

          {secondaryTitle &&
            onSecondary && (
              <Button
                title={secondaryTitle}
                variant="outline"
                onPress={onSecondary}
                disabled={loading}
                fullWidth
              />
            )}
        </View>

        <View style={styles.divider} />

        <AppText
          variant="caption"
          muted
          align="center"
        >
          Your account. Your orders.
          Your recovery history.
        </AppText>
      </View>
    </View>
  );
}

// Password recovery access panel

interface RecoveryAccessPanelProps {
  onContinueRecovery?: () => void;

  onReturnToSignIn?: () => void;
}

function RecoveryAccessPanel({
  onContinueRecovery,

  onReturnToSignIn,
}: RecoveryAccessPanelProps) {
  const auth = useAuth();

  const handleCancelRecovery =
    useCallback(() => {
      void auth
        .cancelPasswordRecovery()
        .then((result) => {
          if (result.success) {
            onReturnToSignIn?.();
          }
        })
        .catch(() => {
          // Errors are managed by
          // the authentication store.
        });
    }, [
      auth.cancelPasswordRecovery,
      onReturnToSignIn,
    ]);

  return (
    <AccessPanel
      eyebrow="ACCOUNT SECURITY"

      title="Complete password recovery"

      message={
        auth.error?.message ??
        (
          auth.recoverySessionVerified
            ? "Your recovery session is active. Set a new password before accessing your AutoHeal account."
            : "Password recovery is pending. Return to your recovery link or cancel recovery and request a new link."
        )
      }

      primaryTitle={
        onContinueRecovery
          ? "Continue password recovery"
          : "Cancel password recovery"
      }

      onPrimary={
        onContinueRecovery ??
        handleCancelRecovery
      }

      secondaryTitle={
        onContinueRecovery
          ? "Cancel password recovery"
          : undefined
      }

      onSecondary={
        onContinueRecovery
          ? handleCancelRecovery
          : undefined
      }

      loading={auth.isLoading}
    />
  );
}

// Protected screen guard.
//
// This controls customer-facing UI.
// It is not a replacement for server
// authorization or database RLS.

export function AuthGuard({
  children,

  fallback,

  requireVerifiedEmail = true,

  onSignIn,

  onContinueShopping,

  onContinueRecovery,
}: AuthGuardProps) {
  const auth =
    useAuth();

  const handleRetry =
    useCallback(() => {
      void auth
        .retryInitialization()
        .catch(() => {});
    }, [auth.retryInitialization]);

  const handleRefresh =
    useCallback(() => {
      void auth
        .refreshSession()
        .catch(() => {});
    }, [auth.refreshSession]);

  if (!auth.isInitialized) {
    return <AuthLoading />;
  }

  // Recovery restrictions take priority
  // over ordinary account access.

  if (auth.recoveryRequired) {
    return (
      <RecoveryAccessPanel
        onContinueRecovery={
          onContinueRecovery
        }

        onReturnToSignIn={
          onSignIn
        }
      />
    );
  }

  if (!auth.isConfigured) {
    return (
      <>
        {fallback ?? (
          <AccessPanel
            eyebrow="DEMO EXPERIENCE"

            title="Account services coming online"

            message="You can explore our shopping experience. Account services will become available when authentication is configured."

            secondaryTitle="Continue shopping"

            onSecondary={
              onContinueShopping
            }
          />
        )}
      </>
    );
  }

  if (
    !auth.isAuthenticated &&
    auth.isLoading
  ) {
    return (
      <AuthLoading
        title="Checking your session"
        message="Please wait while we check your account."
      />
    );
  }

  if (
    !auth.isAuthenticated &&
    auth.error
  ) {
    return (
      <AccessPanel
        eyebrow="ACCOUNT CONNECTION"

        title="We couldn't restore your session"

        message={
          auth.error.message
        }

        primaryTitle="Try again"

        onPrimary={handleRetry}

        secondaryTitle="Sign in"

        onSecondary={onSignIn}

        loading={auth.isLoading}
      />
    );
  }

  if (
    !auth.isAuthenticated ||
    !auth.user ||
    !auth.session
  ) {
    return (
      <>
        {fallback ?? (
          <AccessPanel
            eyebrow="YOUR PERSONAL SPACE"

            title="A better shopping journey starts here"

            message="Sign in to access your orders, saved addresses and AutoHeal Recovery Passports."

            primaryTitle="Sign in to AutoHeal"

            onPrimary={onSignIn}

            secondaryTitle="Continue shopping"

            onSecondary={
              onContinueShopping
            }
          />
        )}
      </>
    );
  }

  if (
    requireVerifiedEmail &&
    !auth.isEmailVerified
  ) {
    return (
      <AccessPanel
        eyebrow="ACCOUNT VERIFICATION"

        title="Verify your email"

        message="Open the verification link sent to your email address, then refresh your account status."

        primaryTitle="Refresh verification status"

        onPrimary={handleRefresh}

        secondaryTitle="Continue shopping"

        onSecondary={
          onContinueShopping
        }

        loading={auth.isLoading}
      />
    );
  }

  return <>{children}</>;
}

// Guest-only screen guard.
//
// Intended for login and registration
// screens, not password recovery.

export function GuestGuard({
  children,

  fallback,

  onContinueRecovery,
}: GuestGuardProps) {
  const auth =
    useAuth();

  if (!auth.isInitialized) {
    return <AuthLoading />;
  }

  // A recovery session is not a guest.

  if (auth.recoveryRequired) {
    return (
      <RecoveryAccessPanel
        onContinueRecovery={
          onContinueRecovery
        }
      />
    );
  }

  if (auth.isAuthenticated) {
    return (
      <>
        {fallback ?? (
          <AccessPanel
            eyebrow="WELCOME BACK"

            title={
              `Hello, ${auth.customerFirstName}`
            }

            message="You already have an active AutoHeal account session."
          />
        )}
      </>
    );
  }

  return <>{children}</>;
}

// Dedicated password recovery guard.
//
// Only a recovery session verified by
// the authentication service may access
// the password reset form.
//
// A URL parameter alone does not grant
// password reset eligibility.

export function RecoveryGuard({
  children,

  fallback,

  onRequestNewLink,

  onReturnToSignIn,
}: RecoveryGuardProps) {
  const auth = useAuth();

  const handleRequestNewLink =
    useCallback(() => {
      void auth
        .cancelPasswordRecovery()
        .then((result) => {
          if (result.success) {
            onRequestNewLink?.();
          }
        })
        .catch(() => {
          // Authentication errors are
          // managed by the store.
        });
    }, [
      auth.cancelPasswordRecovery,
      onRequestNewLink,
    ]);

  const handleReturnToSignIn =
    useCallback(() => {
      if (!auth.recoveryRequired) {
        onReturnToSignIn?.();

        return;
      }

      void auth
        .cancelPasswordRecovery()
        .then((result) => {
          if (result.success) {
            onReturnToSignIn?.();
          }
        })
        .catch(() => {
          // Authentication errors are
          // managed by the store.
        });
    }, [
      auth.recoveryRequired,
      auth.cancelPasswordRecovery,
      onReturnToSignIn,
    ]);

  if (!auth.isInitialized) {
    return (
      <AuthLoading
        title="Checking recovery session"

        message="Please wait while we verify your password recovery session."
      />
    );
  }

  if (!auth.isConfigured) {
    return (
      <AccessPanel
        eyebrow="ACCOUNT SECURITY"

        title="Recovery unavailable"

        message="Password recovery is not configured for this application."

        secondaryTitle="Return to sign in"

        onSecondary={
          onReturnToSignIn
            ? handleReturnToSignIn
            : undefined
        }
      />
    );
  }

  // Keep the form mounted while a
  // verified reset operation is running.

  if (
    auth.recoveryRequired &&

    auth.recoverySessionVerified
  ) {
    return <>{children}</>;
  }

  if (auth.isLoading) {
    return (
      <AuthLoading
        title="Verifying recovery"

        message="Please wait while we check your recovery session."
      />
    );
  }

  return (
    <>
      {fallback ?? (
        <AccessPanel
          eyebrow="ACCOUNT SECURITY"

          title="Recovery link required"

          message={
            auth.error?.message ??
            "Your recovery session is missing, expired or no longer verified. Request a new password recovery link to continue."
          }

          primaryTitle={
            onRequestNewLink
              ? "Request a new recovery link"
              : undefined
          }

          onPrimary={
            onRequestNewLink
              ? handleRequestNewLink
              : undefined
          }

          secondaryTitle={
            onReturnToSignIn
              ? "Return to sign in"
              : undefined
          }

          onSecondary={
            onReturnToSignIn
              ? handleReturnToSignIn
              : undefined
          }

          loading={auth.isLoading}
        />
      )}
    </>
  );
}

// Convenient customer identity hook

export function useCustomerIdentity() {
  const auth =
    useAuth();

  return useMemo(
    () => ({
      id:
        auth.user?.id ?? null,

      name:
        auth.customerName,

      firstName:
        auth.customerFirstName,

      initials:
        auth.customerInitials,

      email:
        auth.user?.email ?? null,

      avatarUrl:
        auth.user?.avatarUrl ?? null,

      isGuest:
        auth.isGuest,

      isAuthenticated:
        auth.isAuthenticated,

      isEmailVerified:
        auth.isEmailVerified,

      recoveryRequired:
        auth.recoveryRequired,
    }),

    [
      auth.user,
      auth.customerName,
      auth.customerFirstName,
      auth.customerInitials,
      auth.isGuest,
      auth.isAuthenticated,
      auth.isEmailVerified,
      auth.recoveryRequired,
    ]
  );
}

// Authentication readiness hook

export function useAuthReadiness() {
  const auth =
    useAuth();

  return {
    ready:
      auth.isInitialized &&
      !auth.isLoading,

    configured:
      auth.isConfigured,

    authenticated:
      auth.isAuthenticated,

    recoveryRequired:
      auth.recoveryRequired,

    recoverySessionVerified:
      auth.recoverySessionVerified,

    canResetPassword:
      auth.canResetPassword,

    canAccessAccount:
      auth.isInitialized &&

      auth.isConfigured &&

      !auth.recoveryRequired &&

      auth.isAuthenticated &&

      auth.isEmailVerified &&

      !auth.isLoading,

    error:
      auth.error,
  };
}

// Dedicated password recovery hook

export function usePasswordRecovery() {
  const auth =
    useAuth();

  return useMemo(
    () => ({
      recoveryRequired:
        auth.recoveryRequired,

      recoverySessionVerified:
        auth.recoverySessionVerified,

      canResetPassword:
        auth.canResetPassword,

      isLoading:
        auth.isLoading,

      isInitialized:
        auth.isInitialized,

      error:
        auth.error,

      beginPasswordRecovery:
        auth.beginPasswordRecovery,

      synchronizeRecoveryState:
        auth.synchronizeRecoveryState,

      cancelPasswordRecovery:
        auth.cancelPasswordRecovery,

      forgotPassword:
        auth.forgotPassword,

      resetPassword:
        auth.resetPassword,

      clearError:
        auth.clearError,
    }),

    [
      auth.recoveryRequired,
      auth.recoverySessionVerified,
      auth.canResetPassword,
      auth.isLoading,
      auth.isInitialized,
      auth.error,
      auth.beginPasswordRecovery,
      auth.synchronizeRecoveryState,
      auth.cancelPasswordRecovery,
      auth.forgotPassword,
      auth.resetPassword,
      auth.clearError,
    ]
  );
}

// AutoHeal authentication styling

const styles =
  StyleSheet.create({
    screen: {
      flex: 1,

      width: "100%",

      minHeight: 420,

      alignItems: "center",

      justifyContent: "center",

      backgroundColor:
        colors.background.secondary,

      padding:
        spacing.xl,
    },

    panel: {
      width: "100%",

      maxWidth: 480,

      alignItems: "center",

      gap:
        spacing.lg,

      padding:
        spacing["2xl"],

      backgroundColor:
        colors.neutral.white,

      borderRadius:
        radius["3xl"],

      borderWidth: 1,

      borderColor:
        colors.border.light,
    },

    logoContainer: {
      width: 88,

      height: 88,

      borderRadius:
        radius["2xl"],

      alignItems: "center",

      justifyContent: "center",

      backgroundColor:
        colors.brand.light,

      marginBottom:
        spacing.sm,
    },

    eyebrow: {
      paddingHorizontal:
        spacing.md,

      paddingVertical:
        spacing.sm,

      borderRadius:
        radius.full,

      backgroundColor:
        colors.brand.light,
    },

    statusPill: {
      flexDirection: "row",

      alignItems: "center",

      gap:
        spacing.sm,

      paddingHorizontal:
        spacing.md,

      paddingVertical:
        spacing.sm,

      backgroundColor:
        colors.brand.light,

      borderRadius:
        radius.full,
    },

    statusDot: {
      width: 8,

      height: 8,

      borderRadius: 4,

      backgroundColor:
        colors.status.success,
    },

    actions: {
      width: "100%",

      gap:
        spacing.md,

      marginTop:
        spacing.sm,
    },

    divider: {
      width: "100%",

      height: 1,

      backgroundColor:
        colors.border.light,
    },
  });

export default AuthProvider;