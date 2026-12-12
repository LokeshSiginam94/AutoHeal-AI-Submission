import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  createClient,
  type SupabaseClient,
  type Session,
  type User,
  type AuthChangeEvent,
} from "@supabase/supabase-js";

import {
  AppState,
  Platform,
  type AppStateStatus,
} from "react-native";

import { env } from "../config/env";

// Supabase configuration

export const SUPABASE_CONFIG = {
  url: env.supabase.url.trim(),
  anonKey: env.supabase.anonKey.trim(),
  storageKey: "autoheal-customer-auth",
  realtimeEventsPerSecond: 10,
  schema: "public",
} as const;

// Connection status

export type SupabaseConnectionStatus =
  | "not_configured"
  | "configured"
  | "connected"
  | "disconnected"
  | "error";

export interface SupabaseConnectionResult {
  success: boolean;
  status: SupabaseConnectionStatus;
  message: string;
  checkedAt: string;
}

export interface SupabaseSessionResult {
  success: boolean;
  session: Session | null;
  user: User | null;
  message: string;
}

export interface SupabaseAuthSnapshot {
  configured: boolean;
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  expiresAt: number | null;
  checkedAt: string;
}

export type SupabaseAuthListener = (
  event: AuthChangeEvent,
  session: Session | null
) => void;

// Database table registry

export const SUPABASE_TABLES = {
  PROFILES: "profiles",
  PRODUCTS: "products",
  PRODUCT_IMAGES: "product_images",
  PRODUCT_VARIANTS: "product_variants",
  CATEGORIES: "categories",
  CARTS: "carts",
  CART_ITEMS: "cart_items",
  WISHLIST_ITEMS: "wishlist_items",
  ADDRESSES: "addresses",
  COUPONS: "coupons",
  ORDERS: "orders",
  ORDER_ITEMS: "order_items",
  PAYMENTS: "payments",
  ORDER_TIMELINE: "order_timeline",
  RECOVERY_INCIDENTS: "recovery_incidents",
  RECOVERY_EVENTS: "recovery_events",
  RECOVERY_ACTIONS: "recovery_actions",
  RECOVERY_VERIFICATIONS: "recovery_verifications",
  RECOVERY_PASSPORTS: "recovery_passports",
  NOTIFICATIONS: "notifications",
} as const;

// Realtime channel registry

export const SUPABASE_CHANNELS = {
  ORDERS: "customer-orders",
  PAYMENTS: "customer-payments",
  RECOVERY: "customer-recovery",
  RECOVERY_EVENTS: "customer-recovery-events",
  PASSPORTS: "customer-recovery-passports",
  NOTIFICATIONS: "customer-notifications",
} as const;

// Authentication callback configuration

export const SUPABASE_AUTH_CONFIG = {
  flowType: "pkce",
  detectSessionInUrl: false,
  persistSession: true,
  autoRefreshToken: true,
  callbackPath: "/callback",
  resetPasswordPath: "/reset-password",
} as const;

// Validate Supabase URL

