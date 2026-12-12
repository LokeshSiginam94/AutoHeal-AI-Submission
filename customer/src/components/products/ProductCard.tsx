import React, { useState } from "react";
import {
  View,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

import AppText from "../common/AppText";
import Badge from "../common/Badge";
import { useCartStore } from "../../store/cartStore";
import { useCheckoutStore, selectCheckoutLocked } from "../../store/checkoutStore";
import { useOrderStore } from "../../store/orderStore";

import {
  getProductImageAsset,
} from "../../constants/productImages";

import type { Product } from "../../types/product";

import {
  formatCurrency,
  formatRating,
  calculateDiscountPercentage,
} from "../../utils/format";

import {
  colors,
  radius,
  spacing,
  shadows,
} from "../../theme";

interface ProductCardProps {
  product: Product;
  onPress?: (product: Product) => void;
  onAddToCart?: (product: Product) => void;
  onToggleWishlist?: (product: Product) => void;
  isWishlisted?: boolean;
  style?: StyleProp<ViewStyle>;
}

export default function ProductCard({
  product,
  onPress,
  onAddToCart,
  onToggleWishlist,
  isWishlisted = false,
  style,
}: ProductCardProps) {
  const [hovered, setHovered] = useState(false);
  const quantity = useCartStore(state => state.items.find(item => item.productId === product.id)?.quantity ?? 0);
  const cartReady = useCartStore(state => state.hasHydrated);
  const checkoutReady = useCheckoutStore(state => state.hasHydrated);
  const checkoutLocked = useCheckoutStore(selectCheckoutLocked);
  const checkoutStatus = useCheckoutStore(state => state.status);
  const ordersReady = useOrderStore(state => state.hasHydrated);
  const unresolved = useOrderStore(state => state.requiresLegacyReconciliation || state.transactions.some(t => ["pending", "processing", "recovering", "reconciliation_required"].includes(t.status)));
  const canChange = cartReady && checkoutReady && ordersReady && !unresolved && (!checkoutLocked || checkoutStatus === "completed");
  const [quantityError, setQuantityError] = useState<string | null>(null);
  function decreaseQuantity() {
    const checkout = useCheckoutStore.getState();
    const orders = useOrderStore.getState();
    if (!useCartStore.getState().hasHydrated || !checkout.hasHydrated || !orders.hasHydrated || orders.hasUnresolvedTransactions()) return;
    if (checkout.status === "completed") {
      const reset = checkout.startNewCheckout();
      if (!reset.success) { setQuantityError(reset.message); return; }
    }
    if (selectCheckoutLocked(useCheckoutStore.getState()) || orders.hasUnresolvedTransactions()) return;
    const result = useCartStore.getState().decrementItem(product.id);
    setQuantityError(result.success ? null : result.message);
  }

  const [failedImageKey, setFailedImageKey] =
    useState<string | null>(null);

  const image =
    product.images.find((item) => item.isPrimary) ??
    product.images[0];

  const localImage =
    getProductImageAsset(product.id);

  const imageSource =
    localImage !== undefined
      ? localImage
      : image?.url
        ? { uri: image.url }
        : undefined;

  const imageKey =
    `${product.id}:${localImage ?? image?.url ?? "none"}`;

  const imageFailed =
    failedImageKey === imageKey;

  const discount = calculateDiscountPercentage(
    product.price,
    product.originalPrice
  );

  const isAvailable =
    product.stock > 0 &&
    product.status === "active";

  return (
    <View
      style={[
        styles.card,
        hovered && styles.hovered,
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${product.name}`}
        onPress={() => onPress?.(product)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={styles.imageContainer}
      >
        {imageSource !== undefined && !imageFailed ? (
          <Image
            key={imageKey}
            source={imageSource}
            recyclingKey={imageKey}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={200}
            accessibilityLabel={
              image?.alt ?? product.name
            }
            onError={(error) => {
              console.warn(
                "Product image failed:",
                product.id,
                product.name,
                error
              );

              setFailedImageKey(imageKey);
            }}
          />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons
              name="image-outline"
              size={42}
              color={colors.text.muted}
            />
          </View>
        )}

        <View style={styles.badges}>
          {discount > 0 && (
            <Badge
              label={`${discount}% OFF`}
              variant="accent"
            />
          )}

          {product.newArrival && (
            <Badge
              label="NEW"
              variant="brand"
            />
          )}

          {!isAvailable && (
            <Badge
              label="Out of stock"
              variant="error"
            />
          )}
        </View>
      </Pressable>

      {onToggleWishlist && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          onPress={() => onToggleWishlist(product)}
          style={styles.wishlistButton}
        >
          <Ionicons
            name={
              isWishlisted
                ? "heart"
                : "heart-outline"
            }
            size={21}
            color={
              isWishlisted
                ? colors.commerce.wishlist
                : colors.text.primary
            }
          />
        </Pressable>
      )}

      <View style={styles.details}>
        <AppText
          variant="overline"
          muted
          numberOfLines={1}
        >
          {product.brand}
        </AppText>

        <Pressable
          accessibilityRole="button"
          onPress={() => onPress?.(product)}
        >
          <AppText
            variant="h4"
            numberOfLines={2}
            style={styles.productName}
          >
            {product.name}
          </AppText>
        </Pressable>

        <View style={styles.ratingRow}>
          <Ionicons
            name="star"
            size={14}
            color={colors.commerce.rating}
          />

          <AppText variant="label">
            {formatRating(product.rating)}
          </AppText>

          <AppText variant="bodySmall" muted>
            ({product.reviewCount})
          </AppText>
        </View>

        <View style={styles.bottomRow}>
          <View style={styles.priceContainer}>
            <AppText
              variant="h4"
              color={colors.commerce.price}
            >
              {formatCurrency(
                product.price,
                product.currency
              )}
            </AppText>

            {product.originalPrice !== null &&
              product.originalPrice > product.price && (
                <AppText
                  variant="bodySmall"
                  muted
                  style={styles.originalPrice}
                >
                  {formatCurrency(
                    product.originalPrice,
                    product.currency
                  )}
                </AppText>
              )}
          </View>

          {onAddToCart && (quantity > 0 ? (
            <View style={styles.quantityControl}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${product.name} quantity`} disabled={!canChange} onPress={decreaseQuantity} style={[styles.quantityButton, !canChange && styles.disabled]}>
                <Ionicons name="remove" size={18} color={colors.neutral.white} />
              </Pressable>
              <AppText variant="label" color={colors.neutral.white}>{quantity}</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${product.name} quantity`} disabled={!canChange || !isAvailable || quantity >= Math.min(10, product.stock)} onPress={() => { setQuantityError(null); onAddToCart(product); }} style={[styles.quantityButton, (!canChange || !isAvailable || quantity >= Math.min(10, product.stock)) && styles.disabled]}>
                <Ionicons name="add" size={18} color={colors.neutral.white} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add ${product.name} to cart`}
              accessibilityState={{
                disabled: !isAvailable,
              }}
              disabled={!isAvailable}
              onPress={() => onAddToCart(product)}
              style={({ pressed }) => [
                styles.cartButton,
                !isAvailable && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="bag-add-outline"
                size={21}
                color={colors.neutral.white}
              />
            </Pressable>
          ))}
        </View>
        {quantityError && <AppText variant="bodySmall" color="#C53030">{quantityError}</AppText>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
    overflow: "hidden",
    position: "relative",
  },

  hovered: {
    borderColor: colors.border.dark,
    ...shadows.md,
  },

  imageContainer: {
    width: "100%",
    aspectRatio: 1.05,
    backgroundColor: colors.background.secondary,
    overflow: "hidden",
  },

  image: {
    width: "100%",
    height: "100%",
  },

  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  badges: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    gap: spacing.xs,
    maxWidth: "65%",
  },

  wishlistButton: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.neutral.white,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.sm,
  },

  details: {
    padding: spacing.base,
    gap: spacing.sm,
    flex: 1,
  },

  productName: {
    fontSize: 15,
    lineHeight: 21,
    minHeight: 42,
  },

  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },

  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },

  priceContainer: {
    flex: 1,
    gap: 2,
  },

  originalPrice: {
    textDecorationLine: "line-through",
  },

  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#176B60",
    borderRadius: radius.lg,
    minHeight: 44,
    gap: 2,
  },
  quantityButton: {
    width: 30,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  cartButton: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: colors.brand.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  disabled: {
    opacity: 0.4,
  },

  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
});

export { ProductCard };
export type { ProductCardProps };