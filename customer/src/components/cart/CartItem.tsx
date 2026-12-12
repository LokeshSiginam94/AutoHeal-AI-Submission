import React, { useState } from "react";

import {
  View,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";

import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import AppText from "../common/AppText";
import Badge from "../common/Badge";

import { useCartStore } from "../../store/cartStore";
import { useWishlistStore } from "../../store/wishlistStore";

import {
  useCheckoutStore,
  selectCheckoutLocked,
} from "../../store/checkoutStore";

import { useOrderStore } from "../../store/orderStore";

import {
  calculateItemTotal,
  calculateItemSavings,
} from "../../utils/cartCalculations";

import {
  formatCurrency,
} from "../../utils/format";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

import type { Product } from "../../types/product";

export interface CartItemProps {
  product: Product;
  quantity: number;
  disabled?: boolean;
  onRemove?: (productId: string) => void;
}

interface MoneyTextProps {
  value: string;
  size?: number;
  color?: string;
  align?: "left" | "right";
  strikeThrough?: boolean;
}

function MoneyText({
  value,
  size = 15,
  color = colors.text.primary,
  align = "right",
  strikeThrough = false,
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
              Math.max(value.length * 0.7, 1)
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
          textAlign: align,
          fontVariant: ["tabular-nums"],
          textDecorationLine:
            strikeThrough
              ? "line-through"
              : "none",
        }}
      >
        {value}
      </AppText>
    </View>
  );
}

