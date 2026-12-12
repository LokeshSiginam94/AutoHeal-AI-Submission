import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  useWindowDimensions,
} from "react-native";

import { SafeAreaView } from
  "react-native-safe-area-context";

import {
  useRouter,
  type Href,
} from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { LinearGradient } from
  "expo-linear-gradient";

import Logo from "../src/components/common/Logo";

import AppText from
  "../src/components/common/AppText";

import Button from
  "../src/components/common/Button";

import {
  AuthGuard,
  useAuth,
} from "../src/context/AuthContext";

import {
  useAuthStore,
} from "../src/store/authStore";

import {
  getNotifications,
  getNotificationUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  mergeNotificationRecords,
  getNotificationDestination,
} from "../src/services/api/notificationService";

import {
  getNotificationAppearance,
  requiresCustomerAttention,
  isNotificationVisible,
  type CustomerNotification,
  type NotificationCategory,
} from "../src/types/notification";

import {
  formatRelativeTime,
} from "../src/utils/format";

import {
  colors,
  spacing,
  radius,
} from "../src/theme";

const PALETTE = {
  navy: "#122339",
  dark: "#0B1829",
  teal: "#176B60",
  lime: "#C8F169",
  success: "#16845B",
  warning: "#B7791F",
  error: "#C53030",
  purple: "#7554C8",
  blue: "#4263C7",
};

const PAGE_SIZE = 20;

type FilterType =
  | "all"
  | "unread"
  | "attention"
  | NotificationCategory;

type IconName =
  React.ComponentProps<
    typeof Ionicons
  >["name"];

interface NotificationFilter {
  id: FilterType;
  label: string;
  icon: IconName;
}

const FILTERS: NotificationFilter[] = [
  {
    id: "all",
    label: "All activity",
    icon: "apps-outline",
  },
  {
    id: "unread",
    label: "Unread",
    icon: "mail-unread-outline",
  },
  {
    id: "attention",
    label: "Needs attention",
    icon: "alert-circle-outline",
  },
  {
    id: "recovery",
    label: "AI Recovery",
    icon: "pulse-outline",
  },
  {
    id: "payment",
    label: "Payments",
    icon: "wallet-outline",
  },
  {
    id: "passport",
    label: "Passports",
    icon: "shield-checkmark-outline",
  },
  {
    id: "order",
    label: "Orders",
    icon: "bag-handle-outline",
  },
  {
    id: "delivery",
    label: "Delivery",
    icon: "car-outline",
  },
  {
    id: "account",
    label: "Account",
    icon: "person-circle-outline",
  },
  {
    id: "promotion",
    label: "Offers",
    icon: "gift-outline",
  },
  {
    id: "system",
    label: "System",
    icon: "information-circle-outline",
  },
];

interface Feedback {
  type: "success" | "error" | "info";
  message: string;
}

interface NotificationCardProps {
  notification: CustomerNotification;

  disabled: boolean;

  confirmingDelete: boolean;

  onOpen: () => void;

  onMarkRead: () => void;

  onDelete: () => void;

  onConfirmDelete: () => void;

  onCancelDelete: () => void;
}