function isValidSupabaseUrl(
  value: string
): boolean {
  if (!value) {
    return false;
  }

  try {
    const url = new URL(value);

    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return false;
    }

    if (
      url.pathname !== "/" &&
      url.pathname !== ""
    ) {
      return false;
    }

    if (url.protocol === "https:") {
      return true;
    }

    if (
      env.app.environment === "development" &&
      url.protocol === "http:" &&
      (
        url.hostname === "localhost" ||
        url.hostname === "127.0.0.1" ||
        url.hostname === "10.0.2.2"
      )
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

// Validate public Supabase keys.
// Never allow secret or service-role keys.

function isValidPublicKey(
  value: string
): boolean {
  if (!value || /\s/.test(value)) {
    return false;
  }

  if (value.startsWith("sb_secret_")) {
    return false;
  }

  if (value.startsWith("sb_publishable_")) {
    return value.length > 20;
  }

  const parts = value.split(".");

  if (
    parts.length !== 3 ||
    parts.some((part) => !part)
  ) {
    return false;
  }

  try {
    const payloadPart = parts[1];

    if (!payloadPart) {
      return false;
    }

    const base64 = payloadPart
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const padded = base64.padEnd(
      Math.ceil(base64.length / 4) * 4,
      "="
    );

    const alphabet =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    let decoded = "";

    for (
      let index = 0;
      index < padded.length;
      index += 4
    ) {
      const first = alphabet.indexOf(
        padded.charAt(index)
      );

      const second = alphabet.indexOf(
        padded.charAt(index + 1)
      );

      const thirdCharacter =
        padded.charAt(index + 2);

      const fourthCharacter =
        padded.charAt(index + 3);

      const third =
        thirdCharacter === "="
          ? 0
          : alphabet.indexOf(thirdCharacter);

      const fourth =
        fourthCharacter === "="
          ? 0
          : alphabet.indexOf(fourthCharacter);

      if (
        first < 0 ||
        second < 0 ||
        third < 0 ||
        fourth < 0
      ) {
        return false;
      }

      const combined =
        (first << 18) |
        (second << 12) |
        (third << 6) |
        fourth;

      decoded += String.fromCharCode(
        (combined >> 16) & 255
      );

      if (thirdCharacter !== "=") {
        decoded += String.fromCharCode(
          (combined >> 8) & 255
        );
      }

      if (fourthCharacter !== "=") {
        decoded += String.fromCharCode(
          combined & 255
        );
      }
    }

    const payload = JSON.parse(decoded) as {
      role?: string;
    };

    return payload.role === "anon";
  } catch {
    return false;
  }
}

// Configuration validation

export function isSupabaseConfigured(): boolean {
  return (
    isValidSupabaseUrl(SUPABASE_CONFIG.url) &&
    isValidPublicKey(SUPABASE_CONFIG.anonKey)
  );
}

// Singleton Supabase client

let supabaseInstance: SupabaseClient | null = null;

function initializeSupabase():
  SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (supabaseInstance) {
    return supabaseInstance;
  }

  supabaseInstance = createClient(
    SUPABASE_CONFIG.url,
    SUPABASE_CONFIG.anonKey,
    {
      auth: {
        storage: AsyncStorage,

        storageKey:
          SUPABASE_CONFIG.storageKey,

        autoRefreshToken:
          SUPABASE_AUTH_CONFIG.autoRefreshToken,

        persistSession:
          SUPABASE_AUTH_CONFIG.persistSession,

        // IMPORTANT:
        // Authentication callback processing
        // is owned by the application.
        //
        // Do not automatically exchange
        // authentication codes on page load.
        //
        // This prevents duplicate PKCE
        // exchanges and recovery routing races.

        detectSessionInUrl:
          SUPABASE_AUTH_CONFIG.detectSessionInUrl,

        flowType:
          SUPABASE_AUTH_CONFIG.flowType,
      },

      db: {
        schema: SUPABASE_CONFIG.schema,
      },

      realtime: {
        params: {
          eventsPerSecond:
            SUPABASE_CONFIG.realtimeEventsPerSecond,
        },
      },

      global: {
        headers: {
          "X-Client-Name": "autoheal-customer",
          "X-Client-Version": env.app.version,
        },
      },
    }
  );

  return supabaseInstance;
}

// Optional client

export const supabase = initializeSupabase();

// Required client

export function getSupabaseClient():
  SupabaseClient {
  const client = initializeSupabase();

  if (!client) {
    throw new Error(
      "Supabase is not configured. Add your project URL and public key to the environment configuration."
    );
  }

  return client;
}

// Optional client accessor

export function getOptionalSupabaseClient():
  SupabaseClient | null {
  return initializeSupabase();
}

// Web authentication callback URL.
//
// Native deep-link configuration will
// be handled separately by the auth layer.
//
// The URL is for navigation only.
// It does not authorize password recovery.

export function getWebAuthCallbackUrl(
  type: "signup" | "recovery" = "signup"
): string | undefined {
  if (
    Platform.OS !== "web" ||
    typeof window === "undefined"
  ) {
    return undefined;
  }

  const callbackUrl = new URL(
    SUPABASE_AUTH_CONFIG.callbackPath,
    window.location.origin
  );

  callbackUrl.searchParams.set(
    "type",
    type
  );

  return callbackUrl.toString();
}

// Configuration status

export function getSupabaseConfigurationStatus():
  SupabaseConnectionResult {
  const configured = isSupabaseConfigured();

  return {
    success: configured,

    status: configured
      ? "configured"
      : "not_configured",

    message: configured
      ? "Supabase configuration is available."
      : "Supabase credentials have not been configured.",

    checkedAt: new Date().toISOString(),
  };
}

// Verify authenticated server connectivity

export async function checkSupabaseConnection():
  Promise<SupabaseConnectionResult> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return {
      success: false,
      status: "not_configured",
      message: "Supabase is not configured.",
      checkedAt: new Date().toISOString(),
    };
  }

  try {
    const {
      data: sessionData,
      error: sessionError,
    } = await client.auth.getSession();

    if (sessionError) {
      throw sessionError;
    }

    if (!sessionData.session) {
      return {
        success: false,
        status: "configured",
        message:
          "Supabase is configured, but an authenticated connection has not been verified.",
        checkedAt: new Date().toISOString(),
      };
    }

    const { data, error } =
      await client.auth.getUser();

    if (error) {
      throw error;
    }

    if (!data.user) {
      return {
        success: false,
        status: "disconnected",
        message:
          "An authenticated user could not be verified.",
        checkedAt: new Date().toISOString(),
      };
    }

    return {
      success: true,
      status: "connected",
      message:
        "Supabase authentication server connection verified.",
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return {
      success: false,
      status: "error",
      message:
        "Supabase connectivity could not be verified.",
      checkedAt: new Date().toISOString(),
    };
  }
}

