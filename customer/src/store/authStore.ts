import { create } from "zustand";

import {
  authService,
  normalizeAuthError,
  type AuthActionResult,
  type AuthServiceOptions,
  type CustomerAuthSnapshot,
} from "../services/auth/authService";

import {
  initializeAuthLifecycle,
} from "../lib/supabase";

import type {
  User,
  AuthState,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  ChangePasswordRequest,
} from "../types/user";

// Authentication store types

export interface AuthStoreState
  extends AuthState {
  lastUpdatedAt: string | null;

  requiresEmailVerification: boolean;

  recoveryRequired: boolean;

  recoverySessionVerified: boolean;

  initialize: () => Promise<void>;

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

  getCurrentUser: () => User | null;

  isEmailVerified: () => boolean;

  clearError: () => void;

  dispose: () => void;
}

// Initial authentication state

const INITIAL_AUTH_STATE: AuthState = {
  user: null,

  session: null,

  isAuthenticated: false,

  isLoading: false,

  isInitialized: false,

  error: null,
};

const INITIAL_RECOVERY_STATE = {
  recoveryRequired: false,

  recoverySessionVerified: false,
};

// Authentication lifecycle references

let unsubscribeAuth:
  (() => void) | null = null;

let cleanupLifecycle:
  (() => void) | null = null;

let initializationPromise:
  Promise<void> | null = null;

let lifecycleVersion = 0;

let authEventVersion = 0;

let operationInProgress = false;

// Response helpers

function createAuthFailure(
  message: string
): AuthResponse {
  return {
    success: false,

    message,

    user: null,

    session: null,
  };
}

