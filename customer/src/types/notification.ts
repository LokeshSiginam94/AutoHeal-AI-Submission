import type {
  RecoveryStatus,
  IncidentSeverity,
  WorkflowType,
} from "./recovery";

import type {
  OrderStatus,
  PaymentStatus,
} from "./order";

export type NotificationCategory =
  | "order"
  | "payment"
  | "recovery"
  | "passport"
  | "delivery"
  | "account"
  | "promotion"
  | "system";

export type NotificationType =
  | "order_created"
  | "order_confirmed"
  | "order_processing"
  | "order_packed"
  | "order_shipped"
  | "order_out_for_delivery"
  | "order_delivered"
  | "order_cancelled"
  | "payment_processing"
  | "payment_verified"
  | "payment_failed"
  | "payment_refunded"
  | "payment_reconciliation_required"
  | "recovery_detected"
  | "recovery_diagnosing"
  | "recovery_planning"
  | "recovery_started"
  | "recovery_verifying"
  | "recovery_completed"
  | "recovery_failed"
  | "recovery_escalated"
  | "recovery_rolled_back"
  | "customer_action_required"
  | "duplicate_charge_prevented"
  | "passport_issued"
  | "passport_verified"
  | "delivery_delayed"
  | "delivery_rescheduled"
  | "account_verified"
  | "security_alert"
  | "coupon_available"
  | "system_announcement";

export type NotificationPriority =
  | "low"
  | "normal"
  | "high"
  | "critical";

export type NotificationStatus =
  | "unread"
  | "read"
  | "archived";

export type NotificationChannel =
  | "in_app"
  | "push"
  | "email";

export type NotificationDeliveryStatus =
  | "pending"
  | "sent"
  | "delivered"
  | "failed"
  | "skipped";

export type NotificationDestination =
  | "home"
  | "orders"
  | "order_details"
  | "recovery"
  | "recovery_details"
  | "recovery_passport"
  | "checkout"
  | "profile"
  | "wishlist"
  | "cart";

export interface NotificationAction {
  label: string;

  destination: NotificationDestination;

  resourceId: string | null;
}

export interface NotificationMetadata {
  orderId?: string;

  orderNumber?: string;

  orderStatus?: OrderStatus;

  paymentId?: string;

  paymentStatus?: PaymentStatus;

  incidentId?: string;

  incidentNumber?: string;

  recoveryStatus?: RecoveryStatus;

  recoveryProgress?: number;

  workflow?: WorkflowType;

  severity?: IncidentSeverity;

  passportId?: string;

  passportNumber?: string;

  paymentVerified?: boolean | null;

  duplicateChargePrevented?: boolean | null;

  orderIntegrityVerified?: boolean | null;

  recoveryDurationMs?: number;

  customerActionRequired?: boolean;

  couponCode?: string;

  estimatedDelivery?: string;

  correlationId?: string;
}

export interface CustomerNotification {
  id: string;

  userId: string;

  type: NotificationType;

  category: NotificationCategory;

  priority: NotificationPriority;

  status: NotificationStatus;

  title: string;

  message: string;

  action: NotificationAction | null;

  metadata: NotificationMetadata;

  deduplicationKey: string | null;

  createdAt: string;

  updatedAt: string;

  readAt: string | null;

  archivedAt: string | null;

  expiresAt: string | null;
}

export interface NotificationDelivery {
  id: string;

  notificationId: string;

  channel: NotificationChannel;

  status: NotificationDeliveryStatus;

  attemptCount: number;

  lastAttemptAt: string | null;

  deliveredAt: string | null;

  failureReason: string | null;
}

export interface NotificationFilters {
  category?: NotificationCategory;

  priority?: NotificationPriority;

  status?: NotificationStatus;

  unreadOnly?: boolean;

  orderId?: string;

  incidentId?: string;

  search?: string;

  page?: number;

  limit?: number;
}

export interface NotificationListResponse {
  notifications: CustomerNotification[];

  total: number;

  unreadCount: number;

  page: number;

  limit: number;

  totalPages: number;

  hasNextPage: boolean;
}

export interface NotificationUnreadCount {
  total: number;

  order: number;

  payment: number;

  recovery: number;

  passport: number;

  delivery: number;

  account: number;

  promotion: number;

  system: number;

  updatedAt: string;
}

export interface NotificationMutationResponse {
  success: boolean;

  message: string;

  notification?: CustomerNotification;

  unreadCount?: number;
}

export interface MarkNotificationReadRequest {
  notificationId: string;
}

export interface MarkAllNotificationsReadRequest {
  category?: NotificationCategory;
}

export interface NotificationPreferences {
  inAppEnabled: boolean;

  pushEnabled: boolean;