// Retrieve current session

export async function getCurrentSession():
  Promise<Session | null> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return null;
  }

  const { data, error } =
    await client.auth.getSession();

  if (error) {
    throw error;
  }

  return data.session;
}

// Retrieve server-verified user

export async function getCurrentUser():
  Promise<User | null> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return null;
  }

  const session = await getCurrentSession();

  if (!session) {
    return null;
  }

  const { data, error } =
    await client.auth.getUser();

  if (error) {
    throw error;
  }

  return data.user;
}

// Retrieve access token

export async function getAccessToken():
  Promise<string | null> {
  const session = await getCurrentSession();

  return session?.access_token ?? null;
}

// Session expiration

export function isSessionExpired(
  session: Session,
  safetyBufferSeconds = 30
): boolean {
  if (!session.expires_at) {
    return true;
  }

  const buffer = Number.isFinite(
    safetyBufferSeconds
  )
    ? Math.max(0, safetyBufferSeconds)
    : 30;

  const currentTime = Math.floor(
    Date.now() / 1000
  );

  return (
    session.expires_at <= currentTime + buffer
  );
}

// Prevent simultaneous session refreshes

let refreshSessionPromise:
  Promise<SupabaseSessionResult> | null = null;

export async function refreshAuthSession():
  Promise<SupabaseSessionResult> {
  if (refreshSessionPromise) {
    return refreshSessionPromise;
  }

  refreshSessionPromise = (async () => {
    const client = getOptionalSupabaseClient();

    if (!client) {
      return {
        success: false,
        session: null,
        user: null,
        message: "Supabase is not configured.",
      };
    }

    try {
      const { data, error } =
        await client.auth.refreshSession();

      if (error) {
        throw error;
      }

      return {
        success: data.session !== null,
        session: data.session,
        user: data.user,

        message: data.session
          ? "Authentication session refreshed."
          : "No active authentication session.",
      };
    } catch {
      return {
        success: false,
        session: null,
        user: null,
        message:
          "Authentication session could not be refreshed.",
      };
    }
  })();

  try {
    return await refreshSessionPromise;
  } finally {
    refreshSessionPromise = null;
  }
}

// Obtain usable access token

export async function getValidAccessToken():
  Promise<string | null> {
  const session = await getCurrentSession();

  if (!session) {
    return null;
  }

  if (!isSessionExpired(session)) {
    return session.access_token;
  }

  const refreshed = await refreshAuthSession();

  return refreshed.success
    ? refreshed.session?.access_token ?? null
    : null;
}

// Authentication snapshot

