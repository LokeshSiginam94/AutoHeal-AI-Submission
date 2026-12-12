import {
  apiGet,
  apiPost,
  apiDelete,
  type ApiRequestOptions,
} from "./client";

import {
  NOTIFICATION_ENDPOINTS,
} from "./endpoints";

import {
  getCurrentUser,
} from "../../lib/supabase";

import {
  useAuthStore,
} from "../../store/authStore";

import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_TYPE_CATEGORY,
  sortNotifications,
  isNotificationVisible,
  requiresCustomerAttention,
  type CustomerNotification,
  type NotificationCategory,
  type NotificationFilters,
  type NotificationListResponse,
  type NotificationUnreadCount,
  type NotificationMutationResponse,
  type NotificationType,
  type NotificationDestination,
  type RegisterNotificationDeviceRequest,
  type RegisterNotificationDeviceResponse,
} from "../../types/notification";

export const NOTIFICATION_SERVICE_CONFIG = {
  defaultPage: 1,
  defaultLimit: 20,
  maximumLimit: 100,
  maximumSearchLength: 150,
  maximumTitleLength: 200,
  maximumMessageLength: 3000,
  requestTimeoutMs: 15000,
} as const;

export interface NotificationServiceOptions
  extends ApiRequestOptions {}

export interface NotificationSummary {
  total: number;
  unread: number;
  attentionRequired: number;
  recoveryUpdates: number;
  passportUpdates: number;
}

const VALID_PRIORITIES = [
  "low",
  "normal",
  "high",
  "critical",
];

const VALID_STATUSES = [
  "unread",
  "read",
  "archived",
];

const VALID_DESTINATIONS:
  readonly NotificationDestination[] = [
    "home",
    "orders",
    "order_details",
    "recovery",
    "recovery_details",
    "recovery_passport",
    "checkout",
    "profile",
    "wishlist",
    "cart",
  ];

const RESOURCE_DESTINATIONS:
  readonly NotificationDestination[] = [
    "order_details",
    "recovery_details",
    "recovery_passport",
  ];

const activeMutations =
  new Set<string>();

function isValidIdentifier(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[A-Za-z0-9_-]{1,128}$/.test(value)
  );
}

function isValidDate(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value))
  );
}

function isNullableDate(
  value: unknown
): boolean {
  return (
    value === null ||
    isValidDate(value)
  );
}

