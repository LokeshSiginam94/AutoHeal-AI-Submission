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
  RefreshControl,
  useWindowDimensions,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useRouter,
  type Href,
} from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";

import { Image } from "expo-image";

import {
  AuthGuard,
  useAuth,
} from "../src/context/AuthContext";

import {
  getOrders,
} from "../src/services/api/orderService";

import AppText from "../src/components/common/AppText";
import Button from "../src/components/common/Button";
import Input from "../src/components/common/Input";
import Logo from "../src/components/common/Logo";

import {
  formatCurrency,
  formatDate,
} from "../src/utils/format";

import type {
  Order,
  OrderStatus,
  PaymentStatus,
} from "../src/types/order";

import {
  colors,
  spacing,
  radius,
} from "../src/theme";

// Order history filters

type OrderFilter =
  | "all"
  | "active"
  | "delivered"
  | "recovering"
  | "cancelled";

type IconName =
  React.ComponentProps<
    typeof Ionicons
  >["name"];

interface StatusAppearance {
  label: string;
  color: string;
  background: string;
  icon: IconName;
}

const PAGE_SIZE = 8;

// Short-lived, customer-scoped memory cache.
// Never persisted to browser storage.

type OrderHistorySnapshot = {
  customerId: string;
  orders: Order[];
  total: number;
  hasNextPage: boolean;
  updatedAt: string;
  cachedAt: number;
};

let orderHistoryCache: OrderHistorySnapshot | null = null;

const ORDER_CACHE_TTL = 60000;

function getOrderHistoryCache(customerId: string | null) {
  if (
    !customerId ||
    orderHistoryCache?.customerId !== customerId ||
    Date.now() - orderHistoryCache.cachedAt > ORDER_CACHE_TTL
  ) {
    orderHistoryCache = null;
    return null;
  }

  return orderHistoryCache;
}


const ACTIVE_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "packed",
  "shipped",
  "out_for_delivery",
];

const ORDER_FILTERS: {
  id: OrderFilter;
  label: string;
}[] = [
  {
    id: "all",
    label: "All orders",
  },
  {
    id: "active",
    label: "In progress",
  },
  {
    id: "delivered",
    label: "Delivered",
  },
  {
    id: "recovering",
    label: "Recovering",
  },
  {
    id: "cancelled",
    label: "Cancelled / refunded",
  },
];

// Order status appearance

const ORDER_APPEARANCE: Record<
  OrderStatus,
  StatusAppearance
> = {
  pending: {
    label: "Pending",
    color: "#B7791F",
    background: "#FFF5DD",
    icon: "time-outline",
  },

  confirmed: {
    label: "Confirmed",
    color: "#176B60",
    background: "#EAF5EF",
    icon: "checkmark-circle-outline",
  },

  processing: {
    label: "Processing",
    color: "#4263C7",
    background: "#EDF2FF",
    icon: "sync-outline",
  },

  packed: {
    label: "Packed",
    color: "#4263C7",
    background: "#EDF2FF",
    icon: "cube-outline",
  },

  shipped: {
    label: "Shipped",
    color: "#4263C7",
    background: "#EDF2FF",
    icon: "airplane-outline",
  },

  out_for_delivery: {
    label: "Out for delivery",
    color: "#176B60",
    background: "#EAF5EF",
    icon: "bicycle-outline",
  },

  delivered: {
    label: "Delivered",
    color: "#16845B",
    background: "#EAF7ED",
    icon: "checkmark-done-outline",
  },

  cancelled: {
    label: "Cancelled",
    color: "#C53030",
    background: "#FFF1F1",
    icon: "close-circle-outline",
  },

  failed: {
    label: "Failed",
    color: "#C53030",
    background: "#FFF1F1",
    icon: "alert-circle-outline",
  },

  recovering: {
    label: "Recovering",
    color: "#7554C8",
    background: "#F0EBFF",
    icon: "pulse-outline",
  },

  refunded: {
    label: "Refunded",
    color: "#526174",
    background: "#EDF1F5",
    icon: "return-down-back-outline",
  },
};

const PAYMENT_LABELS: Record<
  PaymentStatus,
  string
> = {
  pending: "Payment pending",
  processing: "Payment processing",
  authorized: "Payment authorized",
  paid: "Payment confirmed",
  failed: "Payment failed",
  recovering: "Payment recovering",
  refunded: "Payment refunded",
  partially_refunded: "Partially refunded",
};

// Order recovery detection

function isRecovering(
  order: Order
): boolean {
  return (
    order.status === "recovering" ||
    order.payment.status === "recovering"
  );
}

// Filter order history