function NotificationCard({
  notification,
  disabled,
  confirmingDelete,
  onOpen,
  onMarkRead,
  onDelete,
  onConfirmDelete,
  onCancelDelete,
}: NotificationCardProps) {
  const appearance =
    getNotificationAppearance(
      notification.category
    );

  const unread =
    notification.status === "unread";

  const attention =
    requiresCustomerAttention(
      notification
    );

  const progress =
    notification.metadata.recoveryProgress;

  const destination =
    getNotificationDestination(
      notification
    );

  return (
    <View
      style={[
        styles.notificationCard,

        unread &&
          styles.unreadCard,

        attention &&
          styles.attentionCard,
      ]}
    >
      <View style={styles.notificationTop}>
        <View
          style={[
            styles.notificationIcon,
            {
              backgroundColor:
                appearance.backgroundColor,
            },
          ]}
        >
          <Ionicons
            name={
              appearance.icon as IconName
            }
            size={26}
            color={appearance.color}
          />
        </View>

        <View style={styles.flex}>
          <View style={styles.wrapRow}>
            <AppText
              variant="caption"
              color={appearance.color}
            >
              {appearance.label}
            </AppText>

            {unread && (
              <View style={styles.unreadDot} />
            )}

            {attention && (
              <View style={styles.attentionBadge}>
                <AppText
                  variant="caption"
                  color={PALETTE.warning}
                >
                  Attention required
                </AppText>
              </View>
            )}
          </View>

          <AppText variant="h4">
            {notification.title}
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            {formatRelativeTime(
              notification.createdAt
            )}
          </AppText>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove notification"
          disabled={disabled}
          onPress={onDelete}
          style={styles.iconButton}
        >
          <Ionicons
            name="trash-outline"
            size={19}
            color={colors.text.muted}
          />
        </Pressable>
      </View>

      <AppText
        variant="bodySmall"
        color={colors.text.secondary}
        style={styles.message}
      >
        {notification.message}
      </AppText>

      {notification.metadata.orderNumber && (
        <View style={styles.referenceRow}>
          <Ionicons
            name="receipt-outline"
            size={17}
            color={PALETTE.teal}
          />

          <AppText
            variant="caption"
            muted
          >
            Order{" "}
            {notification.metadata.orderNumber}
          </AppText>
        </View>
      )}

      {notification.metadata.incidentNumber && (
        <View style={styles.referenceRow}>
          <Ionicons
            name="pulse-outline"
            size={17}
            color={PALETTE.teal}
          />

          <AppText
            variant="caption"
            muted
          >
            Incident{" "}
            {notification.metadata.incidentNumber}
          </AppText>
        </View>
      )}

      {notification.metadata.passportNumber && (
        <View style={styles.referenceRow}>
          <Ionicons
            name="shield-checkmark-outline"
            size={17}
            color={PALETTE.purple}
          />

          <AppText
            variant="caption"
            color={PALETTE.purple}
          >
            Passport{" "}
            {notification.metadata.passportNumber}
          </AppText>
        </View>
      )}

      {typeof progress === "number" &&
        Number.isFinite(progress) &&
        progress >= 0 &&
        progress <= 100 && (
          <View style={styles.progressContainer}>
            <View style={styles.betweenRow}>
              <AppText
                variant="caption"
                muted
              >
                Reported recovery progress
              </AppText>

              <AppText
                variant="label"
                color={PALETTE.teal}
              >
                {progress}%
              </AppText>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width:
                      `${progress}%` as `${number}%`,
                  },
                ]}
              />
            </View>
          </View>
        )}

      {notification.metadata
        .duplicateChargePrevented === true && (
        <View style={styles.evidenceNotice}>
          <Ionicons
            name="shield-checkmark-outline"
            size={21}
            color={PALETTE.success}
          />

          <AppText
            variant="caption"
            color={PALETTE.success}
            style={styles.flex}
          >
            Duplicate charge prevention
            reported by the recovery service.
          </AppText>
        </View>
      )}

      {confirmingDelete ? (
        <View style={styles.deleteConfirmation}>
          <AppText
            variant="label"
            color={PALETTE.error}
          >
            Remove this notification?
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            This removes the notification,
            not its associated order or
            recovery record.
          </AppText>

          <View style={styles.wrapRow}>
            <Button
              title="Remove"
              variant="danger"
              size="sm"
              disabled={disabled}
              onPress={onConfirmDelete}
            />

            <Button
              title="Cancel"
              variant="outline"
              size="sm"
              disabled={disabled}
              onPress={onCancelDelete}
            />
          </View>
        </View>
      ) : (
        <View style={styles.notificationActions}>
          {destination &&
            notification.action && (
              <Button
                title={
                  notification.action.label
                }
                size="sm"
                disabled={disabled}
                onPress={onOpen}
                rightIcon={
                  <Ionicons
                    name="arrow-forward"
                    size={17}
                    color="#FFFFFF"
                  />
                }
              />
            )}

          {unread && (
            <Button
              title="Mark as read"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onPress={onMarkRead}
              leftIcon={
                <Ionicons
                  name="checkmark-done-outline"
                  size={18}
                  color={PALETTE.teal}
                />
              }
            />
          )}
        </View>
      )}
    </View>
  );
}

