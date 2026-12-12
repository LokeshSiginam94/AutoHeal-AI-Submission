import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  AppState,
  Platform,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import {
  useRouter,
  type Href,
} from "expo-router";

import AppText from "../common/AppText";

import {
  useAuth,
} from "../../context/AuthContext";

import {
  useAuthStore,
} from "../../store/authStore";

import {
  getNotificationUnreadCount,
} from "../../services/api/notificationService";

import type {
  NotificationUnreadCount,
} from "../../types/notification";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

export type NotificationBellVariant =
  | "light"
  | "dark"
  | "minimal";

export type NotificationBellSize =
  | "sm"
  | "md"
  | "lg";

export interface NotificationBellProps {
  variant?: NotificationBellVariant;

  size?: NotificationBellSize;

  showLabel?: boolean;

  showRecoveryIndicator?: boolean;

  refreshIntervalMs?: number;

  disabled?: boolean;

  style?: StyleProp<ViewStyle>;

  onPress?: () => void;

  onUnreadCountChange?: (
    count: number
  ) => void;
}

export const NOTIFICATION_BELL_CONFIG = {
  defaultRefreshIntervalMs: 30000,

  minimumRefreshIntervalMs: 15000,

  maximumRefreshIntervalMs: 300000,

  maximumDisplayedCount: 99,

  requestTimeoutMs: 10000,
} as const;

const SIZE_CONFIG = {
  sm: {
    container: 36,
    icon: 19,
    badge: 17,
    font: 9,
  },

  md: {
    container: 44,
    icon: 23,
    badge: 19,
    font: 10,
  },

  lg: {
    container: 52,
    icon: 27,
    badge: 21,
    font: 11,
  },
};

const VARIANT_CONFIG = {
  light: {
    background: "#F7F8FA",
    pressed: "#EAF5EF",
    icon: "#122339",
    text: "#122339",
    border: "#E8ECF0",
    indicatorBorder: "#FFFFFF",
  },

  dark: {
    background: "rgba(255,255,255,0.08)",
    pressed: "rgba(255,255,255,0.16)",
    icon: "#FFFFFF",
    text: "#FFFFFF",
    border: "rgba(255,255,255,0.12)",
    indicatorBorder: "#122339",
  },

  minimal: {
    background: "transparent",
    pressed: "#EAF5EF",
    icon: "#122339",
    text: "#122339",
    border: "transparent",
    indicatorBorder: "#FFFFFF",
  },
};

interface BellSnapshot {
  customerId: string;

  counts: NotificationUnreadCount;

  fetchedAt: number;
}

function normalizeRefreshInterval(
  value: number
): number {
  if (!Number.isFinite(value)) {
    return NOTIFICATION_BELL_CONFIG
      .defaultRefreshIntervalMs;
  }

  return Math.max(
    NOTIFICATION_BELL_CONFIG
      .minimumRefreshIntervalMs,

    Math.min(
      NOTIFICATION_BELL_CONFIG
        .maximumRefreshIntervalMs,

      Math.floor(value)
    )
  );
}

function formatBadgeCount(
  count: number
): string {
  return count >
    NOTIFICATION_BELL_CONFIG
      .maximumDisplayedCount
    ? "99+"
    : String(count);
}

