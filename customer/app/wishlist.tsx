import React, {
  useMemo,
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

import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";

import AppText from "../src/components/common/AppText";
import Button from "../src/components/common/Button";
import Logo from "../src/components/common/Logo";
import ProductGrid from "../src/components/products/ProductGrid";

import { useWishlistStore } from "../src/store/wishlistStore";
import { useCartStore } from "../src/store/cartStore";
import { useCheckoutStore } from "../src/store/checkoutStore";

import {
  useCatalogCache,
  refreshLiveCatalog,
} from "../src/store/catalogCache";

import {
  useEffect as useCatalogEffect,
} from "react";

import {
  formatCurrency,
} from "../src/utils/format";

import type {
  Product,
} from "../src/types/product";

import {
  colors,
  spacing,
  radius,
} from "../src/theme";

// Wishlist sorting and filtering

type WishlistFilter =
  | "all"
  | "available"
  | "offers";

type WishlistSort =
  | "recent"
  | "price-low"
  | "price-high"
  | "rating";

const FILTER_OPTIONS: {
  id: WishlistFilter;
  label: string;
}[] = [
  {
    id: "all",
    label: "All saved",
  },
  {
    id: "available",
    label: "In stock",
  },
  {
    id: "offers",
    label: "Price offers",
  },
];

const SORT_OPTIONS: {
  id: WishlistSort;
  label: string;
}[] = [
  {
    id: "recent",
    label: "Recently saved",
  },
  {
    id: "price-low",
    label: "Price: Low to high",
  },
  {
    id: "price-high",
    label: "Price: High to low",
  },
  {
    id: "rating",
    label: "Top rated",
  },
];

interface WishlistFeedback {
  message: string;
  success: boolean;
}

// Product availability helper

function isAvailable(
  product: Product
): boolean {
  return (
    product.status === "active" &&
    product.stock > 0
  );
}

// Product offer helper

function hasOffer(
  product: Product
): boolean {
  return (
    product.originalPrice !== null &&
    product.originalPrice > product.price
  );
}

// Wishlist statistic card

function WishlistStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentProps<
    typeof Ionicons
  >["name"];
}) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statIcon}>
        <Ionicons
          name={icon}
          size={21}
          color="#176B60"
        />
      </View>

      <View style={styles.flexContent}>
        <AppText variant="h3">
          {value}
        </AppText>

        <AppText
          variant="caption"
          muted
        >
          {label}
        </AppText>
      </View>
    </View>
  );
}

// Main wishlist screen