function isNonNegativeInteger(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function assertIdentifier(
  value: string
): void {
  if (!isValidIdentifier(value)) {
    throw new Error(
      "Invalid notification identifier."
    );
  }
}

async function requireCustomer():
  Promise<string> {
  const auth =
    useAuthStore.getState();

  if (
    !auth.isAuthenticated ||
    !auth.user ||
    !auth.user.emailVerified
  ) {
    throw new Error(
      "A verified customer account is required."
    );
  }

  const expectedId =
    auth.user.id;

  const verifiedUser =
    await getCurrentUser();

  if (
    !verifiedUser ||
    verifiedUser.id !== expectedId
  ) {
    throw new Error(
      "Customer identity could not be verified."
    );
  }

  assertCurrentCustomer(expectedId);

  return expectedId;
}

function assertCurrentCustomer(
  customerId: string
): void {
  const auth =
    useAuthStore.getState();

  if (
    !auth.isAuthenticated ||
    auth.user?.id !== customerId ||
    !auth.user.emailVerified
  ) {
    throw new Error(
      "The customer session has changed."
    );
  }
}

export function validateNotification(
  value: unknown,
  customerId: string
): CustomerNotification {
  if (
    !value ||
    typeof value !== "object"
  ) {
    throw new Error(
      "Invalid notification record."
    );
  }

  const notification =
    value as CustomerNotification;

  if (
    !isValidIdentifier(notification.id) ||
    notification.userId !== customerId
  ) {
    throw new Error(
      "Notification ownership mismatch."
    );
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      NOTIFICATION_TYPE_CATEGORY,
      notification.type
    )
  ) {
    throw new Error(
      "Unsupported notification type."
    );
  }

  if (
    !NOTIFICATION_CATEGORIES.includes(
      notification.category
    ) ||
    NOTIFICATION_TYPE_CATEGORY[
      notification.type
    ] !== notification.category
  ) {
    throw new Error(
      "Invalid notification category."
    );
  }

  if (
    !VALID_PRIORITIES.includes(
      notification.priority
    ) ||
    !VALID_STATUSES.includes(
      notification.status
    )
  ) {
    throw new Error(
      "Invalid notification status or priority."
    );
  }

  if (
    typeof notification.title !== "string" ||
    notification.title.trim().length === 0 ||
    notification.title.length >
      NOTIFICATION_SERVICE_CONFIG
        .maximumTitleLength
  ) {
    throw new Error(
      "Invalid notification title."
    );
  }

  if (
    typeof notification.message !== "string" ||
    notification.message.trim().length === 0 ||
    notification.message.length >
      NOTIFICATION_SERVICE_CONFIG
        .maximumMessageLength
  ) {
    throw new Error(
      "Invalid notification message."
    );
  }

  if (
    !isValidDate(notification.createdAt) ||
    !isValidDate(notification.updatedAt) ||
    !isNullableDate(notification.readAt) ||
    !isNullableDate(notification.archivedAt) ||
    !isNullableDate(notification.expiresAt)
  ) {
    throw new Error(
      "Invalid notification timestamps."
    );
  }

  if (
    Date.parse(notification.updatedAt) <
    Date.parse(notification.createdAt)
  ) {
    throw new Error(
      "Inconsistent notification timestamps."
    );
  }

  if (
    notification.status === "read" &&
    notification.readAt === null
  ) {
    throw new Error(
      "Read notification timestamp is missing."
    );
  }

  if (
    notification.status === "archived" &&
    notification.archivedAt === null
  ) {
    throw new Error(
      "Archived notification timestamp is missing."
    );
  }

  if (
    notification.deduplicationKey !== null &&
    typeof notification.deduplicationKey !==
      "string"
  ) {
    throw new Error(
      "Invalid notification deduplication key."
    );
  }

  if (
    !notification.metadata ||
    typeof notification.metadata !== "object" ||
    Array.isArray(notification.metadata)
  ) {
    throw new Error(
      "Invalid notification metadata."
    );
  }

  const metadata =
    notification.metadata;

  const identifiers = [
    metadata.orderId,
    metadata.paymentId,
    metadata.incidentId,
    metadata.passportId,
  ];

  identifiers.forEach((identifier) => {
    if (
      identifier !== undefined &&
      !isValidIdentifier(identifier)
    ) {
      throw new Error(
        "Invalid notification resource identifier."
      );
    }
  });

  if (
    metadata.recoveryProgress !== undefined &&
    (
      typeof metadata.recoveryProgress !==
        "number" ||
      !Number.isFinite(
        metadata.recoveryProgress
      ) ||
      metadata.recoveryProgress < 0 ||
      metadata.recoveryProgress > 100
    )
  ) {
    throw new Error(
      "Invalid recovery progress."
    );
  }

  const verificationFlags = [
    metadata.paymentVerified,
    metadata.duplicateChargePrevented,
    metadata.orderIntegrityVerified,
  ];

  verificationFlags.forEach((flag) => {
    if (
      flag !== undefined &&
      flag !== null &&
      typeof flag !== "boolean"
    ) {
      throw new Error(
        "Invalid verification evidence."
      );
    }
  });

  if (
    metadata.customerActionRequired !==
      undefined &&
    typeof metadata.customerActionRequired !==
      "boolean"
  ) {
    throw new Error(
      "Invalid customer action flag."
    );
  }

  if (notification.action !== null) {
    const action =
      notification.action;

    if (
      !action ||
      typeof action !== "object" ||
      typeof action.label !== "string" ||
      action.label.trim().length === 0 ||
      action.label.length > 100 ||
      !VALID_DESTINATIONS.includes(
        action.destination
      )
    ) {
      throw new Error(
        "Invalid notification action."
      );
    }

    if (
      RESOURCE_DESTINATIONS.includes(
        action.destination
      ) &&
      !isValidIdentifier(
        action.resourceId
      )
    ) {
      throw new Error(
        "Notification resource is missing."
      );
    }

    if (
      !RESOURCE_DESTINATIONS.includes(
        action.destination
      ) &&
      action.resourceId !== null
    ) {
      throw new Error(
        "Unexpected notification resource."
      );
    }

    if (
      action.destination === "order_details" &&
      metadata.orderId &&
      action.resourceId !== metadata.orderId
    ) {
      throw new Error(
        "Order destination mismatch."
      );
    }

    if (
      action.destination === "recovery_details" &&
      metadata.incidentId &&
      action.resourceId !== metadata.incidentId
    ) {
      throw new Error(
        "Recovery destination mismatch."
      );
    }

    if (
      action.destination === "recovery_passport" &&
      metadata.passportId &&
      action.resourceId !== metadata.passportId
    ) {
      throw new Error(
        "Recovery Passport destination mismatch."
      );
    }
  }

  return notification;
}

