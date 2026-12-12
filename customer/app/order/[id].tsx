import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useRouter,
  useLocalSearchParams,
  type Href,
} from "expo-router";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";

import {
  AuthGuard,
  useAuth,
} from "../../src/context/AuthContext";

import {
  getOrderById,
} from "../../src/services/api/orderService";

import AppText from "../../src/components/common/AppText";
import Button from "../../src/components/common/Button";
import Logo from "../../src/components/common/Logo";

import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatStatus,
} from "../../src/utils/format";

import type {
  Order,
  OrderStatus,
} from "../../src/types/order";

import {
  colors,
  spacing,
  radius,
} from "../../src/theme";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

const DELIVERY_STEPS: {
  status: OrderStatus;
  title: string;
  icon: IconName;
}[] = [
  {
    status: "confirmed",
    title: "Order confirmed",
    icon: "checkmark-circle-outline",
  },
  {
    status: "processing",
    title: "Preparing your order",
    icon: "sync-outline",
  },
  {
    status: "packed",
    title: "Packed",
    icon: "cube-outline",
  },
  {
    status: "shipped",
    title: "Shipped",
    icon: "airplane-outline",
  },
  {
    status: "out_for_delivery",
    title: "Out for delivery",
    icon: "bicycle-outline",
  },
  {
    status: "delivered",
    title: "Delivered",
    icon: "checkmark-done-outline",
  },
];

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: IconName;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name={icon}
            size={23}
            color="#176B60"
          />
        </View>

        <AppText variant="h3">
          {title}
        </AppText>
      </View>

      <View style={styles.divider} />

      {children}
    </View>
  );
}

function DetailRow({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <View style={styles.detailRow}>
      <AppText
        variant="bodySmall"
        muted
        style={styles.flex}
      >
        {label}
      </AppText>

      <AppText
        variant="label"
        color={
          accent
            ? "#176B60"
            : colors.text.primary
        }
        style={styles.detailValue}
        selectable
      >
        {value}
      </AppText>
    </View>
  );
}

function OrderProduct({
  item,
  currency,
}: {
  item: Order["items"][number];
  currency: string;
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
    <View style={styles.productRow}>
      <View style={styles.productImageBox}>
        {imageUrl && !imageFailed ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.productImage}
            contentFit="cover"
            onError={() => {
              setImageFailed(true);
            }}
          />
        ) : (
          <Ionicons
            name="cube-outline"
            size={30}
            color={colors.text.muted}
          />
        )}
      </View>

      <View style={styles.flex}>
        <AppText variant="label">
          {item.product.name}
        </AppText>

        <AppText
          variant="caption"
          muted
        >
          {item.product.brand}
          {" · Qty "}
          {item.quantity}
        </AppText>

        {item.variantName && (
          <AppText
            variant="caption"
            muted
          >
            {item.variantName}
          </AppText>
        )}

        <AppText
          variant="caption"
          muted
        >
          {formatCurrency(
            item.unitPrice,
            currency
          )} each
        </AppText>
      </View>

      <AppText variant="label">
        {formatCurrency(
          item.totalPrice,
          currency
        )}
      </AppText>
    </View>
  );
}

const DELIVERY_HOURS = [0, 0.5, 4, 12, 42, 48];

function getDemoDeliveryStart(order: Order): number | null {
  if (order.status !== "confirmed") return null;

  const eligiblePayment =
    order.payment.status === "paid" ||
    (
      String(order.payment.method) === "cash_on_delivery" &&
      order.payment.status === "pending"
    );

  if (!eligiblePayment) return null;

  const confirmed = order.timeline.find(
    (event) => event.status === "confirmed"
  );

  if (!confirmed) return null;

  const start = Date.parse(confirmed.timestamp);

  return Number.isFinite(start) && start <= Date.now()
    ? start
    : null;
}