export function CartItem({
  product,
  quantity,
  disabled = false,
  onRemove,
}: CartItemProps) {
  const router = useRouter();

  const { width } = useWindowDimensions();

  const compact = width < 480;

  const [imageFailed, setImageFailed] =
    useState(false);

  const [feedback, setFeedback] =
    useState<{
      success: boolean;
      message: string;
    } | null>(null);

  /* Cart actions */

  const incrementItem = useCartStore(
    (state) => state.incrementItem
  );

  const decrementItem = useCartStore(
    (state) => state.decrementItem
  );

  const removeItem = useCartStore(
    (state) => state.removeItem
  );

  const cartHydrated = useCartStore(
    (state) => state.hasHydrated
  );

  /* Wishlist actions */

  const wishlistItems = useWishlistStore(
    (state) => state.items
  );

  const wishlistHydrated = useWishlistStore(
    (state) => state.hasHydrated
  );

  const addWishlistItem = useWishlistStore(
    (state) => state.addItem
  );

  /* Checkout protection */

  const checkoutLocked = useCheckoutStore(
    selectCheckoutLocked
  );

  const checkoutHydrated = useCheckoutStore(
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

  const isLocked =
    disabled ||
    !cartHydrated ||
    !checkoutHydrated ||
    !orderHydrated ||
    checkoutLocked ||
    unresolvedTransactions;

  const isWishlisted = wishlistItems.some(
    (item) => item.productId === product.id
  );

  const isAvailable =
    product.status === "active" &&
    product.stock > 0;

  const exceedsStock =
    quantity > product.stock;

  const canIncrement =
    !isLocked &&
    isAvailable &&
    quantity < product.stock;

  const canDecrement =
    !isLocked && quantity > 1;

  const lowStock =
    isAvailable &&
    product.stock <= 5;

  /* Product pricing */

  const itemTotal = calculateItemTotal({
    product,
    quantity,
  });

  const itemSavings = calculateItemSavings({
    product,
    quantity,
  });

  const hasDiscount =
    product.originalPrice !== null &&
    product.originalPrice > product.price;

  const discountPercentage =
    hasDiscount && product.originalPrice
      ? Math.round(
          (
            (
              product.originalPrice -
              product.price
            ) /
            product.originalPrice
          ) * 100
        )
      : 0;

  const primaryImage =
    product.images.find(
      (image) => image.isPrimary
    ) ?? product.images[0];

  function money(amount: number): string {
    return formatCurrency(
      amount,
      product.currency
    );
  }

  /* Verify transaction state before mutations */

  function canModifyCart(): boolean {
    const checkout =
      useCheckoutStore.getState();

    const orders =
      useOrderStore.getState();

    return (
      !disabled &&
      useCartStore.getState().hasHydrated &&
      checkout.hasHydrated &&
      orders.hasHydrated &&
      !selectCheckoutLocked(checkout) &&
      !orders.hasUnresolvedTransactions()
    );
  }

  /* Product navigation */

  function handleProductPress() {
    router.push({
      pathname: "/product/[slug]",
      params: {
        slug: product.slug,
      },
    });
  }

  /* Increase quantity */

  function handleIncrement() {
    if (
      !canIncrement ||
      !canModifyCart()
    ) {
      return;
    }

    const result = incrementItem(
      product.id
    );

    setFeedback(
      result.success ? null : result
    );
  }

  /* Decrease quantity */

  function handleDecrement() {
    if (
      !canDecrement ||
      !canModifyCart()
    ) {
      return;
    }

    const result = decrementItem(
      product.id
    );

    setFeedback(
      result.success ? null : result
    );
  }

  /* Remove product */

  function handleRemove() {
    if (
      isLocked ||
      !canModifyCart()
    ) {
      return;
    }

    removeItem(product.id);

    onRemove?.(product.id);
  }

  /* Move product to wishlist */

  function handleSaveForLater() {
    if (
      isLocked ||
      !wishlistHydrated ||
      !canModifyCart()
    ) {
      return;
    }

    if (!isWishlisted) {
      const result =
        addWishlistItem(product);

      if (!result.success) {
        setFeedback({
          success: false,
          message: result.message,
        });

        return;
      }
    }

    removeItem(product.id);

    onRemove?.(product.id);
  }

  return (
    <View
      style={[
        styles.container,
        compact && styles.compactContainer,
        !isAvailable &&
          styles.unavailableContainer,
      ]}
    >
      {/* Product information */}

      <View style={styles.productRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            `View ${product.name}`
          }
          onPress={handleProductPress}
          style={[
            styles.imageContainer,
            compact &&
              styles.compactImageContainer,
          ]}
        >
          {primaryImage && !imageFailed ? (
            <Image
              source={{
                uri: primaryImage.url,
              }}
              style={styles.productImage}
              contentFit="cover"
              transition={200}
              onError={() =>
                setImageFailed(true)
              }
              accessibilityLabel={
                product.name
              }
            />
          ) : (
            <View
              style={styles.imageFallback}
            >
              <Ionicons
                name="cube-outline"
                size={32}
                color={colors.text.muted}
              />
            </View>
          )}

          {discountPercentage > 0 && (
            <View style={styles.discountTag}>
              <AppText
                variant="caption"
                color="#FFFFFF"
                numberOfLines={1}
                style={styles.discountText}
              >
                {discountPercentage}% OFF
              </AppText>
            </View>
          )}
        </Pressable>

        <View style={styles.productDetails}>
          <AppText
            variant="overline"
            color={colors.brand.secondary}
            numberOfLines={1}
          >
            {product.brand.toUpperCase()}
          </AppText>

          <Pressable
            accessibilityRole="button"
            onPress={handleProductPress}
          >
            <AppText
              variant="h4"
              numberOfLines={2}
              style={
                compact
                  ? styles.compactProductName
                  : undefined
              }
            >
              {product.name}
            </AppText>
          </Pressable>

          <View style={styles.stockRow}>
            {!isAvailable ? (
              <Badge
                label="Unavailable"
                variant="error"
                dot
              />
            ) : exceedsStock ? (
              <Badge
                label="Stock changed"
                variant="warning"
                dot
              />
            ) : lowStock ? (
              <Badge
                label={
                  `Only ${product.stock} left`
                }
                variant="warning"
                dot
              />
            ) : (
              <Badge
                label="In stock"
                variant="success"
                dot
              />
            )}
          </View>

          {/* Compact unit pricing */}

          <View style={styles.unitPriceSection}>
            <View style={styles.unitPriceRow}>
              <View style={styles.unitPriceValue}>
                <MoneyText
                  value={money(product.price)}
                  size={compact ? 14 : 16}
                  align="left"
                />
              </View>

              <AppText
                variant="caption"
                muted
                numberOfLines={1}
              >
                / unit
              </AppText>
            </View>

            {hasDiscount &&
              product.originalPrice !== null && (
                <View
                  style={styles.originalPriceValue}
                >
                  <MoneyText
                    value={
                      money(product.originalPrice)
                    }
                    size={12}
                    color={colors.text.muted}
                    align="left"
                    strikeThrough
                  />
                </View>
              )}
          </View>
        </View>

        {/* Remove action */}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            `Remove ${product.name} from cart`
          }
          accessibilityState={{
            disabled: isLocked,
          }}
          disabled={isLocked}
          onPress={handleRemove}
          style={[
            styles.removeIcon,
            isLocked && styles.disabled,
          ]}
        >
          <Ionicons
            name="trash-outline"
            size={19}
            color={colors.text.muted}
          />
        </Pressable>
      </View>

      {/* Stock warning */}

      {(!isAvailable || exceedsStock) && (
        <View style={styles.warningPanel}>
          <Ionicons
            name="alert-circle-outline"
            size={21}
            color={colors.status.warning}
          />

          <AppText
            variant="bodySmall"
            color={colors.status.warning}
            style={styles.flexText}
          >
            {!isAvailable
              ? "This product is currently unavailable. Remove it to continue checkout."
              : `Only ${product.stock} units are available. Reduce the quantity to continue.`}
          </AppText>
        </View>
      )}

      {/* Quantity and item total */}

      <View style={styles.pricingRow}>
        <View style={styles.quantitySection}>
          <AppText
            variant="caption"
            muted
          >
            QUANTITY
          </AppText>

          <View style={styles.quantityControl}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                `Decrease ${product.name} quantity`
              }
              accessibilityState={{
                disabled: !canDecrement,
              }}
              disabled={!canDecrement}
              onPress={handleDecrement}
              style={[
                styles.quantityButton,
                !canDecrement &&
                  styles.disabled,
              ]}
            >
              <Ionicons
                name="remove"
                size={19}
                color={colors.text.primary}
              />
            </Pressable>

            <View style={styles.quantityValue}>
              <AppText
                variant="label"
                numberOfLines={1}
                style={styles.quantityText}
              >
                {quantity}
              </AppText>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                `Increase ${product.name} quantity`
              }
              accessibilityState={{
                disabled: !canIncrement,
              }}
              disabled={!canIncrement}
              onPress={handleIncrement}
              style={[
                styles.quantityButton,
                styles.incrementButton,
                !canIncrement &&
                  styles.disabled,
              ]}
            >
              <Ionicons
                name="add"
                size={19}
                color="#FFFFFF"
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.totalSection}>
          <AppText
            variant="caption"
            muted
            align="right"
          >
            ITEM TOTAL
          </AppText>

          <MoneyText
            value={money(itemTotal)}
            color={colors.brand.primary}
            size={compact ? 18 : 21}
          />

          {itemSavings > 0 && (
            <View style={styles.savingsBadge}>
              <Ionicons
                name="trending-down-outline"
                size={14}
                color={colors.status.success}
              />

              <View style={styles.savingsValue}>
                <MoneyText
                  value={
                    `Saved ${money(itemSavings)}`
                  }
                  color={colors.status.success}
                  size={11}
                />
              </View>
            </View>
          )}
        </View>
      </View>

      <View style={styles.divider} />

      {/* Secondary product actions */}

      <View style={styles.actionsRow}>
        <Pressable
          accessibilityRole="button"
          disabled={
            isLocked ||
            !wishlistHydrated
          }
          onPress={handleSaveForLater}
          style={[
            styles.actionButton,
            (
              isLocked ||
              !wishlistHydrated
            ) && styles.disabled,
          ]}
        >
          <Ionicons
            name={
              isWishlisted
                ? "heart"
                : "heart-outline"
            }
            size={18}
            color={
              isWishlisted
                ? colors.commerce.wishlist
                : colors.brand.secondary
            }
          />

          <AppText
            variant="bodySmall"
            color={colors.brand.secondary}
          >
            Save for later
          </AppText>
        </Pressable>

        {isAvailable && !exceedsStock && (
          <View style={styles.protectionStatus}>
            <Ionicons
              name="shield-checkmark-outline"
              size={16}
              color="#176B60"
            />

            <AppText
              variant="caption"
              color="#176B60"
            >
              Local stock check passed
            </AppText>
          </View>
        )}
      </View>

      {/* Active transaction protection */}

      {isLocked &&
        cartHydrated &&
        checkoutHydrated &&
        orderHydrated &&
        (
          checkoutLocked ||
          unresolvedTransactions
        ) && (
          <View style={styles.lockNotice}>
            <Ionicons
              name="lock-closed-outline"
              size={16}
              color="#B7791F"
            />

            <AppText
              variant="caption"
              color="#B7791F"
              style={styles.flexText}
            >
              Cart changes are paused until
              the existing checkout is resolved.
            </AppText>
          </View>
        )}

      {/* Action feedback */}

      {feedback && (
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.feedbackPanel,
            {
              backgroundColor:
                feedback.success
                  ? "#EAF5EF"
                  : "#FFF0F0",
            },
          ]}
        >
          <Ionicons
            name={
              feedback.success
                ? "checkmark-circle-outline"
                : "alert-circle-outline"
            }
            size={19}
            color={
              feedback.success
                ? colors.status.success
                : colors.status.error
            }
          />

          <AppText
            variant="bodySmall"
            color={
              feedback.success
                ? colors.status.success
                : colors.status.error
            }
            style={styles.flexText}
          >
            {feedback.message}
          </AppText>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            onPress={() =>
              setFeedback(null)
            }
          >
            <Ionicons
              name="close"
              size={18}
              color={colors.text.muted}
            />
          </Pressable>
        </View>
      )}
    </View>
  );
}

