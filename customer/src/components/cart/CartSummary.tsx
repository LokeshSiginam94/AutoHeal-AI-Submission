import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import AppText from "../common/AppText";
import Button from "../common/Button";

import { useCartStore } from "../../store/cartStore";

import {
  useCheckoutStore,
  selectCheckoutLocked,
} from "../../store/checkoutStore";

import { useOrderStore } from "../../store/orderStore";

import {
  CART_PRICING_CONFIG,
  calculateFreeShippingRemaining,
  verifyCartSummary,
} from "../../utils/cartCalculations";

import {
  getPaymentHandlingFee,
} from "../../types/cart";

import {
  getCouponByCode,
} from "../../constants/coupons";

import {
  formatCurrency,
} from "../../utils/format";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

export interface CartSummaryProps {
  onCheckout: () => void;
  onContinueShopping?: () => void;
  disabled?: boolean;
  loading?: boolean;
  buttonTitle?: string;
  showCheckoutButton?: boolean;
}

interface MoneyTextProps {
  value: string;
  color?: string;
  size?: number;
  align?: "left" | "right" | "center";
}

/* Responsive single-line prices */

function MoneyText({
  value,
  color = colors.text.primary,
  size = 16,
  align = "right",
}: MoneyTextProps) {
  const [availableWidth, setAvailableWidth] =
    useState(0);

  const fittedSize =
    availableWidth > 0
      ? Math.min(
          size,
          availableWidth /
            Math.max(value.length * 0.7, 1)
        )
      : size;

  return (
    <View
      style={styles.moneyContainer}
      onLayout={(event) => {
        const width =
          event.nativeEvent.layout.width;

        setAvailableWidth((previous) =>
          Math.abs(previous - width) > 1
            ? width
            : previous
        );
      }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        accessibilityLabel={value}
        style={{
          color,
          fontSize: fittedSize,
          lineHeight: fittedSize * 1.4,
          fontFamily: "Inter_700Bold",
          textAlign: align,
          fontVariant: ["tabular-nums"],
          letterSpacing: -0.3,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

interface PriceRowProps {
  label: string;
  value: string;
  positive?: boolean;
  muted?: boolean;
  warning?: boolean;
}

function PriceRow({
  label,
  value,
  positive = false,
  muted = false,
  warning = false,
}: PriceRowProps) {
  return (
    <View style={styles.priceRow}>
      <AppText
        variant="bodySmall"
        muted={muted}
        style={styles.priceLabel}
      >
        {label}
      </AppText>

      <View style={styles.priceValue}>
        <MoneyText
          value={value}
          size={13}
          color={
            warning
              ? colors.status.warning
              : positive
                ? colors.status.success
                : colors.text.primary
          }
        />
      </View>
    </View>
  );
}

interface IntegrityRowProps {
  label: string;
  passed?: boolean;
  pending?: boolean;
}

function IntegrityRow({
  label,
  passed = false,
  pending = false,
}: IntegrityRowProps) {
  const color = pending
    ? colors.text.muted
    : passed
      ? colors.status.success
      : colors.status.error;

  return (
    <View style={styles.integrityCheck}>
      <Ionicons
        name={
          pending
            ? "cloud-outline"
            : passed
              ? "checkmark-circle"
              : "alert-circle"
        }
        size={18}
        color={color}
      />

      <AppText
        variant="bodySmall"
        muted={pending}
        style={styles.flexText}
      >
        {label}
      </AppText>

      <AppText
        variant="caption"
        color={color}
      >
        {pending
          ? "Pending"
          : passed
            ? "Passed"
            : "Review"}
      </AppText>
    </View>
  );
}

/* Payment display labels */

const PAYMENT_LABELS = {
  upi: "UPI",
  card: "Credit / Debit Card",
  net_banking: "Net Banking",
  wallet: "Digital Wallet",
  cash_on_delivery: "Cash on Delivery",
} as const;

export function CartSummary({
  onCheckout,
  onContinueShopping,
  disabled = false,
  loading = false,
  buttonTitle = "Proceed to checkout",
  showCheckoutButton = true,
}: CartSummaryProps) {
  /* Reactive cart state */

  const cartItems = useCartStore(
    (state) => state.items
  );

  const cartHydrated = useCartStore(
    (state) => state.hasHydrated
  );

  /* Reactive checkout state */

  const coupon = useCheckoutStore(
    (state) => state.coupon
  );

  const checkoutStatus = useCheckoutStore(
    (state) => state.status
  );

  const checkoutHydrated = useCheckoutStore(
    (state) => state.hasHydrated
  );

  const idempotencyKey = useCheckoutStore(
    (state) => state.idempotencyKey
  );

  const paymentMethod = useCheckoutStore(
    (state) => state.paymentMethod
  );

  const customerId = useCheckoutStore(
    (state) => state.customerId
  );

  const checkoutLocked = useCheckoutStore(
    selectCheckoutLocked
  );

  /* Order transaction protection */

  const orderHydrated = useOrderStore(
    (state) => state.hasHydrated
  );

  const unresolvedTransactions =
    useOrderStore(
      (state) =>
        state.hasUnresolvedTransactions()
    );

  /* Centralized pricing */

  const summary =
    useCheckoutStore.getState().getSummary();

  const paymentFee =
    summary.paymentHandlingFee ?? 0;

  const isCashOnDelivery =
    paymentMethod === "cash_on_delivery";

  const paymentLabel =
    paymentMethod
      ? PAYMENT_LABELS[paymentMethod]
      : null;

  const activeCoupon = coupon
    ? getCouponByCode(coupon.code)
    : undefined;

  const hasCoupon =
    Boolean(activeCoupon) &&
    summary.couponDiscount > 0;

  const hasItems =
    cartItems.length > 0 &&
    summary.totalQuantity > 0;

  const isHydrated =
    cartHydrated &&
    checkoutHydrated &&
    orderHydrated;

  const isLocked =
    checkoutLocked ||
    unresolvedTransactions ||
    checkoutStatus === "processing" ||
    checkoutStatus === "recovering" ||
    checkoutStatus === "completed" ||
    idempotencyKey !== null;

  /* Verify payment handling charges */

  const expectedPaymentFee =
    summary.subtotal > 0
      ? getPaymentHandlingFee(paymentMethod)
      : 0;

  const paymentFeeVerified =
    Number.isFinite(paymentFee) &&
    paymentFee >= 0 &&
    paymentFee === expectedPaymentFee;

  const pricingVerified =
    verifyCartSummary(summary) &&
    paymentFeeVerified;

  const cartValidation =
    isHydrated
      ? useCartStore.getState().validateCart()
      : null;

  const cartValid =
    cartValidation?.success === true;

  const canCheckout =
    isHydrated &&
    hasItems &&
    pricingVerified &&
    cartValid &&
    summary.total > 0 &&
    !isLocked &&
    !disabled &&
    !loading;

  /*
   * Resume existing transactions without
   * allowing a second checkout submission.
   */

  const canResumeCheckout =
    isHydrated &&
    customerId !== null &&
    (
      unresolvedTransactions ||
      checkoutStatus === "recovering" ||
      checkoutStatus === "processing" ||
      (
        checkoutStatus === "failed" &&
        idempotencyKey !== null
      )
    ) &&
    !disabled &&
    !loading;

  /* Shipping calculations */

  const originalSubtotal =
    summary.subtotal + summary.discount;

  const shippingThreshold =
    CART_PRICING_CONFIG.freeShippingThreshold;

  const shippingRemaining =
    calculateFreeShippingRemaining(
      summary.subtotal,
      shippingThreshold
    );

  const shippingProgress =
    shippingThreshold > 0
      ? Math.min(
          100,
          Math.max(
            0,
            (summary.subtotal /
              shippingThreshold) * 100
          )
        )
      : 100;

  const shippingProgressWidth =
    `${shippingProgress}%` as `${number}%`;

  const freeShippingUnlocked =
    hasItems &&
    summary.shippingFee === 0;

  const savingsPercentage =
    originalSubtotal > 0
      ? Math.min(
          100,
          Math.round(
            (summary.savings /
              originalSubtotal) * 100
          )
        )
      : 0;

  function money(amount: number): string {
    return formatCurrency(
      amount,
      summary.currency
    );
  }

  function handleCheckout() {
    if (
      !canCheckout &&
      !canResumeCheckout
    ) {
      return;
    }

    const checkout =
      useCheckoutStore.getState();

    const orders =
      useOrderStore.getState();

    if (
      canResumeCheckout &&
      checkout.customerId === customerId &&
      (
        orders.hasUnresolvedTransactions() ||
        checkout.status === "recovering" ||
        checkout.status === "processing" ||
        (
          checkout.status === "failed" &&
          checkout.idempotencyKey !== null
        )
      )
    ) {
      onCheckout();
      return;
    }

    if (
      selectCheckoutLocked(checkout) ||
      orders.hasUnresolvedTransactions()
    ) {
      return;
    }

    const latestSummary =
      checkout.getSummary();

    const latestExpectedFee =
      latestSummary.subtotal > 0
        ? getPaymentHandlingFee(
            checkout.paymentMethod
          )
        : 0;

    if (
      !verifyCartSummary(latestSummary) ||
      latestSummary.total <= 0 ||
      (
        latestSummary.paymentHandlingFee ?? 0
      ) !== latestExpectedFee ||
      !useCartStore.getState().validateCart().success
    ) {
      return;
    }

    onCheckout();
  }

  const checkoutButtonTitle =
    !isHydrated
      ? "Loading your cart..."
      : canResumeCheckout
        ? "Resume checkout"
        : checkoutStatus === "completed"
          ? "Checkout completed"
          : !hasItems
            ? "Your cart is empty"
            : isLocked
              ? "Transaction pending"
              : buttonTitle;

  return (
    <View style={styles.container}>

      {/* Summary heading */}

      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons
            name="receipt-outline"
            size={25}
            color={colors.brand.secondary}
          />
        </View>

        <View style={styles.headerContent}>
          <AppText variant="h3">
            Order summary
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            {summary.totalQuantity}{" "}
            {summary.totalQuantity === 1
              ? "item"
              : "items"}{" "}
            in your cart
          </AppText>
        </View>
      </View>

      {/* Smart savings dashboard */}

      {summary.savings > 0 && (
        <LinearGradient
          colors={[
            "#122339",
            "#176B60",
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.savingsCard}
        >
          <View
            pointerEvents="none"
            style={styles.savingsDecoration}
          />

          <View style={styles.savingsHeader}>
            <View style={styles.savingsIcon}>
              <Ionicons
                name="wallet-outline"
                size={22}
                color="#C8F169"
              />
            </View>

            <AppText
              variant="overline"
              color="#C8F169"
              style={styles.savingsHeading}
            >
              SMART SAVINGS
            </AppText>

            <View style={styles.percentageBadge}>
              <AppText
                variant="caption"
                color="#C8F169"
                numberOfLines={1}
              >
                {savingsPercentage}% SAVED
              </AppText>
            </View>
          </View>

          <AppText
            variant="caption"
            color="#B8D6CF"
          >
            YOU ARE SAVING
          </AppText>

          <MoneyText
            value={money(summary.savings)}
            color="#FFFFFF"
            size={26}
            align="left"
          />

          <AppText
            variant="bodySmall"
            color="#D5E4E1"
          >
            More value in your cart.
            More possibilities in your wallet.
          </AppText>

          {hasCoupon && activeCoupon && (
            <View style={styles.rewardIndicator}>
              <Ionicons
                name={activeCoupon.icon}
                size={17}
                color="#C8F169"
              />

              <AppText
                variant="caption"
                color="#FFFFFF"
                style={styles.flexText}
              >
                {activeCoupon.code} unlocked
              </AppText>

              <AppText
                variant="caption"
                color="#C8F169"
                numberOfLines={1}
              >
                {activeCoupon.discountValue}% OFF
              </AppText>
            </View>
          )}
        </LinearGradient>
      )}

      {/* Free shipping progress */}

      {hasItems && (
        <View style={styles.shippingCard}>
          <View style={styles.shippingHeader}>
            <View style={styles.shippingIcon}>
              <Ionicons
                name={
                  freeShippingUnlocked
                    ? "checkmark-circle-outline"
                    : "car-outline"
                }
                size={24}
                color={colors.brand.secondary}
              />
            </View>

            <View style={styles.shippingContent}>
              <AppText
                variant="label"
                color={colors.brand.secondary}
              >
                {freeShippingUnlocked
                  ? "Free shipping unlocked!"
                  : "Your free shipping journey"}
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                {freeShippingUnlocked
                  ? "Your delivery is on us."
                  : `Add ${money(
                      shippingRemaining
                    )} more to unlock free shipping.`}
              </AppText>
            </View>
          </View>

          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Free shipping progress"
            accessibilityValue={{
              min: 0,
              max: 100,
              now: Math.round(shippingProgress),
            }}
            style={styles.progressTrack}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: shippingProgressWidth,
                },
              ]}
            />
          </View>

          <View style={styles.progressLabels}>
            <View style={styles.progressValue}>
              <MoneyText
                value={money(
                  Math.min(
                    summary.subtotal,
                    shippingThreshold
                  )
                )}
                size={11}
                align="left"
                color={colors.text.muted}
              />
            </View>

            <View style={styles.progressValue}>
              <MoneyText
                value={`${money(shippingThreshold)} goal`}
                size={11}
                color={colors.brand.secondary}
              />
            </View>
          </View>
        </View>
      )}

      {/* Detailed price breakdown */}

      <View style={styles.priceSection}>
        <AppText variant="h4">
          Price breakdown
        </AppText>

        <PriceRow
          label="Original product value"
          value={money(originalSubtotal)}
          muted
        />

        {summary.discount > 0 && (
          <PriceRow
            label="Product discounts"
            value={`−${money(summary.discount)}`}
            positive
          />
        )}

        <View style={styles.divider} />

        <PriceRow
          label="Product subtotal"
          value={money(summary.subtotal)}
        />

        {/* Exclusive coupon pricing */}

        {hasCoupon && activeCoupon && (
          <View
            style={[
              styles.couponPricePanel,
              {
                backgroundColor:
                  activeCoupon.backgroundColor,
              },
            ]}
          >
            <View style={styles.couponPriceRow}>
              <Ionicons
                name={activeCoupon.icon}
                size={19}
                color={activeCoupon.accentColor}
              />

              <View style={styles.flexText}>
                <AppText
                  variant="caption"
                  color={activeCoupon.accentColor}
                >
                  {activeCoupon.code}
                </AppText>

                <AppText
                  variant="caption"
                  color={activeCoupon.accentColor}
                >
                  Exclusive reward savings
                </AppText>
              </View>

              <View style={styles.couponValue}>
                <MoneyText
                  value={`−${money(
                    summary.couponDiscount
                  )}`}
                  size={13}
                  color={activeCoupon.accentColor}
                />
              </View>
            </View>
          </View>
        )}

        {/* Delivery pricing */}

        <PriceRow
          label="Shipping fee"
          value={
            freeShippingUnlocked
              ? "FREE"
              : money(summary.shippingFee)
          }
          positive={freeShippingUnlocked}
        />

        {/* Payment handling fee */}

        <PriceRow
          label={
            isCashOnDelivery
              ? "COD handling fee"
              : "Payment handling fee"
          }
          value={
            paymentFee > 0
              ? `+${money(paymentFee)}`
              : paymentMethod
                ? money(0)
                : "Not selected"
          }
          positive={
            paymentMethod !== null &&
            paymentFee === 0
          }
          warning={paymentFee > 0}
          muted={!paymentMethod}
        />

        <PriceRow
          label="Additional taxes"
          value={money(summary.tax)}
          muted
        />

        {/* Payment information */}

        {hasItems && paymentMethod && (
          <View
            style={[
              styles.paymentNotice,
              isCashOnDelivery
                ? styles.codNotice
                : styles.onlineNotice,
            ]}
          >
            <View
              style={[
                styles.paymentIcon,
                {
                  backgroundColor:
                    isCashOnDelivery
                      ? "#FCE8BF"
                      : "#DCEEE4",
                },
              ]}
            >
              <Ionicons
                name={
                  isCashOnDelivery
                    ? "cash-outline"
                    : "card-outline"
                }
                size={22}
                color={
                  isCashOnDelivery
                    ? "#B7791F"
                    : "#176B60"
                }
              />
            </View>

            <View style={styles.paymentContent}>
              <AppText
                variant="label"
                color={
                  isCashOnDelivery
                    ? "#B7791F"
                    : "#176B60"
                }
              >
                {paymentLabel}
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                {isCashOnDelivery
                  ? `${money(paymentFee)} handling fee included in your total.`
                  : "No additional payment handling charges."}
              </AppText>
            </View>

            <Ionicons
              name="checkmark-circle"
              size={20}
              color={
                isCashOnDelivery
                  ? "#B7791F"
                  : "#176B60"
              }
            />
          </View>
        )}

        {hasItems && !paymentMethod && (
          <View style={styles.unselectedPayment}>
            <Ionicons
              name="information-circle-outline"
              size={19}
              color={colors.brand.secondary}
            />

            <AppText
              variant="caption"
              muted
              style={styles.flexText}
            >
              Choose your payment method during
              checkout. Cash on Delivery adds
              {" "}
              {money(
                CART_PRICING_CONFIG.cashOnDeliveryFee
              )}.
              Online payment methods have no
              additional handling fee.
            </AppText>
          </View>
        )}
      </View>

      {/* Final payable amount */}

      <View style={styles.totalPanel}>
        <View style={styles.totalRow}>
          <View style={styles.totalLabel}>
            <AppText variant="h4">
              {paymentMethod
                ? "Total payable"
                : "Estimated total"}
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {isCashOnDelivery
                ? "Includes COD fee"
                : paymentMethod
                  ? "All current charges included"
                  : "Before payment selection"}
            </AppText>
          </View>

          <View style={styles.totalValue}>
            <MoneyText
              value={money(summary.total)}
              color={colors.brand.primary}
              size={21}
            />
          </View>
        </View>

        {/* Savings display */}

        {summary.savings > 0 && (
          <View style={styles.totalSavingsRow}>
            <Ionicons
              name="trending-down-outline"
              size={18}
              color={colors.status.success}
            />

            <AppText
              variant="bodySmall"
              color={colors.status.success}
              style={styles.flexText}
            >
              You save {money(summary.savings)}
              {" "}on products and coupons.
            </AppText>
          </View>
        )}

        {/* COD transparency */}

        {paymentFee > 0 && (
          <View style={styles.codTotalNotice}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color="#B7791F"
            />

            <AppText
              variant="caption"
              color="#B7791F"
              style={styles.flexText}
            >
              Choose an online payment method
              to avoid the {money(paymentFee)}
              {" "}COD handling fee.
            </AppText>
          </View>
        )}
      </View>

      {/* AutoHeal integrity checkpoint */}

      {hasItems && isHydrated && (
        <View style={styles.integrityPanel}>
          <View style={styles.integrityHeader}>
            <View style={styles.integrityIcon}>
              <Ionicons
                name="shield-checkmark-outline"
                size={25}
                color="#176B60"
              />
            </View>

            <View style={styles.headerContent}>
              <AppText
                variant="label"
                color="#176B60"
              >
                AutoHeal Integrity Check
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                Local pre-checkout validation
              </AppText>
            </View>
          </View>

          <IntegrityRow
            label="Pricing consistency"
            passed={pricingVerified}
          />

          <IntegrityRow
            label="Cart and stock validation"
            passed={cartValid}
          />

          <IntegrityRow
            label="Payment fee verification"
            passed={paymentFeeVerified}
            pending={!paymentMethod}
          />

          <IntegrityRow
            label="Server verification"
            pending
          />
        </View>
      )}

      {/* Existing transaction notice */}

      {isHydrated && isLocked && (
        <View style={styles.transactionNotice}>
          <Ionicons
            name="lock-closed-outline"
            size={22}
            color="#B7791F"
          />

          <View style={styles.headerContent}>
            <AppText
              variant="label"
              color="#B7791F"
            >
              {checkoutStatus === "completed"
                ? "Checkout completed"
                : "Existing transaction protected"}
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {checkoutStatus === "completed"
                ? "Start a new checkout before placing another order."
                : "Resolve the existing transaction before starting another order."}
            </AppText>
          </View>
        </View>
      )}

      {/* Validation errors */}

      {hasItems &&
        isHydrated &&
        (!pricingVerified || !cartValid) && (
          <View style={styles.errorPanel}>
            <Ionicons
              name="alert-circle-outline"
              size={21}
              color={colors.status.error}
            />

            <AppText
              variant="bodySmall"
              color={colors.status.error}
              style={styles.flexText}
            >
              {!paymentFeeVerified
                ? "Payment fee verification failed. Review your payment selection."
                : !pricingVerified
                  ? "Pricing verification failed. Review your cart before continuing."
                  : cartValidation?.message ??
                    "Please review your cart."}
            </AppText>
          </View>
        )}

      {/* Checkout actions */}

      {showCheckoutButton && (
        <View style={styles.checkoutActions}>
          <Button
            title={checkoutButtonTitle}
            size="lg"
            fullWidth
            loading={loading}
            disabled={
              !canCheckout &&
              !canResumeCheckout
            }
            onPress={handleCheckout}
            leftIcon={
              <Ionicons
                name={
                  canResumeCheckout
                    ? "refresh-outline"
                    : "lock-closed-outline"
                }
                size={20}
                color="#FFFFFF"
              />
            }
            rightIcon={
              <Ionicons
                name="arrow-forward"
                size={21}
                color="#FFFFFF"
              />
            }
          />

          {onContinueShopping && (
            <Button
              title="Continue shopping"
              variant="ghost"
              fullWidth
              disabled={loading}
              onPress={onContinueShopping}
              leftIcon={
                <Ionicons
                  name="arrow-back"
                  size={18}
                  color={colors.brand.secondary}
                />
              }
            />
          )}
        </View>
      )}

      {/* Prototype transparency */}

      <View style={styles.transparencyRow}>
        <Ionicons
          name="information-circle-outline"
          size={17}
          color={colors.text.muted}
        />

        <AppText
          variant="caption"
          muted
          style={styles.flexText}
        >
          Sandbox checkout. Displayed prices are estimates until validated by the server.
          No real payment is collected.
        </AppText>
      </View>
    </View>
  );
}

/* Website and Android responsive styles */

const styles = StyleSheet.create({
  container: {
    minWidth: 0,
    gap: spacing.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor:
      colors.background.primary,
  },

  flexText: {
    flex: 1,
    minWidth: 0,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  headerContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  moneyContainer: {
    width: "100%",
    minWidth: 0,
  },

  savingsCard: {
    position: "relative",
    overflow: "hidden",
    padding: spacing.base,
    borderRadius: radius.xl,
    gap: spacing.sm,
  },

  savingsDecoration: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 28,
    borderColor:
      "rgba(200,241,105,0.06)",
    right: -65,
    top: -75,
  },

  savingsHeader: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },

  savingsHeading: {
    flex: 1,
    minWidth: 80,
    fontSize: 10,
    letterSpacing: 1,
  },

  savingsIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor:
      "rgba(200,241,105,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },

  percentageBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(200,241,105,0.12)",
  },

  rewardIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.sm,
    marginTop: spacing.sm,
    borderRadius: radius.md,
    backgroundColor:
      "rgba(255,255,255,0.08)",
  },

  shippingCard: {
    padding: spacing.base,
    borderRadius: radius.xl,
    backgroundColor: "#F0F7F2",
    borderWidth: 1,
    borderColor: "#DCEAE2",
    gap: spacing.md,
  },

  shippingHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  shippingIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.lg,
    backgroundColor: "#DFEEE5",
    alignItems: "center",
    justifyContent: "center",
  },

  shippingContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: "#D6E7DC",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: radius.full,
    backgroundColor: "#176B60",
  },

  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  progressValue: {
    flex: 1,
    minWidth: 0,
  },

  priceSection: {
    gap: spacing.base,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  priceLabel: {
    flex: 1,
    minWidth: 0,
  },

  priceValue: {
    width: "44%",
    minWidth: 0,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border.light,
  },

  couponPricePanel: {
    padding: spacing.md,
    borderRadius: radius.lg,
  },

  couponPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  couponValue: {
    width: "39%",
    minWidth: 0,
  },

  paymentNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
  },

  codNotice: {
    backgroundColor: "#FFF7E6",
    borderColor: "#F2D9A7",
  },

  onlineNotice: {
    backgroundColor: "#EAF5EF",
    borderColor: "#DCEAE2",
  },

  paymentIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },

  paymentContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  unselectedPayment: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor:
      colors.background.secondary,
  },

  totalPanel: {
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border.light,
  },

  totalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  totalLabel: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  totalValue: {
    width: "48%",
    minWidth: 0,
  },

  totalSavingsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  codTotalNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: "#FFF7E6",
  },

  integrityPanel: {
    padding: spacing.base,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "#DCEAE2",
    backgroundColor: "#F8FBF9",
    gap: spacing.md,
  },

  integrityHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },

  integrityIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  integrityCheck: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  transactionNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "#F2D9A7",
    borderRadius: radius.lg,
    backgroundColor: "#FFF7E6",
  },

  errorPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#FFF0F0",
  },

  checkoutActions: {
    gap: spacing.sm,
  },

  transparencyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
});

export default CartSummary;