function DeliveryTimeline({
  order,
}: {
  order: Order;
}) {
  const [now, setNow] = useState(Date.now());

  const demoStart = getDemoDeliveryStart(order);

  useEffect(() => {
    if (demoStart === null) return;

    const timer = setInterval(() => {
      setNow(Date.now());
    }, 2000);

    return () => clearInterval(timer);
  }, [demoStart]);

  const elapsedHours =
    demoStart === null
      ? 0
      : Math.max(0, now - demoStart) / 3600000;

  const simulatedIndex = DELIVERY_HOURS.reduce(
    (current, hours, index) =>
      elapsedHours >= hours ? index : current,
    0
  );

  const currentIndex =
    demoStart !== null
      ? simulatedIndex
      : DELIVERY_STEPS.findIndex(
          (step) => step.status === order.status
        );

  const recordedStatuses =
    new Set(
      order.timeline.map(
        (event) => event.status
      )
    );

  return (
    <View style={styles.timeline}>
      {demoStart !== null && (
        <View style={styles.deliveryBox}>
          <Ionicons
            name="time-outline"
            size={25}
            color="#176B60"
          />

          <View style={styles.flex}>
            <AppText variant="label" color="#176B60">
              SIMULATED DELIVERY
            </AppText>

            <AppText variant="caption" muted>
              {simulatedIndex === 5
                ? "Demo delivery journey completed."
                : (DELIVERY_STEPS[simulatedIndex]?.title ?? "Preparing your order")}

              {" | "}
              Automatic 48-hour schedule.
              No physical shipment is implied.
            </AppText>
          </View>
        </View>
      )}

      {DELIVERY_STEPS.map(
        (step, index) => {
          const completed =
            recordedStatuses.has(
              step.status
            ) ||
            (
              currentIndex >= 0 &&
              index <= currentIndex
            );

          const current =
            index === currentIndex;

          const event =
            order.timeline.find(
              (entry) =>
                entry.status === step.status
            );

          return (
            <View
              key={step.status}
              style={styles.timelineRow}
            >
              <View style={styles.timelineRail}>
                <View
                  style={[
                    styles.timelineNode,
                    completed &&
                      styles.timelineNodeDone,
                    current &&
                      styles.timelineNodeCurrent,
                  ]}
                >
                  <Ionicons
                    name={
                      completed && !current
                        ? "checkmark"
                        : step.icon
                    }
                    size={19}
                    color={
                      completed
                        ? "#FFFFFF"
                        : colors.text.muted
                    }
                  />
                </View>

                {index <
                  DELIVERY_STEPS.length - 1 && (
                    <View
                      style={[
                        styles.timelineLine,
                        completed &&
                          styles.timelineLineDone,
                      ]}
                    />
                  )}
              </View>

              <View style={styles.timelineContent}>
                <AppText
                  variant="label"
                  color={
                    completed
                      ? colors.text.primary
                      : colors.text.muted
                  }
                >
                  {step.title}
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  {event
                    ? formatDateTime(
                        event.timestamp
                      )
                    : demoStart !== null
                      ? (
                          completed
                            ? "Simulated: "
                            : "Scheduled: "
                        ) +
                        formatDateTime(
                          new Date(
                            demoStart +
                            (DELIVERY_HOURS[index] ?? 0) * 3600000
                          ).toISOString()
                        )
                      : current
                        ? "Current order status"
                        : completed
                          ? "Previous delivery stage"
                          : "Awaiting update"}
                </AppText>
              </View>
            </View>
          );
        }
      )}
    </View>
  );
}