export function NotificationBell({
  variant = "light",

  size = "md",

  showLabel = false,

  showRecoveryIndicator = true,

  refreshIntervalMs =
    NOTIFICATION_BELL_CONFIG
      .defaultRefreshIntervalMs,

  disabled = false,

  style,

  onPress,

  onUnreadCountChange,
}: NotificationBellProps) {
  const router = useRouter();

  const auth = useAuth();

  const customerId =
    auth.isAuthenticated &&
    auth.isEmailVerified
      ? auth.user?.id ?? null
      : null;

  const [snapshot, setSnapshot] =
    useState<BellSnapshot | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [unavailable, setUnavailable] =
    useState(false);

  const mountedRef =
    useRef(false);

  const requestRef =
    useRef<AbortController | null>(null);

  const generationRef =
    useRef(0);

  const callbackRef =
    useRef(onUnreadCountChange);

  const lastReportedCount =
    useRef<number | null>(null);

  const dimensions =
    SIZE_CONFIG[size];

  const appearance =
    VARIANT_CONFIG[variant];

  const interval =
    normalizeRefreshInterval(
      refreshIntervalMs
    );

  useEffect(() => {
    callbackRef.current =
      onUnreadCountChange;
  }, [onUnreadCountChange]);

  const isCurrentCustomer =
    useCallback(
      (
        expectedCustomerId: string
      ): boolean => {
        const state =
          useAuthStore.getState();

        return (
          mountedRef.current &&
          state.isAuthenticated &&
          state.user?.id ===
            expectedCustomerId &&
          state.user.emailVerified
        );
      },
      []
    );

  const refreshUnreadCount =
    useCallback(
      async (
        expectedCustomerId: string
      ): Promise<void> => {
        if (
          disabled ||
          !isCurrentCustomer(
            expectedCustomerId
          ) ||
          requestRef.current
        ) {
          return;
        }

        const controller =
          new AbortController();

        const generation =
          generationRef.current;

        requestRef.current =
          controller;

        setLoading(true);

        try {
          const counts =
            await getNotificationUnreadCount({
              signal:
                controller.signal,

              timeout:
                NOTIFICATION_BELL_CONFIG
                  .requestTimeoutMs,
            });

          if (
            controller.signal.aborted ||
            generation !==
              generationRef.current ||
            !isCurrentCustomer(
              expectedCustomerId
            )
          ) {
            return;
          }

          setSnapshot({
            customerId:
              expectedCustomerId,

            counts,

            fetchedAt: Date.now(),
          });

          setUnavailable(false);

          if (
            lastReportedCount.current !==
            counts.total
          ) {
            lastReportedCount.current =
              counts.total;

            try {
              callbackRef.current?.(
                counts.total
              );
            } catch {
              // Consumer callbacks must not
              // interrupt notification updates.
            }
          }
        } catch {
          if (
            !controller.signal.aborted &&
            generation ===
              generationRef.current &&
            isCurrentCustomer(
              expectedCustomerId
            )
          ) {
            setUnavailable(true);
          }
        } finally {
          if (
            requestRef.current ===
            controller
          ) {
            requestRef.current = null;

            if (
              mountedRef.current &&
              generation ===
                generationRef.current
            ) {
              setLoading(false);
            }
          }
        }
      },
      [
        disabled,
        isCurrentCustomer,
      ]
    );

  useEffect(() => {
    mountedRef.current = true;

    generationRef.current += 1;

    requestRef.current?.abort();

    requestRef.current = null;

    lastReportedCount.current = null;

    setSnapshot(null);

    setUnavailable(false);

    setLoading(false);

    if (
      !auth.isInitialized ||
      !customerId ||
      disabled
    ) {
      return () => {
        mountedRef.current = false;

        generationRef.current += 1;

        requestRef.current?.abort();

        requestRef.current = null;
      };
    }

    function isForeground(): boolean {
      if (
        Platform.OS === "web" &&
        typeof document !== "undefined"
      ) {
        return (
          document.visibilityState !==
          "hidden"
        );
      }

      return (
        AppState.currentState ===
          "active" ||
        AppState.currentState === null
      );
    }

    function synchronize(): void {
      if (
        customerId &&
        isForeground()
      ) {
        void refreshUnreadCount(
          customerId
        );
      }
    }

    synchronize();

    const timer = setInterval(
      synchronize,

      interval
    );

    const subscription =
      AppState.addEventListener(
        "change",

        (state) => {
          if (state === "active") {
            synchronize();
          }
        }
      );

    if (
      Platform.OS === "web" &&
      typeof document !== "undefined"
    ) {
      document.addEventListener(
        "visibilitychange",

        synchronize
      );
    }

    return () => {
      mountedRef.current = false;

      generationRef.current += 1;

      clearInterval(timer);

      subscription.remove();

      requestRef.current?.abort();

      requestRef.current = null;

      if (
        Platform.OS === "web" &&
        typeof document !== "undefined"
      ) {
        document.removeEventListener(
          "visibilitychange",

          synchronize
        );
      }
    };
  }, [
    auth.isInitialized,
    customerId,
    disabled,
    interval,
    refreshUnreadCount,
  ]);

  const visibleSnapshot =
    snapshot &&
    snapshot.customerId === customerId
      ? snapshot
      : null;

  const unreadCount =
    visibleSnapshot?.counts.total ??
    null;

  const recoveryUnreadCount =
    (
      visibleSnapshot?.counts.recovery ??
      0
    ) +
    (
      visibleSnapshot?.counts.passport ??
      0
    );

  const hasUnread =
    unreadCount !== null &&
    unreadCount > 0;

  const hasRecoveryUpdates =
    showRecoveryIndicator &&
    recoveryUnreadCount > 0;

  const accessibilityLabel =
    unavailable
      ? "Notifications. Latest count unavailable."
      : unreadCount === null
        ? "Open notifications"
        : `Notifications. ${unreadCount} unread.`;

  function handlePress(): void {
    if (disabled) {
      return;
    }

    if (onPress) {
      onPress();

      return;
    }

    if (!auth.isInitialized) {
      return;
    }

    if (!auth.isAuthenticated) {
      router.push(
        "/(auth)/login" as Href
      );

      return;
    }

    router.push(
      "/notifications" as Href
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel
      }
      accessibilityHint={
        "Opens your personal notification center"
      }
      accessibilityState={{
        disabled:
          disabled ||
          !auth.isInitialized,

        busy: loading,
      }}
      disabled={
        disabled ||
        !auth.isInitialized
      }
      onPress={handlePress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,

        {
          minHeight:
            dimensions.container,

          minWidth:
            dimensions.container,

          backgroundColor:
            pressed
              ? appearance.pressed
              : appearance.background,

          borderColor:
            appearance.border,

          paddingHorizontal:
            showLabel
              ? spacing.md
              : 0,

          opacity:
            disabled
              ? 0.5
              : pressed
                ? 0.85
                : 1,
        },

        style,
      ]}
    >
      <View
        style={[
          styles.iconContainer,

          {
            width:
              dimensions.container,

            height:
              dimensions.container,
          },
        ]}
      >
        <Ionicons
          name={
            hasUnread
              ? "notifications"
              : "notifications-outline"
          }
          size={dimensions.icon}
          color={appearance.icon}
        />

        {loading &&
          unreadCount === null && (
            <View
              style={styles.loadingIndicator}
            >
              <ActivityIndicator
                size="small"
                color="#176B60"
              />
            </View>
          )}

        {hasUnread && (
          <View
            style={[
              styles.badge,

              {
                minWidth:
                  dimensions.badge,

                height:
                  dimensions.badge,

                borderColor:
                  appearance.indicatorBorder,

                backgroundColor:
                  unavailable
                    ? "#718096"
                    : "#C53030",
              },
            ]}
          >
            <AppText
              variant="caption"
              color="#FFFFFF"
              style={{
                fontSize:
                  dimensions.font,

                lineHeight:
                  dimensions.font + 3,

                fontWeight: "700",
              }}
            >
              {formatBadgeCount(
                unreadCount
              )}
            </AppText>
          </View>
        )}

        {hasRecoveryUpdates && (
          <View
            style={[
              styles.recoveryIndicator,

              {
                borderColor:
                  appearance.indicatorBorder,
              },
            ]}
          >
            <Ionicons
              name="pulse"
              size={10}
              color="#122339"
            />
          </View>
        )}

        {unavailable && !hasUnread && (
          <View
            style={[
              styles.unavailableIndicator,

              {
                borderColor:
                  appearance.indicatorBorder,
              },
            ]}
          >
            <Ionicons
              name="alert"
              size={10}
              color="#FFFFFF"
            />
          </View>
        )}
      </View>

      {showLabel && (
        <View style={styles.labelContainer}>
          <AppText
            variant="label"
            color={appearance.text}
          >
            Notifications
          </AppText>

          {unavailable ? (
            <AppText
              variant="caption"
              color={
                variant === "dark"
                  ? "#CBD5E1"
                  : colors.text.muted
              }
            >
              Count unavailable
            </AppText>
          ) : hasRecoveryUpdates ? (
            <AppText
              variant="caption"
              color={
                variant === "dark"
                  ? "#C8F169"
                  : "#176B60"
              }
            >
              Recovery updates
            </AppText>
          ) : hasUnread ? (
            <AppText
              variant="caption"
              color={
                variant === "dark"
                  ? "#CBD5E1"
                  : colors.text.muted
              }
            >
              {unreadCount} unread
            </AppText>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    borderRadius: radius.lg,

    borderWidth: 1,

    overflow: "visible",
  },

  iconContainer: {
    position: "relative",

    alignItems: "center",

    justifyContent: "center",
  },

  badge: {
    position: "absolute",

    top: -4,

    right: -4,

    paddingHorizontal: 4,

    alignItems: "center",

    justifyContent: "center",

    borderRadius: radius.full,

    borderWidth: 2,
  },

  recoveryIndicator: {
    position: "absolute",

    bottom: 1,

    right: 1,

    width: 16,

    height: 16,

    borderRadius: 8,

    backgroundColor: "#C8F169",

    borderWidth: 2,

    alignItems: "center",

    justifyContent: "center",
  },

  unavailableIndicator: {
    position: "absolute",

    top: 1,

    right: 1,

    width: 15,

    height: 15,

    borderRadius: 8,

    backgroundColor: "#B7791F",

    borderWidth: 2,

    alignItems: "center",

    justifyContent: "center",
  },

  loadingIndicator: {
    position: "absolute",

    right: -3,

    bottom: -3,
  },

  labelContainer: {
    paddingRight: spacing.sm,

    gap: spacing.xxs,
  },
});

export default NotificationBell;