function matchesFilter(
  order: Order,
  filter: OrderFilter
): boolean {
  switch (filter) {
    case "active":
      return ACTIVE_STATUSES.includes(
        order.status
      );

    case "delivered":
      return order.status === "delivered";

    case "recovering":
      return isRecovering(order);

    case "cancelled":
      return (
        order.status === "cancelled" ||
        order.status === "refunded"
      );

    default:
      return true;
  }
}

// Order status badge

function OrderStatusBadge({
  status,
}: {
  status: OrderStatus;
}) {
  const appearance =
    ORDER_APPEARANCE[status];

  return (
    <View
      style={[
        styles.statusBadge,
        {
          backgroundColor:
            appearance.background,
        },
      ]}
    >
      <Ionicons
        name={appearance.icon}
        size={16}
        color={appearance.color}
      />

      <AppText
        variant="caption"
        color={appearance.color}
      >
        {appearance.label}
      </AppText>
    </View>
  );
}

// Order statistics card

function OrderStat({
  title,
  value,
  icon,
  accent,
  background,
}: {
  title: string;
  value: number;
  icon: IconName;
  accent: string;
  background: string;
}) {
  return (
    <View style={styles.statCard}>
      <View
        style={[
          styles.statIcon,
          {
            backgroundColor: background,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={24}
          color={accent}
        />
      </View>

      <View style={styles.flexContent}>
        <AppText
          variant="h2"
          color={accent}
        >
          {value}
        </AppText>

        <AppText
          variant="caption"
          muted
        >
          {title}
        </AppText>
      </View>
    </View>
  );
}

// Product preview inside order card

function OrderProductPreview({
  item,
}: {
  item: Order["items"][number];
}) {
  const imageUrl =
    item.product.images.find(
      (image) => image.isPrimary
    )?.url ??
    item.product.images[0]?.url;

  const [imageFailed, setImageFailed] =
    useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  return (
    <View style={styles.productPreview}>
      <View style={styles.productImageBox}>
        {imageUrl && !imageFailed ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.productImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={0}
            onError={() => {
              setImageFailed(true);
            }}
          />
        ) : (
          <Ionicons
            name="cube-outline"
            size={28}
            color={colors.text.muted}
          />
        )}
      </View>

      <View style={styles.flexContent}>
        <AppText variant="label">
          {item.product.name}
        </AppText>

        <AppText
          variant="caption"
          muted
        >
          {item.product.brand}
          {" · "}
          Qty {item.quantity}
        </AppText>

        {item.variantName && (
          <AppText
            variant="caption"
            muted
          >
            {item.variantName}
          </AppText>
        )}
      </View>

      <AppText variant="label">
        {formatCurrency(item.totalPrice)}
      </AppText>
    </View>
  );
}

// Reusable customer order card

function OrderCard({
  order,
  onViewDetails,
  onViewRecovery,
}: {
  order: Order;
  onViewDetails: () => void;
  onViewRecovery: () => void;
}) {
  const recovering =
    isRecovering(order);

  const paymentConfirmed =
    order.payment.status === "paid";

  const totalQuantity =
    order.items.reduce(
      (total, item) =>
        total + item.quantity,
      0
    );

  return (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <View style={styles.flexContent}>
          <AppText
            variant="caption"
            muted
          >
            ORDER REFERENCE
          </AppText>

          <AppText
            variant="h3"
            selectable
          >
            #{order.orderNumber}
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            Placed on{" "}
            {formatDate(order.createdAt)}
          </AppText>
        </View>

        <OrderStatusBadge
          status={order.status}
        />
      </View>

      <View style={styles.divider} />

      {order.items
        .slice(0, 2)
        .map((item) => (
          <OrderProductPreview
            key={item.id}
            item={item}
          />
        ))}

      {order.items.length > 2 && (
        <AppText
          variant="caption"
          muted
        >
          + {order.items.length - 2} more
          product types
        </AppText>
      )}

      <View style={styles.divider} />

      <View style={styles.orderSummary}>
        <View style={styles.flexContent}>
          <AppText
            variant="caption"
            muted
          >
            Total order value
          </AppText>

          <AppText
            variant="h2"
            color={colors.brand.secondary}
          >
            {formatCurrency(
              order.summary.total,
              order.summary.currency
            )}
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            {totalQuantity} item(s)
          </AppText>
        </View>

        <View style={styles.paymentInfo}>
          <Ionicons
            name={
              paymentConfirmed
                ? "shield-checkmark-outline"
                : "card-outline"
            }
            size={20}
            color={
              paymentConfirmed
                ? colors.status.success
                : colors.text.muted
            }
          />

          <AppText
            variant="caption"
            color={
              paymentConfirmed
                ? colors.status.success
                : colors.text.secondary
            }
          >
            {
              PAYMENT_LABELS[
                order.payment.status
              ]
            }
          </AppText>
        </View>
      </View>

      {order.estimatedDelivery &&
        ACTIVE_STATUSES.includes(
          order.status
        ) && (
          <View style={styles.deliveryCard}>
            <Ionicons
              name="calendar-outline"
              size={20}
              color={colors.brand.secondary}
            />

            <View style={styles.flexContent}>
              <AppText variant="label">
                Estimated delivery
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                {
                  formatDate(
                    order.estimatedDelivery
                  )
                }
              </AppText>
            </View>
          </View>
        )}

      {recovering && (
        <View style={styles.recoveryCard}>
          <View style={styles.recoveryIcon}>
            <Ionicons
              name="pulse-outline"
              size={25}
              color="#7554C8"
            />
          </View>

          <View style={styles.flexContent}>
            <AppText
              variant="label"
              color="#7554C8"
            >
              Recovery in progress
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              This order has a recovery
              status. Check its recovery
              record before retrying
              the transaction.
            </AppText>
          </View>
        </View>
      )}

      {!recovering &&
        order.recoveryCount > 0 && (
          <View style={styles.recoveryHistory}>
            <Ionicons
              name="document-text-outline"
              size={20}
              color="#7554C8"
            />

            <AppText
              variant="bodySmall"
              color="#7554C8"
              style={styles.flexContent}
            >
              Recovery history available
              {" · "}
              {order.recoveryCount} recorded
              recovery event(s)
            </AppText>
          </View>
        )}

      <View style={styles.orderActions}>
        <Button
          title="View order details"
          variant="outline"
          onPress={onViewDetails}
          rightIcon={
            <Ionicons
              name="arrow-forward"
              size={18}
              color={colors.brand.secondary}
            />
          }
        />

        {order.recoveryId && (
          <Button
            title="View recovery"
            variant="ghost"
            onPress={onViewRecovery}
            leftIcon={
              <Ionicons
                name="pulse-outline"
                size={18}
                color="#7554C8"
              />
            }
          />
        )}
      </View>
    </View>
  );
}

// Main authenticated order history

function OrdersDashboard() {
  const router = useRouter();

  const auth = useAuth();

  const { width } =
    useWindowDimensions();

  const isMobile =
    width < 768;

  const isDesktop =
    width >= 1100;

  const customerId =
    auth.user?.id ?? null;

  const initialCache = getOrderHistoryCache(customerId);

  const [orders, setOrders] =
    useState<Order[]>(initialCache?.orders ?? []);

  const [filter, setFilter] =
    useState<OrderFilter>("all");

  const [search, setSearch] =
    useState("");

  const [loading, setLoading] =
    useState(!initialCache);

  const [refreshing, setRefreshing] =
    useState(false);

  const [loadingMore, setLoadingMore] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [notice, setNotice] =
    useState<string | null>(null);

  const [page, setPage] =
    useState(1);

  const [total, setTotal] =
    useState(initialCache?.total ?? 0);

  const [hasNextPage, setHasNextPage] =
    useState(initialCache?.hasNextPage ?? false);

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(
      initialCache?.updatedAt ?? null
    );

  const requestController =
    useRef<AbortController | null>(
      null
    );

  const requestVersion =
    useRef(0);

  // Load authenticated customer orders.
  // No fabricated orders or demo fallback.

  const loadOrders = useCallback(
    async (
      requestedPage = 1,
      mode:
        | "initial"
        | "refresh"
        | "more" = "initial"
    ): Promise<void> => {
      if (!customerId) {
        setOrders([]);
        setLoading(false);
        return;
      }

      requestController.current?.abort();

      const controller =
        new AbortController();

      requestController.current =
        controller;

      const version =
        ++requestVersion.current;

      setLoading(
        mode === "initial" &&
        !getOrderHistoryCache(customerId)
      );

      setRefreshing(mode === "refresh");

      setLoadingMore(mode === "more");

      setError(null);
      setNotice(null);

      try {
        const response =
          await getOrders(
            {
              page: requestedPage,
              limit: PAGE_SIZE,
            },
            {
              signal: controller.signal,
              timeout: 30000,
              retry: false,
            }
          );

        if (
          controller.signal.aborted ||
          version !== requestVersion.current
        ) {
          return;
        }

        // Defense-in-depth identity check.
        // Backend authorization is still required.

        const unexpectedOwner =
          response.orders.some(
            (order) =>
              order.userId !== customerId
          );

        if (unexpectedOwner) {
          orderHistoryCache = null;
          setOrders([]);

          setTotal(0);

          setHasNextPage(false);

          throw new Error(
            "Order ownership verification failed."
          );
        }

        setOrders((previous) => {
          const combined =
            mode === "more"
              ? [
                  ...previous,
                  ...response.orders,
                ]
              : response.orders;

          const uniqueOrders =
            new Map<string, Order>();

          for (const order of combined) {
            uniqueOrders.set(
              order.id,
              order
            );
          }

          return Array.from(
            uniqueOrders.values()
          ).sort(
            (first, second) =>
              new Date(
                second.createdAt
              ).getTime() -
              new Date(
                first.createdAt
              ).getTime()
          );
        });

        setPage(response.page);

        setTotal(response.total);

        setHasNextPage(
          response.hasNextPage
        );

        const updatedAt = new Date().toISOString();

        setLastUpdated(updatedAt);

        if (requestedPage === 1) {
          orderHistoryCache = {
            customerId,
            orders: response.orders,
            total: response.total,
            hasNextPage: response.hasNextPage,
            updatedAt,
            cachedAt: Date.now(),
          };
        }
      } catch (requestError) {
        if (
          controller.signal.aborted ||
          version !== requestVersion.current
        ) {
          return;
        }

        // Fail closed on authorization or invalid data.
        // Only temporary network/service failures may
        // retain previously verified order history.

        const status =
          typeof requestError === "object" &&
          requestError !== null &&
          "statusCode" in requestError
            ? Number(requestError.statusCode)
            : -1;

        // AUTOHEAL_ORDERS_DIAGNOSTICS_V1

        const errorName =
          requestError instanceof Error
            ? requestError.name
            : "UnknownError";

        const errorMessage =
          requestError instanceof Error
            ? requestError.message
            : "Unknown order request failure";

        const errorCode =
          typeof requestError === "object" &&
          requestError !== null &&
          "code" in requestError
            ? String(requestError.code)
            : "UNKNOWN";

        const authorizationFailure =
          status === 401 ||
          status === 403 ||
          /unauthorized|forbidden|authentication|access token|session expired/i
            .test(errorMessage);

        const validationFailure =
          /ownership|validation|invalid response|invalid order|malformed/i
            .test(errorMessage);

        const temporaryFailure =
          !authorizationFailure &&
          !validationFailure &&
          (
            status === 0 ||
            status === 408 ||
            status === 429 ||
            status >= 500
          );

        if (__DEV__) {
          console.warn("[AutoHeal Orders]", {
            name: errorName,
            statusCode: status,
            code: errorCode,
            page: requestedPage,
            mode,
            temporaryFailure,
            authorizationFailure,
            validationFailure,
          });

          // Do not print raw response bodies,
          // tokens or customer payment information.
        }

        if (!temporaryFailure) {
          orderHistoryCache = null;
          setOrders([]);
          setTotal(0);
          setPage(1);
          setHasNextPage(false);
          setLastUpdated(null);
        }

        if (authorizationFailure) {
          setError(
            "Your session could not be verified. Please sign in again."
          );
        } else if (validationFailure) {
          setError(
            "Order information could not be verified. Please refresh or contact support."
          );
        } else if (status === 408 || status === 0) {
          setError(
            "The order service could not be reached. Please check your connection and try again."
          );
        } else if (status === 429) {
          setError(
            "Too many requests. Please wait briefly and try again."
          );
        } else if (status >= 500) {
          setError(
            "The order service is temporarily unavailable. Your transaction records have not been changed."
          );
        } else {
          setError(
            "Your orders could not be refreshed. Please try again."
          );
        }
      } finally {
        if (
          !controller.signal.aborted &&
          version === requestVersion.current
        ) {
          setLoading(false);

          setRefreshing(false);

          setLoadingMore(false);
        }
      }
    },
    [customerId]
  );

  // Load orders on screen entry.
  // Cancel requests when leaving.

  useEffect(() => {
    const cached = getOrderHistoryCache(customerId);

    setOrders(cached?.orders ?? []);
    setPage(1);
    setTotal(cached?.total ?? 0);
    setHasNextPage(cached?.hasNextPage ?? false);
    setLastUpdated(cached?.updatedAt ?? null);

    void loadOrders(
      1,
      cached ? "refresh" : "initial"
    );

    return () => {
      requestVersion.current += 1;

      requestController.current?.abort();
    };
  }, [loadOrders, customerId]);

  // Filter and search loaded orders

  const displayedOrders =
    useMemo(() => {
      const query =
        search.trim().toLowerCase();

      return orders.filter(
        (order) => {
          if (
            !matchesFilter(
              order,
              filter
            )
          ) {
            return false;
          }

          if (!query) {
            return true;
          }

          return (
            order.orderNumber
              .toLowerCase()
              .includes(query) ||

            order.items.some(
              (item) =>
                item.product.name
                  .toLowerCase()
                  .includes(query) ||

                item.product.brand
                  .toLowerCase()
                  .includes(query)
            )
          );
        }
      );
    }, [
      orders,
      filter,
      search,
    ]);

  const activeCount =
    orders.filter(
      (order) =>
        ACTIVE_STATUSES.includes(
          order.status
        )
    ).length;

  const deliveredCount =
    orders.filter(
      (order) =>
        order.status === "delivered"
    ).length;

  const recoveringCount =
    orders.filter(
      isRecovering
    ).length;

  const busy =
    loading ||
    refreshing ||
    loadingMore;

  // Navigation handlers

  function handleHome(): void {
    router.replace("/");
  }

  function handleProfile(): void {
    router.push(
      "/profile" as Href
    );
  }

  function handleOrderDetails(
    order: Order
  ): void {
    if (!order.id) {
      setNotice("Order details are unavailable.");
      return;
    }

    router.push({
      pathname: "/order/[id]",
      params: {
        id: String(order.id),
      },
    } as Href);
  }

  function handleRecovery(
    order: Order
  ): void {
    if (!order.recoveryId) {
      setNotice("Recovery information is unavailable.");
      return;
    }

    router.push({
      pathname: "/recovery/[id]",
      params: {
        id: String(order.recoveryId),
      },
    } as Href);
  }

  // Refresh order history

  function handleRefresh(): void {
    if (busy) {
      return;
    }

    void loadOrders(
      1,
      "refresh"
    );
  }

  function handleLoadMore(): void {
    if (
      busy ||
      !hasNextPage
    ) {
      return;
    }

    void loadOrders(
      page + 1,
      "more"
    );
  }

  // Premium order history hero

  function renderHero() {
    return (
      <LinearGradient
        colors={[
          "#0B1829",
          "#122339",
          "#176B60",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroOrbit} />

        <View
          style={[
            styles.heroContent,

            isMobile &&
              styles.heroContentMobile,
          ]}
        >
          <View style={styles.heroText}>
            <View style={styles.heroBadge}>
              <View style={styles.heroDot} />

              <AppText
                variant="caption"
                color="#C8F169"
              >
                YOUR PURCHASE JOURNEY
              </AppText>
            </View>

            <AppText
              variant="hero"
              color="#FFFFFF"
            >
              Every order.
            </AppText>

            <AppText
              variant="hero"
              color="#C8F169"
            >
              Every step.
            </AppText>

            <AppText
              variant="body"
              color="#C7D8DD"
              style={styles.heroDescription}
            >
              Track your purchases,
              follow payment status and
              explore available recovery
              information in one place.
            </AppText>
          </View>

          <View style={styles.heroArtwork}>
            <View style={styles.heroIconOuter}>
              <View style={styles.heroIconInner}>
                <Ionicons
                  name="cube-outline"
                  size={65}
                  color="#C8F169"
                />
              </View>
            </View>

            <View style={styles.heroArtworkBadge}>
              <Ionicons
                name="pulse-outline"
                size={19}
                color="#176B60"
              />

              <AppText
                variant="label"
                color="#122339"
              >
                Resilient by design
              </AppText>
            </View>
          </View>
        </View>
      </LinearGradient>
    );
  }

  // Loaded order statistics

  function renderStatistics() {
    return (
      <View style={styles.statistics}>
        <View
          style={
            isMobile
              ? styles.statMobile
              : styles.statDesktop
          }
        >
          <OrderStat
            title="Total orders"
            value={total}
            icon="receipt-outline"
            accent="#176B60"
            background="#EAF5EF"
          />
        </View>

        <View
          style={
            isMobile
              ? styles.statMobile
              : styles.statDesktop
          }
        >
          <OrderStat
            title="In progress (loaded)"
            value={activeCount}
            icon="cube-outline"
            accent="#4263C7"
            background="#EDF2FF"
          />
        </View>

        <View
          style={
            isMobile
              ? styles.statMobile
              : styles.statDesktop
          }
        >
          <OrderStat
            title="Delivered (loaded)"
            value={deliveredCount}
            icon="checkmark-done-outline"
            accent="#16845B"
            background="#EAF7ED"
          />
        </View>

        <View
          style={
            isMobile
              ? styles.statMobile
              : styles.statDesktop
          }
        >
          <OrderStat
            title="Recovering (loaded)"
            value={recoveringCount}
            icon="pulse-outline"
            accent="#7554C8"
            background="#F0EBFF"
          />
        </View>
      </View>
    );
  }

  // Search and filters

  function renderToolbar() {
    return (
      <View style={styles.toolbar}>
        <View style={styles.toolbarHeading}>
          <View style={styles.flexContent}>
            <AppText
              variant="overline"
              color={colors.brand.secondary}
            >
              ORDER MANAGEMENT
            </AppText>

            <AppText variant="h2">
              Your orders
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              Showing {displayedOrders.length}
              {" of "}
              {orders.length} loaded orders
            </AppText>
          </View>

          <Button
            title="Refresh"
            variant="outline"
            loading={refreshing}
            disabled={busy}
            onPress={handleRefresh}
            leftIcon={
              <Ionicons
                name="refresh-outline"
                size={19}
                color={colors.brand.secondary}
              />
            }
          />
        </View>

        <Input
          placeholder="Search loaded orders or products"
          value={search}
          maxLength={100}
          autoCapitalize="none"
          onChangeText={setSearch}
          leftIcon={
            <Ionicons
              name="search-outline"
              size={21}
              color={colors.text.muted}
            />
          }
        />

        <View style={styles.filterRow}>
          {ORDER_FILTERS.map(
            (option) => {
              const active =
                filter === option.id;

              const count =
                orders.filter(
                  (order) =>
                    matchesFilter(
                      order,
                      option.id
                    )
                ).length;

              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: active,
                  }}
                  onPress={() => {
                    setFilter(option.id);
                  }}
                  style={[
                    styles.filterButton,

                    active &&
                      styles.filterActive,
                  ]}
                >
                  <AppText
                    variant="label"
                    color={
                      active
                        ? "#FFFFFF"
                        : colors.text.primary
                    }
                  >
                    {option.label} ({count})
                  </AppText>
                </Pressable>
              );
            }
          )}
        </View>

        {hasNextPage && (
          <AppText
            variant="caption"
            muted
          >
            Search and filters apply to
            loaded orders. Load more to
            include additional purchases.
          </AppText>
        )}
      </View>
    );
  }

  // Loading state

  function renderLoading() {
    return (
      <View style={styles.stateCard}>
        <ActivityIndicator
          size="large"
          color={colors.brand.secondary}
        />

        <AppText variant="h3">
          Loading your orders...
        </AppText>

        <AppText
          variant="bodySmall"
          muted
          align="center"
        >
          Connecting to the order service.
        </AppText>
      </View>
    );
  }

  // Error state

  function renderError() {
    if (!error) {
      return null;
    }

    return (
      <View
        accessibilityRole="alert"
        style={styles.errorCard}
      >
        <View style={styles.errorIcon}>
          <Ionicons
            name="cloud-offline-outline"
            size={32}
            color={colors.status.warning}
          />
        </View>

        <View style={styles.flexContent}>
          <AppText variant="h3">
            Unable to refresh orders
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            {error}
          </AppText>

          {orders.length > 0 && (
            <AppText
              variant="caption"
              color={colors.status.warning}
            >
              Previously loaded orders may
              not reflect the latest status.
            </AppText>
          )}

          <Button
            title="Try again"
            variant="outline"
            disabled={busy}
            onPress={handleRefresh}
          />
        </View>
      </View>
    );
  }

  // Empty order history

  function renderEmpty() {
    const filtered =
      filter !== "all" ||
      search.trim().length > 0;

    return (
      <View style={styles.stateCard}>
        <View style={styles.emptyIconOuter}>
          <View style={styles.emptyIconInner}>
            <Ionicons
              name={
                filtered
                  ? "search-outline"
                  : "receipt-outline"
              }
              size={48}
              color={colors.brand.secondary}
            />
          </View>
        </View>

        <AppText
          variant="h2"
          align="center"
        >
          {
            filtered
              ? "No matching loaded orders"
              : "Your journey starts here."
          }
        </AppText>

        <AppText
          variant="body"
          muted
          align="center"
          style={styles.emptyDescription}
        >
          {
            filtered
              ? "Try another filter, search term or load additional orders."
              : "Once you complete a purchase, your order history and available tracking information will appear here."
          }
        </AppText>

        <Button
          title={
            filtered
              ? "Clear filters"
              : "Start shopping"
          }
          size="lg"
          onPress={() => {
            if (filtered) {
              setFilter("all");

              setSearch("");
            } else {
              handleHome();
            }
          }}
        />
      </View>
    );
  }

  // Main screen

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AutoHeal homepage"
          onPress={handleHome}
        >
          <Logo size={28} />
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to shop"
            onPress={handleHome}
            style={styles.headerButton}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color={colors.brand.secondary}
            />

            {!isMobile && (
              <AppText
                variant="label"
                color={colors.brand.secondary}
              >
                Back to shop
              </AppText>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My account"
            onPress={handleProfile}
            style={styles.profileButton}
          >
            <Ionicons
              name="person-outline"
              size={23}
              color={colors.brand.secondary}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={
              colors.brand.secondary
            }
          />
        }
      >
        <View style={styles.container}>
          <View style={styles.breadcrumb}>
            <Pressable
              accessibilityRole="button"
              onPress={handleHome}
            >
              <AppText
                variant="caption"
                muted
              >
                Home
              </AppText>
            </Pressable>

            <Ionicons
              name="chevron-forward"
              size={14}
              color={colors.text.muted}
            />

            <Pressable
              accessibilityRole="button"
              onPress={handleProfile}
            >
              <AppText
                variant="caption"
                muted
              >
                My account
              </AppText>
            </Pressable>

            <Ionicons
              name="chevron-forward"
              size={14}
              color={colors.text.muted}
            />

            <AppText
              variant="caption"
              color={colors.brand.secondary}
            >
              Orders
            </AppText>
          </View>

          {renderHero()}

          {refreshing && !loading && (
            <View style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              padding: 12,
              backgroundColor: "#EAF5EF",
              borderRadius: 12,
            }}>
              <ActivityIndicator
                size="small"
                color="#176B60"
              />
              <AppText variant="caption" color="#176B60">
                Updating your order history...
              </AppText>
            </View>
          )}

          {loading ? (
            renderLoading()
          ) : (
            <>
              {renderError()}

              {(!error ||
                orders.length > 0) && (
                <>
                  {renderStatistics()}

                  {renderToolbar()}

                  {notice && (
                    <View style={styles.noticeCard}>
                      <Ionicons
                        name="information-circle-outline"
                        size={23}
                        color={colors.brand.secondary}
                      />

                      <AppText
                        variant="bodySmall"
                        style={styles.flexContent}
                      >
                        {notice}
                      </AppText>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Dismiss notice"
                        onPress={() => {
                          setNotice(null);
                        }}
                      >
                        <Ionicons
                          name="close"
                          size={21}
                          color={colors.text.muted}
                        />
                      </Pressable>
                    </View>
                  )}

                  {displayedOrders.length > 0 ? (
                    <View style={styles.orderGrid}>
                      {displayedOrders.map(
                        (order) => (
                          <View
                            key={order.id}
                            style={{
                              width:
                                isDesktop
                                  ? "49%"
                                  : "100%",
                            }}
                          >
                            <OrderCard
                              order={order}
                              onViewDetails={() => {
                                handleOrderDetails(
                                  order
                                );
                              }}
                              onViewRecovery={() => {
                                handleRecovery(
                                  order
                                );
                              }}
                            />
                          </View>
                        )
                      )}
                    </View>
                  ) : (
                    renderEmpty()
                  )}

                  {hasNextPage && (
                    <View style={styles.pagination}>
                      <AppText
                        variant="caption"
                        muted
                      >
                        {orders.length} of {total}
                        {" "}orders loaded
                      </AppText>

                      <Button
                        title="Load more orders"
                        variant="outline"
                        loading={loadingMore}
                        disabled={busy}
                        onPress={handleLoadMore}
                      />
                    </View>
                  )}

                  {lastUpdated && (
                    <AppText
                      variant="caption"
                      muted
                      align="center"
                    >
                      Last refreshed:{" "}
                      {
                        new Date(
                          lastUpdated
                        ).toLocaleString()
                      }
                    </AppText>
                  )}
                </>
              )}
            </>
          )}

          <View style={styles.reliabilityCard}>
            <View style={styles.reliabilityIcon}>
              <Ionicons
                name="shield-checkmark-outline"
                size={32}
                color={colors.brand.secondary}
              />
            </View>

            <View style={styles.flexContent}>
              <AppText
                variant="overline"
                color={colors.brand.secondary}
              >
                THE AUTOHEAL DIFFERENCE
              </AppText>

              <AppText variant="h3">
                Transparency at every step.
              </AppText>

              <AppText
                variant="bodySmall"
                muted
              >
                AutoHeal is designed to
                detect workflow failures,
                coordinate recovery and
                verify transaction outcomes.
                Recovery evidence depends on
                the connected backend.
              </AppText>
            </View>
          </View>

          <View style={styles.footer}>
            <Logo size={24} />

            <AppText
              variant="caption"
              muted
              align="center"
            >
              Good things. Zero worries.
            </AppText>

            <AppText
              variant="caption"
              muted
              align="center"
            >
              Built for people.
              Designed for resilience.
            </AppText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Protected customer order route

