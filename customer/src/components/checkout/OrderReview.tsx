import React, {
  useState,
  useEffect,
  useRef,
} from "react";

import {
  View,
  Pressable,
  StyleSheet,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";

import AppText from "../common/AppText";
import Button from "../common/Button";
import Input from "../common/Input";

import {
  getPaymentMethodConfig,
} from "./PaymentMethodSelector";

import { useCartStore } from "../../store/cartStore";

import {
  useCheckoutStore,
  selectCheckoutLocked,
} from "../../store/checkoutStore";

import { useOrderStore } from "../../store/orderStore";

import {
  getPaymentHandlingFee,
} from "../../types/cart";

import {
  formatCurrency,
} from "../../utils/format";

import {
  verifyCartSummary,
} from "../../utils/cartCalculations";

import {
  checkCouponEligibility,
} from "../../constants/coupons";

import {
  formatShippingAddress,
  formatIndianPhone,
  addressToFormValues,
  validateAddress,
} from "../../validation/addressSchema";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

export interface OrderReviewProps {
  onPlaceOrder: () => void | Promise<void>;
  onEditCart?: () => void;
  onEditAddress?: () => void;
  onEditPayment?: () => void;
  onBack?: () => void;
  loading?: boolean;
  disabled?: boolean;
}

interface IntegrityCheck {
  id: string;
  title: string;
  description: string;
  passed: boolean;
  icon: IconName;
}

/* Responsive single-line monetary values */

interface MoneyTextProps {
  value: string;
  color?: string;
  size?: number;
}

function MoneyText({
  value,
  color = colors.text.primary,
  size = 15,
}: MoneyTextProps) {
  const [availableWidth, setAvailableWidth] =
    useState(0);

  const fontSize =
    availableWidth > 0
      ? Math.max(
          8,
          Math.min(
            size,
            availableWidth /
              Math.max(value.length * 0.72, 1)
          )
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
      <AppText
        variant="label"
        color={color}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        style={{
          fontSize,
          lineHeight: fontSize * 1.4,
          textAlign: "right",
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
      </AppText>
    </View>
  );
}

interface PriceRowProps {
  label: string;
  value: string;
  color?: string;
  emphasized?: boolean;
}

function PriceRow({
  label,
  value,
  color = colors.text.primary,
  emphasized = false,
}: PriceRowProps) {
  return (
    <View style={styles.priceRow}>
      <AppText
        variant={
          emphasized ? "h4" : "bodySmall"
        }
        color={
          emphasized
            ? colors.text.primary
            : colors.text.secondary
        }
        style={styles.priceLabel}
      >
        {label}
      </AppText>

      <View style={styles.priceValue}>
        <MoneyText
          value={value}
          color={color}
          size={emphasized ? 22 : 15}
        />
      </View>
    </View>
  );
}

interface SectionHeaderProps {
  title: string;
  icon: IconName;
  actionLabel?: string;
  onAction?: () => void;
  disabled?: boolean;
}

function SectionHeader({
  title,
  icon,
  actionLabel = "Edit",
  onAction,
  disabled = false,
}: SectionHeaderProps) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitle}>
        <Ionicons
          name={icon}
          size={22}
          color="#176B60"
        />

        <AppText variant="h4">
          {title}
        </AppText>
      </View>

      {onAction && (
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={onAction}
          style={[
            styles.editButton,
            disabled && styles.disabled,
          ]}
        >
          <Ionicons
            name="create-outline"
            size={16}
            color="#176B60"
          />

          <AppText
            variant="caption"
            color="#176B60"
          >
            {actionLabel}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

export function OrderReview({
  onPlaceOrder,
  onEditCart,
  onEditAddress,
  onEditPayment,
  onBack,
  loading = false,
  disabled = false,
}: OrderReviewProps) {
  /* Reactive cart state */

  const cartItems = useCartStore(
    (state) => state.items
  );

  const cartHydrated = useCartStore(
    (state) => state.hasHydrated
  );

  /* Reactive checkout state */

  const checkoutHydrated = useCheckoutStore(
    (state) => state.hasHydrated
  );

  const checkoutStep = useCheckoutStore(
    (state) => state.step
  );

  const checkoutStatus = useCheckoutStore(
    (state) => state.status
  );

  const customerId = useCheckoutStore(
    (state) => state.customerId
  );

  const shippingAddress = useCheckoutStore(
    (state) => state.shippingAddress
  );

  const paymentMethod = useCheckoutStore(
    (state) => state.paymentMethod
  );

  const coupon = useCheckoutStore(
    (state) => state.coupon
  );

  const customerNote = useCheckoutStore(
    (state) => state.customerNote
  );

  const idempotencyKey = useCheckoutStore(
    (state) => state.idempotencyKey
  );

  const checkoutLocked = useCheckoutStore(
    selectCheckoutLocked
  );

  const setCustomerNote = useCheckoutStore(
    (state) => state.setCustomerNote
  );

  const orderHydrated = useOrderStore(
    (state) => state.hasHydrated
  );

  const unresolvedTransactions =
    useOrderStore(
      (state) =>
        state.hasUnresolvedTransactions()
    );

  /* Local interface state */

  const [confirmedFingerprint,
    setConfirmedFingerprint] =
    useState<string | null>(null);

  const [submitting, setSubmitting] =
    useState(false);

  const [feedback, setFeedback] =
    useState<string | null>(null);

  const [
    showIntegrityDetails,
    setShowIntegrityDetails,
  ] = useState(true);

  const submissionLock = useRef(false);

  const isHydrated =
    cartHydrated &&
    checkoutHydrated &&
    orderHydrated;

  const hasUnresolvedCheckout =
    unresolvedTransactions ||
    (
      checkoutStatus === "failed" &&
      idempotencyKey !== null
    );

  const isLocked =
    disabled ||
    loading ||
    submitting ||
    !isHydrated ||
    checkoutLocked ||
    hasUnresolvedCheckout;

  const cartProducts =
    useCartStore
      .getState()
      .getCartProducts();

  const summary =
    useCheckoutStore
      .getState()
      .getSummary();

  const paymentFee =
    summary.paymentHandlingFee ?? 0;

  const isCashOnDelivery =
    paymentMethod === "cash_on_delivery";

  const expectedPaymentFee =
    summary.subtotal > 0
      ? getPaymentHandlingFee(
          paymentMethod
        )
      : 0;

  const selectedPayment =
    paymentMethod
      ? getPaymentMethodConfig(
          paymentMethod
        )
      : undefined;

  const cartValidation =
    useCartStore
      .getState()
      .validateCart();

  const addressValid =
    customerId !== null &&
    shippingAddress !== null &&
    shippingAddress.userId === customerId &&
    validateAddress(
      addressToFormValues(
        shippingAddress
      )
    ).success;

  const pricingValid =
    verifyCartSummary(summary) &&
    Number.isFinite(summary.total) &&
    summary.total > 0;

  const paymentFeeValid =
    Number.isFinite(paymentFee) &&
    paymentFee >= 0 &&
    paymentFee === expectedPaymentFee;

  const couponValid =
    coupon === null ||
    checkCouponEligibility(
      coupon.code,
      summary.subtotal,
      {
        totalQuantity: summary.totalQuantity,
        qualifyingQuantity: cartProducts.reduce(
          (total, item) =>
            total + (
              item.product.price > 100
                ? item.quantity
                : 0
            ),
          0
        ),
      }
    ).success;

  const paymentValid =
    selectedPayment !== undefined;

  const currency = summary.currency;

  function money(amount: number): string {
    return formatCurrency(
      amount,
      currency
    );
  }

  /*
   * Confirmation is bound to the exact
   * reviewed order details.
   *
   * Any pricing or customer change
   * invalidates the confirmation.
   */

  function getReviewFingerprint(): string {
    const checkout =
      useCheckoutStore.getState();

    const cart =
      useCartStore.getState();

    const currentSummary =
      checkout.getSummary();

    return JSON.stringify({
      customerId:
        checkout.customerId,

      products:
        cart.getCartProducts().map(
          ({ product, quantity }) => ({
            id: product.id,
            quantity,
            price: product.price,
          })
        ),

      address:
        checkout.shippingAddress,

      paymentMethod:
        checkout.paymentMethod,

      coupon:
        checkout.coupon,

      note:
        checkout.customerNote,

      subtotal:
        currentSummary.subtotal,

      discount:
        currentSummary.discount,

      couponDiscount:
        currentSummary.couponDiscount,

      shippingFee:
        currentSummary.shippingFee,

      paymentHandlingFee:
        currentSummary.paymentHandlingFee ?? 0,

      tax:
        currentSummary.tax,

      total:
        currentSummary.total,

      currency:
        currentSummary.currency,
    });
  }

  const reviewFingerprint =
    getReviewFingerprint();

  const confirmed =
    confirmedFingerprint !== null &&
    confirmedFingerprint ===
      reviewFingerprint;

  useEffect(() => {
    setConfirmedFingerprint(null);
    setFeedback(null);
  }, [reviewFingerprint]);

  /* AutoHeal local integrity checks */

  const integrityChecks:
    IntegrityCheck[] = [
      {
        id: "cart",
        title: "Cart integrity",
        description:
          cartValidation.success &&
          cartProducts.length > 0
            ? "Cart passed local catalog validation."
            : "Your cart requires attention.",
        passed:
          isHydrated &&
          cartValidation.success &&
          cartProducts.length > 0,
        icon: "bag-check-outline",
      },

      {
        id: "inventory",
        title: "Inventory consistency",
        description:
          "Requested quantities checked against local catalog stock.",
        passed:
          isHydrated &&
          cartProducts.length > 0 &&
          cartProducts.length ===
            cartItems.length &&
          cartProducts.every(
            ({ product, quantity }) =>
              product.status === "active" &&
              Number.isSafeInteger(quantity) &&
              quantity > 0 &&
              quantity <= product.stock
          ),
        icon: "cube-outline",
      },

      {
        id: "pricing",
        title: "Pricing integrity",
        description:
          "Subtotal, discounts, taxes and total verified locally.",
        passed:
          isHydrated && pricingValid,
        icon: "calculator-outline",
      },

      {
        id: "coupon",
        title: "Reward verification",
        description:
          coupon
            ? `${coupon.code} checked against local coupon rules.`
            : "No coupon applied.",
        passed:
          isHydrated && couponValid,
        icon: "ticket-outline",
      },

      {
        id: "address",
        title: "Delivery address",
        description:
          "Address format and customer ownership checked.",
        passed:
          isHydrated && addressValid,
        icon: "location-outline",
      },

      {
        id: "payment",
        title: "Payment readiness",
        description:
          "Supported demonstration payment method selected.",
        passed:
          isHydrated && paymentValid,
        icon: "card-outline",
      },

      {
        id: "payment_fee",
        title: "Payment fee verification",
        description:
          !paymentMethod
            ? "Select a payment method."
            : isCashOnDelivery
              ? "₹30 COD handling fee checked."
              : "No additional online payment fee.",
        passed:
          isHydrated &&
          paymentValid &&
          paymentFeeValid,
        icon: "receipt-outline",
      },
    ];

  const passedChecks =
    integrityChecks.filter(
      (check) => check.passed
    ).length;

  const allChecksPassed =
    integrityChecks.every(
      (check) => check.passed
    );

  const integrityPercentage =
    Math.round(
      (
        passedChecks /
        integrityChecks.length
      ) * 100
    );

  const integrityWidth: `${number}%` = `${integrityPercentage}%`;

  const canPlaceOrder =
    !isLocked &&
    customerId !== null &&
    checkoutStep === "review" &&
    allChecksPassed &&
    confirmed;

  const orderBlockReasons: string[] = [];

  if (!isHydrated) {
    orderBlockReasons.push("Checkout is still loading.");
  }

  if (disabled) {
    orderBlockReasons.push("Checkout is temporarily unavailable.");
  }

  if (loading || submitting) {
    orderBlockReasons.push("Transaction request in progress.");
  }

  if (checkoutLocked || hasUnresolvedCheckout) {
    orderBlockReasons.push(
      "An existing transaction requires verification."
    );
  }

  if (!customerId) {
    orderBlockReasons.push("Customer authentication required.");
  }

  if (checkoutStep !== "review") {
    orderBlockReasons.push(
      "Complete the preceding checkout steps."
    );
  }

  integrityChecks
    .filter((check) => !check.passed)
    .forEach((check) => {
      orderBlockReasons.push(
        check.title + " requires attention."
      );
    });

  if (!confirmed) {
    orderBlockReasons.push(
      "Confirm that you have reviewed your order."
    );
  }

  /* Final transaction submission */

  async function handlePlaceOrder() {
    if (
      isLocked ||
      submissionLock.current
    ) {
      return;
    }

    setFeedback(null);

    const checkout =
      useCheckoutStore.getState();

    const orders =
      useOrderStore.getState();

    if (
      selectCheckoutLocked(checkout) ||
      orders.hasUnresolvedTransactions()
    ) {
      setFeedback(
        "Resolve your existing transaction before placing another order."
      );

      return;
    }

    if (
      !confirmed ||
      confirmedFingerprint !==
        getReviewFingerprint()
    ) {
      setConfirmedFingerprint(null);

      setFeedback(
        "Your order details have changed. Please review and confirm again."
      );

      return;
    }

    if (checkout.step !== "review") {
      setFeedback(
        "Complete the preceding checkout steps first."
      );

      return;
    }

    if (!allChecksPassed) {
      setFeedback(
        "Resolve all integrity check issues before continuing."
      );

      return;
    }

    const validation =
      checkout.validateCheckout();

    if (!validation.valid) {
      setFeedback(
        validation.errors[0] ??
          "Checkout validation failed."
      );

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
      ) !== latestExpectedFee
    ) {
      setConfirmedFingerprint(null);

      setFeedback(
        "Final payment pricing verification failed."
      );

      return;
    }

    submissionLock.current = true;

    setSubmitting(true);

    try {
      await onPlaceOrder();
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : "Unable to submit your order. Verify the transaction status before retrying."
      );
    } finally {
      submissionLock.current = false;

      setSubmitting(false);
    }
  }

  function handleEdit(
    callback?: () => void
  ) {
    if (isLocked || !callback) {
      return;
    }

    setConfirmedFingerprint(null);

    setFeedback(null);

    callback();
  }

  return (
    <View style={styles.container}>

      {/* Review heading */}

      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons
            name="receipt-outline"
            size={28}
            color="#176B60"
          />
        </View>

        <View style={styles.flexContent}>
          <AppText
            variant="overline"
            color="#176B60"
          >
            FINAL CHECKPOINT
          </AppText>

          <AppText variant="h2">
            Review. Confirm. Relax.
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            One final check before completing
            your order.
          </AppText>
        </View>
      </View>

      {/* Final payable amount */}

      <LinearGradient
        colors={[
          "#0B1829",
          "#122339",
          "#176B60",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.payableCard}
      >
        <View style={styles.payableHeader}>
          <AppText
            variant="overline"
            color="#C8F169"
          >
            YOUR FINAL TOTAL
          </AppText>

          <Ionicons
            name="shield-checkmark-outline"
            size={27}
            color="#C8F169"
          />
        </View>

        <AppText
          variant="caption"
          color="#D5E4E1"
        >
          Total payable amount
        </AppText>

        <View style={styles.heroPrice}>
          <MoneyText
            value={
              isHydrated
                ? money(summary.total)
                : "Loading..."
            }
            color="#FFFFFF"
            size={29}
          />
        </View>

        <View style={styles.payableFee}>
          <Ionicons
            name={
              paymentFee > 0
                ? "information-circle-outline"
                : "checkmark-circle-outline"
            }
            size={18}
            color="#C8F169"
          />

          <AppText
            variant="caption"
            color="#D5E4E1"
            style={styles.flexText}
          >
            {paymentFee > 0
              ? `Includes ${money(paymentFee)} COD handling fee`
              : paymentMethod
                ? "No additional payment handling charges"
                : "Payment method not selected"}
          </AppText>
        </View>
      </LinearGradient>

      {/* Prototype notice */}

      <View style={styles.demoNotice}>
        <Ionicons
          name="flask-outline"
          size={23}
          color="#2563EB"
        />

        <View style={styles.flexContent}>
          <AppText
            variant="label"
            color="#2563EB"
          >
            Demonstration checkout
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            No real payment is collected.
            This order flow is intended for
            prototype testing.
          </AppText>
        </View>
      </View>

      {hasUnresolvedCheckout && (
        <View style={styles.warningCard}>
          <Ionicons
            name="lock-closed-outline"
            size={24}
            color="#B7791F"
          />

          <View style={styles.flexContent}>
            <AppText
              variant="label"
              color="#B7791F"
            >
              Transaction reconciliation required
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              A previous transaction requires
              verification before another order
              can be submitted.
            </AppText>
          </View>
        </View>
      )}

      {/* Order products */}

      <View style={styles.section}>
        <SectionHeader
          title="Your products"
          icon="bag-handle-outline"
          actionLabel="Edit cart"
          disabled={isLocked}
          onAction={
            onEditCart
              ? () => handleEdit(onEditCart)
              : undefined
          }
        />

        <AppText
          variant="caption"
          muted
        >
          {summary.totalQuantity}{" "}
          {summary.totalQuantity === 1
            ? "item"
            : "items"}{" "}
          in your order
        </AppText>

        {cartProducts.map(
          ({
            product,
            quantity,
            totalPrice,
          }) => {
            const primaryImage =
              product.images.find(
                (image) => image.isPrimary
              ) ??
              product.images[0];

            return (
              <View
                key={product.id}
                style={styles.productRow}
              >
                <View style={styles.productImage}>
                  {primaryImage ? (
                    <Image
                      source={{
                        uri: primaryImage.url,
                      }}
                      contentFit="cover"
                      transition={200}
                      style={styles.imageContent}
                    />
                  ) : (
                    <Ionicons
                      name="image-outline"
                      size={28}
                      color={colors.text.muted}
                    />
                  )}
                </View>

                <View style={styles.flexContent}>
                  <AppText
                    variant="caption"
                    muted
                  >
                    {product.brand}
                  </AppText>

                  <AppText
                    variant="label"
                    numberOfLines={2}
                  >
                    {product.name}
                  </AppText>

                  <AppText
                    variant="caption"
                    muted
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                  >
                    {money(product.price)}
                    {" × "}
                    {quantity}
                  </AppText>

                  {quantity > product.stock && (
                    <AppText
                      variant="caption"
                      color={colors.status.error}
                    >
                      Insufficient local stock
                    </AppText>
                  )}
                </View>

                <View style={styles.productPrice}>
                  <MoneyText
                    value={money(totalPrice)}
                    color="#176B60"
                    size={15}
                  />
                </View>
              </View>
            );
          }
        )}

        {cartProducts.length === 0 && (
          <View style={styles.emptyCard}>
            <Ionicons
              name="bag-outline"
              size={32}
              color={colors.text.muted}
            />

            <AppText
              variant="bodySmall"
              muted
            >
              No products available to review.
            </AppText>
          </View>
        )}
      </View>

      <View style={styles.divider} />

      {/* Delivery address */}

      <View style={styles.section}>
        <SectionHeader
          title="Delivery destination"
          icon="location-outline"
          disabled={isLocked}
          onAction={
            onEditAddress
              ? () => handleEdit(onEditAddress)
              : undefined
          }
        />

        {shippingAddress ? (
          <View style={styles.detailCard}>
            <View style={styles.detailTop}>
              <View style={styles.detailIcon}>
                <Ionicons
                  name={
                    shippingAddress.type === "home"
                      ? "home-outline"
                      : shippingAddress.type === "work"
                        ? "business-outline"
                        : "location-outline"
                  }
                  size={24}
                  color="#176B60"
                />
              </View>

              <View style={styles.flexContent}>
                <AppText variant="h4">
                  {shippingAddress.fullName}
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  {shippingAddress.type === "home"
                    ? "Home address"
                    : shippingAddress.type === "work"
                      ? "Work address"
                      : "Other address"}
                </AppText>
              </View>

              <Ionicons
                name={
                  addressValid
                    ? "checkmark-circle"
                    : "alert-circle-outline"
                }
                size={23}
                color={
                  addressValid
                    ? "#176B60"
                    : "#B7791F"
                }
              />
            </View>

            <AppText variant="bodySmall">
              {formatShippingAddress(
                shippingAddress
              )}
            </AppText>

            <View style={styles.contactRow}>
              <Ionicons
                name="call-outline"
                size={18}
                color={colors.text.muted}
              />

              <AppText
                variant="bodySmall"
                muted
              >
                {formatIndianPhone(
                  shippingAddress.phone
                )}
              </AppText>
            </View>

            {!!shippingAddress.email && (
              <View style={styles.contactRow}>
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={colors.text.muted}
                />

                <AppText
                  variant="bodySmall"
                  muted
                  style={styles.flexText}
                >
                  {shippingAddress.email}
                </AppText>
              </View>
            )}

            <AppText
              variant="caption"
              muted
            >
              Delivery serviceability requires
              backend verification.
            </AppText>
          </View>
        ) : (
          <View style={styles.warningCard}>
            <Ionicons
              name="alert-circle-outline"
              size={22}
              color="#B7791F"
            />

            <AppText
              variant="bodySmall"
              color="#B7791F"
              style={styles.flexText}
            >
              Delivery address is missing.
            </AppText>
          </View>
        )}
      </View>

      <View style={styles.divider} />

      {/* Selected payment method */}

      <View style={styles.section}>
        <SectionHeader
          title="Payment method"
          icon="card-outline"
          actionLabel="Change"
          disabled={isLocked}
          onAction={
            onEditPayment
              ? () => handleEdit(onEditPayment)
              : undefined
          }
        />

        {selectedPayment ? (
          <View
            style={[
              styles.detailCard,
              {
                backgroundColor:
                  selectedPayment.backgroundColor,
              },
            ]}
          >
            <View style={styles.detailTop}>
              <View
                style={[
                  styles.detailIcon,
                  {
                    backgroundColor:
                      selectedPayment.accentColor,
                  },
                ]}
              >
                <Ionicons
                  name={selectedPayment.icon}
                  size={25}
                  color="#FFFFFF"
                />
              </View>

              <View style={styles.flexContent}>
                <AppText variant="h4">
                  {selectedPayment.title}
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  {isCashOnDelivery
                    ? "Pay on delivery"
                    : "Demonstration online payment"}
                </AppText>
              </View>

              <Ionicons
                name="checkmark-circle"
                size={24}
                color={
                  selectedPayment.accentColor
                }
              />
            </View>

            <AppText
              variant="bodySmall"
              muted
            >
              {selectedPayment.description}
            </AppText>

            <View style={styles.divider} />

            <PriceRow
              label={
                isCashOnDelivery
                  ? "COD handling fee"
                  : "Payment handling fee"
              }
              value={
                paymentFee > 0
                  ? `+${money(paymentFee)}`
                  : money(0)
              }
              color={
                paymentFee > 0
                  ? "#B7791F"
                  : "#176B60"
              }
            />

            <PriceRow
              label="Amount payable"
              value={money(summary.total)}
              color="#176B60"
              emphasized
            />

            {isCashOnDelivery && (
              <AppText
                variant="caption"
                color="#B7791F"
              >
                A ₹30 handling fee applies to
                non-empty COD orders. This fee
                is included in the final total.
              </AppText>
            )}
          </View>
        ) : (
          <View style={styles.warningCard}>
            <Ionicons
              name="alert-circle-outline"
              size={22}
              color="#B7791F"
            />

            <AppText
              variant="bodySmall"
              color="#B7791F"
              style={styles.flexText}
            >
              Select a payment method.
            </AppText>
          </View>
        )}
      </View>

      {/* Exclusive coupon reward */}

      {coupon &&
        summary.couponDiscount > 0 && (
          <LinearGradient
            colors={[
              "#EAF5EF",
              "#F0F7F2",
            ]}
            style={styles.rewardCard}
          >
            <View style={styles.detailTop}>
              <View style={styles.rewardIcon}>
                <Ionicons
                  name="gift-outline"
                  size={28}
                  color="#C8F169"
                />
              </View>

              <View style={styles.flexContent}>
                <AppText
                  variant="overline"
                  color="#176B60"
                >
                  EXCLUSIVE REWARD
                </AppText>

                <AppText variant="h3">
                  {coupon.code}
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  {coupon.discountType === "percentage"
                    ? `${coupon.discountValue}% discount applied`
                    : "Exclusive discount applied"}
                </AppText>
              </View>
            </View>

            <PriceRow
              label="Reward savings"
              value={money(summary.couponDiscount)}
              color="#176B60"
              emphasized
            />
          </LinearGradient>
        )}

      {/* Delivery instructions */}

      <View style={styles.section}>
        <SectionHeader
          title="Delivery instructions"
          icon="chatbox-ellipses-outline"
        />

        <Input
          label="Order note (optional)"
          placeholder="Any special delivery instructions?"
          value={customerNote}
          editable={!isLocked}
          multiline
          numberOfLines={3}
          maxLength={500}
          onChangeText={(value) => {
            if (!isLocked) {
              setCustomerNote(value);
            }
          }}
        />

        <AppText
          variant="caption"
          muted
          align="right"
        >
          {customerNote.length}/500 characters
        </AppText>
      </View>

      {/* AutoHeal integrity checkpoint */}

      <LinearGradient
        colors={[
          "#0B1829",
          "#122339",
          "#176B60",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.integrityCard}
      >
        <View
          pointerEvents="none"
          style={styles.decorativeCircle}
        />

        <View style={styles.header}>
          <View style={styles.integrityIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={29}
              color="#C8F169"
            />
          </View>

          <View style={styles.flexContent}>
            <AppText
              variant="overline"
              color="#C8F169"
            >
              AUTOHEAL CHECKPOINT
            </AppText>

            <AppText
              variant="h3"
              color="#FFFFFF"
            >
              Transaction integrity
            </AppText>

            <AppText
              variant="caption"
              color="#D5E4E1"
            >
              Local pre-transaction validation
            </AppText>
          </View>
        </View>

        <View style={styles.integrityScore}>
          <View style={styles.flexContent}>
            <AppText
              variant="caption"
              color="#D5E4E1"
            >
              Validation completeness
            </AppText>

            <AppText
              variant="h1"
              color="#C8F169"
              style={styles.scoreText}
            >
              {integrityPercentage}%
            </AppText>
          </View>

          <View style={styles.checkCount}>
            <AppText
              variant="h2"
              color="#FFFFFF"
            >
              {passedChecks}/
              {integrityChecks.length}
            </AppText>

            <AppText
              variant="caption"
              color="#D5E4E1"
            >
              Checks passed
            </AppText>
          </View>
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Local integrity validation"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: integrityPercentage,
          }}
          style={styles.integrityTrack}
        >
          <View
            style={[
              styles.integrityFill,
              {
                width: integrityWidth,
              },
            ]}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            expanded: showIntegrityDetails,
          }}
          onPress={() =>
            setShowIntegrityDetails(
              (previous) => !previous
            )
          }
          style={styles.integrityToggle}
        >
          <AppText
            variant="label"
            color="#FFFFFF"
          >
            {showIntegrityDetails
              ? "Hide validation details"
              : "View validation details"}
          </AppText>

          <Ionicons
            name={
              showIntegrityDetails
                ? "chevron-up"
                : "chevron-down"
            }
            size={21}
            color="#C8F169"
          />
        </Pressable>

        {showIntegrityDetails &&
          integrityChecks.map((check) => (
            <View
              key={check.id}
              style={styles.integrityCheck}
            >
              <View style={styles.checkIcon}>
                <Ionicons
                  name={check.icon}
                  size={21}
                  color="#C8F169"
                />
              </View>

              <View style={styles.flexContent}>
                <AppText
                  variant="label"
                  color="#FFFFFF"
                >
                  {check.title}
                </AppText>

                <AppText
                  variant="caption"
                  color="#D5E4E1"
                >
                  {check.description}
                </AppText>
              </View>

              <Ionicons
                name={
                  !isHydrated
                    ? "time-outline"
                    : check.passed
                      ? "checkmark-circle"
                      : "alert-circle-outline"
                }
                size={23}
                color={
                  !isHydrated
                    ? "#D5E4E1"
                    : check.passed
                      ? "#C8F169"
                      : "#FCD34D"
                }
              />
            </View>
          ))}

        <View style={styles.integrityResult}>
          <Ionicons
            name={
              allChecksPassed
                ? "checkmark-done-circle-outline"
                : "alert-circle-outline"
            }
            size={25}
            color={
              allChecksPassed
                ? "#C8F169"
                : "#FCD34D"
            }
          />

          <View style={styles.flexContent}>
            <AppText
              variant="label"
              color={
                allChecksPassed
                  ? "#C8F169"
                  : "#FCD34D"
              }
            >
              {allChecksPassed
                ? "All local checks passed"
                : "Review required"}
            </AppText>

            <AppText
              variant="caption"
              color="#D5E4E1"
            >
              Inventory, simulated payment and order details are verified by the server during checkout.
            </AppText>
          </View>
        </View>
      </LinearGradient>

      {/* Final transparent pricing */}

      <View style={styles.priceCard}>
        <SectionHeader
          title="Final price breakdown"
          icon="receipt-outline"
        />

        <PriceRow
          label="Original product value"
          value={money(
            summary.subtotal +
            summary.discount
          )}
        />

        {summary.discount > 0 && (
          <PriceRow
            label="Product discounts"
            value={`−${money(summary.discount)}`}
            color="#176B60"
          />
        )}

        <PriceRow
          label="Merchandise subtotal"
          value={money(summary.subtotal)}
        />

        {summary.couponDiscount > 0 && (
          <PriceRow
            label={
              coupon
                ? `Coupon (${coupon.code})`
                : "Coupon discount"
            }
            value={
              `−${money(summary.couponDiscount)}`
            }
            color="#176B60"
          />
        )}

        <PriceRow
          label="Delivery charges"
          value={
            summary.shippingFee === 0
              ? "FREE"
              : money(summary.shippingFee)
          }
          color={
            summary.shippingFee === 0
              ? "#176B60"
              : colors.text.primary
          }
        />

        <PriceRow
          label={
            isCashOnDelivery
              ? "COD handling fee"
              : "Payment handling fee"
          }
          value={
            paymentFee > 0
              ? `+${money(paymentFee)}`
              : money(0)
          }
          color={
            paymentFee > 0
              ? "#B7791F"
              : "#176B60"
          }
        />

        <PriceRow
          label="Additional taxes"
          value={money(summary.tax)}
        />

        <View style={styles.divider} />

        <PriceRow
          label="Total payable"
          value={money(summary.total)}
          color="#176B60"
          emphasized
        />

        {paymentFee > 0 && (
          <View style={styles.feeNotice}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color="#B7791F"
            />

            <AppText
              variant="caption"
              color="#B7791F"
              style={styles.flexText}
            >
              Switch to an online payment method
              to remove the {money(paymentFee)}
              {" "}COD handling fee.
            </AppText>
          </View>
        )}

        {summary.savings > 0 && (
          <View style={styles.savingsCard}>
            <View style={styles.detailTop}>
              <Ionicons
                name="sparkles-outline"
                size={24}
                color="#176B60"
              />

              <View style={styles.flexContent}>
                <AppText
                  variant="label"
                  color="#176B60"
                >
                  Smart savings
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  Product and coupon discounts
                </AppText>
              </View>
            </View>

            <PriceRow
              label="Total merchandise savings"
              value={money(summary.savings)}
              color="#176B60"
              emphasized
            />
          </View>
        )}
      </View>

      {/* Explicit customer confirmation */}

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{
          checked: confirmed,
          disabled: isLocked,
        }}
        disabled={isLocked}
        onPress={() => {
          setConfirmedFingerprint(
            confirmed
              ? null
              : reviewFingerprint
          );

          setFeedback(null);
        }}
        style={[
          styles.confirmationCard,
          confirmed &&
            styles.confirmationSelected,
        ]}
      >
        <View
          style={[
            styles.checkbox,
            confirmed &&
              styles.checkboxSelected,
          ]}
        >
          {confirmed && (
            <Ionicons
              name="checkmark"
              size={19}
              color="#FFFFFF"
            />
          )}
        </View>

        <View style={styles.flexContent}>
          <AppText variant="label">
            I have reviewed my order
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            I confirm the products, quantities,
            delivery address, payment method,
            applicable fees and final payable
            amount for this demonstration order.
          </AppText>
        </View>
      </Pressable>

      {/* Submission feedback */}

      {feedback && (
        <View
          accessibilityLiveRegion="polite"
          style={styles.errorCard}
        >
          <Ionicons
            name="alert-circle-outline"
            size={24}
            color={colors.status.error}
          />

          <AppText
            variant="bodySmall"
            color={colors.status.error}
            style={styles.flexText}
          >
            {feedback}
          </AppText>
        </View>
      )}

      {!canPlaceOrder && orderBlockReasons.length > 0 && (
        <View style={{
          backgroundColor: "#FFF7E6",
          borderColor: "#F2D9A7",
          borderWidth: 1,
          borderRadius: 14,
          padding: 16,
          gap: 8,
        }}>
          <AppText variant="label" color="#B7791F">
            Complete these checks to place your order
          </AppText>

          {orderBlockReasons.map((reason, index) => (
            <View
              key={index}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Ionicons
                name="information-circle-outline"
                size={18}
                color="#B7791F"
              />

              <AppText
                variant="bodySmall"
                style={{ flex: 1 }}
                color="#B7791F"
              >
                {reason}
              </AppText>
            </View>
          ))}
        </View>
      )}

      {/* Final submission actions */}

      <View style={styles.actions}>
        <Button
          title={
            checkoutStatus === "recovering"
              ? "Recovery in progress"
              : checkoutStatus === "processing"
                ? "Processing order"
                : checkoutStatus === "completed"
                  ? "Order completed"
                  : "Place demo order"
          }
          size="lg"
          fullWidth
          loading={
            loading ||
            submitting ||
            checkoutStatus === "processing"
          }
          disabled={!canPlaceOrder}
          onPress={handlePlaceOrder}
          leftIcon={
            <Ionicons
              name="shield-checkmark-outline"
              size={22}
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

        <View style={styles.buttonPrice}>
          <PriceRow
            label="Final amount payable"
            value={money(summary.total)}
            color="#176B60"
          />
        </View>

        {onBack && (
          <Button
            title="Back to payment"
            variant="outline"
            fullWidth
            disabled={isLocked}
            onPress={() =>
              handleEdit(onBack)
            }
          />
        )}

        <View style={styles.footerNotice}>
          <Ionicons
            name="finger-print-outline"
            size={20}
            color="#176B60"
          />

          <AppText
            variant="caption"
            muted
            style={styles.flexText}
          >
            AutoHeal transaction protection.
            Server-side transaction protection and autonomous recovery are handled by the connected backend.
          </AppText>
        </View>
      </View>
    </View>
  );
}

/* Responsive website and Android styling */

const styles = StyleSheet.create({
  container: {
    padding: spacing.base,
    gap: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor:
      colors.background.primary,
  },

  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  headerIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.xl,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  flexContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  flexText: {
    flex: 1,
    minWidth: 0,
  },

  moneyContainer: {
    width: "100%",
    minWidth: 0,
  },

  payableCard: {
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius["2xl"],
  },

  payableHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  heroPrice: {
    width: "100%",
    minWidth: 0,
  },

  payableFee: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor:
      "rgba(255,255,255,0.15)",
  },

  demoNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    backgroundColor: "#EFF6FF",
  },

  section: {
    gap: spacing.base,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  sectionTitle: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    gap: spacing.sm,
  },

  editButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: "#EAF5EF",
  },

  disabled: {
    opacity: 0.5,
  },

  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.lg,
    backgroundColor:
      colors.background.primary,
  },

  productImage: {
    width: 58,
    height: 58,
    borderRadius: radius.md,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      colors.background.secondary,
  },

  imageContent: {
    width: "100%",
    height: "100%",
  },

  productPrice: {
    width: "32%",
    maxWidth: 140,
    minWidth: 0,
  },

  emptyCard: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor:
      colors.background.secondary,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border.light,
  },

  detailCard: {
    padding: spacing.base,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
    backgroundColor:
      colors.background.secondary,
  },

  detailTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  detailIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF5EF",
  },

  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  warningCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: "#F2D9A7",
    borderRadius: radius.lg,
    backgroundColor: "#FFF7E6",
  },

  rewardCard: {
    gap: spacing.base,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: "#DCEAE2",
    borderRadius: radius.xl,
  },

  rewardIcon: {
    width: 50,
    height: 50,
    borderRadius: radius.lg,
    backgroundColor: "#122339",
    alignItems: "center",
    justifyContent: "center",
  },

  integrityCard: {
    position: "relative",
    overflow: "hidden",
    padding: spacing.base,
    gap: spacing.base,
    borderRadius: radius["2xl"],
  },

  decorativeCircle: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    top: -140,
    right: -100,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.12)",
    backgroundColor:
      "rgba(200,241,105,0.05)",
  },

  integrityIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.xl,
    backgroundColor:
      "rgba(200,241,105,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  integrityScore: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },

  scoreText: {
    fontSize: 32,
    lineHeight: 42,
  },

  checkCount: {
    alignItems: "flex-end",
    gap: spacing.xs,
  },

  integrityTrack: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },

  integrityFill: {
    height: "100%",
    borderRadius: radius.full,
    backgroundColor: "#C8F169",
  },

  integrityToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },

  integrityCheck: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor:
      "rgba(255,255,255,0.06)",
  },

  checkIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      "rgba(200,241,105,0.08)",
  },

  integrityResult: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.20)",
    backgroundColor:
      "rgba(200,241,105,0.08)",
  },

  priceCard: {
    padding: spacing.base,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
    backgroundColor:
      colors.background.secondary,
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
    width: "46%",
    minWidth: 0,
  },

  feeNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "#FFF7E6",
  },

  savingsCard: {
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
  },

  confirmationCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.xl,
    backgroundColor:
      colors.background.primary,
  },

  confirmationSelected: {
    borderColor: "#176B60",
    backgroundColor: "#F0F7F2",
  },

  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: colors.border.dark,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },

  checkboxSelected: {
    backgroundColor: "#176B60",
    borderColor: "#176B60",
  },

  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: "#F2CACA",
    borderRadius: radius.lg,
    backgroundColor: "#FFF0F0",
  },

  actions: {
    gap: spacing.md,
  },

  buttonPrice: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "#EAF5EF",
  },

  footerNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.sm,
  },
});

export default OrderReview;