export async function getAuthSnapshot():
  Promise<SupabaseAuthSnapshot> {
  const session = await getCurrentSession();

  return {
    configured: isSupabaseConfigured(),

    authenticated:
      session !== null &&
      !isSessionExpired(session, 0),

    userId: session?.user.id ?? null,

    email: session?.user.email ?? null,

    expiresAt: session?.expires_at ?? null,

    checkedAt: new Date().toISOString(),
  };
}

// Subscribe to authentication events.
//
// Callbacks remain synchronous to avoid
// Supabase authentication lock conflicts.

export function subscribeToAuthChanges(
  listener: SupabaseAuthListener
): () => void {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return () => {};
  }

  const {
    data: { subscription },
  } = client.auth.onAuthStateChange(
    (event, session) => {
      try {
        listener(event, session);
      } catch {
        // Listener failures must not
        // interrupt authentication.
      }
    }
  );

  return () => {
    subscription.unsubscribe();
  };
}

// Native application authentication lifecycle

let removeLifecycleListener:
  (() => void) | null = null;

export function initializeAuthLifecycle():
  () => void {
  const client = getOptionalSupabaseClient();

  if (!client || Platform.OS === "web") {
    return () => {};
  }

  if (removeLifecycleListener) {
    return removeLifecycleListener;
  }

  function handleAppState(
    state: AppStateStatus
  ): void {
    if (!client) {
      return;
    }

    if (state === "active") {
      void client.auth
        .startAutoRefresh()
        .catch(() => {});
    } else {
      void client.auth
        .stopAutoRefresh()
        .catch(() => {});
    }
  }

  handleAppState(AppState.currentState);

  const subscription = AppState.addEventListener(
    "change",
    handleAppState
  );

  removeLifecycleListener = () => {
    subscription.remove();

    void client.auth
      .stopAutoRefresh()
      .catch(() => {});

    removeLifecycleListener = null;
  };

  return removeLifecycleListener;
}

// Realtime feature configuration

export function isRealtimeEnabled(): boolean {
  return (
    env.features.realtime &&
    isSupabaseConfigured()
  );
}

// Prepare authenticated Realtime connection

export async function prepareRealtimeAuthentication():
  Promise<boolean> {
  if (!isRealtimeEnabled()) {
    return false;
  }

  const client = getOptionalSupabaseClient();

  if (!client) {
    return false;
  }

  const token = await getValidAccessToken();

  if (!token) {
    return false;
  }

  await client.realtime.setAuth(token);

  return true;
}

// Customer-specific Realtime channel

export function createCustomerChannelName(
  channel: string,
  userId: string
): string {
  if (
    !/^[A-Za-z0-9_-]+$/.test(channel) ||
    !/^[A-Za-z0-9_-]+$/.test(userId)
  ) {
    throw new Error(
      "Invalid Realtime channel identity."
    );
  }

  return `${channel}:${userId}`;
}

// Disconnect Realtime subscriptions

export async function disconnectRealtime():
  Promise<void> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return;
  }

  await client.removeAllChannels();
}

// Sign out of current session

export async function signOutSupabase():
  Promise<{
    success: boolean;
    message: string;
  }> {
  const client = getOptionalSupabaseClient();

  if (!client) {
    return {
      success: true,
      message:
        "No Supabase session is configured.",
    };
  }

  try {
    const { error } = await client.auth.signOut({
      scope: "local",
    });

    if (error) {
      throw error;
    }

    await disconnectRealtime();

    return {
      success: true,
      message: "Successfully signed out.",
    };
  } catch {
    return {
      success: false,
      message:
        "Sign-out could not be fully completed.",
    };
  }
}

// Public Supabase service

export const supabaseService = {
  isSupabaseConfigured,
  getSupabaseClient,
  getOptionalSupabaseClient,
  getSupabaseConfigurationStatus,
  getWebAuthCallbackUrl,
  checkSupabaseConnection,
  getCurrentSession,
  getCurrentUser,
  getAccessToken,
  getValidAccessToken,
  isSessionExpired,
  refreshAuthSession,
  getAuthSnapshot,
  subscribeToAuthChanges,
  initializeAuthLifecycle,
  isRealtimeEnabled,
  prepareRealtimeAuthentication,
  createCustomerChannelName,
  disconnectRealtime,
  signOutSupabase,
};

export default supabase;