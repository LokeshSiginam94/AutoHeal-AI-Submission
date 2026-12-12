
"use client";

import {
  createClient,
  type SupabaseClient,
  type Session,
} from "@supabase/supabase-js";

import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
} from "axios";

import { z } from "zod";

// ============================================================
// AUTOHEAL AI 3.0
// ADMIN AUTHENTICATION AND SECURE API CLIENT
// ============================================================

const configSchema = z.object({
  supabaseUrl: z.string().url(),
  supabaseKey: z.string().min(20),
  apiUrl: z.string().url(),
  timeout: z.coerce.number().int().positive(),
});

let supabaseClient: SupabaseClient | null = null;
let apiClient: AxiosInstance | null = null;

function getConfig() {
  const config = configSchema.parse({
    supabaseUrl:
      process.env.NEXT_PUBLIC_SUPABASE_URL,

    supabaseKey:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,

    apiUrl:
      process.env.NEXT_PUBLIC_API_URL,

    timeout:
      process.env.NEXT_PUBLIC_API_TIMEOUT ||
      "30000",
  });

  if (
    config.supabaseKey.startsWith("sb_secret_")
  ) {
    throw new Error(
      "Private Supabase keys are prohibited."
    );
  }

  return config;
}

// ============================================================
// SUPABASE AUTHENTICATION
// ============================================================

export function getAdminSupabase(): SupabaseClient {
  if (typeof window === "undefined") {
    throw new Error(
      "Admin authentication requires a browser."
    );
  }

  if (supabaseClient) {
    return supabaseClient;
  }

  const config = getConfig();

  supabaseClient = createClient(
    config.supabaseUrl,
    config.supabaseKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: "autoheal-admin-session-v1",
      },
    }
  );

  return supabaseClient;
}

// ============================================================
// API ERROR MODEL
// ============================================================

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;

  constructor(
    message: string,
    status = 0,
    code = "UNKNOWN_ERROR",
    requestId: string | null = null
  ) {
    super(message);

    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

function normalizeError(
  error: unknown
): AdminApiError {
  if (error instanceof AdminApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const status =
      error.response?.status ?? 0;

    const body = error.response?.data;

    if (status === 401) {
      return new AdminApiError(
        "Your session has expired. Sign in again.",
        401,
        "UNAUTHORIZED"
      );
    }

    if (status === 403) {
      return new AdminApiError(
        "Administrator access is required.",
        403,
        "FORBIDDEN"
      );
    }

    if (!error.response) {
      return new AdminApiError(
        "Unable to connect to the backend.",
        0,
        "NETWORK_ERROR"
      );
    }

    return new AdminApiError(
      typeof body?.message === "string"
        ? body.message
        : "The API request failed.",

      status,

      typeof body?.code === "string"
        ? body.code
        : "API_ERROR",

      typeof body?.requestId === "string"
        ? body.requestId
        : null
    );
  }

  return new AdminApiError(
    "An unexpected error occurred."
  );
}

// ============================================================
// AUTHENTICATED HTTP CLIENT
// ============================================================

function getApiClient(): AxiosInstance {
  if (apiClient) {
    return apiClient;
  }

  const config = getConfig();

  apiClient = axios.create({
    baseURL: config.apiUrl.replace(/\/+$/, ""),
    timeout: config.timeout,
    withCredentials: false,
    allowAbsoluteUrls: false,

    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Client-Name": "autoheal-admin",
      "X-Client-Platform": "web",
      "X-Client-Version": "1.0.0",
    },
  });

  apiClient.interceptors.request.use(
    async (request) => {
      const supabase = getAdminSupabase();

      const {
        data,
        error,
      } = await supabase.auth.getSession();

      if (
        error ||
        !data.session?.access_token
      ) {
        throw new AdminApiError(
          "Authentication is required.",
          401,
          "UNAUTHORIZED"
        );
      }

      request.headers.set(
        "Authorization",
        `Bearer ${data.session.access_token}`
      );

      request.headers.set(
        "X-Correlation-ID",
        `admin-${crypto.randomUUID()}`
      );

      return request;
    }
  );

  return apiClient;
}

// ============================================================
// API RESPONSE VALIDATION
// ============================================================

const successEnvelopeSchema = z.object({
  success: z.literal(true),
  message: z.string().optional(),
  data: z.unknown(),
});

function validateAdminPath(
  endpoint: string
): void {
  if (
    !endpoint.startsWith("/admin/") ||
    endpoint.includes("\\") ||
    endpoint.includes("..") ||
    endpoint.includes("%") ||
    endpoint.includes("?") ||
    endpoint.includes("#")
  ) {
    throw new AdminApiError(
      "Invalid administrator API endpoint.",
      0,
      "INVALID_ENDPOINT"
    );
  }
}