  emailEnabled: boolean;

  orderUpdates: boolean;

  paymentUpdates: boolean;

  recoveryUpdates: boolean;

  passportUpdates: boolean;

  deliveryUpdates: boolean;

  securityAlerts: boolean;

  promotionalUpdates: boolean;

  quietHoursEnabled: boolean;

  quietHoursStart: string;

  quietHoursEnd: string;

  timezone: string;
}

export type UpdateNotificationPreferencesRequest =
  Partial<NotificationPreferences>;

export type NotificationDevicePlatform =
  | "android"
  | "ios"
  | "web";

export interface NotificationDevice {
  id: string;

  userId: string;

  platform: NotificationDevicePlatform;

  deviceName: string | null;

  enabled: boolean;

  registeredAt: string;

  lastSeenAt: string | null;
}

export interface RegisterNotificationDeviceRequest {
  token: string;

  platform: NotificationDevicePlatform;

  deviceName?: string;
}

export interface RegisterNotificationDeviceResponse {
  success: boolean;

  message: string;

  device: NotificationDevice | null;
}

export type NotificationConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "disabled"
  | "error";

export interface NotificationRealtimeEvent {
  eventId: string;

  notificationId: string;

  userId: string;

  eventType:
    | "created"
    | "updated"
    | "deleted";

  timestamp: string;
}

export interface NotificationState {
  notifications: CustomerNotification[];

  unreadCount: number;

  isLoading: boolean;

  isRefreshing: boolean;

  isConnected: boolean;

  error: string | null;

  lastUpdatedAt: string | null;

  hasNextPage: boolean;

  currentPage: number;
}

export interface NotificationAppearance {
  label: string;

  icon: string;

  color: string;

  backgroundColor: string;
}

export const DEFAULT_NOTIFICATION_PREFERENCES:
  NotificationPreferences = {
    inAppEnabled: true,

    pushEnabled: false,

    emailEnabled: false,

    orderUpdates: true,

    paymentUpdates: true,

    recoveryUpdates: true,

    passportUpdates: true,

    deliveryUpdates: true,

    securityAlerts: true,

    promotionalUpdates: false,

    quietHoursEnabled: false,

    quietHoursStart: "22:00",

    quietHoursEnd: "07:00",

    timezone: "Asia/Kolkata",
  };

export const NOTIFICATION_CATEGORIES:
  readonly NotificationCategory[] = [
    "order",
    "payment",
    "recovery",
    "passport",
    "delivery",
    "account",
    "promotion",
    "system",
  ];

export const NOTIFICATION_CATEGORY_LABELS:
  Record<NotificationCategory, string> = {
    order: "Orders",

    payment: "Payments",

    recovery: "AI Recovery",

    passport: "Recovery Passports",

    delivery: "Delivery",

    account: "Account",

    promotion: "Offers",

    system: "System",
  };

export const NOTIFICATION_PRIORITY_LABELS:
  Record<NotificationPriority, string> = {
    low: "Low",

    normal: "Normal",

    high: "Important",

    critical: "Critical",
  };

export const NOTIFICATION_PRIORITY_WEIGHTS:
  Record<NotificationPriority, number> = {
    low: 1,

    normal: 2,

    high: 3,

    critical: 4,
  };

export const NOTIFICATION_APPEARANCE:
  Record<
    NotificationCategory,
    NotificationAppearance
  > = {
    order: {
      label: "Order update",

      icon: "bag-handle-outline",

      color: "#4263C7",

      backgroundColor: "#EEF2FF",
    },

    payment: {
      label: "Payment update",

      icon: "wallet-outline",

      color: "#16845B",

      backgroundColor: "#EAF7ED",
    },

    recovery: {
      label: "AI recovery",

      icon: "pulse-outline",

      color: "#176B60",

      backgroundColor: "#EAF5EF",
    },

    passport: {
      label: "Recovery Passport",

      icon: "shield-checkmark-outline",

      color: "#7554C8",

      backgroundColor: "#F1EDFF",
    },

    delivery: {
      label: "Delivery update",

      icon: "car-outline",

      color: "#B7791F",

      backgroundColor: "#FFF9ED",
    },

    account: {
      label: "Account update",

      icon: "person-circle-outline",

      color: "#4263C7",

      backgroundColor: "#EEF2FF",
    },

    promotion: {
      label: "Exclusive offer",

      icon: "gift-outline",

      color: "#A64D79",

      backgroundColor: "#FCEEF5",
    },

    system: {
      label: "System notification",

      icon: "information-circle-outline",

      color: "#526174",

      backgroundColor: "#EDF1F5",
    },
  };

