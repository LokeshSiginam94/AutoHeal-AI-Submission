import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

import { env } from "../../config/env";

import {
  ApiError,
  type ApiErrorResponse,
  type ApiResponse,
  type RequestOptions,
} from "../../types/api";

import {
  createCorrelationId,
  isValidIdempotencyKey,
  calculateRetryDelay,
} from "../../utils/idempotency";

// API configuration

export const API_CLIENT_CONFIG = {
  baseURL: env.api.baseUrl.replace(/\/+$/, ""),
  timeout: env.api.timeout,
  maximumReadRetries: 2,
  maximumRetryDelayMs: 10000,
} as const;

export type AccessTokenProvider = () =>
  | string
  | null
  | Promise<string | null>;

export type UnauthorizedHandler = () =>
  | void
  | Promise<void>;

export interface ApiRequestOptions
  extends RequestOptions {
  headers?: Record<string, string>;
  correlationId?: string;
  retry?: boolean;
}

export interface ApiRequestConfig
  extends AxiosRequestConfig {
  skipAuth?: boolean;
}

interface InternalApiRequestConfig
  extends InternalAxiosRequestConfig {
  skipAuth?: boolean;
}

let accessTokenProvider:
  AccessTokenProvider | null = null;

let unauthorizedHandler:
  UnauthorizedHandler | null = null;

// Authentication configuration

export function setAccessTokenProvider(
  provider: AccessTokenProvider | null
): void {
  accessTokenProvider = provider;
}

export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | null
): void {
  unauthorizedHandler = handler;
}

export function clearApiAuthentication(): void {
  accessTokenProvider = null;
  unauthorizedHandler = null;
}

// Validate API paths.
//
// Requests must remain within the
// configured AutoHeal backend.

function validateApiPath(
  path: string
): string {
  const normalized = path.trim();

  if (
    !normalized.startsWith("/") ||
    normalized.startsWith("//") ||
    normalized.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(normalized) ||
    /(?:^|\/)\.\.(?:\/|$)/.test(normalized) ||
    /%2e|%2f|%5c/i.test(normalized)
  ) {
    throw new Error(
      "Invalid API endpoint path."
    );
  }

  return normalized;
}

// Axios instance

export const apiClient = axios.create({
  baseURL: API_CLIENT_CONFIG.baseURL,

  timeout: API_CLIENT_CONFIG.timeout,

  allowAbsoluteUrls: false,

  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Client-Name": "autoheal-customer",
    "X-Client-Version": env.app.version,
  },
});

// Request interceptor

apiClient.interceptors.request.use(
  async (
    originalConfig:
      InternalAxiosRequestConfig
  ) => {
    const config =
      originalConfig as InternalApiRequestConfig;

    const headers =
      AxiosHeaders.from(config.headers);

    config.url = validateApiPath(
      config.url ?? ""
    );

    // Prevent per-request backend overrides.

    config.baseURL =
      API_CLIENT_CONFIG.baseURL;

    config.allowAbsoluteUrls = false;

    if (
      !headers.has("X-Correlation-ID")
    ) {
      headers.set(
        "X-Correlation-ID",
        createCorrelationId()
      );
    }

    // Validate transaction identity.

    const idempotencyKey =
      headers.get("Idempotency-Key");

    if (
      idempotencyKey !== null &&
      idempotencyKey !== undefined &&
      !isValidIdempotencyKey(
        idempotencyKey
      )
    ) {
      throw new Error(
        "Invalid transaction identity."
      );
    }

    // Authentication is controlled
    // exclusively by the token provider.

    headers.delete("Authorization");

    if (
      !config.skipAuth &&
      accessTokenProvider
    ) {
      const token =
        await accessTokenProvider();

      if (token) {
        headers.set(
          "Authorization",
          `Bearer ${token}`
        );
      }
    }

    config.headers = headers;

    return config;
  }
);

// Unauthorized response handling

apiClient.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const config =
      error.config as
        | InternalApiRequestConfig
        | undefined;

    if (
      error.response?.status === 401 &&
      !config?.skipAuth &&
      unauthorizedHandler
    ) {
      try {
        await unauthorizedHandler();
      } catch {
        // Preserve the original API error.
      }
    }

    return Promise.reject(error);
  }
);

