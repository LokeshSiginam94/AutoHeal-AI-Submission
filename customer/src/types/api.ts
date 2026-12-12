export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  requestId?: string;
  timestamp?: string;
}

export interface ApiErrorDetail {
  field?: string;
  code: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code: string;

  statusCode: number;
  requestId?: string;

  details?: ApiErrorDetail[];

  recoverable: boolean;
  recoveryId?: string;

  retryAfter?: number;
  timestamp?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export type ServiceHealthStatus =
  | "healthy"
  | "degraded"
  | "unavailable"
  | "recovering"
  | "unknown";

export interface ServiceHealth {
  name: string;
  status: ServiceHealthStatus;
  latencyMs: number | null;
  lastCheckedAt: string;
}

export interface SystemHealthResponse {
  status: ServiceHealthStatus;
  version: string;
  services: ServiceHealth[];
  timestamp: string;
}

export type ApiErrorCode =
  | "NETWORK_ERROR"
  | "REQUEST_TIMEOUT"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "RATE_LIMIT_EXCEEDED"
  | "INTERNAL_SERVER_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "PAYMENT_FAILED"
  | "INVENTORY_CONFLICT"
  | "ORDER_CREATION_FAILED"
  | "WORKFLOW_RECOVERING"
  | "RECOVERY_FAILED"
  | "UNKNOWN_ERROR";

export interface RequestOptions {
  signal?: AbortSignal;
  timeout?: number;
  idempotencyKey?: string;
  skipAuth?: boolean;
}

export class ApiError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly recoverable: boolean;
  readonly recoveryId?: string;
  readonly requestId?: string;
  readonly details?: ApiErrorDetail[];
  readonly retryAfter?: number;

  constructor(response: ApiErrorResponse) {
    super(response.message);

    this.name = "ApiError";
    this.code = response.code;
    this.statusCode = response.statusCode;
    this.recoverable = response.recoverable;
    this.recoveryId = response.recoveryId;
    this.requestId = response.requestId;
    this.details = response.details;
    this.retryAfter = response.retryAfter;

    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export function isApiError(
  error: unknown
): error is ApiError {
  return error instanceof ApiError;
}