export const NOTIFICATION_TYPE_CATEGORY:
  Record<
    NotificationType,
    NotificationCategory
  > = {
    order_created: "order",

    order_confirmed: "order",

    order_processing: "order",

    order_packed: "order",

    order_shipped: "order",

    order_out_for_delivery: "delivery",

    order_delivered: "delivery",

    order_cancelled: "order",

    payment_processing: "payment",

    payment_verified: "payment",

    payment_failed: "payment",

    payment_refunded: "payment",

    payment_reconciliation_required: "payment",

    recovery_detected: "recovery",

    recovery_diagnosing: "recovery",

    recovery_planning: "recovery",

    recovery_started: "recovery",

    recovery_verifying: "recovery",

    recovery_completed: "recovery",

    recovery_failed: "recovery",

    recovery_escalated: "recovery",

    recovery_rolled_back: "recovery",

    customer_action_required: "recovery",

    duplicate_charge_prevented: "recovery",

    passport_issued: "passport",

    passport_verified: "passport",

    delivery_delayed: "delivery",

    delivery_rescheduled: "delivery",

    account_verified: "account",

    security_alert: "account",

    coupon_available: "promotion",

    system_announcement: "system",
  };

export const CRITICAL_NOTIFICATION_TYPES:
  readonly NotificationType[] = [
    "payment_reconciliation_required",

    "customer_action_required",

    "recovery_escalated",

    "security_alert",
  ];

export function getNotificationCategory(
  type: NotificationType
): NotificationCategory {
  return NOTIFICATION_TYPE_CATEGORY[type];
}

export function getNotificationAppearance(
  category: NotificationCategory
): NotificationAppearance {
  return NOTIFICATION_APPEARANCE[category];
}

export function isCriticalNotification(
  notification: CustomerNotification
): boolean {
  return (
    notification.priority === "critical" ||
    CRITICAL_NOTIFICATION_TYPES.includes(
      notification.type
    )
  );
}

export function isNotificationUnread(
  notification: CustomerNotification
): boolean {
  return notification.status === "unread";
}

export function isNotificationExpired(
  notification: CustomerNotification,
  now: number = Date.now()
): boolean {
  if (!notification.expiresAt) {
    return false;
  }

  const expiry =
    Date.parse(notification.expiresAt);

  return (
    Number.isFinite(expiry) &&
    expiry <= now
  );
}

export function isNotificationVisible(
  notification: CustomerNotification
): boolean {
  return (
    notification.status !== "archived" &&
    !isNotificationExpired(notification)
  );
}

export function requiresCustomerAttention(
  notification: CustomerNotification
): boolean {
  return (
    isNotificationVisible(notification) &&
    (
      isCriticalNotification(notification) ||
      notification.metadata
        .customerActionRequired === true
    )
  );
}

export function isRecoveryNotification(
  notification: CustomerNotification
): boolean {
  return (
    notification.category === "recovery" ||
    notification.category === "passport"
  );
}

export function getNotificationPriorityWeight(
  priority: NotificationPriority
): number {
  return NOTIFICATION_PRIORITY_WEIGHTS[
    priority
  ];
}

export function sortNotifications(
  notifications:
    readonly CustomerNotification[]
): CustomerNotification[] {
  return [...notifications].sort(
    (first, second) => {
      const firstAttention =
        requiresCustomerAttention(first);

      const secondAttention =
        requiresCustomerAttention(second);

      if (
        firstAttention !== secondAttention
      ) {
        return firstAttention ? -1 : 1;
      }

      const firstUnread =
        isNotificationUnread(first);

      const secondUnread =
        isNotificationUnread(second);

      if (
        firstUnread !== secondUnread
      ) {
        return firstUnread ? -1 : 1;
      }

      const firstDate =
        Date.parse(first.createdAt);

      const secondDate =
        Date.parse(second.createdAt);

      return (
        (Number.isFinite(secondDate)
          ? secondDate
          : 0) -
        (Number.isFinite(firstDate)
          ? firstDate
          : 0)
      );
    }
  );
}

export function countUnreadNotifications(
  notifications:
    readonly CustomerNotification[]
): number {
  return notifications.filter(
    (notification) =>
      isNotificationVisible(notification) &&
      isNotificationUnread(notification)
  ).length;
}

export function getNotificationCategoryCounts(
  notifications:
    readonly CustomerNotification[]
): Record<NotificationCategory, number> {
  const counts:
    Record<NotificationCategory, number> = {
      order: 0,

      payment: 0,

      recovery: 0,

      passport: 0,

      delivery: 0,

      account: 0,

      promotion: 0,

      system: 0,
    };

  notifications.forEach(
    (notification) => {
      if (
        isNotificationVisible(notification)
      ) {
        counts[notification.category] += 1;
      }
    }
  );

  return counts;
}