async function request<T>(
  method: "GET" | "POST",
  endpoint: string,
  config?: AxiosRequestConfig
): Promise<T> {
  validateAdminPath(endpoint);

  try {
    const response =
      await getApiClient().request({
        method,
        url: endpoint,

        params: config?.params,
        data: config?.data,
        signal: config?.signal,
      });

    const parsed =
      successEnvelopeSchema.safeParse(
        response.data
      );

    if (!parsed.success) {
      throw new AdminApiError(
        "Invalid backend response.",
        response.status,
        "INVALID_RESPONSE"
      );
    }

    return parsed.data.data as T;
  } catch (error) {
    throw normalizeError(error);
  }
}

export function adminGet<T>(
  endpoint: string,
  config?: AxiosRequestConfig
): Promise<T> {
  return request<T>(
    "GET",
    endpoint,
    config
  );
}

export function adminPost<T>(
  endpoint: string,
  body: unknown,
  config?: AxiosRequestConfig
): Promise<T> {
  return request<T>(
    "POST",
    endpoint,
    {
      ...config,
      data: body,
    }
  );
}

// ============================================================
// ADMIN API ENDPOINTS
// ============================================================

function validateUuid(value: string): string {
  return z.string().uuid().parse(value);
}

export const ADMIN_ENDPOINTS = {
  PASSPORTS: {
    LIST: "/admin/recovery/passports",

    DETAIL: (id: string) =>
      `/admin/recovery/passports/${validateUuid(id)}`,

    BY_INCIDENT: (id: string) =>
      `/admin/recovery/incidents/${validateUuid(id)}/passport`,
  },

  CHAOS: {
    STATUS: "/admin/chaos/status",

    SCENARIOS: "/admin/chaos/scenarios",

    ARM: "/admin/chaos/arm",

    CANCEL: (id: string) =>
      `/admin/chaos/injections/${validateUuid(id)}/cancel`,

    EXPIRE: "/admin/chaos/expire",
  },
} as const;

// ============================================================
// SERVER-SIDE ADMIN AUTHORIZATION PROBE
// ============================================================

export async function verifyAdminAccess(): Promise<void> {
  await adminGet<unknown>(
    ADMIN_ENDPOINTS.PASSPORTS.LIST,
    {
      params: {
        page: 1,
        limit: 1,
      },
    }
  );
}

// ============================================================
// ADMIN LOGIN
// ============================================================

export interface AdminIdentity {
  id: string;
  email: string;
  role: "admin";
}

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

function buildIdentity(
  session: Session
): AdminIdentity {
  if (!session.user.email) {
    throw new AdminApiError(
      "Account email is unavailable."
    );
  }

  return {
    id: session.user.id,
    email: session.user.email,
    role: "admin",
  };
}

export async function signInAdmin(
  email: string,
  password: string
): Promise<AdminIdentity> {
  const parsed = loginSchema.safeParse({
    email,
    password,
  });

  if (!parsed.success) {
    throw new AdminApiError(
      "Enter a valid email and password.",
      400,
      "INVALID_CREDENTIALS"
    );
  }

  const supabase = getAdminSupabase();

  const {
    data,
    error,
  } = await supabase.auth.signInWithPassword(
    parsed.data
  );

  if (error || !data.session) {
    throw new AdminApiError(
      "Unable to sign in. Check your credentials.",
      401,
      "LOGIN_FAILED"
    );
  }

  try {
    // Authentication alone is insufficient.
    // The backend must authorize the admin role.

    await verifyAdminAccess();

    return buildIdentity(data.session);
  } catch (error) {
    await supabase.auth.signOut({
      scope: "local",
    });

    throw normalizeError(error);
  }
}

// ============================================================
// RESTORE AND REVALIDATE ADMIN SESSION
// ============================================================

export async function restoreAdminSession():
  Promise<AdminIdentity | null> {
  const supabase = getAdminSupabase();

  const {
    data,
    error,
  } = await supabase.auth.getSession();

  if (error || !data.session) {
    return null;
  }

  try {
    await verifyAdminAccess();

    return buildIdentity(data.session);
  } catch (error) {
    const normalized = normalizeError(error);

    if (
      normalized.status === 401 ||
      normalized.status === 403
    ) {
      await supabase.auth.signOut({
        scope: "local",
      });

      return null;
    }

    throw normalized;
  }
}

// ============================================================
// ADMIN LOGOUT
// ============================================================

export async function signOutAdmin():
  Promise<void> {
  const supabase = getAdminSupabase();

  const { error } =
    await supabase.auth.signOut({
      scope: "local",
    });

  if (error) {
    throw new AdminApiError(
      "Unable to complete sign out."
    );
  }
}

// ============================================================
// DISPLAY UTILITIES
// ============================================================

export function formatAdminAmount(
  amountMinor: number
): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function formatAdminDuration(
  durationMs: number
): string {
  if (durationMs < 1000) {
    return `${durationMs} ms`;
  }

  if (durationMs < 60000) {
    return `${(durationMs / 1000).toFixed(2)} s`;
  }

  return `${(durationMs / 60000).toFixed(2)} min`;
}
