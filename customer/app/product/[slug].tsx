import {
  useCatalogCache,
} from "../../src/store/catalogCache";

import React, { useState, useEffect } from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
} from "react-native";

import {
  useLocalSearchParams,
  useRouter,
} from "expo-router";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";

import AppText from "../../src/components/common/AppText";
import Button from "../../src/components/common/Button";
import Badge from "../../src/components/common/Badge";
import Logo from "../../src/components/common/Logo";

import Container from "../../src/components/layout/Container";
import ProductGrid from "../../src/components/products/ProductGrid";

import {
  getProductBySlug,
  getRelatedProducts,
} from "../../src/services/api/productService";

import {
  getProductImageAsset,
} from "../../src/constants/productImages";

import {
  getCategoryName,
} from "../../src/constants/categories";

import {
  formatCurrency,
  formatRating,
  calculateDiscountPercentage,
} from "../../src/utils/format";

import { useCartStore } from "../../src/store/cartStore";
import { useWishlistStore } from "../../src/store/wishlistStore";

import { useResponsive } from "../../src/hooks/useResponsive";

import {
  colors,
  spacing,
  radius,
} from "../../src/theme";

import type {
  Product,
  ProductImage,
} from "../../src/types/product";

// Resolve the same primary image used by ProductCard.

function resolveProductImage(
  productId: string,
  image?: ProductImage
) {
  const localAsset =
    getProductImageAsset(productId);

  if (localAsset !== undefined) {
    return localAsset;
  }

  if (image?.url) {
    return {
      uri: image.url,
    };
  }

  return undefined;
}