export default function WishlistScreen() {
  const router = useRouter();

  const liveProducts = useCatalogCache(
    (state) => state.products
  );

  const liveCatalogStatus = useCatalogCache(
    (state) => state.status
  );

  useCatalogEffect(() => {
    void refreshLiveCatalog().catch(() => {
      // The catalog error state is displayed below.
    });
  }, []);

  const { width } =
    useWindowDimensions();

  const isMobile =
    width < 768;

  const wishlistItems =
    useWishlistStore(
      (state) => state.items
    );

  const wishlistHydrated =
    useWishlistStore(
      (state) => state.hasHydrated
    );

  const toggleWishlist =
    useWishlistStore(
      (state) => state.toggleItem
    );

  const clearWishlist =
    useWishlistStore(
      (state) => state.clearWishlist
    );

  const cartItems =
    useCartStore(
      (state) => state.items
    );

  const cartHydrated =
    useCartStore(
      (state) => state.hasHydrated
    );

  const addCartItem =
    useCartStore(
      (state) => state.addItem
    );

  const checkoutStatus =
    useCheckoutStore(
      (state) => state.status
    );

  const checkoutKey =
    useCheckoutStore(
      (state) => state.idempotencyKey
    );

  const checkoutHydrated =
    useCheckoutStore(
      (state) => state.hasHydrated
    );

  const [filter, setFilter] =
    useState<WishlistFilter>("all");

  const [sort, setSort] =
    useState<WishlistSort>("recent");

  const [showSort, setShowSort] =
    useState(false);

  const [confirmClear, setConfirmClear] =
    useState(false);

  const [feedback, setFeedback] =
    useState<WishlistFeedback | null>(
      null
    );

  // Prevent cart mutations during
  // unresolved checkout transactions.

  const checkoutLocked =
    !checkoutHydrated ||
    checkoutStatus === "processing" ||
    checkoutStatus === "recovering" ||
    checkoutStatus === "completed" ||
    (
      checkoutStatus === "failed" &&
      checkoutKey !== null
    );

  const cartCount =
    cartItems.reduce(
      (total, item) =>
        total + item.quantity,
      0
    );

  const wishlistIds =
    useMemo(
      () =>
        wishlistItems.map(
          (item) => item.productId
        ),
      [wishlistItems]
    );

  // Resolve saved products from
  // the current live catalog.

  const savedProducts =
    useMemo(() => {
      return [...wishlistItems]
        .sort(
          (first, second) =>
            new Date(
              second.addedAt
            ).getTime() -
            new Date(
              first.addedAt
            ).getTime()
        )
        .map(
          (item) =>
            liveProducts[item.productId]
        )
        .filter(
          (
            product
          ): product is Product =>
            product !== undefined &&
            product.status !== "inactive"
        );
    }, [wishlistItems, liveProducts]);

  const availableProducts =
    useMemo(
      () =>
        savedProducts.filter(
          isAvailable
        ),
      [savedProducts]
    );

  const offerProducts =
    useMemo(
      () =>
        savedProducts.filter(
          hasOffer
        ),
      [savedProducts]
    );

  const totalWishlistValue =
    savedProducts.reduce(
      (total, product) =>
        total + product.price,
      0
    );

  const potentialSavings =
    savedProducts.reduce(
      (total, product) =>
        total +
        Math.max(
          0,
          (
            product.originalPrice ??
            product.price
          ) - product.price
        ),
      0
    );

  // Apply customer-selected filters
  // and sorting without mutating
  // the original wishlist.

  const displayedProducts =
    useMemo(() => {
      let products =
        [...savedProducts];

      if (filter === "available") {
        products =
          products.filter(
            isAvailable
          );
      }

      if (filter === "offers") {
        products =
          products.filter(
            hasOffer
          );
      }

      switch (sort) {
        case "price-low":
          products.sort(
            (first, second) =>
              first.price -
              second.price
          );
          break;

        case "price-high":
          products.sort(
            (first, second) =>
              second.price -
              first.price
          );
          break;

        case "rating":
          products.sort(
            (first, second) =>
              second.rating -
              first.rating
          );
          break;

        default:
          break;
      }

      return products;
    }, [
      savedProducts,
      filter,
      sort,
    ]);

  const recommendedProducts =
    useMemo(
      () =>
        Object.values(liveProducts)
          .filter((product) => product.featured)
          .filter(
            (product) =>
              !wishlistIds.includes(
                product.id
              ) &&
              isAvailable(product)
          )
          .slice(0, 4),
      [wishlistIds, liveProducts]
    );

  // Navigation handlers

  function handleHome(): void {
    router.replace("/");
  }

  function handleCart(): void {
    router.push("/cart");
  }

  function handleProduct(
    product: Product
  ): void {
    router.push({
      pathname: "/product/[slug]",

      params: {
        slug: product.slug,
      },
    });
  }

  // Add or remove saved products

  function handleToggleWishlist(
    product: Product
  ): void {
    if (!wishlistHydrated) {
      return;
    }

    const result =
      toggleWishlist(product);

    setFeedback({
      success: result.success,
      message: result.message,
    });
  }

  // Add a saved product to cart

  function handleAddToCart(
    product: Product
  ): void {
    if (
      !cartHydrated ||
      !wishlistHydrated
    ) {
      setFeedback({
        success: false,

        message:
          "Your shopping data is still loading.",
      });

      return;
    }

    if (checkoutLocked) {
      setFeedback({
        success: false,

        message:
          "Resolve your current checkout before adding more products.",
      });

      return;
    }

    if (!isAvailable(product)) {
      setFeedback({
        success: false,

        message:
          "This product is currently unavailable.",
      });

      return;
    }

    const result =
      addCartItem(product, 1);

    setFeedback({
      success: result.success,
      message: result.message,
    });
  }

  // Add one unit of every available
  // saved product to the cart.

  function handleAddAll(): void {
    if (
      !cartHydrated ||
      !wishlistHydrated ||
      checkoutLocked
    ) {
      setFeedback({
        success: false,

        message:
          "Your cart is not ready for new products.",
      });

      return;
    }

    let added = 0;

    let skipped = 0;

    for (
      const product of availableProducts
    ) {
      const result =
        addCartItem(product, 1);

      if (result.success) {
        added += 1;
      } else {
        skipped += 1;
      }
    }

    setFeedback({
      success: added > 0,

      message:
        added > 0
          ? `${added} product${added === 1 ? "" : "s"} added to your cart.${
              skipped > 0
                ? ` ${skipped} could not be added due to cart or stock limits.`
                : ""
            }`
          : "No products could be added. Check your cart quantities and available stock.",
    });
  }

  // Clear wishlist only after
  // explicit customer confirmation.

  function handleClearWishlist(): void {
    if (!wishlistHydrated) {
      return;
    }

    clearWishlist();

    setConfirmClear(false);

    setFilter("all");

    setFeedback({
      success: true,

      message:
        "Your wishlist has been cleared.",
    });
  }

  // Feedback panel

  function renderFeedback() {
    if (!feedback) {
      return null;
    }

    const feedbackColor =
      feedback.success
        ? colors.status.success
        : colors.status.error;

    return (
      <View
        accessibilityRole="alert"
        style={[
          styles.feedbackPanel,
          {
            backgroundColor:
              feedback.success
                ? "#EDF9F1"
                : "#FFF1F1",

            borderColor:
              feedback.success
                ? "#B9E4C9"
                : "#F5C2C2",
          },
        ]}
      >
        <Ionicons
          name={
            feedback.success
              ? "checkmark-circle-outline"
              : "alert-circle-outline"
          }
          size={23}
          color={feedbackColor}
        />

        <AppText
          variant="bodySmall"
          color={feedbackColor}
          style={styles.flexContent}
        >
          {feedback.message}
        </AppText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss message"
          onPress={() => {
            setFeedback(null);
          }}
        >
          <Ionicons
            name="close"
            size={21}
            color={colors.text.muted}
          />
        </Pressable>
      </View>
    );
  }

  // Premium wishlist hero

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
        <View style={styles.heroOrbitOne} />

        <View style={styles.heroOrbitTwo} />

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
                YOUR PERSONAL COLLECTION
              </AppText>
            </View>

            <AppText
              variant="hero"
              color="#FFFFFF"
            >
              Things you love.
            </AppText>

            <AppText
              variant="hero"
              color="#C8F169"
            >
              All in one place.
            </AppText>

            <AppText
              variant="body"
              color="#C7D8DD"
              style={styles.heroDescription}
            >
              Save your favorites,
              discover available offers
              and shop whenever you're ready.
            </AppText>
          </View>

          <View style={styles.heroArtwork}>
            <View style={styles.heartOuter}>
              <View style={styles.heartMiddle}>
                <View style={styles.heartInner}>
                  <Ionicons
                    name="heart"
                    size={60}
                    color="#C8F169"
                  />
                </View>
              </View>

              <View style={styles.sparkleOne}>
                <Ionicons
                  name="sparkles"
                  size={25}
                  color="#C8F169"
                />
              </View>

              <View style={styles.sparkleTwo}>
                <Ionicons
                  name="sparkles-outline"
                  size={18}
                  color="#FFFFFF"
                />
              </View>
            </View>

            <View style={styles.savedBadge}>
              <AppText
                variant="h3"
                color="#122339"
              >
                {savedProducts.length}
              </AppText>

              <AppText
                variant="caption"
                color="#176B60"
              >
                Saved favorites
              </AppText>
            </View>
          </View>
        </View>
      </LinearGradient>
    );
  }

  // Wishlist summary statistics

  function renderStatistics() {
    return (
      <View
        style={[
          styles.statistics,

          isMobile &&
            styles.statisticsMobile,
        ]}
      >
        <WishlistStat
          label="Available products"
          value={
            String(
              availableProducts.length
            )
          }
          icon="checkmark-circle-outline"
        />

        <WishlistStat
          label="Collection value"
          value={
            formatCurrency(
              totalWishlistValue
            )
          }
          icon="bag-handle-outline"
        />

        <WishlistStat
          label="Potential product savings"
          value={
            formatCurrency(
              potentialSavings
            )
          }
          icon="pricetag-outline"
        />
      </View>
    );
  }

  // Wishlist filters and sorting

  function renderToolbar() {
    return (
      <View style={styles.toolbar}>
        <View style={styles.toolbarHeading}>
          <View style={styles.flexContent}>
            <AppText
              variant="overline"
              color={colors.brand.secondary}
            >
              CURATED BY YOU
            </AppText>

            <AppText variant="h2">
              Your saved products
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              {displayedProducts.length} of{" "}
              {savedProducts.length} products
            </AppText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear wishlist"
            onPress={() => {
              setConfirmClear(true);
            }}
            style={styles.clearButton}
          >
            <Ionicons
              name="trash-outline"
              size={19}
              color={colors.status.error}
            />

            <AppText
              variant="label"
              color={colors.status.error}
            >
              Clear all
            </AppText>
          </Pressable>
        </View>

        <View style={styles.filterRow}>
          {FILTER_OPTIONS.map(
            (option) => {
              const active =
                filter === option.id;

              const count =
                option.id === "available"
                  ? availableProducts.length
                  : option.id === "offers"
                    ? offerProducts.length
                    : savedProducts.length;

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
                      styles.filterButtonActive,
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

          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              expanded: showSort,
            }}
            onPress={() => {
              setShowSort(
                (previous) => !previous
              );
            }}
            style={styles.sortButton}
          >
            <Ionicons
              name="swap-vertical-outline"
              size={20}
              color={colors.brand.secondary}
            />

            <AppText variant="label">
              {
                SORT_OPTIONS.find(
                  (option) =>
                    option.id === sort
                )?.label
              }
            </AppText>

            <Ionicons
              name={
                showSort
                  ? "chevron-up"
                  : "chevron-down"
              }
              size={16}
              color={colors.text.muted}
            />
          </Pressable>
        </View>

        {showSort && (
          <View style={styles.sortMenu}>
            {SORT_OPTIONS.map(
              (option) => (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected:
                      sort === option.id,
                  }}
                  onPress={() => {
                    setSort(option.id);

                    setShowSort(false);
                  }}
                  style={[
                    styles.sortOption,

                    sort === option.id &&
                      styles.sortOptionActive,
                  ]}
                >
                  <AppText variant="bodySmall">
                    {option.label}
                  </AppText>

                  {sort === option.id && (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={
                        colors.brand.secondary
                      }
                    />
                  )}
                </Pressable>
              )
            )}
          </View>
        )}
      </View>
    );
  }

  // Empty wishlist experience

  function renderEmptyWishlist() {
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconOuter}>
          <View style={styles.emptyIconInner}>
            <Ionicons
              name="heart-outline"
              size={58}
              color={colors.brand.secondary}
            />
          </View>
        </View>

        <View style={styles.emptyHeading}>
          <AppText
            variant="overline"
            color={colors.brand.secondary}
            align="center"
          >
            MAKE ROOM FOR FAVORITES
          </AppText>

          <AppText
            variant="h1"
            align="center"
          >
            Your wishlist is waiting.
          </AppText>

          <AppText
            variant="body"
            muted
            align="center"
            style={styles.emptyDescription}
          >
            Found something you love?
            Tap the heart icon on any
            product to save it here
            for your next shopping adventure.
          </AppText>
        </View>

        <Button
          title="Discover products"
          size="lg"
          onPress={handleHome}
          rightIcon={
            <Ionicons
              name="arrow-forward"
              size={20}
              color="#FFFFFF"
            />
          }
        />

        <View style={styles.emptyHint}>
          <Ionicons
            name="heart"
            size={18}
            color="#C64B70"
          />

          <AppText
            variant="caption"
            muted
          >
            Your favorites are saved
            on this device.
          </AppText>
        </View>
      </View>
    );
  }

  // Bulk cart action panel

  function renderCartActions() {
    return (
      <View
        style={[
          styles.cartActionCard,

          isMobile &&
            styles.cartActionMobile,
        ]}
      >
        <View style={styles.cartActionIcon}>
          <Ionicons
            name="bag-add-outline"
            size={30}
            color="#176B60"
          />
        </View>

        <View style={styles.flexContent}>
          <AppText variant="h3">
            Ready to make them yours?
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            Add one unit of each available
            saved product to your shopping cart.
            Stock limits still apply.
          </AppText>

          {checkoutLocked && (
            <AppText
              variant="caption"
              color={colors.status.warning}
            >
              Complete or resolve your
              current checkout first.
            </AppText>
          )}
        </View>

        <Button
          title={
            `Add all (${availableProducts.length})`
          }
          disabled={
            availableProducts.length === 0 ||
            !cartHydrated ||
            checkoutLocked
          }
          onPress={handleAddAll}
          leftIcon={
            <Ionicons
              name="bag-add-outline"
              size={19}
              color="#FFFFFF"
            />
          }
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
            onPress={handleHome}
            style={styles.headerButton}
          >
            <Ionicons
              name="arrow-back"
              size={19}
              color={colors.brand.secondary}
            />

            {!isMobile && (
              <AppText
                variant="label"
                color={colors.brand.secondary}
              >
                Continue shopping
              </AppText>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              `Shopping cart, ${cartCount} items`
            }
            onPress={handleCart}
            style={styles.cartButton}
          >
            <Ionicons
              name="bag-handle-outline"
              size={24}
              color={colors.text.primary}
            />

            {cartCount > 0 && (
              <View style={styles.cartBadge}>
                <AppText
                  variant="caption"
                  color="#FFFFFF"
                >
                  {
                    cartCount > 99
                      ? "99+"
                      : cartCount
                  }
                </AppText>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={false}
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

            <AppText
              variant="caption"
              color={colors.brand.secondary}
            >
              My wishlist
            </AppText>
          </View>

          {liveCatalogStatus === "error" ? (
            <View style={styles.loadingCard}>
              <AppText variant="h4">
                Live catalog unavailable
              </AppText>

              <AppText variant="bodySmall" muted>
                Your saved products have not been removed.
              </AppText>

              <Button
                title="Retry catalog"
                onPress={() => {
                  void refreshLiveCatalog().catch(() => {});
                }}
              />
            </View>
          ) : !wishlistHydrated ||
              liveCatalogStatus !== "ready" ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator
                size="large"
                color={colors.brand.secondary}
              />

              <AppText variant="h4">
                Loading your favorites...
              </AppText>

              <AppText
                variant="bodySmall"
                muted
              >
                Preparing your saved collection.
              </AppText>
            </View>
          ) : (
            <>
              {renderHero()}

              {renderFeedback()}

              {confirmClear && (
                <View style={styles.confirmationCard}>
                  <AppText variant="h3">
                    Clear your wishlist?
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    muted
                  >
                    All saved products will
                    be removed from this device's
                    wishlist. Your shopping cart
                    will not be affected.
                  </AppText>

                  <View style={styles.confirmationActions}>
                    <Button
                      title="Keep my favorites"
                      variant="outline"
                      onPress={() => {
                        setConfirmClear(false);
                      }}
                    />

                    <Button
                      title="Clear wishlist"
                      variant="danger"
                      onPress={handleClearWishlist}
                    />
                  </View>
                </View>
              )}

              {savedProducts.length > 0 ? (
                <>
                  {renderStatistics()}

                  {renderToolbar()}

                  {displayedProducts.length > 0 ? (
                    <ProductGrid
                      products={
                        displayedProducts
                      }
                      wishlistIds={
                        wishlistIds
                      }
                      onProductPress={
                        handleProduct
                      }
                      onAddToCart={
                        handleAddToCart
                      }
                      onToggleWishlist={
                        handleToggleWishlist
                      }
                    />
                  ) : (
                    <View style={styles.emptyFilterCard}>
                      <Ionicons
                        name="search-outline"
                        size={36}
                        color={colors.text.muted}
                      />

                      <AppText variant="h3">
                        No matching favorites
                      </AppText>

                      <AppText
                        variant="bodySmall"
                        muted
                        align="center"
                      >
                        Try another filter
                        to see your saved products.
                      </AppText>

                      <Button
                        title="Show all favorites"
                        variant="outline"
                        onPress={() => {
                          setFilter("all");
                        }}
                      />
                    </View>
                  )}

                  {renderCartActions()}
                </>
              ) : (
                renderEmptyWishlist()
              )}

              {recommendedProducts.length > 0 && (
                <View style={styles.recommendationSection}>
                  <ProductGrid
                    title="More to fall in love with"
                    subtitle="Discover featured products from our collection."
                    products={
                      recommendedProducts
                    }
                    wishlistIds={
                      wishlistIds
                    }
                    onProductPress={
                      handleProduct
                    }
                    onAddToCart={
                      handleAddToCart
                    }
                    onToggleWishlist={
                      handleToggleWishlist
                    }
                  />
                </View>
              )}

              <View style={styles.reliabilityCard}>
                <View style={styles.reliabilityIcon}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={29}
                    color={colors.brand.secondary}
                  />
                </View>

                <View style={styles.flexContent}>
                  <AppText
                    variant="overline"
                    color={colors.brand.secondary}
                  >
                    AUTOHEAL SHOP
                  </AppText>

                  <AppText variant="h4">
                    Shopping with resilience in mind.
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    muted
                  >
                    Your favorites are saved on
                    this device. Product information
                    and stock are loaded from our
                    connected live catalog.
                  </AppText>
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

// Premium wishlist styles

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

  cartButton: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor:
      colors.background.secondary,
    alignItems: "center",
    justifyContent: "center",
  },

  cartBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 21,
    height: 21,
    paddingHorizontal: 4,
    borderRadius: radius.full,
    backgroundColor:
      colors.brand.secondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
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
    gap: spacing.sm,
  },

  hero: {
    overflow: "hidden",
    borderRadius: radius["3xl"],
    padding: spacing["2xl"],
  },

  heroOrbitOne: {
    position: "absolute",
    width: 600,
    height: 600,
    borderRadius: 300,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.14)",
    right: -230,
    top: -260,
  },

  heroOrbitTwo: {
    position: "absolute",
    width: 450,
    height: 450,
    borderRadius: 225,
    borderWidth: 1,
    borderColor:
      "rgba(255,255,255,0.08)",
    left: -250,
    bottom: -280,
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
      "rgba(200,241,105,0.20)",
    marginBottom: spacing.base,
  },

  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#C8F169",
  },

  heroDescription: {
    maxWidth: 480,
    lineHeight: 25,
    marginTop: spacing.base,
  },

  heroArtwork: {
    minWidth: 210,
    alignSelf: "center",
    alignItems: "center",
    gap: spacing.base,
  },

  heartOuter: {
    width: 184,
    height: 184,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.20)",
    alignItems: "center",
    justifyContent: "center",
  },

  heartMiddle: {
    width: 148,
    height: 148,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(200,241,105,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },

  heartInner: {
    width: 112,
    height: 112,
    borderRadius: radius.full,
    backgroundColor:
      "rgba(200,241,105,0.13)",
    alignItems: "center",
    justifyContent: "center",
  },

  sparkleOne: {
    position: "absolute",
    top: 8,
    right: 0,
  },

  sparkleTwo: {
    position: "absolute",
    bottom: 15,
    left: 4,
  },

  savedBadge: {
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: "#C8F169",
  },

  statistics: {
    flexDirection: "row",
    gap: spacing.base,
  },

  statisticsMobile: {
    flexDirection: "column",
  },

  statCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  statIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor:
      colors.brand.light,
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
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  toolbarHeading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.base,
  },

  clearButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.sm,
  },

  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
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

  filterButtonActive: {
    backgroundColor:
      colors.brand.secondary,
    borderColor:
      colors.brand.secondary,
  },

  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor:
      colors.border.default,
    backgroundColor: "#FFFFFF",
  },

  sortMenu: {
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor:
      colors.border.light,
    backgroundColor:
      colors.background.secondary,
    gap: spacing.xs,
  },

  sortOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
    borderRadius: radius.md,
  },

  sortOptionActive: {
    backgroundColor:
      colors.brand.light,
  },

  loadingCard: {
    minHeight: 300,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.base,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
  },

  emptyCard: {
    minHeight: 400,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xl,
    padding: spacing["2xl"],
    backgroundColor: "#FFFFFF",
    borderRadius: radius["3xl"],
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  emptyIconOuter: {
    width: 144,
    height: 144,
    borderRadius: radius.full,
    backgroundColor: "#F1F8F3",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyIconInner: {
    width: 108,
    height: 108,
    borderRadius: radius.full,
    backgroundColor:
      colors.brand.light,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyHeading: {
    alignItems: "center",
    gap: spacing.md,
  },

  emptyDescription: {
    maxWidth: 440,
    lineHeight: 25,
  },

  emptyHint: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },

  emptyFilterCard: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.base,
    padding: spacing["2xl"],
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor:
      colors.border.light,
  },

  cartActionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.xl,
    backgroundColor:
      colors.brand.light,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: "#D5E8DC",
  },

  cartActionMobile: {
    flexDirection: "column",
    alignItems: "stretch",
  },

  cartActionIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.xl,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  feedbackPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
  },

  confirmationCard: {
    gap: spacing.base,
    padding: spacing.xl,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFF8F8",
    borderWidth: 1,
    borderColor: "#F0D0D0",
  },

  confirmationActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },

  recommendationSection: {
    paddingVertical: spacing.xl,
    borderTopWidth: 1,
    borderTopColor:
      colors.border.light,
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