export function normalizeNotificationFilters(
  filters: NotificationFilters = {}
): NotificationFilters {
  const normalized:
    NotificationFilters = {
      page:
        typeof filters.page === "number" &&
        Number.isFinite(filters.page)
          ? Math.max(
              1,
              Math.floor(filters.page)
            )
          : NOTIFICATION_SERVICE_CONFIG
              .defaultPage,

      limit:
        typeof filters.limit === "number" &&
        Number.isFinite(filters.limit)
          ? Math.max(
              1,
              Math.min(
                NOTIFICATION_SERVICE_CONFIG
                  .maximumLimit,
                Math.floor(filters.limit)
              )
            )
          : NOTIFICATION_SERVICE_CONFIG
              .defaultLimit,
    };

  if (filters.category) {
    if (
      !NOTIFICATION_CATEGORIES.includes(
        filters.category
      )
    ) {
      throw new Error(
        "Invalid notification category."
      );
    }

    normalized.category =
      filters.category;
  }

  if (filters.priority) {
    if (
      !VALID_PRIORITIES.includes(
        filters.priority
      )
    ) {
      throw new Error(
        "Invalid notification priority."
      );
    }

    normalized.priority =
      filters.priority;
  }

  if (filters.status) {
    if (
      !VALID_STATUSES.includes(
        filters.status
      )
    ) {
      throw new Error(
        "Invalid notification status."
      );
    }

    normalized.status =
      filters.status;
  }

  if (
    filters.unreadOnly === true
  ) {
    normalized.unreadOnly = true;

    normalized.status = "unread";
  }

  if (filters.orderId) {
    assertIdentifier(
      filters.orderId
    );

    normalized.orderId =
      filters.orderId;
  }

  if (filters.incidentId) {
    assertIdentifier(
      filters.incidentId
    );

    normalized.incidentId =
      filters.incidentId;
  }

  if (
    typeof filters.search === "string"
  ) {
    const search =
      filters.search
        .trim()
        .replace(/\s+/g, " ")
        .slice(
          0,
          NOTIFICATION_SERVICE_CONFIG
            .maximumSearchLength
        );

    if (search) {
      normalized.search = search;
    }
  }

  return normalized;
}

function validateNotificationList(
  response: NotificationListResponse,
  customerId: string
): NotificationListResponse {
  if (
    !response ||
    !Array.isArray(
      response.notifications
    ) ||
    !isNonNegativeInteger(response.total) ||
    !isNonNegativeInteger(response.unreadCount) ||
    !isNonNegativeInteger(response.totalPages) ||
    !Number.isInteger(response.page) ||
    response.page < 1 ||
    !Number.isInteger(response.limit) ||
    response.limit < 1 ||
    typeof response.hasNextPage !== "boolean"
  ) {
    throw new Error(
      "Invalid notification list response."
    );
  }

  const records =
    new Map<string, CustomerNotification>();

  response.notifications.forEach(
    (value) => {
      const notification =
        validateNotification(
          value,
          customerId
        );

      const previous =
        records.get(notification.id);

      if (
        !previous ||
        Date.parse(notification.updatedAt) >=
          Date.parse(previous.updatedAt)
      ) {
        records.set(
          notification.id,
          notification
        );
      }
    }
  );

  return {
    ...response,

    notifications:
      sortNotifications(
        Array.from(
          records.values()
        ).filter(
          isNotificationVisible
        )
      ),
  };
}