export default function ProductDetailsScreen() {
  const router = useRouter();

  const { slug } = useLocalSearchParams<{
    slug: string;
  }>();

  const { width, isMobile } = useResponsive();

  const [loadedProduct, setLoadedProduct] =
    useState<Product | null>(null);

  const [loadedSlug, setLoadedSlug] =
    useState<string | null>(null);

  const [relatedProducts, setRelatedProducts] =
    useState<Product[]>([]);

  const [productLoading, setProductLoading] =
    useState(true);

  const [productError, setProductError] =
    useState<string | null>(null);

  const [productRevision, setProductRevision] =
    useState(0);

  const product =
    loadedSlug === slug ? loadedProduct : null;

  useEffect(() => {
    let cancelled = false;

    setLoadedProduct(null);
    setLoadedSlug(null);
    setRelatedProducts([]);
    setProductError(null);
    setProductLoading(true);

    async function loadProduct() {
      try {
        const result = await getProductBySlug(
          slug ?? "",
          { source: "api" }
        );

        if (cancelled) return;

        if (result) {
          useCatalogCache
            .getState()
            .upsertProduct(result);
        }

        setLoadedProduct(result);
        setLoadedSlug(slug ?? "");
        setProductLoading(false);

        if (result) {
          try {
            const related = await getRelatedProducts(
              result.id,
              4,
              { source: "api" }
            );

            if (!cancelled) {
              setRelatedProducts(related);
            }
          } catch {
            // Recommendations are optional.
          }
        }
      } catch {
        if (!cancelled) {
          setProductError(
            "Unable to load this product. Please try again."
          );
          setLoadedSlug(slug ?? "");
          setProductLoading(false);
        }
      }
    }

    void loadProduct();

    return () => {
      cancelled = true;
    };
  }, [slug, productRevision]);

  const [quantity, setQuantity] = useState(1);

  const [imageIndex, setImageIndex] = useState(0);

  const [failedImageKey, setFailedImageKey] =
    useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const cartItems = useCartStore(
    (state) => state.items
  );

  const cartHydrated = useCartStore(
    (state) => state.hasHydrated
  );

  const addCartItem = useCartStore(
    (state) => state.addItem
  );

  const wishlistItems = useWishlistStore(
    (state) => state.items
  );

  const wishlistHydrated = useWishlistStore(
    (state) => state.hasHydrated
  );

  const toggleWishlist = useWishlistStore(
    (state) => state.toggleItem
  );

  // Reset product-specific state when navigating
  // between different products.

  useEffect(() => {
    setQuantity(1);
    setImageIndex(0);
    setFeedback(null);
    setFailedImageKey(null);
  }, [product?.id]);

  const cartCount = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const wishlistIds = wishlistItems.map(
    (item) => item.productId
  );

  function goHome() {
    router.replace("/");
  }

  if (productLoading || loadedSlug !== (slug ?? "")) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.notFound}>
          <AppText variant="h3" align="center">
            Loading live product...
          </AppText>
        </View>
      </SafeAreaView>
    );
  }

  if (productError) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.notFound}>
          <AppText variant="h3" align="center">
            Product unavailable
          </AppText>

          <AppText variant="body" muted align="center">
            {productError}
          </AppText>

          <Button
            title="Retry"
            onPress={() => {
              setProductRevision((value) => value + 1);
            }}
          />

          <Button
            title="Return to shop"
            variant="outline"
            onPress={goHome}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.notFound}>
          <Ionicons
            name="cube-outline"
            size={72}
            color={colors.text.muted}
          />

          <AppText variant="h1" align="center">
            Product not found
          </AppText>

          <AppText variant="body" muted align="center">
            This product may have been removed
            or is currently unavailable.
          </AppText>

          <Button
            title="Return to shop"
            onPress={goHome}
          />
        </View>
      </SafeAreaView>
    );
  }

  const currentProduct = product;

  const stacked = width < 900;

  const isWishlisted = wishlistIds.includes(
    product.id
  );

  const existingQuantity =
    cartItems.find(
      (item) => item.productId === product.id
    )?.quantity ?? 0;

  const availableQuantity = Math.max(
    0,
    product.stock - existingQuantity
  );

  const inStock =
    product.status === "active" &&
    product.stock > 0;

  const discount = calculateDiscountPercentage(
    product.price,
    product.originalPrice
  );

  // Use the primary image first, exactly like
  // the homepage and product cards.

  const primaryImage =
    product.images.find(
      (item) => item.isPrimary
    ) ?? product.images[0];

  const localImageAsset =
    getProductImageAsset(product.id);

  // Each demo product has one downloaded local
  // image. Do not display old remote thumbnails
  // when a local image is available.

  const galleryImages =
    localImageAsset !== undefined
      ? primaryImage
        ? [primaryImage]
        : []
      : [
          ...(primaryImage ? [primaryImage] : []),
          ...product.images.filter(
            (item) => item.id !== primaryImage?.id
          ),
        ];

  const selectedImage =
    galleryImages[imageIndex] ??
    primaryImage;

  const selectedImageSource =
    resolveProductImage(
      product.id,
      selectedImage
    );

  const selectedImageKey =
    `${product.id}:${localImageAsset ?? selectedImage?.url ?? "none"}`;

  const imageFailed =
    failedImageKey === selectedImageKey;



  function handleAddToCart() {
    if (!cartHydrated) return;

    const result = addCartItem(
      currentProduct,
      quantity
    );

    setFeedback(result);

    if (result.success) {
      setQuantity(1);
    }
  }

  function handleWishlist() {
    if (!wishlistHydrated) return;

    const result = toggleWishlist(currentProduct);

    setFeedback({
      success: result.success,
      message: result.message,
    });
  }

  return (
    <SafeAreaView
      style={styles.screen}
      edges={["top", "left", "right"]}
    >
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={true}
        persistentScrollbar={true}
        indicatorStyle="black"
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
      >
        {/* Navigation header */}

        <View style={styles.header}>
          <Container>
            <View style={styles.headerRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Return to home"
                onPress={goHome}
              >
                <Logo />
              </Pressable>

              <View style={styles.headerActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Return to shop"
                  onPress={goHome}
                  style={styles.headerButton}
                >
                  <Ionicons
                    name="arrow-back"
                    size={20}
                    color={colors.text.primary}
                  />

                  {!isMobile && (
                    <AppText variant="label">
                      Continue shopping
                    </AppText>
                  )}
                </Pressable>

                <View style={styles.headerButton}>
                  <Ionicons
                    name="bag-handle-outline"
                    size={23}
                    color={colors.text.primary}
                  />

                  <AppText variant="label">
                    {cartCount}
                  </AppText>
                </View>
              </View>
            </View>
          </Container>
        </View>

        <Container>
          {/* Breadcrumb */}

          <View style={styles.breadcrumb}>
            <Pressable onPress={goHome}>
              <AppText variant="bodySmall" muted>
                Home
              </AppText>
            </Pressable>

            <Ionicons
              name="chevron-forward"
              size={13}
              color={colors.text.muted}
            />

            <AppText variant="bodySmall" muted>
              {getCategoryName(product.category)}
            </AppText>

            <Ionicons
              name="chevron-forward"
              size={13}
              color={colors.text.muted}
            />

            <AppText
              variant="bodySmall"
              color={colors.brand.secondary}
              numberOfLines={1}
              style={{ flexShrink: 1 }}
            >
              {product.name}
            </AppText>
          </View>

          {/* Product gallery and details */}

          <View
            style={[
              styles.productLayout,
              stacked && styles.stackedLayout,
            ]}
          >
            <View
              style={[
                styles.gallery,
                stacked && styles.stackedColumn,
              ]}
            >
              <View style={styles.mainImageContainer}>
                {selectedImageSource !== undefined &&
                !imageFailed ? (
                  <Image
                    key={selectedImageKey}
                    source={selectedImageSource}
                    recyclingKey={selectedImageKey}
                    style={styles.mainImage}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={200}
                    accessibilityLabel={
                      selectedImage?.alt ??
                      product.name
                    }
                    onError={(error) => {
                      console.warn(
                        "Product detail image failed:",
                        product.id,
                        product.name,
                        error
                      );

                      setFailedImageKey(
                        selectedImageKey
                      );
                    }}
                  />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Ionicons
                      name="image-outline"
                      size={64}
                      color={colors.text.muted}
                    />

                    <AppText variant="caption" muted>
                      Image unavailable
                    </AppText>
                  </View>
                )}

                <View style={styles.imageBadges}>
                  {discount > 0 && (
                    <Badge
                      label={`${discount}% OFF`}
                      variant="error"
                    />
                  )}

                  {product.newArrival && (
                    <Badge
                      label="New arrival"
                      variant="brand"
                    />
                  )}
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    isWishlisted
                      ? "Remove from wishlist"
                      : "Add to wishlist"
                  }
                  onPress={handleWishlist}
                  style={styles.wishlistButton}
                >
                  <Ionicons
                    name={
                      isWishlisted
                        ? "heart"
                        : "heart-outline"
                    }
                    size={25}
                    color={
                      isWishlisted
                        ? colors.commerce.wishlist
                        : colors.text.primary
                    }
                  />
                </Pressable>
              </View>

              {/* Show additional images only when
                  genuine gallery images exist. */}

              {galleryImages.length > 1 && (
                <View style={styles.thumbnailRow}>
                  {galleryImages.map((image, index) => (
                    <Pressable
                      key={image.id}
                      accessibilityRole="button"
                      accessibilityLabel={
                        `View product image ${index + 1}`
                      }
                      onPress={() => {
                        setImageIndex(index);
                        setFailedImageKey(null);
                      }}
                      style={[
                        styles.thumbnail,
                        index === imageIndex &&
                          styles.activeThumbnail,
                      ]}
                    >
                      <Image
                        source={resolveProductImage(
                          product.id,
                          image
                        )}
                        recyclingKey={
                          `${product.id}:${image.id}`
                        }
                        style={styles.thumbnailImage}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            <View
              style={[
                styles.details,
                stacked && styles.stackedColumn,
              ]}
            >
              <AppText
                variant="overline"
                color={colors.brand.secondary}
              >
                {product.brand.toUpperCase()}
              </AppText>

              <AppText
                variant={isMobile ? "h1" : "display"}
              >
                {product.name}
              </AppText>

              <View style={styles.ratingRow}>
                <Ionicons
                  name="star"
                  size={20}
                  color="#D49A20"
                />

                <AppText variant="label">
                  {formatRating(product.rating)}
                </AppText>

                <AppText variant="bodySmall" muted>
                  ({product.reviewCount} reviews)
                </AppText>

                <Badge
                  label={
                    inStock
                      ? "In stock"
                      : "Unavailable"
                  }
                  variant={
                    inStock
                      ? "success"
                      : "error"
                  }
                  dot
                />
              </View>

              <View style={styles.priceRow}>
                <AppText
                  variant="h1"
                  color={colors.brand.secondary}
                >
                  {formatCurrency(product.price)}
                </AppText>

                {product.originalPrice !== null &&
                  product.originalPrice > product.price && (
                    <AppText
                      variant="bodyLarge"
                      muted
                      style={styles.originalPrice}
                    >
                      {formatCurrency(
                        product.originalPrice
                      )}
                    </AppText>
                  )}
              </View>

              {discount > 0 &&
                product.originalPrice !== null && (
                  <AppText
                    variant="label"
                    color={colors.status.success}
                  >
                    You save{" "}
                    {formatCurrency(
                      product.originalPrice - product.price
                    )}
                  </AppText>
                )}

              <View style={styles.divider} />

              <AppText
                variant="bodyLarge"
                muted
                style={styles.description}
              >
                {product.description}
              </AppText>

              <View style={styles.quantitySection}>
                <AppText variant="label">
                  Quantity
                </AppText>

                <View style={styles.quantityRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Decrease quantity"
                    disabled={quantity <= 1}
                    onPress={() =>
                      setQuantity((value) =>
                        Math.max(1, value - 1)
                      )
                    }
                    style={[
                      styles.quantityButton,
                      quantity <= 1 &&
                        styles.disabled,
                    ]}
                  >
                    <Ionicons
                      name="remove"
                      size={22}
                      color={colors.text.primary}
                    />
                  </Pressable>

                  <AppText variant="h4">
                    {quantity}
                  </AppText>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Increase quantity"
                    disabled={
                      quantity >= availableQuantity
                    }
                    onPress={() =>
                      setQuantity((value) =>
                        Math.min(
                          value + 1,
                          availableQuantity
                        )
                      )
                    }
                    style={[
                      styles.quantityButton,
                      quantity >= availableQuantity &&
                        styles.disabled,
                    ]}
                  >
                    <Ionicons
                      name="add"
                      size={22}
                      color={colors.text.primary}
                    />
                  </Pressable>
                </View>

                <AppText variant="caption" muted>
                  {availableQuantity} additional units available
                </AppText>
              </View>

              <Button
                title={
                  !inStock
                    ? "Currently unavailable"
                    : availableQuantity === 0
                      ? "Maximum stock in cart"
                      : `Add to cart — ${formatCurrency(
                          product.price * quantity
                        )}`
                }
                size="lg"
                fullWidth
                disabled={
                  !cartHydrated ||
                  !inStock ||
                  quantity > availableQuantity
                }
                onPress={handleAddToCart}
                leftIcon={
                  <Ionicons
                    name="bag-add-outline"
                    size={22}
                    color="#FFFFFF"
                  />
                }
              />

              <Button
                title={
                  isWishlisted
                    ? "Saved to wishlist"
                    : "Save to wishlist"
                }
                variant="outline"
                size="lg"
                fullWidth
                disabled={!wishlistHydrated}
                onPress={handleWishlist}
                leftIcon={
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
                        : colors.brand.secondary
                    }
                  />
                }
              />

              {feedback && (
                <View
                  accessibilityLiveRegion="polite"
                  style={[
                    styles.feedback,
                    {
                      backgroundColor: feedback.success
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
                    size={22}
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
                    style={{ flex: 1 }}
                  >
                    {feedback.message}
                  </AppText>
                </View>
              )}

              {/* AutoHeal protection */}

              <View style={styles.protectionCard}>
                <View style={styles.protectionIcon}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={28}
                    color="#176B60"
                  />
                </View>

                <View style={styles.protectionContent}>
                  <AppText
                    variant="h4"
                    color="#176B60"
                  >
                    AutoHeal Protection
                  </AppText>

                  <AppText variant="bodySmall" muted>
                    Designed for intelligent workflow
                    recovery, payment safety and
                    transparent order tracking.
                  </AppText>

                  <AppText variant="caption" muted>
                    Live recovery integration pending.
                  </AppText>
                </View>
              </View>
            </View>
          </View>

          {/* Product specifications */}

          {product.specifications.length > 0 && (
            <View style={styles.specificationSection}>
              <AppText variant="h2">
                Product specifications
              </AppText>

              <View style={styles.specificationTable}>
                {product.specifications.map(
                  (specification, index) => (
                    <View
                      key={`${specification.label}-${index}`}
                      style={[
                        styles.specificationRow,
                        index % 2 === 0 &&
                          styles.alternateRow,
                      ]}
                    >
                      <AppText
                        variant="label"
                        style={{ flex: 1 }}
                      >
                        {specification.label}
                      </AppText>

                      <AppText
                        variant="body"
                        muted
                        style={{ flex: 1 }}
                      >
                        {specification.value}
                      </AppText>
                    </View>
                  )
                )}
              </View>
            </View>
          )}

          {/* Related products */}

          {relatedProducts.length > 0 && (
            <View style={styles.relatedSection}>
              <ProductGrid
                products={relatedProducts}
                title="You might also like"
                subtitle="Discover more from this collection."
                wishlistIds={wishlistIds}
                onProductPress={(item) => {
                  setImageIndex(0);
                  setQuantity(1);
                  setFeedback(null);
                  setFailedImageKey(null);

                  router.push({
                    pathname: "/product/[slug]",
                    params: { slug: item.slug },
                  });
                }}
                onAddToCart={(item) => {
                  if (!cartHydrated) return;

                  const result = addCartItem(item);

                  setFeedback(result);
                }}
                onToggleWishlist={(item) => {
                  if (!wishlistHydrated) return;

                  toggleWishlist(item);
                }}
              />
            </View>
          )}
        </Container>

        <View style={styles.footer}>
          <AppText
            variant="caption"
            muted
            align="center"
          >
            AutoHeal Shop · Designed for resilient shopping
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },

  scrollView: {
    flex: 1,
    width: "100%",
  },

  header: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },

  headerRow: {
    minHeight: 80,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  headerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.sm,
  },

  breadcrumb: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },

  productLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing["4xl"],
    paddingBottom: spacing["4xl"],
  },

  stackedLayout: {
    flexDirection: "column",
    gap: spacing.xl,
  },

  gallery: {
    flex: 1,
    minWidth: 0,
    gap: spacing.base,
  },

  details: {
    flex: 1,
    minWidth: 0,
    gap: spacing.base,
  },

  stackedColumn: {
    width: "100%",
    flex: 0,
  },

  mainImageContainer: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: radius["2xl"],
    backgroundColor: colors.background.secondary,
    overflow: "hidden",
    position: "relative",
  },

  mainImage: {
    width: "100%",
    height: "100%",
  },

  imagePlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    backgroundColor: colors.background.secondary,
  },

  imageBadges: {
    position: "absolute",
    top: spacing.base,
    left: spacing.base,
    gap: spacing.sm,
  },

  wishlistButton: {
    position: "absolute",
    top: spacing.base,
    right: spacing.base,
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  thumbnailRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  thumbnail: {
    width: 76,
    height: 76,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border.light,
    overflow: "hidden",
  },

  activeThumbnail: {
    borderColor: colors.brand.secondary,
  },

  thumbnailImage: {
    width: "100%",
    height: "100%",
  },

  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  originalPrice: {
    textDecorationLine: "line-through",
  },

  divider: {
    height: 1,
    backgroundColor: colors.border.light,
    marginVertical: spacing.sm,
  },

  description: {
    lineHeight: 28,
  },

  quantitySection: {
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },

  quantityRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.lg,
    padding: spacing.xs,
  },

  quantityButton: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.background.secondary,
    alignItems: "center",
    justifyContent: "center",
  },

  disabled: {
    opacity: 0.35,
  },

  feedback: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
  },

  protectionCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.base,
    backgroundColor: "#F0F7F2",
    borderWidth: 1,
    borderColor: "#DCEAE2",
    borderRadius: radius.xl,
    padding: spacing.lg,
  },

  protectionIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: "#DFEEE5",
    alignItems: "center",
    justifyContent: "center",
  },

  protectionContent: {
    flex: 1,
    gap: spacing.sm,
  },

  specificationSection: {
    gap: spacing.xl,
    paddingBottom: spacing["4xl"],
  },

  specificationTable: {
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
    overflow: "hidden",
  },

  specificationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.base,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },

  alternateRow: {
    backgroundColor: colors.background.secondary,
  },

  relatedSection: {
    paddingBottom: spacing["4xl"],
  },

  footer: {
    padding: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    backgroundColor: colors.background.secondary,
  },

  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing["2xl"],
    gap: spacing.lg,
  },
});