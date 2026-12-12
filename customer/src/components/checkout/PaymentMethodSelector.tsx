import React from "react";

import {
  View,
  Pressable,
  StyleSheet,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import AppText from "../common/AppText";
import Button from "../common/Button";

import {
  useCheckoutStore,
  selectCheckoutLocked,
} from "../../store/checkoutStore";

import { useCartStore } from "../../store/cartStore";
import { useOrderStore } from "../../store/orderStore";
import { useResponsive } from "../../hooks/useResponsive";

import { formatCurrency } from "../../utils/format";
import { verifyCartSummary } from "../../utils/cartCalculations";
import { getPaymentHandlingFee } from "../../types/cart";

import type { PaymentMethod } from "../../types/order";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

interface PaymentMethodConfig {
  id: PaymentMethod;
  title: string;
  description: string;
  detail: string;
  icon: IconName;
  accentColor: string;
  backgroundColor: string;
  providers: string[];
  recommended: boolean;
}

export interface PaymentMethodSelectorProps {
  onContinue: () => void;
  onBack?: () => void;
  disabled?: boolean;
  loading?: boolean;
  deliveryVerified?: boolean;
  cashOnDeliveryAvailable?: boolean;
}

export const PAYMENT_METHODS:
  PaymentMethodConfig[] = [
    {
      id: "upi",
      title: "UPI Payment",
      description:
        "Simulate a UPI payment securely. No real money is collected.",
      detail:
        "UPI authorization and transaction status reconciliation.",
      icon: "qr-code-outline",
      accentColor: "#176B60",
      backgroundColor: "#EAF5EF",
      providers: [
        "Google Pay",
        "PhonePe",
        "Paytm",
        "BHIM",
      ],
      recommended: true,
    },
    {
      id: "card",
      title: "Credit / Debit Card",
      description:
        "Pay using your preferred bank card.",
      detail:
        "Payment authorization and duplicate transaction checks.",
      icon: "card-outline",
      accentColor: "#2563EB",
      backgroundColor: "#EFF6FF",
      providers: [
        "Visa",
        "Mastercard",
        "RuPay",
      ],
      recommended: false,
    },
    {
      id: "net_banking",
      title: "Net Banking",
      description:
        "Complete payment through your bank.",
      detail:
        "Bank response and interrupted session reconciliation.",
      icon: "business-outline",
      accentColor: "#7C3AED",
      backgroundColor: "#F3EDFF",
      providers: [
        "SBI",
        "HDFC",
        "ICICI",
        "Axis",
      ],
      recommended: false,
    },
    {
      id: "wallet",
      title: "Digital Wallet",
      description:
        "Pay using a supported digital wallet.",
      detail:
        "Wallet debit and order consistency verification.",
      icon: "wallet-outline",
      accentColor: "#EA580C",
      backgroundColor: "#FFF1E7",
      providers: [
        "Amazon Pay",
        "Paytm Wallet",
        "Mobikwik",
      ],
      recommended: false,
    },
    {
      id: "cash_on_delivery",
      title: "Cash on Delivery",
      description:
        "Pay when your order is delivered.",
      detail:
        "Order creation and inventory consistency checks.",
      icon: "cash-outline",
      accentColor: "#B7791F",
      backgroundColor: "#FFF7E6",
      providers: [
        "Pay on delivery",
      ],
      recommended: false,
    },
  ];

export function getPaymentMethodConfig(
  method: PaymentMethod
): PaymentMethodConfig | undefined {
  return PAYMENT_METHODS.find(
    (item) => item.id === method
  );
}

export function getPaymentMethodLabel(
  method: PaymentMethod
): string {
  return (
    getPaymentMethodConfig(method)?.title ??
    "Payment method"
  );
}

/* Reusable payment price row */

interface PriceRowProps {
  label: string;
  value: string;
  valueColor?: string;
  emphasized?: boolean;
}

function PriceRow({
  label,
  value,
  valueColor = colors.text.primary,
  emphasized = false,
}: PriceRowProps) {
  return (
    <View style={styles.summaryRow}>
      <AppText
        variant={
          emphasized ? "label" : "bodySmall"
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

      <AppText
        variant={
          emphasized ? "h3" : "label"
        }
        color={valueColor}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={[
          styles.priceValue,
          emphasized && styles.finalPrice,
        ]}
      >
        {value}
      </AppText>
    </View>
  );
}

/* Main payment selection component */

export function PaymentMethodSelector({
  onContinue,
  onBack,
  disabled = false,
  loading = false,
  deliveryVerified = false,
  cashOnDeliveryAvailable = false,
}: PaymentMethodSelectorProps) {
  const { width } = useResponsive();

  const compact = width < 768;

  const selectedMethod = useCheckoutStore(
    (state) => state.paymentMethod
  );

  const checkoutStep = useCheckoutStore(
    (state) => state.step
  );

  const checkoutHydrated = useCheckoutStore(
    (state) => state.hasHydrated
  );

  const shippingAddress = useCheckoutStore(
    (state) => state.shippingAddress
  );

  const customerId = useCheckoutStore(
    (state) => state.customerId
  );

  const coupon = useCheckoutStore(
    (state) => state.coupon
  );

  const checkoutLocked = useCheckoutStore(
    selectCheckoutLocked
  );

  const setPaymentMethod = useCheckoutStore(
    (state) => state.setPaymentMethod
  );

  const cartItems = useCartStore(
    (state) => state.items
  );

  const cartHydrated = useCartStore(
    (state) => state.hasHydrated
  );

  const orderHydrated = useOrderStore(
    (state) => state.hasHydrated
  );

  const unresolvedTransactions =
    useOrderStore(
      (state) =>
        state.hasUnresolvedTransactions()
    );

  const [feedback, setFeedback] =
    React.useState<string | null>(null);

  const isHydrated =
    checkoutHydrated &&
    cartHydrated &&
    orderHydrated;

  const isLocked =
    disabled ||
    loading ||
    !isHydrated ||
    checkoutLocked ||
    unresolvedTransactions;

  /*
   * Recalculate whenever payment method,
   * coupon, customer or cart changes.
   */

  const summary = React.useMemo(
    () =>
      useCheckoutStore
        .getState()
        .getSummary(),
    [
      cartItems,
      coupon,
      selectedMethod,
      customerId,
      isHydrated,
    ]
  );

  const paymentFee =
    summary.paymentHandlingFee ?? 0;

  const selectedConfig =
    selectedMethod
      ? getPaymentMethodConfig(
          selectedMethod
        )
      : undefined;

  const isCashOnDelivery =
    selectedMethod === "cash_on_delivery";

  const validPricing =
    verifyCartSummary(summary);

  const codAllowed =
    deliveryVerified &&
    cashOnDeliveryAvailable;

  const selectedPaymentAvailable =
    deliveryVerified &&
    (
      !isCashOnDelivery ||
      codAllowed
    );

  const canContinue =
    !isLocked &&
    selectedPaymentAvailable &&
    customerId !== null &&
    selectedConfig !== undefined &&
    shippingAddress !== null &&
    shippingAddress.userId === customerId &&
    checkoutStep === "payment" &&
    cartItems.length > 0 &&
    validPricing &&
    summary.total > 0;

  function money(
    amount: number
  ): string {
    return formatCurrency(
      amount,
      summary.currency
    );
  }

  function handleSelect(
    method: PaymentMethod
  ): void {
    if (isLocked) {
      return;
    }

    setFeedback(null);

    if (!deliveryVerified) {
      setFeedback(
        "Verify delivery availability before selecting payment."
      );
      return;
    }

    if (
      method === "cash_on_delivery" &&
      !codAllowed
    ) {
      setFeedback(
        "Cash on Delivery is unavailable for your selected PIN code."
      );
      return;
    }

    const result =
      setPaymentMethod(method);

    if (!result.success) {
      setFeedback(result.message);
    }
  }

  function handleContinue(): void {
    if (isLocked) {
      return;
    }

    setFeedback(null);

    const checkout =
      useCheckoutStore.getState();

    if (!deliveryVerified) {
      setFeedback(
        "Delivery availability must be verified first."
      );
      return;
    }

    if (
      checkout.paymentMethod === "cash_on_delivery" &&
      !codAllowed
    ) {
      setFeedback(
        "Choose an online payment method for this PIN code."
      );
      return;
    }

    if (!checkout.customerId) {
      setFeedback(
        "Sign in before continuing checkout."
      );

      return;
    }

    if (!checkout.paymentMethod) {
      setFeedback(
        "Please select a payment method."
      );

      return;
    }

    if (
      !checkout.shippingAddress ||
      checkout.shippingAddress.userId !==
        checkout.customerId
    ) {
      setFeedback(
        "Please complete your delivery address first."
      );

      return;
    }

    if (checkout.step !== "payment") {
      setFeedback(
        "Please complete the preceding checkout steps."
      );

      return;
    }

    const validation =
      useCartStore
        .getState()
        .validateCart();

    if (!validation.success) {
      setFeedback(
        validation.message
      );

      return;
    }

    const latestSummary =
      checkout.getSummary();

    const expectedFee =
      latestSummary.subtotal > 0
        ? getPaymentHandlingFee(
            checkout.paymentMethod
          )
        : 0;

    if (
      !verifyCartSummary(latestSummary) ||
      latestSummary.total <= 0 ||
      (latestSummary.paymentHandlingFee ?? 0) !==
        expectedFee
    ) {
      setFeedback(
        "Payment pricing could not be verified. Please review your cart."
      );

      return;
    }

    onContinue();
  }

  return (
    <View
      style={[
        styles.container,
        compact && styles.compactContainer,
      ]}
    >
      {/* Payment section heading */}

      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons
            name="card-outline"
            size={27}
            color="#176B60"
          />
        </View>

        <View style={styles.flexContent}>
          <AppText
            variant="overline"
            color="#176B60"
          >
            INTELLIGENT CHECKOUT
          </AppText>

          <AppText variant="h2">
            Choose how to pay.
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            Flexible payments. Transparent pricing.
          </AppText>
        </View>
      </View>

      {/* Live payable amount */}

      <LinearGradient
        colors={[
          "#0B1829",
          "#122339",
          "#176B60",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.amountCard}
      >
        <View
          pointerEvents="none"
          style={styles.decorativeCircle}
        />

        <View style={styles.amountTop}>
          <View style={styles.amountTag}>
            <Ionicons
              name="receipt-outline"
              size={16}
              color="#C8F169"
            />

            <AppText
              variant="caption"
              color="#C8F169"
            >
              ORDER PAYMENT
            </AppText>
          </View>

          <Ionicons
            name="shield-checkmark-outline"
            size={27}
            color="#C8F169"
          />
        </View>

        <AppText
          variant="bodySmall"
          color="#D5E4E1"
        >
          Total payable amount
        </AppText>

        <AppText
          variant="h2"
          color="#FFFFFF"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
          accessibilityLiveRegion="polite"
          style={[
            styles.amountText,
            compact && styles.compactAmountText,
          ]}
        >
          {isHydrated
            ? money(summary.total)
            : "Loading..."}
        </AppText>

        {isHydrated && (
          <View style={styles.amountFeeRow}>
            <Ionicons
              name={
                paymentFee > 0
                  ? "information-circle-outline"
                  : "checkmark-circle-outline"
              }
              size={17}
              color="#C8F169"
            />

            <AppText
              variant="caption"
              color="#D5E4E1"
              style={styles.flexText}
            >
              {paymentFee > 0
                ? `Includes ${money(paymentFee)} COD handling fee`
                : selectedMethod
                  ? "No additional payment charges"
                  : "Select a payment method below"}
            </AppText>
          </View>
        )}

        <View style={styles.amountDivider} />

        <View style={styles.amountBottom}>
          <AppText
            variant="caption"
            color="#D5E4E1"
          >
            {summary.totalQuantity}{" "}
            {summary.totalQuantity === 1
              ? "item"
              : "items"}{" "}
            in your order
          </AppText>

          {summary.savings > 0 && (
            <View style={styles.savingsTag}>
              <Ionicons
                name="pricetag-outline"
                size={15}
                color="#C8F169"
              />

              <AppText
                variant="caption"
                color="#C8F169"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.65}
                style={styles.flexText}
              >
                Saved {money(summary.savings)}
              </AppText>
            </View>
          )}
        </View>
      </LinearGradient>

      {/* Prototype environment */}

      <View style={styles.demoNotice}>
        <Ionicons
          name="flask-outline"
          size={22}
          color="#2563EB"
        />

        <View style={styles.flexContent}>
          <AppText
            variant="label"
            color="#2563EB"
          >
            Prototype payment environment
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            Payment methods and providers are
            demonstration options. No real money
            is collected on this screen.
          </AppText>
        </View>
      </View>

      {/* Transaction protection notice */}

      {isLocked &&
        !disabled &&
        !loading &&
        isHydrated && (
          <View style={styles.warningCard}>
            <Ionicons
              name="lock-closed-outline"
              size={22}
              color="#B7791F"
            />

            <View style={styles.flexContent}>
              <AppText
                variant="label"
                color="#B7791F"
              >
                Payment selection paused
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                Resolve your existing checkout
                before changing payment details.
              </AppText>
            </View>
          </View>
        )}

      {!deliveryVerified && (
        <View style={styles.warningCard}>
          <Ionicons
            name="information-circle-outline"
            size={22}
            color="#B7791F"
          />

          <View style={styles.flexContent}>
            <AppText variant="label" color="#B7791F">
              Delivery verification required
            </AppText>

            <AppText variant="caption" muted>
              Payment selection becomes available after
              delivery eligibility is confirmed.
            </AppText>
          </View>
        </View>
      )}

      {deliveryVerified && !codAllowed && (
        <View style={styles.warningCard}>
          <Ionicons
            name="cash-outline"
            size={22}
            color="#B7791F"
          />

          <View style={styles.flexContent}>
            <AppText variant="label" color="#B7791F">
              Online payment only
            </AppText>

            <AppText variant="caption" muted>
              Cash on Delivery is unavailable for your
              selected PIN code. Choose an online
              payment method to continue.
            </AppText>
          </View>
        </View>
      )}

      {/* Payment methods */}

      <View style={styles.methodsSection}>
        <View style={styles.sectionHeading}>
          <AppText variant="h4">
            Available payment methods
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            Select one
          </AppText>
        </View>

        {PAYMENT_METHODS.map((method) => {
          const selected =
            selectedMethod === method.id;

          const fee =
            getPaymentHandlingFee(method.id);

          const methodAvailable =
            deliveryVerified &&
            (
              method.id !== "cash_on_delivery" ||
              codAllowed
            );

          const methodDisabled =
            isLocked || !methodAvailable;

          return (
            <Pressable
              key={method.id}
              accessibilityRole="radio"
              accessibilityLabel={
                `${method.title}, ${
                  fee > 0
                    ? `${fee} rupees extra handling fee`
                    : "No extra charges"
                }`
              }
              accessibilityState={{
                checked: selected,
                disabled: methodDisabled,
              }}
              disabled={methodDisabled}
              onPress={() =>
                handleSelect(method.id)
              }
              style={({ pressed }) => [
                styles.methodCard,

                selected && {
                  borderColor:
                    method.accentColor,

                  backgroundColor:
                    method.backgroundColor,
                },

                pressed &&
                  !methodDisabled &&
                  styles.pressedCard,

                methodDisabled &&
                  styles.disabledCard,
              ]}
            >
              <View style={styles.methodMain}>
                <View
                  style={[
                    styles.methodIcon,
                    {
                      backgroundColor:
                        selected
                          ? method.accentColor
                          : method.backgroundColor,
                    },
                  ]}
                >
                  <Ionicons
                    name={method.icon}
                    size={25}
                    color={
                      selected
                        ? "#FFFFFF"
                        : method.accentColor
                    }
                  />
                </View>

                <View style={styles.flexContent}>
                  <View style={styles.methodTitleRow}>
                    <AppText
                      variant="h4"
                      color={
                        selected
                          ? method.accentColor
                          : colors.text.primary
                      }
                    >
                      {method.title}
                    </AppText>

                    {method.recommended && (
                      <View
                        style={styles.recommendedTag}
                      >
                        <Ionicons
                          name="flash"
                          size={12}
                          color="#176B60"
                        />

                        <AppText
                          variant="caption"
                          color="#176B60"
                        >
                          Recommended
                        </AppText>
                      </View>
                    )}
                  </View>

                  <AppText
                    variant="bodySmall"
                    muted
                  >
                    {method.description}
                  </AppText>

                  {!methodAvailable && (
                    <AppText
                      variant="caption"
                      color="#B7791F"
                    >
                      {!deliveryVerified
                        ? "Awaiting delivery verification"
                        : "Unavailable for this PIN code"}
                    </AppText>
                  )}

                  <View
                    style={[
                      styles.feeTag,
                      {
                        backgroundColor:
                          fee > 0
                            ? "#FFF0D2"
                            : "#EAF5EF",
                      },
                    ]}
                  >
                    <Ionicons
                      name={
                        fee > 0
                          ? "information-circle-outline"
                          : "checkmark-circle-outline"
                      }
                      size={14}
                      color={
                        fee > 0
                          ? "#B7791F"
                          : "#176B60"
                      }
                    />

                    <AppText
                      variant="caption"
                      color={
                        fee > 0
                          ? "#B7791F"
                          : "#176B60"
                      }
                    >
                      {fee > 0
                        ? `+ ₹${fee} handling fee`
                        : "No extra charges"}
                    </AppText>
                  </View>
                </View>

                <View
                  style={[
                    styles.radioOuter,

                    selected && {
                      borderColor:
                        method.accentColor,

                      backgroundColor:
                        method.accentColor,
                    },
                  ]}
                >
                  {selected && (
                    <Ionicons
                      name="checkmark"
                      size={17}
                      color="#FFFFFF"
                    />
                  )}
                </View>
              </View>

              {/* Payment provider examples */}

              <View
                style={[
                  styles.providerRow,
                  compact &&
                    styles.compactProviderRow,
                ]}
              >
                {method.providers.map(
                  (provider) => (
                    <View
                      key={provider}
                      style={styles.providerTag}
                    >
                      <AppText
                        variant="caption"
                        color={colors.text.secondary}
                      >
                        {provider}
                      </AppText>
                    </View>
                  )
                )}
              </View>

              {/* Expanded selected method */}

              {selected && methodAvailable && (
                <View
                  style={[
                    styles.selectedDetails,
                    {
                      borderTopColor:
                        method.accentColor + "30",
                    },
                  ]}
                >
                  <Ionicons
                    name="checkmark-circle"
                    size={21}
                    color={method.accentColor}
                  />

                  <View style={styles.flexContent}>
                    <AppText
                      variant="label"
                      color={method.accentColor}
                    >
                      Selected payment method
                    </AppText>

                    <AppText
                      variant="caption"
                      muted
                    >
                      {method.id ===
                      "cash_on_delivery"
                        ? `A ₹${fee} handling fee applies to non-empty orders. Payment is due on delivery in the intended production workflow.`
                        : "No additional handling fee. Payment authorization requires the connected payment service."}
                    </AppText>

                    <View style={styles.selectedTotal}>
                      <AppText
                        variant="caption"
                        muted
                      >
                        Updated payable amount
                      </AppText>

                      <AppText
                        variant="label"
                        color={method.accentColor}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.6}
                        style={styles.selectedPrice}
                      >
                        {money(summary.total)}
                      </AppText>
                    </View>
                  </View>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Transparent payment overview */}

      {selectedConfig && (
        <View style={styles.selectionSummary}>
          <View style={styles.summaryHeader}>
            <Ionicons
              name="receipt-outline"
              size={22}
              color="#176B60"
            />

            <AppText variant="h4">
              Payment overview
            </AppText>
          </View>

          <View style={styles.summaryRow}>
            <AppText
              variant="bodySmall"
              muted
            >
              Payment method
            </AppText>

            <AppText
              variant="label"
              style={styles.summaryValue}
            >
              {selectedConfig.title}
            </AppText>
          </View>

          <View style={styles.summaryRow}>
            <AppText
              variant="bodySmall"
              muted
            >
              Payment timing
            </AppText>

            <AppText
              variant="label"
              style={styles.summaryValue}
            >
              {isCashOnDelivery
                ? "On delivery"
                : "During order placement"}
            </AppText>
          </View>

          <View style={styles.divider} />

          <PriceRow
            label="Product subtotal"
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
              valueColor="#16845B"
            />
          )}

          <PriceRow
            label="Delivery charges"
            value={
              summary.shippingFee === 0
                ? "FREE"
                : money(summary.shippingFee)
            }
            valueColor={
              summary.shippingFee === 0
                ? "#16845B"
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
            valueColor={
              paymentFee > 0
                ? "#B7791F"
                : "#16845B"
            }
          />

          {summary.tax > 0 && (
            <PriceRow
              label="Tax"
              value={money(summary.tax)}
            />
          )}

          <View style={styles.divider} />

          <PriceRow
            label="Total payable"
            value={money(summary.total)}
            valueColor="#176B60"
            emphasized
          />

          {paymentFee > 0 && (
            <View style={styles.feeExplanation}>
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
                Switch to an online payment method
                to remove the {money(paymentFee)}
                {" "}COD handling fee.
              </AppText>
            </View>
          )}

          {summary.savings > 0 && (
            <View style={styles.savingsNotice}>
              <Ionicons
                name="sparkles-outline"
                size={19}
                color="#176B60"
              />

              <AppText
                variant="caption"
                color="#176B60"
                style={styles.flexText}
              >
                You saved {money(summary.savings)}
                {" "}on merchandise, including
                product and coupon discounts.
              </AppText>
            </View>
          )}
        </View>
      )}

      {/* AutoHeal recovery readiness */}

      <LinearGradient
        colors={[
          "#F0F7F2",
          "#EAF5EF",
        ]}
        style={styles.protectionCard}
      >
        <View style={styles.header}>
          <View style={styles.protectionIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={27}
              color="#C8F169"
            />
          </View>

          <View style={styles.flexContent}>
            <AppText
              variant="overline"
              color="#176B60"
            >
              AUTOHEAL INTELLIGENCE
            </AppText>

            <AppText variant="h3">
              Recovery-ready checkout
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              Designed for transaction integrity,
              even when workflows fail.
            </AppText>
          </View>
        </View>

        <View style={styles.protectionDivider} />

        {(
          [
            {
              icon: "finger-print-outline",
              title:
                "Duplicate payment prevention",
              description:
                "Server-side idempotency and transaction reconciliation.",
            },
            {
              icon: "pulse-outline",
              title:
                "Intelligent failure detection",
              description:
                "Detect interrupted or inconsistent payment workflows.",
            },
            {
              icon: "refresh-circle-outline",
              title:
                "Controlled recovery",
              description:
                "Recover eligible failures using approved recovery actions.",
            },
            {
              icon: "document-text-outline",
              title:
                "Recovery Passport",
              description:
                "An auditable record of recovery actions and verification.",
            },
          ] as const
        ).map((feature) => (
          <View
            key={feature.title}
            style={styles.protectionFeature}
          >
            <View style={styles.featureIcon}>
              <Ionicons
                name={feature.icon}
                size={22}
                color="#176B60"
              />
            </View>

            <View style={styles.flexContent}>
              <AppText variant="label">
                {feature.title}
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                {feature.description}
              </AppText>
            </View>
          </View>
        ))}

        {selectedConfig && (
          <View style={styles.recoveryDetailCard}>
            <Ionicons
              name="git-branch-outline"
              size={23}
              color="#176B60"
            />

            <View style={styles.flexContent}>
              <AppText
                variant="label"
                color="#176B60"
              >
                Selected recovery strategy
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                {selectedConfig.detail}
              </AppText>
            </View>
          </View>
        )}

        <AppText
          variant="caption"
          muted
        >
          These recovery capabilities describe
          the intended backend architecture.
          Live protection requires backend
          integration.
        </AppText>
      </LinearGradient>

      {isCashOnDelivery &&
        deliveryVerified &&
        !codAllowed && (
          <View style={styles.errorCard}>
            <Ionicons
              name="alert-circle-outline"
              size={23}
              color={colors.status.error}
            />

            <AppText
              variant="bodySmall"
              color={colors.status.error}
              style={styles.flexText}
            >
              Your previously selected Cash on Delivery
              method is no longer available.
              Select an online payment method.
            </AppText>
          </View>
        )}

      {/* Validation feedback */}

      {feedback && (
        <View
          accessibilityLiveRegion="polite"
          style={styles.errorCard}
        >
          <Ionicons
            name="alert-circle-outline"
            size={23}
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

      {/* Navigation actions */}

      <View style={styles.actions}>
        <Button
          title="Continue to order review"
          size="lg"
          fullWidth
          loading={loading}
          disabled={!canContinue}
          onPress={handleContinue}
          rightIcon={
            <Ionicons
              name="arrow-forward"
              size={21}
              color="#FFFFFF"
            />
          }
        />

        {onBack && (
          <Button
            title="Back to delivery details"
            variant="outline"
            fullWidth
            disabled={isLocked}
            onPress={onBack}
            leftIcon={
              <Ionicons
                name="arrow-back"
                size={19}
                color="#176B60"
              />
            }
          />
        )}

        <View style={styles.footerNotice}>
          <Ionicons
            name="lock-closed-outline"
            size={15}
            color={colors.text.muted}
          />

          <AppText
            variant="caption"
            muted
            align="center"
            style={styles.flexText}
          >
            No card details, UPI PINs or banking
            credentials are collected here.
          </AppText>
        </View>
      </View>
    </View>
  );
}

/* Responsive payment interface styling */

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor:
      colors.background.primary,
  },

  compactContainer: {
    padding: spacing.md,
    gap: spacing.lg,
  },

  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  headerIcon: {
    width: 52,
    height: 52,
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

  amountCard: {
    position: "relative",
    overflow: "hidden",
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius["2xl"],
  },

  decorativeCircle: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -110,
    right: -70,
    backgroundColor:
      "rgba(200,241,105,0.07)",
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.12)",
  },

  amountTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  amountTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(200,241,105,0.10)",
  },

  amountText: {
    fontSize: 30,
    lineHeight: 40,
    width: "100%",
    fontVariant: ["tabular-nums"],
  },

  compactAmountText: {
    fontSize: 25,
    lineHeight: 34,
  },

  amountFeeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  amountDivider: {
    height: 1,
    backgroundColor:
      "rgba(255,255,255,0.15)",
  },

  amountBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  savingsTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    maxWidth: "100%",
    backgroundColor:
      "rgba(200,241,105,0.10)",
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

  warningCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    backgroundColor: "#FFF7E6",
    borderWidth: 1,
    borderColor: "#F2D9A7",
  },

  methodsSection: {
    gap: spacing.md,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  methodCard: {
    padding: spacing.base,
    gap: spacing.md,
    borderWidth: 2,
    borderColor: colors.border.default,
    borderRadius: radius.xl,
    backgroundColor:
      colors.background.primary,
  },

  methodMain: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  methodIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },

  methodTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  recommendedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: "#DCEFE3",
  },

  feeTag: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    marginTop: spacing.xs,
  },

  radioOuter: {
    width: 25,
    height: 25,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.border.dark,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.xs,
  },

  providerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginLeft: 58,
  },

  compactProviderRow: {
    marginLeft: 0,
  },

  providerTag: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: "#FFFFFF",
  },

  selectedDetails: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
  },

  selectedTotal: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
  },

  selectedPrice: {
    fontSize: 17,
    lineHeight: 24,
    width: "100%",
    fontVariant: ["tabular-nums"],
  },

  selectionSummary: {
    padding: spacing.base,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
    backgroundColor:
      colors.background.secondary,
  },

  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  summaryValue: {
    flexShrink: 1,
    maxWidth: "55%",
    textAlign: "right",
  },

  priceLabel: {
    flex: 1,
    minWidth: 0,
  },

  priceValue: {
    flexShrink: 1,
    maxWidth: "55%",
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },

  finalPrice: {
    fontSize: 21,
    lineHeight: 29,
  },

  divider: {
    height: 1,
    backgroundColor:
      colors.border.default,
  },

  feeExplanation: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "#FFF7E6",
  },

  savingsNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "#EAF5EF",
  },

  protectionCard: {
    padding: spacing.lg,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: "#DCEAE2",
    borderRadius: radius["2xl"],
  },

  protectionIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    backgroundColor: "#122339",
    alignItems: "center",
    justifyContent: "center",
  },

  protectionDivider: {
    height: 1,
    backgroundColor: "#D6E7DC",
  },

  protectionFeature: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: "#DCEFE3",
    alignItems: "center",
    justifyContent: "center",
  },

  recoveryDetailCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "#D6E7DC",
    backgroundColor: "#FFFFFF",
  },

  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "#F2CACA",
    backgroundColor: "#FFF0F0",
  },

  actions: {
    gap: spacing.md,
  },

  footerNotice: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },

  pressedCard: {
    opacity: 0.85,
  },

  disabledCard: {
    opacity: 0.65,
  },
});

export default PaymentMethodSelector;