function OrderDetailsDashboard({
  orderId,
  customerId,
}: {
  orderId: string;
  customerId: string;
}) {
  const router = useRouter();

  const { width } =
    useWindowDimensions();

  const desktop =
    width >= 1050;

  const [order, setOrder] =
    useState<Order | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [notice, setNotice] =
    useState<string | null>(null);

  const backgroundBusy = useRef(false);

  const controllerRef =
    useRef<AbortController | null>(
      null
    );

  const versionRef =
    useRef(0);

  const loadOrder = useCallback(
    async (
      refresh = false,
      background = false
    ): Promise<void> => {
      if (background && backgroundBusy.current) return;

      backgroundBusy.current = true;
      controllerRef.current?.abort();

      const controller =
        new AbortController();

      controllerRef.current =
        controller;

      const version =
        ++versionRef.current;

      if (!background) {
        setLoading(!refresh);
        setRefreshing(refresh);
        setError(null);
      }

      if (
        !/^[A-Za-z0-9_-]{1,128}$/.test(
          orderId
        )
      ) {
        setOrder(null);
        setError(
          "Invalid order reference."
        );
        setLoading(false);
        setRefreshing(false);
        backgroundBusy.current = false;
        return;
      }

      try {
        const result =
          await getOrderById(
            orderId,
            {
              signal: controller.signal,
            }
          );

        if (
          controller.signal.aborted ||
          version !== versionRef.current
        ) {
          return;
        }

        if (
          !result ||
          result.id !== orderId ||
          result.userId !== customerId
        ) {
          setOrder(null);

          setError(
            "This order is unavailable."
          );

          return;
        }

        setOrder(result);
        setError(null);
      } catch {
        if (
          controller.signal.aborted ||
          version !== versionRef.current
        ) {
          return;
        }

        setOrder(null);

        setError(
          "Order details could not be loaded. Please check your connection and try again."
        );
      } finally {
        if (
          !controller.signal.aborted &&
          version === versionRef.current
        ) {
          setLoading(false);
          setRefreshing(false);
          backgroundBusy.current = false;
        }
      }
    },
    [orderId, customerId]
  );

  useEffect(() => {
    setOrder(null);

    void loadOrder();

    return () => {
      versionRef.current += 1;

      controllerRef.current?.abort();
    };
  }, [loadOrder]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!backgroundBusy.current) {
        void loadOrder(true, true);
      }
    }, 10000);

    return () => clearInterval(timer);
  }, [loadOrder]);

  function handleBack(): void {
    router.replace(
      "/orders" as Href
    );
  }

  function renderHero(
    currentOrder: Order
  ) {
    const recovering =
      currentOrder.status ===
        "recovering" ||
      currentOrder.payment.status ===
        "recovering";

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

        <View style={styles.heroLabel}>
          <Ionicons
            name="receipt-outline"
            size={18}
            color="#C8F169"
          />

          <AppText
            variant="caption"
            color="#C8F169"
          >
            YOUR ORDER JOURNEY
          </AppText>
        </View>

        <AppText
          variant="h1"
          color="#FFFFFF"
          selectable
        >
          #{currentOrder.orderNumber}
        </AppText>

        <AppText
          variant="body"
          color="#C7D8DD"
        >
          Placed on{" "}
          {formatDate(
            currentOrder.createdAt
          )}
        </AppText>

        <View style={styles.heroBottom}>
          <View style={styles.heroStatus}>
            <Ionicons
              name={
                recovering
                  ? "pulse-outline"
                  : "cube-outline"
              }
              size={20}
              color="#122339"
            />

            <AppText
              variant="label"
              color="#122339"
            >
              {formatStatus(
                currentOrder.status
              )}
            </AppText>
          </View>

          <View>
            <AppText
              variant="caption"
              color="#C7D8DD"
            >
              Order total
            </AppText>

            <AppText
              variant="h2"
              color="#C8F169"
            >
              {formatCurrency(
                currentOrder.summary.total,
                currentOrder.summary.currency
              )}
            </AppText>
          </View>
        </View>
      </LinearGradient>
    );
  }

  function renderRecovery(
    currentOrder: Order
  ) {
    const recovering =
      currentOrder.status ===
        "recovering" ||
      currentOrder.payment.status ===
        "recovering";

    return (
      <View style={styles.recoveryCard}>
        <View style={styles.recoveryHeader}>
          <View style={styles.recoveryIcon}>
            <Ionicons
              name="pulse-outline"
              size={30}
              color="#7554C8"
            />
          </View>

          <View style={styles.flex}>
            <AppText
              variant="overline"
              color="#7554C8"
            >
              AUTOHEAL RECOVERY
            </AppText>

            <AppText variant="h3">
              {recovering
                ? "Recovery in progress"
                : "Recovery evidence"}
            </AppText>
          </View>
        </View>

        <AppText
          variant="bodySmall"
          muted
        >
          {recovering
            ? "Your order has an active recovery status. Do not repeat the payment until the transaction outcome is confirmed."
            : currentOrder.recoveryId
              ? "A recovery reference is associated with this order. Verification evidence must be retrieved before recovery can be confirmed."
              : "No recovery reference is currently attached to this order."}
        </AppText>

        <DetailRow
          label="Recovery count"
          value={String(
            currentOrder.recoveryCount
          )}
        />

        {currentOrder.recoveryId && (
          <>
            <DetailRow
              label="Recovery reference"
              value={
                currentOrder.recoveryId
              }
            />

            <Button
              title="View recovery evidence"
              variant="outline"
              fullWidth
              onPress={() => {
                if (currentOrder.recoveryId) {
                  router.push({
                    pathname: "/recovery/[id]",
                    params: {
                      id: currentOrder.recoveryId,
                    },
                  });
                }
              }}
            />
          </>
        )}

        <View style={styles.evidenceNotice}>
          <Ionicons
            name="information-circle-outline"
            size={21}
            color="#7554C8"
          />

          <AppText
            variant="caption"
            color="#7554C8"
            style={styles.flex}
          >
            Order integrity and duplicate
            payment prevention are not
            independently verified by this
            screen.
          </AppText>
        </View>
      </View>
    );
  }

  function renderTracking(
    currentOrder: Order
  ) {
    const interrupted =
      [
        "failed",
        "cancelled",
        "refunded",
        "recovering",
      ].includes(
        currentOrder.status
      );

    return (
      <SectionCard
        title="Delivery journey"
        icon="navigate-outline"
      >
        {interrupted && (
          <View style={styles.warningBox}>
            <AppText
              variant="label"
              color={colors.status.warning}
            >
              Current status:{" "}
              {formatStatus(
                currentOrder.status
              )}
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              Delivery progress may be
              interrupted. Refer to the
              latest order status.
            </AppText>
          </View>
        )}

        {currentOrder.estimatedDelivery &&
          !interrupted &&
          currentOrder.status !==
            "delivered" && (
            <View style={styles.deliveryBox}>
              <Ionicons
                name="calendar-outline"
                size={26}
                color="#176B60"
              />

              <View style={styles.flex}>
                <AppText
                  variant="caption"
                  muted
                >
                  Estimated delivery
                </AppText>

                <AppText
                  variant="h4"
                  color="#176B60"
                >
                  {formatDate(
                    currentOrder.estimatedDelivery
                  )}
                </AppText>
              </View>
            </View>
          )}

        <DeliveryTimeline
          order={currentOrder}
        />

        <DetailRow
          label="Tracking number"
          value={
            currentOrder.trackingNumber ??
            "Not assigned"
          }
        />

        {currentOrder.deliveredAt && (
          <DetailRow
            label="Delivered on"
            value={formatDateTime(
              currentOrder.deliveredAt
            )}
          />
        )}
      </SectionCard>
    );
  }

  function renderPayment(
    currentOrder: Order
  ) {
    const payment =
      currentOrder.payment;

    const paid =
      payment.status === "paid";

    return (
      <SectionCard
        title="Payment information"
        icon="card-outline"
      >
        <View
          style={[
            styles.paymentBanner,
            paid
              ? styles.paymentSuccess
              : styles.paymentNeutral,
          ]}
        >
          <Ionicons
            name={
              paid
                ? "checkmark-circle-outline"
                : "time-outline"
            }
            size={27}
            color={
              paid
                ? colors.status.success
                : colors.text.secondary
            }
          />

          <View style={styles.flex}>
            <AppText variant="label">
              {paid
                ? "Payment confirmed"
                : formatStatus(
                    payment.status
                  )}
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              Status reported by the
              order service
            </AppText>
          </View>
        </View>

        <DetailRow
          label="Payment method"
          value={formatStatus(
            payment.method
          )}
        />

        <DetailRow
          label="Payment amount"
          value={formatCurrency(
            payment.amount,
            payment.currency
          )}
        />

        <DetailRow
          label="Payment status"
          value={formatStatus(
            payment.status
          )}
          accent={paid}
        />

        {payment.transactionId && (
          <DetailRow
            label="Transaction reference"
            value={
              payment.transactionId
            }
          />
        )}

        {payment.paidAt && (
          <DetailRow
            label="Payment recorded on"
            value={formatDateTime(
              payment.paidAt
            )}
          />
        )}
      </SectionCard>
    );
  }

  function renderAddress(
    currentOrder: Order
  ) {
    const address =
      currentOrder.shippingAddress;

    return (
      <SectionCard
        title="Delivery address"
        icon="location-outline"
      >
        <AppText variant="h4">
          {address.fullName}
        </AppText>

        <AppText variant="bodySmall">
          {address.addressLine1}
        </AppText>

        {address.addressLine2 && (
          <AppText variant="bodySmall">
            {address.addressLine2}
          </AppText>
        )}

        {address.landmark && (
          <AppText variant="bodySmall">
            {address.landmark}
          </AppText>
        )}

        <AppText variant="bodySmall">
          {address.city}, {address.state}
          {" - "}
          {address.postalCode}
        </AppText>

        <AppText variant="bodySmall">
          {address.country}
        </AppText>

        <View style={styles.divider} />

        <DetailRow
          label="Contact number"
          value={address.phone}
        />
      </SectionCard>
    );
  }

  function renderSummary(
    currentOrder: Order
  ) {
    const summary =
      currentOrder.summary;

    const money = (
      amount: number
    ): string =>
      formatCurrency(
        amount,
        summary.currency
      );

    return (
      <SectionCard
        title="Price breakdown"
        icon="calculator-outline"
      >
        <DetailRow
          label="Merchandise subtotal"
          value={money(
            summary.subtotal
          )}
        />

        {summary.couponDiscount > 0 && (
          <DetailRow
            label="Coupon discount"
            value={
              "-" +
              money(
                summary.couponDiscount
              )
            }
            accent
          />
        )}

        <DetailRow
          label="Delivery fee"
          value={
            summary.shippingFee === 0
              ? "Free"
              : money(
                  summary.shippingFee
                )
          }
        />

        <DetailRow
          label="Tax"
          value={money(summary.tax)}
        />

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <AppText variant="h4">
            Total amount
          </AppText>

          <AppText
            variant="h2"
            color="#176B60"
          >
            {money(summary.total)}
          </AppText>
        </View>

        {summary.savings > 0 && (
          <View style={styles.savingsBox}>
            <Ionicons
              name="pricetag-outline"
              size={20}
              color="#176B60"
            />

            <AppText
              variant="label"
              color="#176B60"
              style={styles.flex}
            >
              Total savings:{" "}
              {money(summary.savings)}
            </AppText>
          </View>
        )}
      </SectionCard>
    );
  }

  function renderHistory(
    currentOrder: Order
  ) {
    const events =
      [...currentOrder.timeline].sort(
        (first, second) =>
          new Date(
            second.timestamp
          ).getTime() -
          new Date(
            first.timestamp
          ).getTime()
      );

    return (
      <SectionCard
        title="Order activity"
        icon="time-outline"
      >
        {events.length === 0 ? (
          <AppText
            variant="bodySmall"
            muted
          >
            No activity records are
            available yet.
          </AppText>
        ) : (
          events.map((event) => (
            <View
              key={event.id}
              style={styles.activityRow}
            >
              <View style={styles.activityDot} />

              <View style={styles.flex}>
                <AppText variant="label">
                  {event.title}
                </AppText>

                <AppText
                  variant="bodySmall"
                  muted
                >
                  {event.description}
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  {formatDateTime(
                    event.timestamp
                  )}
                </AppText>
              </View>
            </View>
          ))
        )}
      </SectionCard>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Home"
          onPress={() => {
            router.replace("/");
          }}
        >
          <Logo size={28} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={handleBack}
          style={styles.backButton}
        >
          <Ionicons
            name="arrow-back"
            size={19}
            color="#176B60"
          />

          <AppText
            variant="label"
            color="#176B60"
          >
            My orders
          </AppText>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={
          false
        }
      >
        <View style={styles.container}>
          <View style={styles.topBar}>
            <AppText
              variant="caption"
              muted
            >
              My account / Orders / Details
            </AppText>

            <Button
              title="Refresh"
              variant="outline"
              size="sm"
              loading={refreshing}
              disabled={
                loading || refreshing
              }
              onPress={() => {
                void loadOrder(true);
              }}
              leftIcon={
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color="#176B60"
                />
              }
            />
          </View>

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator
                size="large"
                color="#176B60"
              />

              <AppText variant="h3">
                Loading your order...
              </AppText>
            </View>
          ) : error || !order ? (
            <View style={styles.stateCard}>
              <Ionicons
                name="alert-circle-outline"
                size={52}
                color={colors.status.warning}
              />

              <AppText
                variant="h3"
                align="center"
              >
                Order unavailable
              </AppText>

              <AppText
                variant="bodySmall"
                muted
                align="center"
              >
                {error ??
                  "This order could not be found."}
              </AppText>

              <Button
                title="Try again"
                onPress={() => {
                  void loadOrder();
                }}
              />

              <Button
                title="Back to orders"
                variant="outline"
                onPress={handleBack}
              />
            </View>
          ) : (
            <>
              {renderHero(order)}

              {notice && (
                <View
                  accessibilityRole="alert"
                  style={styles.notice}
                >
                  <AppText
                    variant="bodySmall"
                    style={styles.flex}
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
                      size={22}
                      color={colors.text.muted}
                    />
                  </Pressable>
                </View>
              )}

              <View
                style={[
                  styles.contentLayout,
                  desktop &&
                    styles.contentDesktop,
                ]}
              >
                <View style={styles.mainColumn}>
                  {renderTracking(order)}

                  <SectionCard
                    title="Products in this order"
                    icon="bag-handle-outline"
                  >
                    {order.items.map(
                      (item) => (
                        <OrderProduct
                          key={item.id}
                          item={item}
                          currency={
                            order.summary.currency
                          }
                        />
                      )
                    )}
                  </SectionCard>

                  {renderHistory(order)}
                </View>

                <View
                  style={[
                    styles.sideColumn,
                    desktop &&
                      styles.sideColumnDesktop,
                  ]}
                >
                  {renderRecovery(order)}

                  {renderPayment(order)}

                  {renderAddress(order)}

                  {renderSummary(order)}
                </View>
              </View>
            </>
          )}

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