// Error utilities

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function readString(
  value: unknown
): string | undefined {
  return typeof value === "string" &&
    value.trim().length > 0
    ? value
    : undefined;
}

function getDefaultErrorMessage(
  statusCode: number
): string {
  switch (statusCode) {
    case 400:
      return "The request could not be processed.";

    case 401:
      return "Your session has expired. Please sign in again.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested resource was not found.";

    case 409:
      return "A transaction conflict was detected. Reconciliation may be required.";

    case 422:
      return "Some submitted information is invalid.";

    case 429:
      return "Too many requests. Please try again shortly.";

    case 500:
      return "An unexpected server error occurred.";

    case 502:
    case 503:
    case 504:
      return "The service is temporarily unavailable.";

    default:
      return "Unable to complete your request.";
  }
}

function getDefaultErrorCode(
  statusCode: number
): string {
  switch (statusCode) {
    case 400:
      return "BAD_REQUEST";

    case 401:
      return "UNAUTHORIZED";

    case 403:
      return "FORBIDDEN";

    case 404:
      return "NOT_FOUND";

    case 409:
      return "CONFLICT";

    case 422:
      return "VALIDATION_ERROR";

    case 429:
      return "RATE_LIMIT_EXCEEDED";

    case 503:
      return "SERVICE_UNAVAILABLE";

    default:
      return statusCode >= 500
        ? "INTERNAL_SERVER_ERROR"
        : "UNKNOWN_ERROR";
  }
}

// Read Retry-After response headers.
//
// Supports seconds and HTTP dates.

function parseRetryAfter(
  value: unknown
): number | undefined {
  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return undefined;
  }

  const seconds = Number(value);

  if (
    Number.isFinite(seconds) &&
    seconds >= 0
  ) {
    return seconds;
  }

  const timestamp =
    Date.parse(String(value));

  if (!Number.isFinite(timestamp)) {
    return undefined;
  }

  return Math.max(
    0,
    Math.ceil(
      (timestamp - Date.now()) / 1000
    )
  );
}

// Normalize API errors

export function normalizeApiError(
  error: unknown
): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const statusCode =
      error.response?.status ?? 0;

    const responseData =
      error.response?.data;

    const body =
      isRecord(responseData)
        ? responseData
        : {};

    const detail =
      isRecord(body.detail)
        ? body.detail
        : {};

    const payload = {
      ...body,
      ...detail,
    };

    const isCancelled =
      error.code === "ERR_CANCELED";

    const isTimeout =
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT";

    const isNetworkError =
      !error.response &&
      !isTimeout &&
      !isCancelled &&
      error.code === "ERR_NETWORK";

    const code =
      isCancelled
        ? "REQUEST_CANCELLED"
        : isTimeout
          ? "REQUEST_TIMEOUT"
          : isNetworkError
            ? "NETWORK_ERROR"
            : readString(payload.code) ??
              getDefaultErrorCode(
                statusCode
              );

    const message =
      isCancelled
        ? "The request was cancelled."
        : isTimeout
          ? "The request timed out. The transaction outcome may require verification."
          : isNetworkError
            ? "Unable to connect to AutoHeal services. Check your internet connection."
            : readString(payload.message) ??
              readString(body.detail) ??
              getDefaultErrorMessage(
                statusCode
              );

    const retryAfter =
      parseRetryAfter(
        error.response?.headers?.[
          "retry-after"
        ]
      );

    const requestId =
      readString(payload.requestId) ??
      readString(payload.request_id) ??
      readString(
        error.response?.headers?.[
          "x-request-id"
        ]
      );

    const recoveryId =
      readString(payload.recoveryId) ??
      readString(payload.recovery_id);

    const normalized:
      ApiErrorResponse = {
        success: false,

        message,

        code,

        statusCode,

        // Only the backend can explicitly
        // authorize a recovery operation.

        recoverable:
          !isCancelled &&
          payload.recoverable === true,

        ...(requestId
          ? { requestId }
          : {}),

        ...(recoveryId
          ? { recoveryId }
          : {}),

        ...(retryAfter !== undefined
          ? { retryAfter }
          : {}),

        timestamp:
          new Date().toISOString(),
      };

    return new ApiError(normalized);
  }

  return new ApiError({
    success: false,

    message:
      error instanceof Error
        ? error.message
        : "An unexpected application error occurred.",

    code: "UNKNOWN_ERROR",

    statusCode: 0,

    recoverable: false,

    timestamp:
      new Date().toISOString(),
  });
}