export async function getNotifications(
  filters: NotificationFilters = {},

  options: NotificationServiceOptions = {}
): Promise<NotificationListResponse> {
  const customerId =
    await requireCustomer();

  const normalized =
    normalizeNotificationFilters(
      filters
    );

  const response =
    await apiGet<NotificationListResponse>(
      NOTIFICATION_ENDPOINTS.LIST,

      {
        ...normalized,
      },

      options
    );

  assertCurrentCustomer(customerId);

  return validateNotificationList(
    response,
    customerId
  );
}

export async function getNotificationById(
  notificationId: string,

  options: NotificationServiceOptions = {}
): Promise<CustomerNotification> {
  assertIdentifier(notificationId);

  const customerId =
    await requireCustomer();

  const response =
    await apiGet<CustomerNotification>(
      NOTIFICATION_ENDPOINTS.DETAILS(
        notificationId
      ),

      undefined,

      options
    );

  assertCurrentCustomer(customerId);

  const notification =
    validateNotification(
      response,
      customerId
    );

  if (
    notification.id !== notificationId
  ) {
    throw new Error(
      "Notification identity mismatch."
    );
  }

  return notification;
}

export async function getUnreadNotifications(
  page = 1,

  limit = 20,

  options: NotificationServiceOptions = {}
): Promise<NotificationListResponse> {
  return getNotifications(
    {
      unreadOnly: true,
      page,
      limit,
    },

    options
  );
}

export async function getNotificationsByCategory(
  category: NotificationCategory,

  page = 1,

  limit = 20,

  options: NotificationServiceOptions = {}
): Promise<NotificationListResponse> {
  return getNotifications(
    {
      category,
      page,
      limit,
    },

    options
  );
}

export async function getNotificationUnreadCount(
  options: NotificationServiceOptions = {}
): Promise<NotificationUnreadCount> {
  const customerId =
    await requireCustomer();

  const response =
    await apiGet<NotificationUnreadCount>(
      NOTIFICATION_ENDPOINTS.UNREAD_COUNT,

      undefined,

      options
    );

  assertCurrentCustomer(customerId);

  if (
    !response ||
    !isNonNegativeInteger(response.total) ||
    !isValidDate(response.updatedAt)
  ) {
    throw new Error(
      "Invalid unread notification count."
    );
  }

  let categoryTotal = 0;

  NOTIFICATION_CATEGORIES.forEach(
    (category) => {
      const count =
        response[category];

      if (
        !isNonNegativeInteger(count)
      ) {
        throw new Error(
          "Invalid category notification count."
        );
      }

      categoryTotal += count;
    }
  );

  if (
    categoryTotal !== response.total
  ) {
    throw new Error(
      "Notification counts are inconsistent."
    );
  }

  return response;
}

function validateMutationResponse(
  response: NotificationMutationResponse,

  customerId: string,

  expectedNotificationId?: string
): NotificationMutationResponse {
  if (
    !response ||
    typeof response.success !== "boolean" ||
    typeof response.message !== "string"
  ) {
    throw new Error(
      "Invalid notification mutation response."
    );
  }

  if (response.notification) {
    const notification =
      validateNotification(
        response.notification,
        customerId
      );

    if (
      expectedNotificationId &&
      notification.id !== expectedNotificationId
    ) {
      throw new Error(
        "Notification mutation identity mismatch."
      );
    }
  }

  if (
    response.unreadCount !== undefined &&
    !isNonNegativeInteger(
      response.unreadCount
    )
  ) {
    throw new Error(
      "Invalid updated unread count."
    );
  }

  return response;
}