function NotificationDashboard({
  customerId,
}: {
  customerId: string;
}) {
  const router = useRouter();

  const { width } =
    useWindowDimensions();

  const desktop = width >= 1050;

  const [notifications, setNotifications] =
    useState<CustomerNotification[]>([]);

  const [unreadCount, setUnreadCount] =
    useState<number | null>(null);

  const [totalCount, setTotalCount] =
    useState(0);

  const [filter, setFilter] =
    useState<FilterType>("all");

  const [search, setSearch] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [hasNextPage, setHasNextPage] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [loadingMore, setLoadingMore] =
    useState(false);

  const [mutationBusy, setMutationBusy] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [feedback, setFeedback] =
    useState<Feedback | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] =
    useState<string | null>(null);

  const [lastUpdatedAt, setLastUpdatedAt] =
    useState<string | null>(null);

  const mountedRef =
    useRef(false);

  const requestVersion =
    useRef(0);

  const mutationLock =
    useRef(false);

  const readController =
    useRef<AbortController | null>(null);

  const mutationController =
    useRef<AbortController | null>(null);

  const isCurrentCustomer =
    useCallback(() => {
      const state =
        useAuthStore.getState();

      return (
        mountedRef.current &&
        state.isAuthenticated &&
        state.user?.id === customerId &&
        state.user.emailVerified
      );
    }, [customerId]);

  const loadNotifications =
    useCallback(
      async (
        requestedPage = 1,
        mode:
          | "initial"
          | "refresh"
          | "more" = "refresh"
      ): Promise<boolean> => {
        if (!isCurrentCustomer()) {
          return false;
        }

        readController.current?.abort();

        const controller =
          new AbortController();

        readController.current =
          controller;

        const version =
          ++requestVersion.current;

        setError(null);

        setLoading(mode === "initial");

        setRefreshing(mode === "refresh");

        setLoadingMore(mode === "more");

        try {
          const result =
            await getNotifications(
              {
                page: requestedPage,
                limit: PAGE_SIZE,
              },
              {
                signal: controller.signal,
              }
            );

          if (
            controller.signal.aborted ||
            version !== requestVersion.current ||
            !isCurrentCustomer()
          ) {
            return false;
          }

          if (
            result.page !== requestedPage
          ) {
            throw new Error(
              "Unexpected notification page."
            );
          }

          setNotifications((previous) =>
            mergeNotificationRecords(
              mode === "more"
                ? previous
                : [],
              result.notifications,
              customerId
            )
          );

          setTotalCount(result.total);

          setUnreadCount(result.unreadCount);

          setPage(result.page);

          setHasNextPage(
            result.hasNextPage
          );

          setLastUpdatedAt(
            new Date().toISOString()
          );

          if (mode !== "more") {
            try {
              const counts =
                await getNotificationUnreadCount({
                  signal: controller.signal,
                });

              if (
                !controller.signal.aborted &&
                version === requestVersion.current &&
                isCurrentCustomer()
              ) {
                setUnreadCount(
                  counts.total
                );
              }
            } catch {
              // Keep the unread count returned
              // with the notification list.
            }
          }

          return true;
        } catch {
          if (
            !controller.signal.aborted &&
            version === requestVersion.current &&
            isCurrentCustomer()
          ) {
            setError(
              "Notifications could not be retrieved. Please refresh to try again."
            );
          }

          return false;
        } finally {
          if (
            version === requestVersion.current &&
            isCurrentCustomer()
          ) {
            setLoading(false);

            setRefreshing(false);

            setLoadingMore(false);
          }
        }
      },
      [
        customerId,
        isCurrentCustomer,
      ]
    );

  useEffect(() => {
    mountedRef.current = true;

    void loadNotifications(
      1,
      "initial"
    );

    return () => {
      mountedRef.current = false;

      requestVersion.current += 1;

      readController.current?.abort();

      mutationController.current?.abort();
    };
  }, [loadNotifications]);

  const visibleNotifications =
    useMemo(() => {
      const query =
        search.trim().toLowerCase();

      return notifications.filter(
        (notification) => {
          if (
            notification.userId !== customerId ||
            !isNotificationVisible(notification)
          ) {
            return false;
          }

          if (
            filter === "unread" &&
            notification.status !== "unread"
          ) {
            return false;
          }

          if (
            filter === "attention" &&
            !requiresCustomerAttention(
              notification
            )
          ) {
            return false;
          }

          if (
            filter !== "all" &&
            filter !== "unread" &&
            filter !== "attention" &&
            notification.category !== filter
          ) {
            return false;
          }

          if (!query) {
            return true;
          }

          const searchable = [
            notification.title,
            notification.message,
            notification.category,
            notification.metadata.orderNumber,
            notification.metadata.incidentNumber,
            notification.metadata.passportNumber,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          return searchable.includes(
            query
          );
        }
      );
    }, [
      notifications,
      filter,
      search,
      customerId,
    ]);

  const attentionCount =
    notifications.filter(
      (notification) =>
        notification.userId === customerId &&
        requiresCustomerAttention(
          notification
        )
    ).length;

  const recoveryCount =
    notifications.filter(
      (notification) =>
        notification.userId === customerId &&
        notification.category === "recovery" &&
        isNotificationVisible(notification)
    ).length;

  const passportCount =
    notifications.filter(
      (notification) =>
        notification.userId === customerId &&
        notification.category === "passport" &&
        isNotificationVisible(notification)
    ).length;

  const disabled =
    loading ||
    refreshing ||
    loadingMore ||
    mutationBusy;

  async function runMutation(
    operation: (
      signal: AbortSignal
    ) => Promise<{
      success: boolean;
      message: string;
    }>
  ): Promise<boolean> {
    if (
      mutationLock.current ||
      disabled ||
      !isCurrentCustomer()
    ) {
      return false;
    }

    mutationLock.current = true;

    setMutationBusy(true);

    setFeedback(null);

    const controller =
      new AbortController();

    mutationController.current =
      controller;

    try {
      const result =
        await operation(
          controller.signal
        );

      if (
        controller.signal.aborted ||
        !isCurrentCustomer()
      ) {
        return false;
      }

      if (!result.success) {
        setFeedback({
          type: "error",
          message: result.message,
        });

        return false;
      }

      setConfirmDeleteId(null);

      const refreshed =
        await loadNotifications(
          1,
          "refresh"
        );

      if (!isCurrentCustomer()) {
        return false;
      }

      setFeedback({
        type:
          refreshed
            ? "success"
            : "info",

        message:
          refreshed
            ? result.message
            : "The update was accepted, but the latest notification list could not be retrieved. Please refresh.",
      });

      return true;
    } catch {
      if (
        !controller.signal.aborted &&
        isCurrentCustomer()
      ) {
        setFeedback({
          type: "error",

          message:
            "The update could not be confirmed. Refresh notifications before trying again.",
        });

        await loadNotifications(
          1,
          "refresh"
        );
      }

      return false;
    } finally {
      mutationLock.current = false;

      if (isCurrentCustomer()) {
        setMutationBusy(false);
      }
    }
  }

  async function handleMarkRead(
    notification: CustomerNotification
  ): Promise<void> {
    if (
      notification.userId !== customerId ||
      notification.status !== "unread"
    ) {
      return;
    }

    await runMutation(
      (signal) =>
        markNotificationAsRead(
          notification.id,
          { signal }
        )
    );
  }

  async function handleMarkAllRead():
    Promise<void> {
    await runMutation(
      (signal) =>
        markAllNotificationsAsRead(
          undefined,
          { signal }
        )
    );
  }

  async function handleDelete(
    notification: CustomerNotification
  ): Promise<void> {
    if (
      notification.userId !== customerId ||
      confirmDeleteId !== notification.id
    ) {
      return;
    }

    await runMutation(
      (signal) =>
        deleteNotification(
          notification.id,
          { signal }
        )
    );
  }

  async function handleOpen(
    notification: CustomerNotification
  ): Promise<void> {
    if (
      disabled ||
      !isCurrentCustomer() ||
      notification.userId !== customerId
    ) {
      return;
    }

    const destination =
      getNotificationDestination(
        notification
      );

    if (!destination) {
      return;
    }

    if (
      notification.status === "unread"
    ) {
      await handleMarkRead(
        notification
      );
    }

    if (isCurrentCustomer()) {
      router.push(
        destination as Href
      );
    }
  }

  function renderHero() {
    return (
      <LinearGradient
        colors={[
          PALETTE.dark,
          PALETTE.navy,
          PALETTE.teal,
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroOrbitOne} />

        <View style={styles.heroOrbitTwo} />

        <View style={styles.heroContent}>
          <View style={styles.heroLabel}>
            <View style={styles.signalDot} />

            <AppText
              variant="overline"
              color={PALETTE.lime}
            >
              AUTOHEAL ACTIVITY CENTER
            </AppText>
          </View>

          <AppText
            variant="h1"
            color="#FFFFFF"
          >
            Always in the know.
          </AppText>

          <AppText
            variant="body"
            color="#C7D8DD"
            style={styles.heroDescription}
          >
            Every important update.
            Every recovery milestone.
            Every verified outcome.
            Your commerce activity,
            all in one place.
          </AppText>

          <View style={styles.heroPill}>
            <Ionicons
              name="shield-checkmark-outline"
              size={19}
              color={PALETTE.lime}
            />

            <AppText
              variant="caption"
              color="#FFFFFF"
            >
              Your personal activity feed
            </AppText>
          </View>
        </View>

        {desktop && (
          <View style={styles.heroIllustration}>
            <View style={styles.radarOuter}>
              <View style={styles.radarMiddle}>
                <View style={styles.radarInner}>
                  <Ionicons
                    name="notifications-outline"
                    size={57}
                    color={PALETTE.lime}
                  />
                </View>
              </View>
            </View>
          </View>
        )}
      </LinearGradient>
    );
  }

  function renderStatistics() {
    const statistics: {
      label: string;
      value: number | string;
      icon: IconName;
      color: string;
      background: string;
    }[] = [
      {
        label: "Unread notifications",
        value: unreadCount ?? "—",
        icon: "mail-unread-outline",
        color: PALETTE.blue,
        background: "#EEF2FF",
      },
      {
        label: "Needs attention",
        value: attentionCount,
        icon: "alert-circle-outline",
        color: PALETTE.warning,
        background: "#FFF9ED",
      },
      {
        label: "Recovery updates",
        value: recoveryCount,
        icon: "pulse-outline",
        color: PALETTE.teal,
        background: "#EAF5EF",
      },
      {
        label: "Passport updates",
        value: passportCount,
        icon: "shield-checkmark-outline",
        color: PALETTE.purple,
        background: "#F1EDFF",
      },
    ];

    return (
      <View style={styles.statisticsGrid}>
        {statistics.map(
          (statistic) => (
            <View
              key={statistic.label}
              style={[
                styles.statisticCard,
                {
                  flexBasis:
                    desktop
                      ? "22%"
                      : "45%",
                },
              ]}
            >
              <View
                style={[
                  styles.statisticIcon,
                  {
                    backgroundColor:
                      statistic.background,
                  },
                ]}
              >
                <Ionicons
                  name={statistic.icon}
                  size={24}
                  color={statistic.color}
                />
              </View>

              <AppText
                variant="h1"
                color={statistic.color}
              >
                {statistic.value}
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                {statistic.label}
              </AppText>
            </View>
          )
        )}
      </View>
    );
  }

  function renderFilters() {
    return (
      <View style={styles.filterPanel}>
        <AppText variant="h4">
          Activity filters
        </AppText>

        <View style={styles.searchBox}>
          <Ionicons
            name="search-outline"
            size={21}
            color={colors.text.muted}
          />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search loaded activity..."
            placeholderTextColor={
              colors.text.muted
            }
            style={styles.searchInput}
            maxLength={150}
            accessibilityLabel="Search notifications"
          />

          {search.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => {
                setSearch("");
              }}
            >
              <Ionicons
                name="close-circle"
                size={20}
                color={colors.text.muted}
              />
            </Pressable>
          )}
        </View>

        <View style={styles.filterList}>
          {FILTERS.map((item) => {
            const selected =
              filter === item.id;

            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{
                  selected,
                }}
                onPress={() => {
                  setFilter(item.id);
                }}
                style={[
                  styles.filterButton,
                  selected &&
                    styles.selectedFilter,
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={19}
                  color={
                    selected
                      ? "#FFFFFF"
                      : colors.text.secondary
                  }
                />

                <AppText
                  variant="bodySmall"
                  color={
                    selected
                      ? "#FFFFFF"
                      : colors.text.primary
                  }
                >
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppText
          variant="caption"
          muted
        >
          Search and filters apply to
          notifications currently loaded.
        </AppText>
      </View>
    );
  }

  function renderSidebar() {
    return (
      <View
        style={[
          styles.sidebar,
          desktop &&
            styles.desktopSidebar,
        ]}
      >
        {renderFilters()}

        <View style={styles.insightCard}>
          <View style={styles.insightIcon}>
            <Ionicons
              name="pulse-outline"
              size={28}
              color={PALETTE.lime}
            />
          </View>

          <AppText
            variant="h3"
            color="#FFFFFF"
          >
            Recovery intelligence
          </AppText>

          <AppText
            variant="bodySmall"
            color="#C7D8DD"
          >
            Explore reported recovery
            incidents, resolution timelines
            and verification evidence in
            your recovery dashboard.
          </AppText>

          <Button
            title="Recovery dashboard"
            variant="secondary"
            fullWidth
            onPress={() => {
              router.push(
                "/recovery" as Href
              );
            }}
          />
        </View>

        <View style={styles.filterPanel}>
          <AppText variant="h4">
            Quick access
          </AppText>

          {([
            {
              label: "My orders",
              icon: "bag-handle-outline",
              path: "/orders",
            },
            {
              label: "My profile",
              icon: "person-circle-outline",
              path: "/profile",
            },
            {
              label: "Continue shopping",
              icon: "storefront-outline",
              path: "/",
            },
          ] as {
            label: string;
            icon: IconName;
            path: string;
          }[]).map((item) => (
            <Pressable
              key={item.path}
              accessibilityRole="button"
              onPress={() => {
                router.push(
                  item.path as Href
                );
              }}
              style={styles.quickLink}
            >
              <Ionicons
                name={item.icon}
                size={22}
                color={PALETTE.teal}
              />

              <AppText
                variant="bodySmall"
                style={styles.flex}
              >
                {item.label}
              </AppText>

              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.text.muted}
              />
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  function renderFeedback() {
    if (!feedback) {
      return null;
    }

    const accent =
      feedback.type === "error"
        ? PALETTE.error
        : PALETTE.teal;

    return (
      <View
        accessibilityRole="alert"
        style={[
          styles.feedbackCard,
          {
            backgroundColor:
              feedback.type === "error"
                ? "#FFF1F1"
                : "#EAF5EF",
          },
        ]}
      >
        <Ionicons
          name={
            feedback.type === "error"
              ? "alert-circle-outline"
              : "information-circle-outline"
          }
          size={24}
          color={accent}
        />

        <AppText
          variant="bodySmall"
          color={accent}
          style={styles.flex}
        >
          {feedback.message}
        </AppText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss message"
          onPress={() => {
            setFeedback(null);
          }}
        >
          <Ionicons
            name="close"
            size={22}
            color={accent}
          />
        </Pressable>
      </View>
    );
  }

  function renderNotificationList() {
    return (
      <View style={styles.mainColumn}>
        <View style={styles.betweenRow}>
          <View style={styles.flex}>
            <AppText
              variant="overline"
              color={PALETTE.teal}
            >
              PERSONAL ACTIVITY
            </AppText>

            <AppText variant="h2">
              Your notifications
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {visibleNotifications.length}
              {" matching · "}
              {notifications.length}
              {" loaded · "}
              {totalCount}
              {" reported total"}
            </AppText>
          </View>

          <Button
            title="Mark all as read"
            variant="outline"
            size="sm"
            disabled={
              disabled ||
              unreadCount === null ||
              unreadCount === 0
            }
            onPress={() => {
              void handleMarkAllRead();
            }}
            leftIcon={
              <Ionicons
                name="checkmark-done-outline"
                size={19}
                color={PALETTE.teal}
              />
            }
          />
        </View>

        {renderFeedback()}

        {error && (
          <View style={styles.errorPanel}>
            <Ionicons
              name="cloud-offline-outline"
              size={32}
              color={PALETTE.error}
            />

            <AppText
              variant="bodySmall"
              color={PALETTE.error}
            >
              {error}
            </AppText>

            <Button
              title="Try again"
              variant="outline"
              size="sm"
              disabled={disabled}
              onPress={() => {
                void loadNotifications(
                  1,
                  "refresh"
                );
              }}
            />
          </View>
        )}

        {loading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator
              size="large"
              color={PALETTE.teal}
            />

            <AppText variant="h3">
              Loading your activity
            </AppText>

            <AppText
              variant="bodySmall"
              muted
              align="center"
            >
              Retrieving your latest
              notifications.
            </AppText>
          </View>
        ) : visibleNotifications.length === 0 ? (
          !error && (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="notifications-off-outline"
                  size={48}
                  color={PALETTE.teal}
                />
              </View>

              <AppText
                variant="h3"
                align="center"
              >
                {filter === "all" &&
                !search
                  ? "No notifications yet"
                  : "No matching notifications"}
              </AppText>

              <AppText
                variant="bodySmall"
                muted
                align="center"
              >
                {filter === "all" &&
                !search
                  ? "Your order, payment and recovery updates will appear here."
                  : "Try another filter, clear your search or load more activity."}
              </AppText>

              {(filter !== "all" ||
                search.length > 0) && (
                <Button
                  title="Clear filters"
                  variant="outline"
                  onPress={() => {
                    setFilter("all");

                    setSearch("");
                  }}
                />
              )}
            </View>
          )
        ) : (
          visibleNotifications.map(
            (notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
                disabled={disabled}
                confirmingDelete={
                  confirmDeleteId ===
                  notification.id
                }
                onOpen={() => {
                  void handleOpen(
                    notification
                  );
                }}
                onMarkRead={() => {
                  void handleMarkRead(
                    notification
                  );
                }}
                onDelete={() => {
                  setConfirmDeleteId(
                    notification.id
                  );
                }}
                onConfirmDelete={() => {
                  void handleDelete(
                    notification
                  );
                }}
                onCancelDelete={() => {
                  setConfirmDeleteId(null);
                }}
              />
            )
          )
        )}

        {hasNextPage && !loading && (
          <Button
            title="Load more notifications"
            variant="outline"
            fullWidth
            loading={loadingMore}
            disabled={disabled}
            onPress={() => {
              void loadNotifications(
                page + 1,
                "more"
              );
            }}
          />
        )}

        {lastUpdatedAt && (
          <AppText
            variant="caption"
            muted
            align="center"
          >
            Last refreshed{" "}
            {formatRelativeTime(
              lastUpdatedAt
            )}
          </AppText>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go to home"
          onPress={() => {
            router.push("/");
          }}
        >
          <Logo size={30} />
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh notifications"
            disabled={disabled}
            onPress={() => {
              void loadNotifications(
                1,
                "refresh"
              );
            }}
            style={styles.headerIcon}
          >
            {refreshing ? (
              <ActivityIndicator
                size="small"
                color={PALETTE.teal}
              />
            ) : (
              <Ionicons
                name="refresh-outline"
                size={24}
                color={PALETTE.teal}
              />
            )}
          </Pressable>

          <View style={styles.headerIcon}>
            <Ionicons
              name="notifications-outline"
              size={24}
              color={PALETTE.navy}
            />

            {unreadCount !== null &&
              unreadCount > 0 && (
                <View style={styles.headerBadge}>
                  <AppText
                    variant="caption"
                    color="#FFFFFF"
                  >
                    {unreadCount > 99
                      ? "99+"
                      : unreadCount}
                  </AppText>
                </View>
              )}
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={
          styles.scrollContent
        }
      >
        <View style={styles.container}>
          <View style={styles.betweenRow}>
            <AppText
              variant="caption"
              muted
            >
              Home / Notifications
            </AppText>

            <Button
              title="Back to profile"
              variant="ghost"
              size="sm"
              onPress={() => {
                router.push(
                  "/profile" as Href
                );
              }}
              leftIcon={
                <Ionicons
                  name="arrow-back"
                  size={18}
                  color={PALETTE.teal}
                />
              }
            />
          </View>

          {renderHero()}

          {renderStatistics()}

          <AppText
            variant="caption"
            muted
          >
            Unread count is reported by
            the server. Other activity
            counts reflect loaded records.
          </AppText>

          <View
            style={[
              styles.dashboardLayout,
              desktop &&
                styles.desktopLayout,
            ]}
          >
            {renderSidebar()}

            {renderNotificationList()}
          </View>

          <View style={styles.footer}>
            <Logo size={25} />

            <AppText
              variant="caption"
              muted
              align="center"
            >
              Intelligent commerce.
              Transparent recovery.
            </AppText>

            <AppText
              variant="caption"
              muted
              align="center"
            >
              AutoHeal AI — Prototype
            </AppText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function NotificationsScreen() {
  const auth = useAuth();

  const router = useRouter();

  return (
    <AuthGuard
      requireVerifiedEmail={true}
      onSignIn={() => {
        router.push(
          "/(auth)/login" as Href
        );
      }}
      onContinueShopping={() => {
        router.replace("/");
      }}
    >
      {auth.user && (
        <NotificationDashboard
          key={auth.user.id}
          customerId={auth.user.id}
        />
      )}
    </AuthGuard>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F7F8FA",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.base,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.base,
  },

  headerIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    backgroundColor: "#F7F8FA",
  },

  headerBadge: {
    position: "absolute",
    top: -5,
    right: -7,
    minWidth: 20,
    paddingHorizontal: 5,
    paddingVertical: 2,
    alignItems: "center",
    borderRadius: radius.full,
    backgroundColor: PALETTE.error,
  },

  scrollContent: {
    flexGrow: 1,
    padding: spacing.base,
  },

  container: {
    width: "100%",
    maxWidth: 1280,
    alignSelf: "center",
    gap: spacing.xl,
  },

  flex: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  betweenRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  wrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },

  hero: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing["2xl"],
    minHeight: 245,
    borderRadius: radius["3xl"],
    overflow: "hidden",
    gap: spacing.xl,
  },

  heroContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.lg,
  },

  heroLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  signalDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: PALETTE.lime,
  },

  heroDescription: {
    maxWidth: 580,
    lineHeight: 25,
  },

  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor:
      "rgba(255,255,255,0.09)",
    borderRadius: radius.full,
  },

  heroOrbitOne: {
    position: "absolute",
    width: 550,
    height: 550,
    borderRadius: 275,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.12)",
    right: -130,
    top: -240,
  },

  heroOrbitTwo: {
    position: "absolute",
    width: 430,
    height: 430,
    borderRadius: 215,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.12)",
    right: -70,
    top: -180,
  },

  heroIllustration: {
    width: 240,
    alignItems: "center",
    justifyContent: "center",
  },

  radarOuter: {
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },

  radarMiddle: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },

  radarInner: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor:
      "rgba(200,241,105,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  statisticsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  statisticCard: {
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  statisticIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },

  dashboardLayout: {
    gap: spacing.xl,
  },

  desktopLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  sidebar: {
    width: "100%",
    gap: spacing.lg,
  },

  desktopSidebar: {
    width: 290,
  },

  mainColumn: {
    flex: 1,
    minWidth: 0,
    gap: spacing.lg,
  },

  filterPanel: {
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    gap: spacing.base,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: "#F7F8FA",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    fontSize: 13,
    color: colors.text.primary,
  },

  filterList: {
    gap: spacing.xs,
  },

  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderRadius: radius.lg,
  },

  selectedFilter: {
    backgroundColor: PALETTE.teal,
  },

  insightCard: {
    padding: spacing.lg,
    gap: spacing.base,
    borderRadius: radius["2xl"],
    backgroundColor: PALETTE.navy,
  },

  insightIcon: {
    width: 50,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.xl,
    backgroundColor:
      "rgba(200,241,105,0.12)",
  },

  quickLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },

  notificationCard: {
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  unreadCard: {
    borderLeftWidth: 4,
    borderLeftColor: PALETTE.teal,
    backgroundColor: "#FCFFFD",
  },

  attentionCard: {
    borderLeftWidth: 4,
    borderLeftColor: PALETTE.warning,
  },

  notificationTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  notificationIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
  },

  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: PALETTE.teal,
  },

  attentionBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: "#FFF9ED",
  },

  iconButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: "#F7F8FA",
  },

  message: {
    lineHeight: 23,
  },

  referenceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  notificationActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },

  progressContainer: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: "#F7F8FA",
  },

  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: "#E8ECF0",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: radius.full,
    backgroundColor: PALETTE.teal,
  },

  evidenceNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
  },

  deleteConfirmation: {
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#FFF1F1",
  },

  feedbackCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
  },

  errorPanel: {
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: "#FFF1F1",
  },

  emptyState: {
    minHeight: 280,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing["2xl"],
    gap: spacing.base,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
  },

  emptyIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  footer: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing["3xl"],
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
});