function createActionFailure(
  message: string,

  code = "AUTH_ERROR"
): AuthActionResult {
  return {
    success: false,

    message,

    error: {
      code,

      message,
    },
  };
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

// Centralized authentication store.
//
// Supabase owns persistent sessions.
//
// Password recovery sessions are kept
// separate from ordinary customer sessions.
//
// This store does not persist passwords
// or duplicate authentication tokens.

export const useAuthStore =
  create<AuthStoreState>()(
    (set, get) => {
      // Synchronize authentication state

      function applySnapshot(
        snapshot: CustomerAuthSnapshot
      ): void {
        const recoveryRequired =
          snapshot.recoveryRequired === true ||
          authService.isPasswordRecoveryActive();

        const recoverySessionVerified =
          recoveryRequired &&
          authService.hasVerifiedRecoverySession();

        const authenticated =
          !recoveryRequired &&

          snapshot.authenticated &&

          snapshot.user !== null &&

          snapshot.session !== null &&

          snapshot.user.id ===
            snapshot.session.user.id;

        set({
          user:
            authenticated
              ? snapshot.user
              : null,

          session:
            authenticated
              ? snapshot.session
              : null,

          isAuthenticated:
            authenticated,

          recoveryRequired,

          recoverySessionVerified,

          requiresEmailVerification:
            authenticated &&
            !snapshot.user?.emailVerified,

          lastUpdatedAt:
            new Date().toISOString(),
        });
      }

      // Synchronize recovery state without
      // exposing a recovery access token.

      function synchronizeRecoveryState():
        void {
        const recoveryRequired =
          authService.isPasswordRecoveryActive();

        if (recoveryRequired) {
          applySnapshot(
            createRecoverySnapshot()
          );

          return;
        }

        if (get().recoveryRequired) {
          applySnapshot(
            createSignedOutSnapshot()
          );

          return;
        }

        set({
          recoveryRequired: false,

          recoverySessionVerified: false,
        });
      }

      // Apply authentication responses

      function applyAuthResponse(
        response: AuthResponse
      ): void {
        if (
          authService.isPasswordRecoveryActive()
        ) {
          applySnapshot(
            createRecoverySnapshot()
          );

          if (!response.success) {
            set({
              error: {
                code: "AUTH_REQUEST_FAILED",

                message:
                  response.message,
              },
            });
          }

          return;
        }

        if (!response.success) {
          set({
            error: {
              code: "AUTH_REQUEST_FAILED",

              message:
                response.message,
            },
          });

          return;
        }

        if (
          response.user &&
          response.session &&
          response.user.id ===
            response.session.user.id
        ) {
          applySnapshot({
            authenticated: true,

            user:
              response.user,

            session:
              response.session,

            recoveryRequired: false,
          });
        }

        set({
          error: null,

          recoveryRequired: false,

          recoverySessionVerified: false,

          requiresEmailVerification:
            response.requiresEmailVerification ??
            (
              response.user !== null &&
              !response.user.emailVerified
            ),

          lastUpdatedAt:
            new Date().toISOString(),
        });
      }

      // Apply account action results

      function applyActionResult(
        result: AuthActionResult
      ): void {
        synchronizeRecoveryState();

        set({
          error:
            result.success
              ? null
              : result.error ?? {
                  code: "AUTH_ACTION_FAILED",

                  message:
                    result.message,
                },

          lastUpdatedAt:
            new Date().toISOString(),
        });
      }

      // Shared authentication operation guard

      async function runAuthOperation(
        operation: () => Promise<AuthResponse>
      ): Promise<AuthResponse> {
        if (
          operationInProgress ||
          initializationPromise
        ) {
          return createAuthFailure(
            "Another authentication operation is running."
          );
        }

        operationInProgress = true;

        const version =
          lifecycleVersion;

        const eventVersion =
          authEventVersion;

        set({
          isLoading: true,

          error: null,
        });

        try {
          const response =
            await operation();

          if (
            version !== lifecycleVersion
          ) {
            return createAuthFailure(
              "Authentication state has changed."
            );
          }

          // Recovery state takes priority over
          // ordinary authentication responses.

          if (
            authService.isPasswordRecoveryActive()
          ) {
            applySnapshot(
              createRecoverySnapshot()
            );

            if (!response.success) {
              set({
                error: {
                  code: "AUTH_REQUEST_FAILED",

                  message:
                    response.message,
                },
              });

              return response;
            }

            return createAuthFailure(
              "Complete password recovery before continuing."
            );
          }

          // Do not overwrite a newer
          // authentication event.

          if (
            eventVersion === authEventVersion
          ) {
            applyAuthResponse(
              response
            );
          } else if (!response.success) {
            set({
              error: {
                code: "AUTH_REQUEST_FAILED",

                message:
                  response.message,
              },
            });
          }

          return response;
        } catch (error) {
          const normalized =
            normalizeAuthError(error);

          if (
            version === lifecycleVersion
          ) {
            synchronizeRecoveryState();

            set({
              error: normalized,
            });
          }

          return createAuthFailure(
            normalized.message
          );
        } finally {
          operationInProgress = false;

          if (
            version === lifecycleVersion
          ) {
            set({
              isLoading: false,
            });
          }
        }
      }

      // Shared account action guard

      async function runAccountAction(
        operation:
          () => Promise<AuthActionResult>
      ): Promise<AuthActionResult> {
        if (
          operationInProgress ||
          initializationPromise
        ) {
          return createActionFailure(
            "Another authentication operation is running.",

            "AUTH_BUSY"
          );
        }

        operationInProgress = true;

        const version =
          lifecycleVersion;

        set({
          isLoading: true,

          error: null,
        });

        try {
          const result =
            await operation();

          if (
            version !== lifecycleVersion
          ) {
            return createActionFailure(
              "Authentication state has changed.",

              "AUTH_STATE_CHANGED"
            );
          }

          applyActionResult(
            result
          );

          return result;
        } catch (error) {
          const normalized =
            normalizeAuthError(error);

          if (
            version === lifecycleVersion
          ) {
            synchronizeRecoveryState();

            set({
              error: normalized,
            });
          }

          return {
            success: false,

            message:
              normalized.message,

            error:
              normalized,
          };
        } finally {
          operationInProgress = false;

          if (
            version === lifecycleVersion
          ) {
            set({
              isLoading: false,
            });
          }
        }
      }

      return {
        ...INITIAL_AUTH_STATE,

        ...INITIAL_RECOVERY_STATE,

        lastUpdatedAt: null,

        requiresEmailVerification: false,

        // Initialize authentication when
        // the application starts.

        initialize: async () => {
          if (
            initializationPromise
          ) {
            return initializationPromise;
          }

          if (
            get().isInitialized ||
            operationInProgress
          ) {
            return;
          }

          const version =
            ++lifecycleVersion;

          set({
            isLoading: true,

            error: null,
          });

          // Restore recovery restrictions
          // before restoring a normal session.

          synchronizeRecoveryState();

          initializationPromise =
            Promise.resolve().then(
              async () => {
                try {
                  if (
                    version !== lifecycleVersion
                  ) {
                    return;
                  }

                  unsubscribeAuth?.();

                  cleanupLifecycle?.();

                  cleanupLifecycle =
                    initializeAuthLifecycle();

                  // Subscribe before restoring
                  // the existing session.

                  unsubscribeAuth =
                    authService
                      .subscribeToCustomerAuth(
                        (snapshot) => {
                          if (
                            version !== lifecycleVersion
                          ) {
                            return;
                          }

                          authEventVersion += 1;

                          applySnapshot(
                            snapshot
                          );
                        }
                      );

                  const eventVersion =
                    authEventVersion;

                  const snapshot =
                    await authService
                      .restoreSession();

                  if (
                    version !== lifecycleVersion
                  ) {
                    return;
                  }

                  if (
                    eventVersion === authEventVersion
                  ) {
                    applySnapshot(
                      snapshot
                    );
                  }

                  synchronizeRecoveryState();

                  set({
                    isInitialized: true,

                    error: null,
                  });
                } catch (error) {
                  if (
                    version !== lifecycleVersion
                  ) {
                    return;
                  }

                  const recoveryRequired =
                    authService
                      .isPasswordRecoveryActive();

                  set({
                    user: null,

                    session: null,

                    isAuthenticated: false,

                    isInitialized: true,

                    requiresEmailVerification:
                      false,

                    recoveryRequired,

                    recoverySessionVerified:
                      recoveryRequired &&
                      authService
                        .hasVerifiedRecoverySession(),

                    error:
                      normalizeAuthError(
                        error
                      ),
                  });
                } finally {
                  if (
                    version === lifecycleVersion
                  ) {
                    set({
                      isLoading: false,
                    });
                  }

                  initializationPromise = null;
                }
              }
            );

          return initializationPromise;
        },

        // Customer login

        login: async (request) => {
          if (
            get().isAuthenticated
          ) {
            return createAuthFailure(
              "You are already signed in."
            );
          }

          return runAuthOperation(
            () =>
              authService.login(
                request
              )
          );
        },

        // Customer registration

        register: async (
          request,

          options = {}
        ) => {
          if (
            get().isAuthenticated
          ) {
            return createAuthFailure(
              "Sign out before creating another account."
            );
          }

          if (
            authService.isPasswordRecoveryActive()
          ) {
            return createAuthFailure(
              "Complete or cancel password recovery first."
            );
          }

          return runAuthOperation(
            () =>
              authService.register(
                request,

                options
              )
          );
        },

        // Customer logout

        logout: async () => {
          return runAccountAction(
            async () => {
              const result =
                await authService.logout();

              if (result.success) {
                applySnapshot(
                  createSignedOutSnapshot()
                );

                set({
                  requiresEmailVerification:
                    false,
                });
              }

              return result;
            }
          );
        },

        // Refresh ordinary customer session

        refreshSession: async () => {
          if (
            authService.isPasswordRecoveryActive()
          ) {
            return createAuthFailure(
              "Complete password recovery before refreshing your account session."
            );
          }

          return runAuthOperation(
            () =>
              authService.refreshSession()
          );
        },

        // Update customer profile

        updateProfile: async (
          request
        ) => {
          if (
            !get().isAuthenticated ||
            get().recoveryRequired ||
            authService.isPasswordRecoveryActive()
          ) {
            return createAuthFailure(
              "Sign in before updating your profile."
            );
          }

          return runAuthOperation(
            () =>
              authService.updateProfile(
                request
              )
          );
        },

        // Send password recovery email

        forgotPassword: async (
          request,

          options = {}
        ) => {
          return runAccountAction(
            () =>
              authService.forgotPassword(
                request,

                options
              )
          );
        },

        // Enter password recovery mode.
        //
        // This does not authorize a reset.
        // Supabase must verify the recovery
        // authentication session separately.

        beginPasswordRecovery: () => {
          authService.beginPasswordRecovery();

          authEventVersion += 1;

          applySnapshot(
            createRecoverySnapshot()
          );

          set({
            error: null,
          });
        },

        // Synchronize the recovery session
        // after authentication callback events.

        synchronizeRecoveryState: () => {
          synchronizeRecoveryState();
        },

        // Cancel recovery and sign out

        cancelPasswordRecovery: async () => {
          return runAccountAction(
            async () => {
              const result =
                await authService
                  .cancelPasswordRecovery();

              if (result.success) {
                applySnapshot(
                  createSignedOutSnapshot()
                );
              }

              return result;
            }
          );
        },

        // Reset password using a verified
        // password recovery session.

        resetPassword: async (
          request
        ) => {
          if (
            !authService.isPasswordRecoveryActive() ||
            !authService.hasVerifiedRecoverySession()
          ) {
            return createActionFailure(
              "Open a valid password recovery link first.",

              "RECOVERY_SESSION_REQUIRED"
            );
          }

          return runAccountAction(
            async () => {
              const result =
                await authService.resetPassword(
                  request
                );

              if (result.success) {
                applySnapshot(
                  createSignedOutSnapshot()
                );
              } else {
                synchronizeRecoveryState();
              }

              return result;
            }
          );
        },

        // Change password for an ordinary
        // authenticated customer.

        changePassword: async (
          request
        ) => {
          if (
            !get().isAuthenticated ||
            get().recoveryRequired ||
            authService.isPasswordRecoveryActive()
          ) {
            return createActionFailure(
              "Sign in before changing your password.",

              "SESSION_REQUIRED"
            );
          }

          return runAccountAction(
            () =>
              authService.changePassword(
                request
              )
          );
        },

        // Resend verification email

        resendVerificationEmail: async (
          email,

          options = {}
        ) => {
          if (
            authService.isPasswordRecoveryActive()
          ) {
            return createActionFailure(
              "Complete or cancel password recovery first.",

              "RECOVERY_IN_PROGRESS"
            );
          }

          return runAccountAction(
            () =>
              authService
                .resendVerificationEmail(
                  email,

                  options
                )
          );
        },

        // Obtain ordinary customer API token.
        //
        // Never expose a recovery token
        // through this store interface.

        getAccessToken: async () => {
          if (
            get().recoveryRequired ||
            authService.isPasswordRecoveryActive()
          ) {
            return null;
          }

          const token =
            await authService.getAuthToken();

          if (
            get().recoveryRequired ||
            authService.isPasswordRecoveryActive()
          ) {
            return null;
          }

          return token;
        },

        // Retrieve current customer

        getCurrentUser: () => {
          if (
            get().recoveryRequired ||
            authService.isPasswordRecoveryActive()
          ) {
            return null;
          }

          return get().user;
        },

        // Email verification status

        isEmailVerified: () => {
          return (
            !get().recoveryRequired &&

            !authService.isPasswordRecoveryActive() &&

            get().user?.emailVerified === true
          );
        },

        // Clear authentication errors

        clearError: () => {
          set({
            error: null,
          });
        },

        // Remove authentication listeners
        // when the application root unmounts.
        //
        // This does not revoke the persisted
        // Supabase session.

        dispose: () => {
          lifecycleVersion += 1;

          unsubscribeAuth?.();

          cleanupLifecycle?.();

          unsubscribeAuth = null;

          cleanupLifecycle = null;

          const recoveryRequired =
            authService.isPasswordRecoveryActive();

          set({
            ...INITIAL_AUTH_STATE,

            ...INITIAL_RECOVERY_STATE,

            lastUpdatedAt: null,

            requiresEmailVerification:
              false,

            recoveryRequired,

            recoverySessionVerified:
              recoveryRequired &&
              authService.hasVerifiedRecoverySession(),
          });
        },
      };
    }
  );

// Authentication selectors

export const selectCurrentUser = (
  state: AuthStoreState
): User | null => {
  return state.recoveryRequired
    ? null
    : state.user;
};

export const selectIsAuthenticated = (
  state: AuthStoreState
): boolean => {
  return (
    state.isAuthenticated &&
    !state.recoveryRequired
  );
};

export const selectAuthLoading = (
  state: AuthStoreState
): boolean => {
  return state.isLoading;
};

export const selectAuthInitialized = (
  state: AuthStoreState
): boolean => {
  return state.isInitialized;
};

export const selectEmailVerified = (
  state: AuthStoreState
): boolean => {
  return (
    !state.recoveryRequired &&
    state.user?.emailVerified === true
  );
};

// Password recovery selectors

export const selectRecoveryRequired = (
  state: AuthStoreState
): boolean => {
  return state.recoveryRequired;
};

export const selectRecoverySessionVerified = (
  state: AuthStoreState
): boolean => {
  return (
    state.recoveryRequired &&
    state.recoverySessionVerified
  );
};

export const selectCanResetPassword = (
  state: AuthStoreState
): boolean => {
  return (
    state.isInitialized &&

    !state.isLoading &&

    state.recoveryRequired &&

    state.recoverySessionVerified
  );
};

// Customer selectors

export const selectCustomerName = (
  state: AuthStoreState
): string => {
  return (
    state.user?.fullName ??
    "Guest"
  );
};

export const selectCustomerFirstName = (
  state: AuthStoreState
): string => {
  return (
    state.user?.fullName
      .trim()
      .split(/\s+/)[0] ??
    "Guest"
  );
};

export const selectCustomerInitials = (
  state: AuthStoreState
): string => {
  const name =
    state.user?.fullName
      .trim();

  if (!name) {
    return "G";
  }

  return name
    .split(/\s+/)
    .slice(0, 2)
    .map(
      (part) =>
        part.charAt(0)
          .toUpperCase()
    )
    .join("");
};

export const selectCustomerId = (
  state: AuthStoreState
): string | null => {
  return (
    state.user?.id ??
    null
  );
};

export const selectAuthError = (
  state: AuthStoreState
): string | null => {
  return (
    state.error?.message ??
    null
  );
};

// Authentication readiness

export const selectAuthReady = (
  state: AuthStoreState
): boolean => {
  return (
    state.isInitialized &&
    !state.isLoading
  );
};

// Local protected screen eligibility.
//
// Backend authorization and database
// RLS remain the actual security boundary.

export const selectCanAccessProtectedScreens = (
  state: AuthStoreState
): boolean => {
  return (
    state.isInitialized &&

    !state.isLoading &&

    !state.recoveryRequired &&

    state.isAuthenticated &&

    state.user !== null &&

    state.session !== null
  );
};

export default useAuthStore;