export async function markNotificationAsRead(
  notificationId: string,

  options: NotificationServiceOptions = {}
): Promise<NotificationMutationResponse> {
  assertIdentifier(notificationId);

  const customerId =
    await requireCustomer();

  const lockKey =
    `${customerId}:read:${notificationId}`;

  if (activeMutations.has(lockKey)) {
    return {
      success: false,

      message:
        "This notification is already being updated.",
    };
  }

  activeMutations.add(lockKey);

  try {
    const response =
      await apiPost<
        NotificationMutationResponse,
        Record<string, never>
      >(
        NOTIFICATION_ENDPOINTS.MARK_READ(
          notificationId
        ),

        {},

        {
          ...options,
          retry: false,
        }
      );

    assertCurrentCustomer(customerId);

    const result =
      validateMutationResponse(
        response,
        customerId,
        notificationId
      );

    if (
      result.success &&
      result.notification &&
      result.notification.status !== "read"
    ) {
      throw new Error(
        "Notification read status was not confirmed."
      );
    }

    return result;
  } finally {
    activeMutations.delete(lockKey);
  }
}

export async function markAllNotificationsAsRead(
  category?: NotificationCategory,

  options: NotificationServiceOptions = {}
): Promise<NotificationMutationResponse> {
  if (
    category &&
    !NOTIFICATION_CATEGORIES.includes(
      category
    )
  ) {
    throw new Error(
      "Invalid notification category."
    );
  }

  const customerId =
    await requireCustomer();

  const lockKey =
    `${customerId}:read-all`;

  if (activeMutations.has(lockKey)) {
    return {
      success: false,

      message:
        "Notifications are already being updated.",
    };
  }

  activeMutations.add(lockKey);

  try {
    const response =
      await apiPost<
        NotificationMutationResponse,
        {
          category?: NotificationCategory;
        }
      >(
        NOTIFICATION_ENDPOINTS.MARK_ALL_READ,

        category
          ? { category }
          : {},

        {
          ...options,
          retry: false,
        }
      );

    assertCurrentCustomer(customerId);

    return validateMutationResponse(
      response,
      customerId
    );
  } finally {
    activeMutations.delete(lockKey);
  }
}

export async function deleteNotification(
  notificationId: string,

  options: NotificationServiceOptions = {}
): Promise<NotificationMutationResponse> {
  assertIdentifier(notificationId);

  const customerId =
    await requireCustomer();

  const lockKey =
    `${customerId}:delete:${notificationId}`;

  if (activeMutations.has(lockKey)) {
    return {
      success: false,

      message:
        "This notification is already being removed.",
    };
  }

  activeMutations.add(lockKey);

  try {
    const response =
      await apiDelete<NotificationMutationResponse>(
        NOTIFICATION_ENDPOINTS.DELETE(
          notificationId
        ),

        {
          ...options,
          retry: false,
        }
      );

    assertCurrentCustomer(customerId);

    return validateMutationResponse(
      response,
      customerId,
      notificationId
    );
  } finally {
    activeMutations.delete(lockKey);
  }
}

export async function registerNotificationDevice(
  request: RegisterNotificationDeviceRequest,

  options: NotificationServiceOptions = {}
): Promise<RegisterNotificationDeviceResponse> {
  const customerId =
    await requireCustomer();

  if (
    typeof request.token !== "string" ||
    request.token.trim().length === 0 ||
    request.token.length > 4096
  ) {
    throw new Error(
      "Invalid notification device token."
    );
  }

  if (
    !["android", "ios", "web"].includes(
      request.platform
    )
  ) {
    throw new Error(
      "Unsupported notification platform."
    );
  }

  const payload:
    RegisterNotificationDeviceRequest = {
      token: request.token.trim(),

      platform: request.platform,

      ...(request.deviceName
        ? {
            deviceName:
              request.deviceName
                .trim()
                .slice(0, 100),
          }
        : {}),
    };

  const response =
    await apiPost<
      RegisterNotificationDeviceResponse,
      RegisterNotificationDeviceRequest
    >(
      NOTIFICATION_ENDPOINTS.REGISTER_DEVICE,

      payload,

      {
        ...options,
        retry: false,
      }
    );

  assertCurrentCustomer(customerId);

  if (
    !response ||
    typeof response.success !== "boolean" ||
    typeof response.message !== "string"
  ) {
    throw new Error(
      "Invalid device registration response."
    );
  }

  if (response.success) {
    const device =
      response.device;

    if (
      !device ||
      !isValidIdentifier(device.id) ||
      device.userId !== customerId ||
      device.platform !== request.platform ||
      typeof device.enabled !== "boolean" ||
      !isValidDate(device.registeredAt)
    ) {
      throw new Error(
        "Device registration could not be verified."
      );
    }
  }

  return response;
}