export default function OrderDetailsScreen() {
  const router = useRouter();

  const auth = useAuth();

  const params =
    useLocalSearchParams<{
      id: string;
    }>();

  const orderId =
    typeof params.id === "string"
      ? params.id
      : "";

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
        <OrderDetailsDashboard
          key={
            `${auth.user.id}:${orderId}`
          }
          orderId={orderId}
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
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.base,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor:
      colors.border.light,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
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

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  hero: {
    overflow: "hidden",
    borderRadius: radius["3xl"],
    padding: spacing["2xl"],
    gap: spacing.md,
  },

  heroOrbit: {
    position: "absolute",
    width: 550,
    height: 550,
    borderRadius: 275,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.18)",
    top: -260,
    right: -120,
  },

  heroLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  heroBottom: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xl,
    marginTop: spacing.base,
    paddingTop: spacing.base,
    borderTopWidth: 1,
    borderTopColor:
      "rgba(255,255,255,0.15)",
  },

  heroStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: "#C8F169",
    borderRadius: radius.full,
  },

  contentLayout: {
    gap: spacing.xl,
  },

  contentDesktop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  mainColumn: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xl,
  },

  sideColumn: {
    gap: spacing.xl,
  },

  sideColumnDesktop: {
    width: 400,
  },

  card: {
    gap: spacing.base,
    padding: spacing.lg,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  sectionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  divider: {
    width: "100%",
    height: 1,
    backgroundColor:
      colors.border.light,
  },

  flex: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  detailValue: {
    flexShrink: 1,
    maxWidth: "60%",
    textAlign: "right",
  },

  productRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },

  productImageBox: {
    width: 76,
    height: 76,
    overflow: "hidden",
    borderRadius: radius.lg,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
  },

  productImage: {
    width: "100%",
    height: "100%",
  },

  timeline: {
    gap: 0,
  },

  timelineRow: {
    flexDirection: "row",
    gap: spacing.base,
    minHeight: 76,
  },

  timelineRail: {
    width: 38,
    alignItems: "center",
  },

  timelineNode: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EDF1F5",
    alignItems: "center",
    justifyContent: "center",
  },

  timelineNodeDone: {
    backgroundColor: "#176B60",
  },

  timelineNodeCurrent: {
    backgroundColor: "#176B60",
    borderWidth: 3,
    borderColor: "#C8F169",
  },

  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: "#E8ECF0",
  },

  timelineLineDone: {
    backgroundColor: "#A7D6C0",
  },

  timelineContent: {
    flex: 1,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
  },

  deliveryBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    backgroundColor: "#EAF5EF",
    borderRadius: radius.lg,
  },

  warningBox: {
    gap: spacing.sm,
    padding: spacing.base,
    backgroundColor: "#FFF5DD",
    borderRadius: radius.lg,
  },

  recoveryCard: {
    gap: spacing.base,
    padding: spacing.lg,
    backgroundColor: "#F7F3FF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: "#DDD0FA",
  },

  recoveryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  recoveryIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.xl,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  evidenceNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "#F0EBFF",
  },

  paymentBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
  },

  paymentSuccess: {
    backgroundColor: "#EAF7ED",
  },

  paymentNeutral: {
    backgroundColor: "#EDF1F5",
  },

  savingsBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: "#EAF5EF",
    borderRadius: radius.lg,
  },

  activityRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },

  activityDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
    backgroundColor: "#176B60",
  },

  stateCard: {
    minHeight: 340,
    padding: spacing["2xl"],
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
  },

  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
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