/* Responsive website and Android styling */

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor:
      colors.background.primary,
  },

  compactContainer: {
    padding: spacing.md,
    gap: spacing.md,
  },

  unavailableContainer: {
    borderColor: "#F2CACA",
    backgroundColor: "#FFFAFA",
  },

  flexText: {
    flex: 1,
    minWidth: 0,
  },

  moneyContainer: {
    width: "100%",
    minWidth: 0,
  },

  productRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  imageContainer: {
    position: "relative",
    width: 96,
    height: 106,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor:
      colors.background.secondary,
  },

  compactImageContainer: {
    width: 74,
    height: 90,
    borderRadius: radius.lg,
  },

  productImage: {
    width: "100%",
    height: "100%",
  },

  imageFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  discountTag: {
    position: "absolute",
    bottom: 5,
    left: 5,
    right: 5,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: "#176B60",
    alignItems: "center",
  },

  discountText: {
    fontSize: 9,
    lineHeight: 13,
  },

  productDetails: {
    flex: 1,
    minWidth: 0,
    gap: spacing.sm,
  },

  compactProductName: {
    fontSize: 14,
    lineHeight: 20,
  },

  stockRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },

  unitPriceSection: {
    width: "100%",
    minWidth: 0,
    gap: spacing.xxs,
  },

  unitPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },

  unitPriceValue: {
    flexShrink: 1,
    flexGrow: 1,
    maxWidth: 145,
    minWidth: 0,
  },

  originalPriceValue: {
    width: "100%",
    maxWidth: 145,
    minWidth: 0,
  },

  removeIcon: {
    width: 32,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor:
      colors.background.secondary,
  },

  warningPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#FFF7E6",
  },

  pricingRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  quantitySection: {
    gap: spacing.sm,
    flexShrink: 0,
  },

  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    padding: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.lg,
  },

  quantityButton: {
    width: 34,
    height: 36,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      colors.background.secondary,
  },

  incrementButton: {
    backgroundColor:
      colors.brand.primary,
  },

  quantityValue: {
    minWidth: 26,
    alignItems: "center",
    justifyContent: "center",
  },

  quantityText: {
    fontSize: 15,
    lineHeight: 21,
    fontVariant: ["tabular-nums"],
  },

  totalSection: {
    flex: 1,
    minWidth: 100,
    alignItems: "flex-end",
    gap: spacing.xs,
  },

  savingsBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: "#EAF5EF",
    maxWidth: 190,
    width: "100%",
  },

  savingsValue: {
    flex: 1,
    minWidth: 0,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border.light,
  },

  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },

  protectionStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },

  lockNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "#FFF7E6",
  },

  feedbackPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
  },

  disabled: {
    opacity: 0.35,
  },
});

export default CartItem;