export async function removeNotificationDevice(
  deviceId: string,

  options: NotificationServiceOptions = {}
): Promise<NotificationMutationResponse> {
  assertIdentifier(deviceId);

  const customerId =
    await requireCustomer();

  const response =
    await apiDelete<NotificationMutationResponse>(
      NOTIFICATION_ENDPOINTS.REMOVE_DEVICE(
        deviceId
      ),

      {
        ...options,
        retry: false,
      }
    );

  assertCurrentCustomer(customerId);

  return validateMutationResponse(
    response,
    customerId
  );
}

export function mergeNotificationRecords(
  current:
    readonly CustomerNotification[],

  incoming:
    readonly CustomerNotification[],

  customerId: string
): CustomerNotification[] {
  const records =
    new Map<string, CustomerNotification>();

  [...current, ...incoming].forEach(
    (notification) => {
      if (
        notification.userId !== customerId
      ) {
        return;
      }

      const validated =
        validateNotification(
          notification,
          customerId
        );

      const previous =
        records.get(validated.id);

      if (
        !previous ||
        Date.parse(validated.updatedAt) >=
          Date.parse(previous.updatedAt)
      ) {
        records.set(
          validated.id,
          validated
        );
      }
    }
  );

  return sortNotifications(
    Array.from(
      records.values()
    ).filter(
      isNotificationVisible
    )
  );
}

export function getNotificationSummary(
  notifications:
    readonly CustomerNotification[]
): NotificationSummary {
  const visible =
    notifications.filter(
      isNotificationVisible
    );

  return {
    total: visible.length,

    unread:
      visible.filter(
        (item) =>
          item.status === "unread"
      ).length,

    attentionRequired:
      visible.filter(
        requiresCustomerAttention
      ).length,

    recoveryUpdates:
      visible.filter(
        (item) =>
          item.category === "recovery"
      ).length,

    passportUpdates:
      visible.filter(
        (item) =>
          item.category === "passport"
      ).length,
  };
}

export function filterNotificationsByType(
  notifications:
    readonly CustomerNotification[],

  type: NotificationType
): CustomerNotification[] {
  return sortNotifications(
    notifications.filter(
      (notification) =>
        notification.type === type &&
        isNotificationVisible(notification)
    )
  );
}

export function getNotificationDestination(
  notification: CustomerNotification
): string | null {
  const action =
    notification.action;

  if (
    !action ||
    !isNotificationVisible(notification)
  ) {
    return null;
  }

  switch (action.destination) {
    case "home":
      return "/";

    case "orders":
      return "/orders";

    case "order_details":
      return isValidIdentifier(
        action.resourceId
      )
        ? `/order/${action.resourceId}`
        : null;

    case "recovery":
      return "/recovery";

    case "recovery_details":
      return isValidIdentifier(
        action.resourceId
      )
        ? `/recovery/${action.resourceId}`
        : null;

    case "recovery_passport":
      return isValidIdentifier(
        action.resourceId
      )
        ? `/recovery/passport/${action.resourceId}`
        : null;

    case "checkout":
      return "/checkout";

    case "profile":
      return "/profile";

    case "wishlist":
      return "/wishlist";

    case "cart":
      return "/cart";

    default:
      return null;
  }
}

export const notificationService = {
  getNotifications,

  getNotificationById,

  getUnreadNotifications,

  getNotificationsByCategory,

  getNotificationUnreadCount,

  markNotificationAsRead,

  markAllNotificationsAsRead,

  deleteNotification,

  registerNotificationDevice,

  removeNotificationDevice,

  mergeNotificationRecords,

  getNotificationSummary,

  filterNotificationsByType,

  getNotificationDestination,
};

export default notificationService;