// Request cancellation

function createCancelledError(): ApiError {
  return new ApiError({
    success: false,
    message: "The request was cancelled.",
    code: "REQUEST_CANCELLED",
    statusCode: 0,
    recoverable: false,
  });
}

function wait(
  durationMs: number,
  signal?: AbortSignal
): Promise<void> {
  return new Promise(
    (resolve, reject) => {
      if (signal?.aborted) {
        reject(
          createCancelledError()
        );

        return;
      }

      const handleAbort = () => {
        clearTimeout(timer);

        signal?.removeEventListener(
          "abort",
          handleAbort
        );

        reject(
          createCancelledError()
        );
      };

      const timer = setTimeout(
        () => {
          signal?.removeEventListener(
            "abort",
            handleAbort
          );

          resolve();
        },
        durationMs
      );

      signal?.addEventListener(
        "abort",
        handleAbort,
        { once: true }
      );
    }
  );
}

// Automatic retry policy.
//
// Only read-only GET requests are
// automatically retried.
//
// POST, PATCH, PUT and DELETE
// require explicit reconciliation.

function canRetryReadRequest(
  error: unknown
): boolean {
  if (!axios.isAxiosError(error)) {
    return false;
  }

  if (axios.isCancel(error)) {
    return false;
  }

  const status =
    error.response?.status;

  if (
    status === 408 ||
    status === 429 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return true;
  }

  return (
    !error.response &&
    (
      error.code === "ERR_NETWORK" ||
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT"
    )
  );
}

// Validate API response envelope

function unwrapResponse<T>(
  response: AxiosResponse<unknown>
): T {
  const body = response.data;

  if (
    !isRecord(body) ||
    typeof body.success !== "boolean"
  ) {
    throw new ApiError({
      success: false,

      message:
        "The server returned an invalid response format.",

      code: "INVALID_RESPONSE",

      statusCode:
        response.status,

      recoverable: false,
    });
  }

  if (!body.success) {
    const recoveryId =
      readString(body.recoveryId) ??
      readString(body.recovery_id);

    const requestId =
      readString(body.requestId) ??
      readString(body.request_id);

    throw new ApiError({
      success: false,

      message:
        readString(body.message) ??
        "The requested operation failed.",

      code:
        readString(body.code) ??
        "OPERATION_FAILED",

      statusCode:
        response.status,

      recoverable:
        body.recoverable === true,

      ...(recoveryId
        ? { recoveryId }
        : {}),

      ...(requestId
        ? { requestId }
        : {}),
    });
  }

  if (!("data" in body)) {
    throw new ApiError({
      success: false,

      message:
        "The server response is missing its data payload.",

      code: "INVALID_RESPONSE",

      statusCode:
        response.status,

      recoverable: false,
    });
  }

  return (
    body as unknown as ApiResponse<T>
  ).data;
}

// Request configuration

function buildRequestConfig(
  method:
    | "GET"
    | "POST"
    | "PUT"
    | "PATCH"
    | "DELETE",

  path: string,

  data?: unknown,

  params?: Record<string, unknown>,

  options: ApiRequestOptions = {}
): ApiRequestConfig {
  const headers =
    AxiosHeaders.from(
      options.headers ?? {}
    );

  const correlationId =
    options.correlationId ??
    createCorrelationId();

  if (
    !/^[A-Za-z0-9_-]{16,128}$/.test(
      correlationId
    )
  ) {
    throw new Error(
      "Invalid correlation identifier."
    );
  }

  headers.set(
    "X-Correlation-ID",
    correlationId
  );

  if (
    options.idempotencyKey !== undefined
  ) {
    if (
      !isValidIdempotencyKey(
        options.idempotencyKey
      )
    ) {
      throw new Error(
        "Invalid idempotency key."
      );
    }

    headers.set(
      "Idempotency-Key",
      options.idempotencyKey
    );
  }

  const timeout =
    options.timeout ??
    API_CLIENT_CONFIG.timeout;

  if (
    !Number.isFinite(timeout) ||
    timeout <= 0
  ) {
    throw new Error(
      "Invalid request timeout."
    );
  }

  return {
    method,

    url:
      validateApiPath(path),

    data,

    params,

    headers,

    timeout,

    signal:
      options.signal,

    skipAuth:
      options.skipAuth ?? false,
  };
}

