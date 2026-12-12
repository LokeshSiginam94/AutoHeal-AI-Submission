import {
  type Session,
  type User as SupabaseUser,
} from "@supabase/supabase-js";

import {
  getSupabaseClient,
  getCurrentSession,
  getCurrentUser,
  getValidAccessToken,
  refreshAuthSession,
  subscribeToAuthChanges,
  signOutSupabase,
  isSupabaseConfigured,
  getWebAuthCallbackUrl,
} from "../../lib/supabase";

import {
  stopAllRecoveryPolling,
} from "../api/recoveryService";

import type {
  User,
  UserPreferences,
  AuthSession,
  AuthResponse,
  AuthError,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
} from "../../types/user";

// Authentication configuration

export const AUTH_CONFIG = {
  minimumPasswordLength: 8,
  maximumPasswordLength: 128,
  minimumNameLength: 2,
  maximumNameLength: 80,
  maximumEmailLength: 254,
  defaultLanguage: "en",
  defaultCurrency: "INR",
} as const;

// Authentication types

export interface AuthActionResult {
  success: boolean;
  message: string;
  error?: AuthError;
}

export interface AuthValidationResult {
  valid: boolean;
  errors: AuthError[];
}

export interface PasswordStrength {
  score: number;

  label:
    | "weak"
    | "fair"
    | "good"
    | "strong";

  requirements: {
    minimumLength: boolean;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    specialCharacter: boolean;
  };
}

export interface AuthServiceOptions {
  redirectTo?: string;
}

export interface CustomerAuthSnapshot {
  authenticated: boolean;
  user: User | null;
  session: AuthSession | null;
  recoveryRequired?: boolean;
}

export type CustomerAuthListener = (
  snapshot: CustomerAuthSnapshot
) => void;

// Default preferences

export const DEFAULT_USER_PREFERENCES:
  UserPreferences = {
    language: AUTH_CONFIG.defaultLanguage,
    currency: AUTH_CONFIG.defaultCurrency,
    emailNotifications: true,
    pushNotifications: true,
    orderUpdates: true,
    recoveryUpdates: true,
    promotionalEmails: false,
  };

// Recovery session management

const RECOVERY_STORAGE_KEY =
  "autoheal-password-recovery-pending";

let recoverySessionUserId: string | null = null;

let recoveryCallbackPending = false;

function persistRecoveryPending(): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        RECOVERY_STORAGE_KEY,
        "true"
      );
    }
  } catch {
    // Runtime recovery protection remains active.
  }
}

function hasPersistedRecoveryPending(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      window.localStorage.getItem(
        RECOVERY_STORAGE_KEY
      ) === "true"
    );
  } catch {
    return false;
  }
}

// Call before processing a recovery callback.
// This blocks ordinary application authentication.
// It does not authorize a password update.

export function beginPasswordRecovery(): void {
  recoveryCallbackPending = true;
  recoverySessionUserId = null;

  persistRecoveryPending();

  stopAllRecoveryPolling();
}

// Recovery authorization is established only
// after Supabase emits PASSWORD_RECOVERY.

export function isPasswordRecoveryActive(): boolean {
  return (
    recoveryCallbackPending ||
    recoverySessionUserId !== null ||
    hasPersistedRecoveryPending()
  );
}

export function hasVerifiedRecoverySession(): boolean {
  return recoverySessionUserId !== null;
}

function clearPasswordRecovery(): void {
  recoverySessionUserId = null;
  recoveryCallbackPending = false;

  try {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(
        RECOVERY_STORAGE_KEY
      );
    }
  } catch {
    // Storage may be unavailable.
  }
}

function createSignedOutSnapshot():
  CustomerAuthSnapshot {
  return {
    authenticated: false,
    user: null,
    session: null,
    recoveryRequired: false,
  };
}

function createRecoverySnapshot():
  CustomerAuthSnapshot {
  return {
    authenticated: false,
    user: null,
    session: null,
    recoveryRequired: true,
  };
}

// Cancel recovery and revoke the local session.

