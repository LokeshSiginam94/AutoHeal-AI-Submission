import React from "react";
import {
  View,
  StyleSheet,
  ActivityIndicator,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import ProductCard from "./ProductCard";
import AppText from "../common/AppText";
import Button from "../common/Button";

import { useResponsive } from "../../hooks/useResponsive";
import { colors, spacing, radius } from "../../theme";

import type { Product } from "../../types/product";

interface ProductGridProps {
  products: Product[];
  title?: string;
  subtitle?: string;
  loading?: boolean;
  error?: string | null;
  wishlistIds?: readonly string[];
  onProductPress?: (product: Product) => void;
  onAddToCart?: (product: Product) => void;
  onToggleWishlist?: (product: Product) => void;
  onViewAll?: () => void;
  onRetry?: () => void;
  emptyMessage?: string;
  style?: StyleProp<ViewStyle>;
}

export default function ProductGrid({
  products,
  title,
  subtitle,
  loading = false,
  error = null,
  wishlistIds = [],
  onProductPress,
  onAddToCart,
  onToggleWishlist,
  onViewAll,
  onRetry,
  emptyMessage = "No products found.",
  style,
}: ProductGridProps) {
  const {
    isMobile,
    productColumns,
    productGap,
  } = useResponsive();

  const [gridWidth, setGridWidth] = React.useState(0);

  const cardWidth = Math.max(
    0,
    (gridWidth - productGap * (productColumns - 1)) /
      productColumns
  );

  const wishlistSet = React.useMemo(
    () => new Set(wishlistIds),
    [wishlistIds]
  );

  return (
    <View style={[styles.container, style]}>
      {(title || subtitle || onViewAll) && (
        <View style={styles.header}>
          <View style={styles.heading}>
            {title && (
              <AppText
                variant={isMobile ? "h3" : "h2"}
                accessibilityRole="header"
              >
                {title}
              </AppText>
            )}

            {subtitle && (
              <AppText variant="body" muted>
                {subtitle}
              </AppText>
            )}
          </View>

          {onViewAll && (
            <Button
              title="View all"
              variant="ghost"
              size="sm"
              onPress={onViewAll}
              rightIcon={
                <Ionicons
                  name="arrow-forward"
                  size={17}
                  color={colors.brand.secondary}
                />
              }
            />
          )}
        </View>
      )}

      {loading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator
            size="large"
            color={colors.brand.secondary}
          />

          <AppText variant="body" muted>
            Loading products...
          </AppText>
        </View>
      ) : error ? (
        <View style={styles.stateContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={44}
            color={colors.status.error}
          />

          <AppText variant="h4" align="center">
            Unable to load products
          </AppText>

          <AppText variant="body" muted align="center">
            {error}
          </AppText>

          {onRetry && (
            <Button
              title="Try again"
              variant="outline"
              onPress={onRetry}
            />
          )}
        </View>
      ) : products.length === 0 ? (
        <View style={styles.stateContainer}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="search-outline"
              size={32}
              color={colors.brand.secondary}
            />
          </View>

          <AppText variant="h4" align="center">
            No products found
          </AppText>

          <AppText variant="body" muted align="center">
            {emptyMessage}
          </AppText>
        </View>
      ) : (
        <View
          onLayout={(event) => {
            setGridWidth(event.nativeEvent.layout.width);
          }}
          style={[
            styles.grid,
            { gap: productGap },
          ]}
        >
          {gridWidth > 0 &&
            products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onPress={onProductPress}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                isWishlisted={wishlistSet.has(product.id)}
                style={{
                  width: cardWidth,
                }}
              />
            ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: spacing.xl,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.base,
    flexWrap: "wrap",
  },

  heading: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 160,
  },

  grid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
  },

  stateContainer: {
    width: "100%",
    minHeight: 260,
    padding: spacing["2xl"],
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background.secondary,
    borderRadius: radius.xl,
    gap: spacing.base,
  },

  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    backgroundColor: colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },
});

export { ProductGrid };
export type { ProductGridProps };