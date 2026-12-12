import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  Pressable,
  StyleSheet,
  Animated,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import AppText from "../common/AppText";
import Input from "../common/Input";
import Button from "../common/Button";

import {
  getCouponByCode,
  ACTIVE_COUPONS,
  checkCouponEligibility,
  normalizeCouponCode,
} from "../../constants/coupons";

import { useCheckoutStore } from "../../store/checkoutStore";
import { useCartStore } from "../../store/cartStore";

import { formatCurrency } from "../../utils/format";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

interface CouponInputProps {
  disabled?: boolean;
}

export function CouponInput({
  disabled = false,
}: CouponInputProps) {
  const [code, setCode] = useState("");

  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const revealAnimation = useRef(
    new Animated.Value(0)
  ).current;

  const coupon = useCheckoutStore(
    (state) => state.coupon
  );

  const status = useCheckoutStore(
    (state) => state.status
  );

  const checkoutHydrated = useCheckoutStore(
    (state) => state.hasHydrated
  );

  const applyCoupon = useCheckoutStore(
    (state) => state.applyCoupon
  );

  const removeCoupon = useCheckoutStore(
    (state) => state.removeCoupon
  );

  const cartItems = useCartStore(
    (state) => state.items
  );

  const cartHydrated = useCartStore(
    (state) => state.hasHydrated
  );

  const summary =
    useCheckoutStore.getState().getSummary();

  const activeCoupon = coupon
    ? getCouponByCode(coupon.code)
    : undefined;

  const hasActiveReward =
    activeCoupon !== undefined &&
    summary.couponDiscount > 0;

  const isLocked =
    disabled ||
    !checkoutHydrated ||
    !cartHydrated ||
    status === "processing" ||
    status === "recovering" ||
    status === "completed";

  useEffect(() => {
    if (hasActiveReward) {
      revealAnimation.setValue(0);

      const animation = Animated.timing(
        revealAnimation,
        {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }
      );

      animation.start();

      return () => animation.stop();
    }

    revealAnimation.setValue(0);
  }, [
    activeCoupon?.code,
    hasActiveReward,
    revealAnimation,
  ]);

  function handleApplyCoupon() {
    if (isLocked) return;

    const normalizedCode =
      normalizeCouponCode(code);

    if (!normalizedCode) {
      setFeedback({
        success: false,
        message:
          "Enter your exclusive reward code.",
      });

      return;
    }

    const result =
      applyCoupon(normalizedCode);

    setFeedback(result);

    if (result.success) {
      setCode("");
    }
  }

  function handleRemoveCoupon() {
    if (isLocked) return;

    removeCoupon();

    setCode("");
    setFeedback(null);
  }

  const revealScale =
    revealAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [0.96, 1],
    });

  return (
    <View style={styles.container}>
      {/* Exclusive reward header */}

      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons
            name="ticket-outline"
            size={25}
            color={colors.brand.secondary}
          />
        </View>

        <View style={styles.headerContent}>
          <AppText variant="h4">
            Exclusive rewards
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            A little code. A bigger reward.
          </AppText>
        </View>

        <View style={styles.exclusiveBadge}>
          <Ionicons
            name="sparkles"
            size={12}
            color="#176B60"
          />

          <AppText
            variant="caption"
            color="#176B60"
          >
            EXCLUSIVE
          </AppText>
        </View>
      </View>

      {!hasActiveReward && ACTIVE_COUPONS.map((offer) => {
        const quantity = useCartStore.getState().getCartProducts().reduce((n, item) => n + (item.product.price > 100 ? item.quantity : 0), 0);
        const eligibility = checkCouponEligibility(offer.code, summary.subtotal, { qualifyingQuantity: quantity, totalQuantity: summary.totalQuantity });
        return <View key={offer.code} style={{ borderWidth: 1, borderColor: colors.border.light, borderRadius: 10, padding: 14, gap: 6 }}>
          <AppText variant="h4">{offer.discountValue}% OFF · {offer.code}</AppText>
          <AppText variant="bodySmall" muted>{offer.description}</AppText>
          <Button title={eligibility.success ? "Apply coupon" : "Not eligible"} disabled={isLocked || !eligibility.success} onPress={() => setFeedback(applyCoupon(offer.code))} />
        </View>;
      })}
      {/* Active reward experience */}

      {activeCoupon && hasActiveReward ? (
        <Animated.View
          style={{
            opacity: revealAnimation,
            transform: [
              {
                scale: revealScale,
              },
            ],
          }}
        >
          <LinearGradient
            colors={[
              activeCoupon.backgroundColor,
              "#FFFFFF",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.rewardCard,
              {
                borderColor:
                  activeCoupon.accentColor,
              },
            ]}
          >
            {/* Decorative background elements */}

            <View
              pointerEvents="none"
              style={[
                styles.decorativeCircle,
                {
                  backgroundColor:
                    activeCoupon.accentColor,
                },
              ]}
            />

            <View
              pointerEvents="none"
              style={[
                styles.decorativeRing,
                {
                  borderColor:
                    activeCoupon.accentColor,
                },
              ]}
            />

            {/* Reward identity */}

            <View style={styles.rewardTop}>
              <View
                style={[
                  styles.rewardIcon,
                  {
                    backgroundColor:
                      activeCoupon.accentColor,
                  },
                ]}
              >
                <Ionicons
                  name={activeCoupon.icon}
                  size={29}
                  color="#FFFFFF"
                />
              </View>

              <View
                style={styles.rewardIdentity}
              >
                <AppText
                  variant="overline"
                  color={
                    activeCoupon.accentColor
                  }
                >
                  REWARD UNLOCKED
                </AppText>

                <AppText variant="h4">
                  {activeCoupon.title}
                </AppText>
              </View>

              <Ionicons
                name="checkmark-circle"
                size={26}
                color={
                  activeCoupon.accentColor
                }
              />
            </View>

            {/* Discount typography */}

            <View style={styles.discountRow}>
              <AppText
                variant="display"
                color={
                  activeCoupon.accentColor
                }
                style={styles.discountValue}
              >
                {activeCoupon.discountValue}%
              </AppText>

              <View
                style={styles.discountDetails}
              >
                <AppText
                  variant="h3"
                  color={
                    activeCoupon.accentColor
                  }
                >
                  OFF
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  On your product subtotal
                </AppText>
              </View>
            </View>

            <AppText
              variant="body"
              color={
                activeCoupon.accentColor
              }
            >
              {activeCoupon.tagline}
            </AppText>

            {/* Ticket-style divider */}

            <View style={styles.ticketDivider}>
              <View
                style={[
                  styles.ticketNotch,
                  {
                    backgroundColor:
                      colors.background.primary,
                  },
                ]}
              />

              <View
                style={[
                  styles.dashedLine,
                  {
                    borderColor:
                      activeCoupon.accentColor,
                  },
                ]}
              />

              <View
                style={[
                  styles.ticketNotch,
                  {
                    backgroundColor:
                      colors.background.primary,
                  },
                ]}
              />
            </View>

            {/* Savings summary */}

            <View style={styles.rewardBottom}>
              <View
                style={styles.savingsContent}
              >
                <AppText
                  variant="caption"
                  muted
                >
                  YOUR REWARD SAVINGS
                </AppText>

                <AppText
                  variant="h2"
                  color={
                    activeCoupon.accentColor
                  }
                >
                  {formatCurrency(
                    summary.couponDiscount
                  )}
                </AppText>
              </View>

              <View
                style={[
                  styles.codeBadge,
                  {
                    borderColor:
                      activeCoupon.accentColor,
                  },
                ]}
              >
                <AppText
                  variant="label"
                  color={
                    activeCoupon.accentColor
                  }
                >
                  {activeCoupon.code}
                </AppText>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.appliedActions}>
            <View style={styles.appliedStatus}>
              <Ionicons
                name="checkmark-circle-outline"
                size={17}
                color={colors.status.success}
              />

              <AppText
                variant="caption"
                color={colors.status.success}
              >
                Reward successfully applied
              </AppText>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove applied coupon"
              disabled={isLocked}
              onPress={handleRemoveCoupon}
              style={[
                styles.removeButton,
                isLocked && styles.disabled,
              ]}
            >
              <AppText
                variant="label"
                color={colors.status.error}
              >
                Remove
              </AppText>
            </Pressable>
          </View>
        </Animated.View>
      ) : (
        <View style={styles.unlockPanel}>
          {/* Locked reward illustration */}

          <View style={styles.lockedReward}>
            <View style={styles.lockedIcon}>
              <Ionicons
                name="lock-closed-outline"
                size={26}
                color="#C8F169"
              />
            </View>

            <View
              style={styles.lockedContent}
            >
              <AppText
                variant="h4"
                color="#FFFFFF"
              >
                Unlock your reward
              </AppText>

              <AppText
                variant="bodySmall"
                color="#B8C7D6"
              >
                Enter your exclusive access code
                to reveal your savings.
              </AppText>
            </View>

            <Ionicons
              name="sparkles-outline"
              size={24}
              color="#C8F169"
            />
          </View>

          {/* Coupon entry */}

          <Input
            label="Exclusive coupon code"
            placeholder="Enter your reward code"
            value={code}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={32}
            editable={
              !isLocked &&
              cartItems.length > 0
            }
            onChangeText={(value) => {
              setCode(
                value.toUpperCase()
              );

              setFeedback(null);
            }}
            returnKeyType="done"
            onSubmitEditing={
              handleApplyCoupon
            }
            leftIcon={
              <Ionicons
                name="key-outline"
                size={20}
                color={
                  colors.text.secondary
                }
              />
            }
          />

          <Button
            title="Unlock reward"
            fullWidth
            disabled={
              isLocked ||
              !code.trim() ||
              cartItems.length === 0
            }
            onPress={handleApplyCoupon}
            leftIcon={
              <Ionicons
                name="lock-open-outline"
                size={19}
                color="#FFFFFF"
              />
            }
            rightIcon={
              <Ionicons
                name="arrow-forward"
                size={19}
                color="#FFFFFF"
              />
            }
          />

          {cartItems.length === 0 && (
            <AppText
              variant="caption"
              muted
              align="center"
            >
              Add products to unlock your reward.
            </AppText>
          )}

          {coupon && !hasActiveReward && (
            <View style={styles.invalidReward}>
              <AppText
                variant="bodySmall"
                color={colors.status.error}
                style={{ flex: 1 }}
              >
                Your previous coupon is no
                longer applicable.
              </AppText>

              <Pressable
                accessibilityRole="button"
                disabled={isLocked}
                onPress={handleRemoveCoupon}
              >
                <AppText
                  variant="label"
                  color={colors.status.error}
                >
                  Remove
                </AppText>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* Validation feedback */}

      {feedback && !feedback.success && (
        <View
          accessibilityLiveRegion="polite"
          style={styles.errorFeedback}
        >
          <Ionicons
            name="alert-circle-outline"
            size={20}
            color={colors.status.error}
          />

          <AppText
            variant="bodySmall"
            color={colors.status.error}
            style={{ flex: 1 }}
          >
            {feedback.message}
          </AppText>
        </View>
      )}

      {/* Coupon policy */}

      <View style={styles.policyRow}>
        <Ionicons
          name="information-circle-outline"
          size={16}
          color={colors.text.muted}
        />

        <AppText
          variant="caption"
          muted
          style={{ flex: 1 }}
        >
          One exclusive reward per order.
          Discounts apply to product subtotal.
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.base,
    padding: spacing.lg,
    backgroundColor:
      colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  headerIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  headerContent: {
    flex: 1,
    minWidth: 120,
    gap: spacing.xs,
  },

  exclusiveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: "#EAF5EF",
    borderRadius: radius.full,
  },

  unlockPanel: {
    gap: spacing.base,
  },

  lockedReward: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.xl,
    backgroundColor: "#122339",
  },

  lockedIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor:
      "rgba(200,241,105,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },

  lockedContent: {
    flex: 1,
    gap: spacing.xs,
  },

  rewardCard: {
    position: "relative",
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.base,
  },

  decorativeCircle: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -60,
    top: -65,
    opacity: 0.06,
  },

  decorativeRing: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    right: -80,
    top: -85,
    opacity: 0.12,
  },

  rewardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  rewardIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
  },

  rewardIdentity: {
    flex: 1,
    gap: spacing.xs,
  },

  discountRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  discountValue: {
    fontSize: 56,
    lineHeight: 68,
    letterSpacing: -3,
  },

  discountDetails: {
    flexShrink: 1,
    gap: spacing.xs,
  },

  ticketDivider: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: -spacing.lg,
  },

  ticketNotch: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },

  dashedLine: {
    flex: 1,
    borderTopWidth: 1,
    borderStyle: "dashed",
    opacity: 0.35,
  },

  rewardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  savingsContent: {
    flex: 1,
    minWidth: 100,
    gap: spacing.xs,
  },

  codeBadge: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor:
      "rgba(255,255,255,0.65)",
  },

  appliedActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
  },

  appliedStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flexShrink: 1,
  },

  removeButton: {
    padding: spacing.sm,
  },

  disabled: {
    opacity: 0.4,
  },

  errorFeedback: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: "#FFF0F0",
    borderRadius: radius.lg,
  },

  invalidReward: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: "#FFF0F0",
    borderRadius: radius.lg,
  },

  policyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
});

export default CouponInput;