export async function cancelPasswordRecovery():
  Promise<AuthActionResult> {
  try {
    stopAllRecoveryPolling();

    const result = await signOutSupabase();

    if (!result.success) {
      return {
        success: false,
        message: result.message,
      };
    }

    clearPasswordRecovery();

    return {
      success: true,
      message: "Password recovery cancelled.",
    };
  } catch (error) {
    return actionFailure(
      normalizeAuthError(error)
    );
  }
}

// Normalize customer information

export function normalizeEmail(
  email: string
): string {
  return email.trim().toLowerCase();
}

export function normalizeFullName(
  name: string
): string {
  return name.trim().replace(/\s+/g, " ");
}

export function normalizePhone(
  phone: string
): string {
  const normalized = phone.replace(
    /[\s()-]/g,
    ""
  );

  if (/^[6-9]\d{9}$/.test(normalized)) {
    return `+91${normalized}`;
  }

  return normalized;
}

// Email validation

export function isValidEmail(
  email: string
): boolean {
  const normalized = normalizeEmail(email);

  return (
    normalized.length > 0 &&
    normalized.length <=
      AUTH_CONFIG.maximumEmailLength &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      normalized
    )
  );
}

// Indian mobile number validation

export function isValidPhone(
  phone: string
): boolean {
  return /^\+91[6-9]\d{9}$/.test(
    normalizePhone(phone)
  );
}

// Password strength

export function getPasswordStrength(
  password: string
): PasswordStrength {
  const requirements = {
    minimumLength:
      password.length >=
      AUTH_CONFIG.minimumPasswordLength,

    uppercase: /[A-Z]/.test(password),

    lowercase: /[a-z]/.test(password),

    number: /[0-9]/.test(password),

    specialCharacter:
      /[^A-Za-z0-9\s]/.test(password),
  };

  const score = Object.values(
    requirements
  ).filter(Boolean).length;

  let label: PasswordStrength["label"] =
    "weak";

  if (requirements.minimumLength) {
    if (score === 5) {
      label = "strong";
    } else if (score === 4) {
      label = "good";
    } else if (score === 3) {
      label = "fair";
    }
  }

  return {
    score,
    label,
    requirements,
  };
}

// Password validation