export default function OrdersScreen() {
  const router = useRouter();

  const auth = useAuth();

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
      <OrdersDashboard
        key={
          auth.user?.id ??
          "unauthenticated"
        }
      />
    </AuthGuard>
  );
}

// Premium AutoHeal order history styles

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor:
      colors.background.secondary,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.base,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor:
      colors.border.light,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },

  headerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },

  profileButton: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor:
      colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.xl,
  },

  container: {
    width: "100%",
    maxWidth: 1280,
    alignSelf: "center",
    gap: spacing.xl,
  },

  breadcrumb: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  hero: {
    overflow: "hidden",
    padding: spacing["2xl"],
    borderRadius: radius["3xl"],
  },

  heroOrbit: {
    position: "absolute",
    width: 620,
    height: 620,
    borderRadius: 310,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.16)",
    top: -300,
    right: -200,
  },

  heroContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing["2xl"],
  },

  heroContentMobile: {
    flexDirection: "column",
    alignItems: "flex-start",
  },

  heroText: {
    flex: 1,
    gap: spacing.sm,
  },

  heroBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(200,241,105,0.10)",
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.18)",
    marginBottom: spacing.base,
  },

  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#C8F169",
  },

  heroDescription: {
    maxWidth: 520,
    lineHeight: 25,
    marginTop: spacing.base,
  },

  heroArtwork: {
    alignSelf: "center",
    alignItems: "center",
    gap: spacing.base,
  },

  heroIconOuter: {
    width: 176,
    height: 176,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.20)",
    alignItems: "center",
    justifyContent: "center",
  },

  heroIconInner: {
    width: 128,
    height: 128,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(200,241,105,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  heroArtworkBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.full,
    backgroundColor: "#C8F169",
  },

  statistics: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.md,
  },

  statMobile: {
    width: "49%",
  },

  statDesktop: {
    width: "24%",
  },

  statCard: {
    flex: 1,
    minHeight: 110,
    gap: spacing.md,
    padding: spacing.base,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  statIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },

  flexContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  toolbar: {
    gap: spacing.lg,
    padding: spacing.lg,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  toolbarHeading: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.base,
  },

  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  filterButton: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    backgroundColor:
      colors.background.secondary,
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  filterActive: {
    backgroundColor:
      colors.brand.secondary,
    borderColor:
      colors.brand.secondary,
  },

  orderGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.base,
  },

  orderCard: {
    flex: 1,
    gap: spacing.base,
    padding: spacing.lg,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  orderHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },

  divider: {
    width: "100%",
    height: 1,
    backgroundColor:
      colors.border.light,
  },

  productPreview: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  productImageBox: {
    width: 68,
    height: 68,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor:
      colors.background.secondary,
    alignItems: "center",
    justifyContent: "center",
  },

  productImage: {
    width: "100%",
    height: "100%",
  },

  orderSummary: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  paymentInfo: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor:
      colors.background.secondary,
  },

  deliveryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor:
      colors.brand.light,
    borderRadius: radius.lg,
  },

  recoveryCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#F0EBFF",
    borderWidth: 1,
    borderColor: "#DDD0FA",
  },

  recoveryIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.lg,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  recoveryHistory: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: "#F7F3FF",
    borderRadius: radius.lg,
  },

  orderActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  stateCard: {
    minHeight: 200,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
    padding: spacing["2xl"],
    backgroundColor: "#FFFFFF",
    borderRadius: radius["3xl"],
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  emptyIconOuter: {
    width: 132,
    height: 132,
    borderRadius: radius.full,
    backgroundColor: "#F1F8F3",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyIconInner: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    backgroundColor:
      colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyDescription: {
    maxWidth: 440,
    lineHeight: 25,
  },

  errorCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.base,
    padding: spacing.lg,
    backgroundColor: "#FFF9ED",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: "#F0DFB6",
  },

  errorIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.xl,
    backgroundColor: "#FFF0CC",
    alignItems: "center",
    justifyContent: "center",
  },

  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    backgroundColor:
      colors.brand.light,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "#D5E8DC",
  },

  pagination: {
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.xl,
  },

  reliabilityCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.base,
    padding: spacing.xl,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  reliabilityIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.xl,
    backgroundColor:
      colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  footer: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing["3xl"],
    borderTopWidth: 1,
    borderTopColor:
      colors.border.light,
  },
});