// Central request execution

async function executeRequest<T>(
  config: ApiRequestConfig,

  allowRetry: boolean
): Promise<T> {
  const isReadRequest =
    config.method?.toUpperCase() ===
    "GET";

  const maximumRetries =
    isReadRequest && allowRetry
      ? API_CLIENT_CONFIG.maximumReadRetries
      : 0;

  let retryCount = 0;

  while (true) {
    if (config.signal?.aborted) {
      throw createCancelledError();
    }

    try {
      const response =
        await apiClient.request<unknown>(
          config
        );

      return unwrapResponse<T>(
        response
      );
    } catch (error) {
      const shouldRetry =
        retryCount < maximumRetries &&
        !config.signal?.aborted &&
        canRetryReadRequest(error);

      if (!shouldRetry) {
        throw normalizeApiError(error);
      }

      retryCount += 1;

      const serverRetryAfter =
        axios.isAxiosError(error)
          ? parseRetryAfter(
              error.response?.headers?.[
                "retry-after"
              ]
            )
          : undefined;

      const retryDelay =
        Math.max(
          calculateRetryDelay(
            retryCount
          ),

          (serverRetryAfter ?? 0) *
            1000
        );

      // Do not retry sooner than
      // the server permits.

      if (
        retryDelay >
        API_CLIENT_CONFIG.maximumRetryDelayMs
      ) {
        throw normalizeApiError(error);
      }

      await wait(
        retryDelay,

        config.signal as
          | AbortSignal
          | undefined
      );
    }
  }
}

// GET request

export async function apiGet<T>(
  path: string,

  params?: Record<string, unknown>,

  options: ApiRequestOptions = {}
): Promise<T> {
  return executeRequest<T>(
    buildRequestConfig(
      "GET",
      path,
      undefined,
      params,
      options
    ),

    options.retry !== false
  );
}

// POST request

export async function apiPost<
  T,
  TBody = unknown
>(
  path: string,

  data?: TBody,

  options: ApiRequestOptions = {}
): Promise<T> {
  return executeRequest<T>(
    buildRequestConfig(
      "POST",
      path,
      data,
      undefined,
      options
    ),

    false
  );
}

// PUT request

export async function apiPut<
  T,
  TBody = unknown
>(
  path: string,

  data?: TBody,

  options: ApiRequestOptions = {}
): Promise<T> {
  return executeRequest<T>(
    buildRequestConfig(
      "PUT",
      path,
      data,
      undefined,
      options
    ),

    false
  );
}

// PATCH request

export async function apiPatch<
  T,
  TBody = unknown
>(
  path: string,

  data?: TBody,

  options: ApiRequestOptions = {}
): Promise<T> {
  return executeRequest<T>(
    buildRequestConfig(
      "PATCH",
      path,
      data,
      undefined,
      options
    ),

    false
  );
}

// DELETE request

export async function apiDelete<T>(
  path: string,

  options: ApiRequestOptions = {}
): Promise<T> {
  return executeRequest<T>(
    buildRequestConfig(
      "DELETE",
      path,
      undefined,
      undefined,
      options
    ),

    false
  );
}

// Transaction-aware POST request.
//
// A valid idempotency key is mandatory.
// Automatic retries remain disabled.

export async function apiTransaction<
  T,
  TBody = unknown
>(
  path: string,

  data: TBody,

  idempotencyKey: string,

  options: ApiRequestOptions = {}
): Promise<T> {
  if (
    !isValidIdempotencyKey(
      idempotencyKey
    )
  ) {
    throw new Error(
      "A valid transaction key is required."
    );
  }

  return apiPost<T, TBody>(
    path,

    data,

    {
      ...options,

      idempotencyKey,

      retry: false,
    }
  );
}

// Create request cancellation controller

export function createRequestController():
  AbortController {
  return new AbortController();
}

// Public API interface

export const api = {
  get: apiGet,

  post: apiPost,

  put: apiPut,

  patch: apiPatch,

  delete: apiDelete,

  transaction: apiTransaction,

  createRequestController,

  setAccessTokenProvider,

  setUnauthorizedHandler,

  clearAuthentication:
    clearApiAuthentication,
};

export default api;