export function validatePassword(
  password: string
): AuthValidationResult {
  const errors: AuthError[] = [];

  if (
    password.length <
    AUTH_CONFIG.minimumPasswordLength
  ) {
    errors.push({
      code: "PASSWORD_TOO_SHORT",
      message:
        "Password must contain at least 8 characters.",
      field: "password",
    });
  }

  if (
    password.length >
    AUTH_CONFIG.maximumPasswordLength
  ) {
    errors.push({
      code: "PASSWORD_TOO_LONG",
      message:
        "Password cannot exceed 128 characters.",
      field: "password",
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Login validation

export function validateLogin(
  request: LoginRequest
): AuthValidationResult {
  const errors: AuthError[] = [];

  if (!isValidEmail(request.email)) {
    errors.push({
      code: "INVALID_EMAIL",
      message: "Enter a valid email address.",
      field: "email",
    });
  }

  if (
    !request.password ||
    request.password.length >
      AUTH_CONFIG.maximumPasswordLength
  ) {
    errors.push({
      code: "INVALID_PASSWORD",
      message: "Enter your password.",
      field: "password",
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Registration validation

export function validateRegistration(
  request: RegisterRequest
): AuthValidationResult {
  const errors: AuthError[] = [];

  const fullName = normalizeFullName(
    request.fullName
  );

  if (
    fullName.length <
      AUTH_CONFIG.minimumNameLength ||
    fullName.length >
      AUTH_CONFIG.maximumNameLength
  ) {
    errors.push({
      code: "INVALID_NAME",
      message:
        "Enter a name between 2 and 80 characters.",
      field: "fullName",
    });
  }

  if (!isValidEmail(request.email)) {
    errors.push({
      code: "INVALID_EMAIL",
      message: "Enter a valid email address.",
      field: "email",
    });
  }

  if (
    request.phone &&
    !isValidPhone(request.phone)
  ) {
    errors.push({
      code: "INVALID_PHONE",
      message:
        "Enter a valid Indian mobile number.",
      field: "phone",
    });
  }

  errors.push(
    ...validatePassword(
      request.password
    ).errors
  );

  if (request.acceptTerms !== true) {
    errors.push({
      code: "TERMS_REQUIRED",
      message:
        "Accept the terms and privacy policy to continue.",
      field: "acceptTerms",
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Authentication error normalization

export function normalizeAuthError(
  error: unknown
): AuthError {
  const source =
    typeof error === "object" &&
    error !== null
      ? error as {
          code?: string;
          message?: string;
          status?: number;
        }
      : {};

  const code = source.code ?? "AUTH_ERROR";

  const message = source.message ?? "";

  if (
    code === "invalid_credentials" ||
    /invalid login credentials/i.test(message)
  ) {
    return {
      code: "INVALID_CREDENTIALS",
      message:
        "The email or password is incorrect.",
    };
  }

  if (code === "email_not_confirmed") {
    return {
      code: "EMAIL_NOT_VERIFIED",
      message:
        "Verify your email address before signing in.",
    };
  }

  if (code === "weak_password") {
    return {
      code: "WEAK_PASSWORD",
      message: "Choose a stronger password.",
      field: "password",
    };
  }

  if (code === "same_password") {
    return {
      code: "PASSWORD_UNCHANGED",
      message:
        "Choose a password different from your current password.",
      field: "password",
    };
  }

  if (
    code === "otp_expired" ||
    code === "flow_state_expired" ||
    code === "flow_state_not_found" ||
    code === "bad_code_verifier"
  ) {
    return {
      code: "RECOVERY_LINK_INVALID",
      message:
        "This authentication link is invalid or expired. Request a new link and open it in the same browser.",
    };
  }

  if (
    source.status === 429 ||
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit"
  ) {
    return {
      code: "RATE_LIMITED",
      message:
        "Too many requests. Please try again later.",
    };
  }

  if (
    code === "session_not_found" ||
    code === "refresh_token_not_found"
  ) {
    return {
      code: "SESSION_EXPIRED",
      message:
        "Your session has expired. Sign in again.",
    };
  }

  if (
    /network|fetch|connection/i.test(message)
  ) {
    return {
      code: "NETWORK_ERROR",
      message:
        "Unable to connect. Check your internet connection.",
    };
  }

  return {
    code: "AUTH_ERROR",
    message:
      "Authentication could not be completed. Please try again.",
  };
}

// Map Supabase user

export function mapSupabaseUser(
  user: SupabaseUser
): User {
  const metadata = user.user_metadata ?? {};

  const fullName =
    typeof metadata.full_name === "string"
      ? normalizeFullName(metadata.full_name)
      : "Customer";

  const phone =
    typeof user.phone === "string" &&
    user.phone.length > 0
      ? user.phone
      : typeof metadata.phone === "string"
        ? metadata.phone
        : null;

  return {
    id: user.id,

    email: user.email ?? "",

    fullName: fullName || "Customer",

    phone,

    avatarUrl:
      typeof metadata.avatar_url === "string" &&
      /^https:\/\//i.test(metadata.avatar_url)
        ? metadata.avatar_url
        : null,

    // Never trust user metadata for roles.
    role: "customer",

    // Backend database authorization remains
    // responsible for actual account status.
    status: "active",

    emailVerified:
      Boolean(user.email_confirmed_at),

    phoneVerified:
      Boolean(user.phone_confirmed_at),

    addresses: [],

    preferences: {
      ...DEFAULT_USER_PREFERENCES,
    },

    createdAt: user.created_at,

    updatedAt:
      user.updated_at ?? user.created_at,

    lastLoginAt:
      user.last_sign_in_at ?? null,
  };
}

// Map Supabase session

export function mapSupabaseSession(
  session: Session
): AuthSession {
  return {
    accessToken: session.access_token,

    refreshToken: session.refresh_token,

    expiresAt: session.expires_at ?? 0,

    tokenType: session.token_type,

    user: mapSupabaseUser(session.user),
  };
}

// Response helpers

function authFailure(
  message: string
): AuthResponse {
  return {
    success: false,
    message,
    user: null,
    session: null,
  };
}

function actionFailure(
  error: AuthError
): AuthActionResult {
  return {
    success: false,
    message: error.message,
    error,
  };
}

function configurationError(): AuthError {
  return {
    code: "AUTH_NOT_CONFIGURED",
    message:
      "Account authentication is not configured yet.",
  };
}

function recoveryRequiredError(): AuthError {
  return {
    code: "RECOVERY_IN_PROGRESS",
    message:
      "Complete or cancel password recovery before continuing.",
  };
}

let authOperationInProgress = false;

// Customer registration

export async function register(
  request: RegisterRequest,
  options: AuthServiceOptions = {}
): Promise<AuthResponse> {
  const validation =
    validateRegistration(request);

  if (!validation.valid) {
    return authFailure(
      validation.errors[0]?.message ??
      "Registration validation failed."
    );
  }

  if (!isSupabaseConfigured()) {
    return authFailure(
      configurationError().message
    );
  }

  if (isPasswordRecoveryActive()) {
    return authFailure(
      recoveryRequiredError().message
    );
  }

  if (authOperationInProgress) {
    return authFailure(
      "Another authentication operation is running."
    );
  }

  authOperationInProgress = true;

  try {
    const client = getSupabaseClient();

    const existingSession =
      await getCurrentSession();

    if (existingSession) {
      return authFailure(
        "Sign out of your current account first."
      );
    }

    const { data, error } =
      await client.auth.signUp({
        email: normalizeEmail(request.email),

        password: request.password,

        options: {
          emailRedirectTo:
            options.redirectTo ??
            getWebAuthCallbackUrl("signup"),

          data: {
            full_name:
              normalizeFullName(
                request.fullName
              ),

            phone:
              request.phone
                ? normalizePhone(request.phone)
                : null,

            terms_accepted: true,

            terms_accepted_at:
              new Date().toISOString(),
          },
        },
      });

    if (error) {
      throw error;
    }

    if (!data.session) {
      return {
        success: true,

        message:
          "If registration is available for this email, check your inbox for a verification link.",

        user: null,

        session: null,

        requiresEmailVerification: true,
      };
    }

    const session = mapSupabaseSession(
      data.session
    );

    return {
      success: true,
      message: "Your AutoHeal account is ready.",
      user: session.user,
      session,

      requiresEmailVerification:
        !session.user.emailVerified,
    };
  } catch (error) {
    return authFailure(
      normalizeAuthError(error).message
    );
  } finally {
    authOperationInProgress = false;
  }
}

// Customer login

export async function login(
  request: LoginRequest
): Promise<AuthResponse> {
  const validation = validateLogin(request);

  if (!validation.valid) {
    return authFailure(
      validation.errors[0]?.message ??
      "Login validation failed."
    );
  }

  if (!isSupabaseConfigured()) {
    return authFailure(
      configurationError().message
    );
  }

  if (authOperationInProgress) {
    return authFailure(
      "Another authentication operation is running."
    );
  }

  authOperationInProgress = true;

  try {
    if (isPasswordRecoveryActive()) {
      const cancellation =
        await cancelPasswordRecovery();

      if (!cancellation.success) {
        return authFailure(
          cancellation.message
        );
      }
    }

    const client = getSupabaseClient();

    const existingSession =
      await getCurrentSession();

    if (existingSession) {
      return authFailure(
        "Sign out of your current account first."
      );
    }

    const { data, error } =
      await client.auth.signInWithPassword({
        email: normalizeEmail(request.email),
        password: request.password,
      });

    if (error) {
      throw error;
    }

    if (!data.session || !data.user) {
      return authFailure(
        "An authenticated session could not be created."
      );
    }

    const session = mapSupabaseSession(
      data.session
    );

    return {
      success: true,
      message: "Welcome to AutoHeal Shop.",
      user: session.user,
      session,
    };
  } catch (error) {
    return authFailure(
      normalizeAuthError(error).message
    );
  } finally {
    authOperationInProgress = false;
  }
}

// Customer logout

export async function logout():
  Promise<AuthActionResult> {
  if (authOperationInProgress) {
    return actionFailure({
      code: "AUTH_BUSY",
      message:
        "Wait for the current authentication operation to finish.",
    });
  }

  authOperationInProgress = true;

  try {
    stopAllRecoveryPolling();

    const result = await signOutSupabase();

    if (result.success) {
      clearPasswordRecovery();
    }

    return {
      success: result.success,
      message: result.message,
    };
  } catch (error) {
    return actionFailure(
      normalizeAuthError(error)
    );
  } finally {
    authOperationInProgress = false;
  }
}

// Restore ordinary customer session

export async function restoreSession():
  Promise<CustomerAuthSnapshot> {
  if (!isSupabaseConfigured()) {
    return createSignedOutSnapshot();
  }

  if (isPasswordRecoveryActive()) {
    return createRecoverySnapshot();
  }

  const token = await getValidAccessToken();

  if (!token) {
    return createSignedOutSnapshot();
  }

  const user = await getCurrentUser();

  const session = await getCurrentSession();

  // Check again after asynchronous operations.
  if (isPasswordRecoveryActive()) {
    return createRecoverySnapshot();
  }

  if (
    !user ||
    !session ||
    user.id !== session.user.id
  ) {
    return createSignedOutSnapshot();
  }

  const mappedUser = mapSupabaseUser(user);

  return {
    authenticated: true,

    user: mappedUser,

    session: {
      ...mapSupabaseSession(session),
      user: mappedUser,
    },

    recoveryRequired: false,
  };
}

// Refresh ordinary customer session

export async function refreshSession():
  Promise<AuthResponse> {
  if (isPasswordRecoveryActive()) {
    return authFailure(
      recoveryRequiredError().message
    );
  }

  const result = await refreshAuthSession();

  if (isPasswordRecoveryActive()) {
    return authFailure(
      recoveryRequiredError().message
    );
  }

  if (!result.success || !result.session) {
    return authFailure(result.message);
  }

  const session = mapSupabaseSession(
    result.session
  );

  return {
    success: true,
    message: result.message,
    user: session.user,
    session,
  };
}

// Retrieve authenticated customer

export async function getAuthenticatedUser():
  Promise<User | null> {
  if (isPasswordRecoveryActive()) {
    return null;
  }

  const user = await getCurrentUser();

  if (isPasswordRecoveryActive()) {
    return null;
  }

  return user
    ? mapSupabaseUser(user)
    : null;
}

export async function isAuthenticated():
  Promise<boolean> {
  const snapshot = await restoreSession();

  return snapshot.authenticated;
}

// Request password recovery email

export async function forgotPassword(
  request: ForgotPasswordRequest,
  options: AuthServiceOptions = {}
): Promise<AuthActionResult> {
  if (!isValidEmail(request.email)) {
    return actionFailure({
      code: "INVALID_EMAIL",
      message: "Enter a valid email address.",
      field: "email",
    });
  }

  if (!isSupabaseConfigured()) {
    return actionFailure(
      configurationError()
    );
  }

  if (authOperationInProgress) {
    return actionFailure({
      code: "AUTH_BUSY",
      message:
        "Another authentication operation is running.",
    });
  }

  authOperationInProgress = true;

  try {
    if (isPasswordRecoveryActive()) {
      const cancellation =
        await cancelPasswordRecovery();

      if (!cancellation.success) {
        return cancellation;
      }
    }

    const client = getSupabaseClient();

    const redirectTo =
      options.redirectTo ??
      getWebAuthCallbackUrl("recovery");

    if (!redirectTo) {
      return actionFailure({
        code: "RECOVERY_REDIRECT_REQUIRED",

        message:
          "Password recovery is not configured for this platform.",
      });
    }

    const { error } =
      await client.auth.resetPasswordForEmail(
        normalizeEmail(request.email),

        {
          redirectTo,
        }
      );

    if (error) {
      throw error;
    }

    return {
      success: true,

      message:
        "If an account exists for this email, password recovery instructions will be sent.",
    };
  } catch (error) {
    return actionFailure(
      normalizeAuthError(error)
    );
  } finally {
    authOperationInProgress = false;
  }
}

// Reset password using verified recovery session

export async function resetPassword(
  request: ResetPasswordRequest
): Promise<AuthActionResult> {
  const validation = validatePassword(
    request.newPassword
  );

  if (!validation.valid) {
    return actionFailure(
      validation.errors[0] ?? {
        code: "INVALID_PASSWORD",
        message: "Choose a valid password.",
      }
    );
  }

  if (!isSupabaseConfigured()) {
    return actionFailure(
      configurationError()
    );
  }

  if (authOperationInProgress) {
    return actionFailure({
      code: "AUTH_BUSY",
      message:
        "Another authentication operation is running.",
    });
  }

  if (!hasVerifiedRecoverySession()) {
    return actionFailure({
      code: "RECOVERY_SESSION_REQUIRED",

      message:
        "Open a valid password recovery link first. If the page was refreshed, request a new recovery link.",
    });
  }

  authOperationInProgress = true;

  try {
    const user = await getCurrentUser();

    const session = await getCurrentSession();

    if (
      !user ||
      !session ||
      user.id !== session.user.id ||
      recoverySessionUserId !== user.id
    ) {
      return actionFailure({
        code: "RECOVERY_SESSION_REQUIRED",

        message:
          "Your recovery session is invalid. Request a new recovery link.",
      });
    }

    const client = getSupabaseClient();

    const { data, error } =
      await client.auth.updateUser({
        password: request.newPassword,
      });

    if (error) {
      throw error;
    }

    if (!data.user || data.user.id !== user.id) {
      return actionFailure({
        code: "PASSWORD_UPDATE_UNVERIFIED",

        message:
          "The password update could not be verified.",
      });
    }

    // Keep ordinary application access blocked
    // until the recovery session is signed out.

    recoverySessionUserId = null;

    recoveryCallbackPending = true;

    persistRecoveryPending();

    stopAllRecoveryPolling();

    const signOutResult =
      await signOutSupabase();

    if (!signOutResult.success) {
      return actionFailure({
        code: "PASSWORD_UPDATED_SIGNOUT_REQUIRED",

        message:
          "Your password was updated, but sign-out could not be completed. Sign out before signing in with your new password.",
      });
    }

    clearPasswordRecovery();

    return {
      success: true,

      message:
        "Your password has been reset successfully. Sign in with your new password.",
    };
  } catch (error) {
    return actionFailure(
      normalizeAuthError(error)
    );
  } finally {
    authOperationInProgress = false;
  }
}

// Change password for signed-in customer

export async function changePassword(
  request: ChangePasswordRequest
): Promise<AuthActionResult> {
  if (isPasswordRecoveryActive()) {
    return actionFailure(
      recoveryRequiredError()
    );
  }

  if (!request.currentPassword) {
    return actionFailure({
      code: "CURRENT_PASSWORD_REQUIRED",
      message: "Enter your current password.",
      field: "currentPassword",
    });
  }

  if (
    request.currentPassword ===
    request.newPassword
  ) {
    return actionFailure({
      code: "PASSWORD_UNCHANGED",

      message:
        "Choose a password different from your current password.",
    });
  }

  const validation = validatePassword(
    request.newPassword
  );

  if (!validation.valid) {
    return actionFailure(
      validation.errors[0] ?? {
        code: "INVALID_PASSWORD",
        message: "Choose a valid password.",
      }
    );
  }

  if (!isSupabaseConfigured()) {
    return actionFailure(
      configurationError()
    );
  }

  if (authOperationInProgress) {
    return actionFailure({
      code: "AUTH_BUSY",
      message:
        "Another authentication operation is running.",
    });
  }

  authOperationInProgress = true;

  try {
    const user = await getCurrentUser();

    if (!user?.email) {
      return actionFailure({
        code: "SESSION_REQUIRED",
        message:
          "Sign in before changing your password.",
      });
    }

    const client = getSupabaseClient();

    const {
      data,
      error: verificationError,
    } = await client.auth.signInWithPassword({
      email: user.email,

      password: request.currentPassword,
    });

    if (
      verificationError ||
      !data.session ||
      data.user?.id !== user.id
    ) {
      return actionFailure({
        code: "PASSWORD_VERIFICATION_FAILED",

        message:
          "Your current password could not be verified.",
      });
    }

    if (isPasswordRecoveryActive()) {
      return actionFailure(
        recoveryRequiredError()
      );
    }

    const {
      data: updatedData,
      error,
    } = await client.auth.updateUser({
      password: request.newPassword,
    });

    if (error) {
      throw error;
    }

    if (
      !updatedData.user ||
      updatedData.user.id !== user.id
    ) {
      return actionFailure({
        code: "PASSWORD_UPDATE_UNVERIFIED",

        message:
          "The password update could not be verified.",
      });
    }

    return {
      success: true,
      message: "Your password has been updated.",
    };
  } catch (error) {
    return actionFailure(
      normalizeAuthError(error)
    );
  } finally {
    authOperationInProgress = false;
  }
}

// Resend email verification

export async function resendVerificationEmail(
  email: string,
  options: AuthServiceOptions = {}
): Promise<AuthActionResult> {
  if (!isValidEmail(email)) {
    return actionFailure({
      code: "INVALID_EMAIL",
      message: "Enter a valid email address.",
    });
  }

  if (!isSupabaseConfigured()) {
    return actionFailure(
      configurationError()
    );
  }

  if (isPasswordRecoveryActive()) {
    return actionFailure(
      recoveryRequiredError()
    );
  }

  try {
    const client = getSupabaseClient();

    const { error } =
      await client.auth.resend({
        type: "signup",

        email: normalizeEmail(email),

        options: {
          emailRedirectTo:
            options.redirectTo ??
            getWebAuthCallbackUrl("signup"),
        },
      });

    if (error) {
      throw error;
    }

    return {
      success: true,

      message:
        "If verification is pending, check your inbox for a new verification link.",
    };
  } catch (error) {
    return actionFailure(
      normalizeAuthError(error)
    );
  }
}

// Update customer profile metadata

export async function updateProfile(
  request: UpdateProfileRequest
): Promise<AuthResponse> {
  if (!isSupabaseConfigured()) {
    return authFailure(
      configurationError().message
    );
  }

  if (isPasswordRecoveryActive()) {
    return authFailure(
      recoveryRequiredError().message
    );
  }

  try {
    const user = await getCurrentUser();

    if (!user) {
      return authFailure(
        "Sign in before updating your profile."
      );
    }

    const metadata:
      Record<string, unknown> = {};

    if (request.fullName !== undefined) {
      const name = normalizeFullName(
        request.fullName
      );

      if (
        name.length <
          AUTH_CONFIG.minimumNameLength ||
        name.length >
          AUTH_CONFIG.maximumNameLength
      ) {
        return authFailure(
          "Enter a valid full name."
        );
      }

      metadata.full_name = name;
    }

    if (request.phone !== undefined) {
      if (
        request.phone &&
        !isValidPhone(request.phone)
      ) {
        return authFailure(
          "Enter a valid Indian mobile number."
        );
      }

      metadata.phone =
        request.phone
          ? normalizePhone(request.phone)
          : null;
    }

    if (request.avatarUrl !== undefined) {
      if (
        request.avatarUrl &&
        !/^https:\/\//i.test(
          request.avatarUrl
        )
      ) {
        return authFailure(
          "Avatar URL must use HTTPS."
        );
      }

      metadata.avatar_url =
        request.avatarUrl || null;
    }

    if (isPasswordRecoveryActive()) {
      return authFailure(
        recoveryRequiredError().message
      );
    }

    const client = getSupabaseClient();

    const { data, error } =
      await client.auth.updateUser({
        data: metadata,
      });

    if (error) {
      throw error;
    }

    if (
      !data.user ||
      data.user.id !== user.id
    ) {
      return authFailure(
        "Profile update could not be verified."
      );
    }

    const session = await getCurrentSession();

    if (isPasswordRecoveryActive()) {
      return authFailure(
        recoveryRequiredError().message
      );
    }

    const mappedUser = mapSupabaseUser(
      data.user
    );

    return {
      success: true,

      message:
        "Your profile has been updated.",

      user: mappedUser,

      session:
        session &&
        session.user.id === user.id
          ? {
              ...mapSupabaseSession(session),
              user: mappedUser,
            }
          : null,
    };
  } catch (error) {
    return authFailure(
      normalizeAuthError(error).message
    );
  }
}

// FastAPI token provider
//
// Recovery sessions must not be used
// by the normal customer API client.

export async function getAuthToken():
  Promise<string | null> {
  if (isPasswordRecoveryActive()) {
    return null;
  }

  const token = await getValidAccessToken();

  if (isPasswordRecoveryActive()) {
    return null;
  }

  return token;
}

// Require ordinary authentication

export async function requireAuthentication():
  Promise<string> {
  const token = await getAuthToken();

  if (!token) {
    throw new Error(
      "Authentication is required."
    );
  }

  return token;
}

// Subscribe to authentication changes

export function subscribeToCustomerAuth(
  listener: CustomerAuthListener
): () => void {
  return subscribeToAuthChanges(
    (event, session) => {
      // Password recovery is not ordinary login.

      if (
        event === "PASSWORD_RECOVERY" &&
        session
      ) {
        recoverySessionUserId =
          session.user.id;

        recoveryCallbackPending = true;

        persistRecoveryPending();

        stopAllRecoveryPolling();

        listener(
          createRecoverySnapshot()
        );

        return;
      }

      // Actual sign-out clears recovery state.

      if (event === "SIGNED_OUT") {
        clearPasswordRecovery();

        stopAllRecoveryPolling();

        listener(
          createSignedOutSnapshot()
        );

        return;
      }

      // A different user must not inherit
      // recovery authorization.

      if (
        recoverySessionUserId &&
        session &&
        recoverySessionUserId !==
          session.user.id
      ) {
        recoverySessionUserId = null;

        recoveryCallbackPending = true;

        persistRecoveryPending();
      }

      // Keep recovery sessions separate
      // during refresh and user updates.

      if (isPasswordRecoveryActive()) {
        stopAllRecoveryPolling();

        listener(
          createRecoverySnapshot()
        );

        return;
      }

      if (!session) {
        stopAllRecoveryPolling();

        listener(
          createSignedOutSnapshot()
        );

        return;
      }

      const mappedSession =
        mapSupabaseSession(session);

      listener({
        authenticated: true,

        user: mappedSession.user,

        session: mappedSession,

        recoveryRequired: false,
      });
    }
  );
}

// Public authentication service

export const authService = {
  normalizeEmail,

  normalizeFullName,

  normalizePhone,

  isValidEmail,

  isValidPhone,

  getPasswordStrength,

  validatePassword,

  validateLogin,

  validateRegistration,

  normalizeAuthError,

  register,

  login,

  logout,

  restoreSession,

  refreshSession,

  getAuthenticatedUser,

  isAuthenticated,

  forgotPassword,

  resetPassword,

  changePassword,

  resendVerificationEmail,

  updateProfile,

  getAuthToken,

  requireAuthentication,

  subscribeToCustomerAuth,

  beginPasswordRecovery,

  isPasswordRecoveryActive,

  hasVerifiedRecoverySession,

  cancelPasswordRecovery,
};

export default authService;