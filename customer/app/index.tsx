import {
  useCatalogCache,
} from "../src/store/catalogCache";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useRouter,
  type Href,
} from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";

import Header, {
  type HeaderDestination,
} from "../src/components/layout/Header";

import Footer, {
  type FooterDestination,
} from "../src/components/layout/Footer";

import Container from "../src/components/layout/Container";

import AppText from "../src/components/common/AppText";

import Button from "../src/components/common/Button";

import HeroBanner from "../src/components/home/HeroBanner";

import TrustBar from "../src/components/home/TrustBar";

import CategorySection from "../src/components/home/CategorySection";

import ProductGrid from "../src/components/products/ProductGrid";

import {
  CATEGORIES,
} from "../src/constants/categories";

import {
  useCartStore,
} from "../src/store/cartStore";

import {
  useWishlistStore,
} from "../src/store/wishlistStore";

import {
  useCheckoutStore,
} from "../src/store/checkoutStore";

import {
  useOrderStore,
} from "../src/store/orderStore";

import {
  useAuth,
} from "../src/context/AuthContext";

import type {
  Product,
  ProductCategory,
  Category,
} from "../src/types/product";

import {
  colors,
  spacing,
  radius,
} from "../src/theme";

const PALETTE = {
  navy: "#122339",
  dark: "#0B1829",
  teal: "#176B60",
  lime: "#C8F169",
  white: "#FFFFFF",
  cream: "#F8F6F0",
  green: "#EAF5EF",
  muted: "#718096",
  error: "#C53030",
  success: "#16845B",
};

type Section =
  | "home"
  | "categories"
  | "products"
  | "recovery";

type SortOption =
  | "recommended"
  | "price-low-high"
  | "price-high-low"
  | "top-rated";

type Feedback = {
  type: "success" | "error" | "info";
  message: string;
};

type IconName =
  React.ComponentProps<typeof Ionicons>["name"];

const SORT_OPTIONS: {
  id: SortOption;
  label: string;
}[] = [
  {
    id: "recommended",
    label: "Recommended",
  },
  {
    id: "price-low-high",
    label: "Price: Low to high",
  },
  {
    id: "price-high-low",
    label: "Price: High to low",
  },
  {
    id: "top-rated",
    label: "Top rated",
  },
];

const RECOVERY_STEPS: {
  number: string;
  title: string;
  description: string;
  icon: IconName;
}[] = [
  {
    number: "01",
    title: "Detect",
    description:
      "Identify unexpected failures across supported commerce workflows.",
    icon: "scan-outline",
  },
  {
    number: "02",
    title: "Diagnose",
    description:
      "Investigate transaction evidence and identify the probable cause.",
    icon: "analytics-outline",
  },
  {
    number: "03",
    title: "Recover",
    description:
      "Execute approved recovery actions with transaction safeguards.",
    icon: "construct-outline",
  },
  {
    number: "04",
    title: "Verify",
    description:
      "Validate the outcome before issuing recovery evidence.",
    icon: "shield-checkmark-outline",
  },
];

const COLLECTIONS: {
  id: string;
  title: string;
  subtitle: string;
  icon: IconName;
  background: string;
  accent: string;
  category: ProductCategory;
}[] = [
  {
    id: "technology",
    title: "The Tech Edit",
    subtitle: "Upgrade your everyday.",
    icon: "headset-outline",
    background: "#E8EEF9",
    accent: "#334D83",
    category: "electronics",
  },
  {
    id: "lifestyle",
    title: "Living Well",
    subtitle: "Make space for better.",
    icon: "home-outline",
    background: "#F2EBDD",
    accent: "#8A6540",
    category: "home-living",
  },
  {
    id: "movement",
    title: "Made to Move",
    subtitle: "Find your next gear.",
    icon: "fitness-outline",
    background: "#E4F2E8",
    accent: "#176B60",
    category: "sports-fitness",
  },
];

export default function HomeScreen() {
  const router = useRouter();

  const auth = useAuth();

  const { width } =
    useWindowDimensions();

  const desktop =
    width >= 1024;

  const tablet =
    width >= 768;

  const scrollRef =
    useRef<ScrollView>(null);

  const sectionPositions =
    useRef<Record<Section, number>>({
      home: 0,
      categories: 0,
      products: 0,
      recovery: 0,
    });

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

  const wishlistItems =
    useWishlistStore(
      (state) => state.items
    );

  const wishlistHydrated =
    useWishlistStore(
      (state) => state.hasHydrated
    );

  const toggleWishlistItem =
    useWishlistStore(
      (state) => state.toggleItem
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

  const legacyCheckout =
    useCheckoutStore(
      (state) =>
        state.requiresLegacyReconciliation
    );

  const transactions =
    useOrderStore(
      (state) => state.transactions
    );

  const orderHydrated =
    useOrderStore(
      (state) => state.hasHydrated
    );

  const legacyTransactions =
    useOrderStore(
      (state) =>
        state.requiresLegacyReconciliation
    );

  const [activePage, setActivePage] =
    useState<HeaderDestination>("home");

  const [selectedCategory, setSelectedCategory] =
    useState<ProductCategory | null>(null);

  const [searchQuery, setSearchQuery] =
    useState("");

  const [sort, setSort] =
    useState<SortOption>("recommended");

  const [collection, setCollection] =
    useState<
      "all" |
      "featured" |
      "bestsellers" |
      "new"
    >("all");

  const [feedback, setFeedback] =
    useState<Feedback | null>(null);

  const cartCount =
    useMemo(
      () =>
        cartItems.reduce(
          (total, item) =>
            total + item.quantity,
          0
        ),
      [cartItems]
    );

  const wishlistIds =
    useMemo(
      () =>
        wishlistItems.map(
          (item) => item.productId
        ),
      [wishlistItems]
    );

  const unresolvedTransaction =
    transactions.some(
      (transaction) =>
        transaction.status === "pending" ||
        transaction.status === "processing" ||
        transaction.status === "recovering" ||
        transaction.status ===
          "reconciliation_required"
    );

  const checkoutLocked =
    checkoutStatus === "processing" ||
    checkoutStatus === "recovering" ||
    checkoutStatus === "completed" ||
    checkoutKey !== null ||
    unresolvedTransaction ||
    legacyCheckout ||
    legacyTransactions;

  const shoppingReady =
    cartHydrated &&
    checkoutHydrated &&
    orderHydrated &&
    auth.isInitialized;

  // AUTOHEAL_AUTOMATIC_CHECKOUT_RESET

  useEffect(() => {
    if (
      !shoppingReady ||
      !auth.isAuthenticated ||
      !auth.user?.id ||
      checkoutStatus !== "completed" ||
      unresolvedTransaction ||
      legacyCheckout ||
      legacyTransactions
    ) {
      return;
    }

    const checkout = useCheckoutStore.getState();
    const orders = useOrderStore.getState();

    if (
      checkout.customerId !== auth.user.id ||
      orders.customerId !== auth.user.id ||
      checkout.status !== "completed" ||
      orders.hasUnresolvedTransactions()
    ) {
      return;
    }

    const result = checkout.startNewCheckout();

    if (result.success) {
      console.info(
        "[AutoHeal] Completed checkout automatically reset."
      );
    } else {
      console.warn(
        "[AutoHeal] Checkout reset deferred:",
        result.message
      );
    }
  }, [
    shoppingReady,
    auth.isAuthenticated,
    auth.user?.id,
    checkoutStatus,
    checkoutKey,
    unresolvedTransaction,
    legacyCheckout,
    legacyTransactions,
    transactions,
  ]);

  // AUTOHEAL_SHARED_HOMEPAGE_CATALOG_V2

  const catalogRecords = useCatalogCache(
    (state) => state.products
  );

  const catalogStatus = useCatalogCache(
    (state) => state.status
  );

  const catalogStoreError = useCatalogCache(
    (state) => state.error
  );

  const hasCompleteCatalog = useCatalogCache(
    (state) => state.hasCompleteCatalog
  );

  const catalogProducts = useMemo(
    () => Object.values(catalogRecords),
    [catalogRecords]
  );

  const catalogLoading =
    !hasCompleteCatalog &&
    (
      catalogStatus === "idle" ||
      catalogStatus === "loading"
    );

  const catalogError =
    !hasCompleteCatalog &&
    catalogStatus === "error"
      ? catalogStoreError ??
        "Unable to load the live catalog. Please try again."
      : null;

  const catalogRefreshing =
    hasCompleteCatalog &&
    catalogStatus === "loading";

  const catalogRefreshFailed =
    hasCompleteCatalog &&
    catalogStatus === "error";

  function retryCatalog(): void {
    void useCatalogCache
      .getState()
      .refreshCatalog()
      .catch(() => {
        // Shared store retains the failure state.
      });
  }

  useEffect(() => {
    void useCatalogCache
      .getState()
      .ensureCatalog()
      .catch(() => {
        // Shared store retains the failure state.
      });
  }, []);

  const featuredProducts = useMemo(
    () => catalogProducts.filter(
      (product) =>
        product.featured &&
        product.status === "active" &&
        product.stock > 0
    ),
    [catalogProducts]
  );

  const filteredProducts =
    useMemo(() => {
      let products: Product[];

      switch (collection) {
        case "featured":
          products = catalogProducts.filter((p) => p.featured);
          break;

        case "bestsellers":
          products = catalogProducts.filter((p) => p.bestseller);
          break;

        case "new":
          products = catalogProducts.filter((p) => p.newArrival);
          break;

        default:
          products = [...catalogProducts];
      }

      products = products.filter(
        (product) =>
          product.status !== "inactive"
      );

      if (selectedCategory) {
        products = products.filter(
          (product) =>
            product.category === selectedCategory
        );
      }

      const query =
        searchQuery.trim().toLowerCase();

      if (query) {
        products = products.filter(
          (product) =>
            [
              product.name,
              product.brand,
              product.description,
              product.shortDescription,
              product.category,
              ...product.tags,
            ]
              .join(" ")
              .toLowerCase()
              .includes(query)
        );
      }

      switch (sort) {
        case "price-low-high":
          products.sort(
            (first, second) =>
              first.price - second.price
          );
          break;

        case "price-high-low":
          products.sort(
            (first, second) =>
              second.price - first.price
          );
          break;

        case "top-rated":
          products.sort(
            (first, second) =>
              second.rating - first.rating
          );
          break;
      }

      return products;
    }, [
      catalogProducts,
      selectedCategory,
      searchQuery,
      sort,
      collection,
    ]);

  function scrollToSection(
    section: Section
  ): void {
    scrollRef.current?.scrollTo({
      y: Math.max(
        0,
        sectionPositions.current[section] - 16
      ),
      animated: true,
    });
  }

  function openProtectedRoute(
    path: Href
  ): void {
    if (!auth.isInitialized) {
      setFeedback({
        type: "info",
        message:
          "Your account is still loading.",
      });

      return;
    }

    if (!auth.isAuthenticated) {
      router.push(
        "/(auth)/login" as Href
      );

      return;
    }

    router.push(path);
  }

  function handleNavigate(
    destination: HeaderDestination
  ): void {
    setActivePage(destination);

    switch (destination) {
      case "home":
        scrollToSection("home");
        break;

      case "shop":
        setSelectedCategory(null);
        setSearchQuery("");
        setCollection("all");
        scrollToSection("products");
        break;

      case "categories":
        scrollToSection("categories");
        break;

      case "cart":
        router.push("/cart" as Href);
        break;

      case "wishlist":
        router.push("/wishlist" as Href);
        break;

      case "orders":
        openProtectedRoute(
          "/orders" as Href
        );
        break;

      case "profile":
        openProtectedRoute(
          "/profile" as Href
        );
        break;

      case "recovery":
        openProtectedRoute(
          "/recovery" as Href
        );
        break;
    }
  }

  function handleFooterNavigate(
    destination: FooterDestination
  ): void {
    switch (destination) {
      case "home":
      case "shop":
      case "categories":
      case "orders":
      case "recovery":
      case "wishlist":
      case "cart":
      case "profile":
        handleNavigate(destination);
        return;

      case "about":
        scrollToSection("recovery");
        return;

      case "shipping":
        setFeedback({
          type: "info",
          message:
            "Demo shipping is free for eligible merchandise subtotals of ₹99 or more.",
        });
        break;

      default:
        setFeedback({
          type: "info",
          message:
            "This information page is not yet available in the hackathon prototype.",
        });
    }

    scrollToSection("home");
  }

  function handleSearch(
    query: string
  ): void {
    setSearchQuery(
      query.trim().slice(0, 120)
    );

    setSelectedCategory(null);

    setCollection("all");

    setActivePage("shop");

    scrollToSection("products");
  }

  function selectCategory(
    category: ProductCategory | null
  ): void {
    setSelectedCategory(category);

    setSearchQuery("");

    setCollection("all");

    setActivePage("shop");

    scrollToSection("products");
  }

  function handleCategoryPress(
    category: Category
  ): void {
    selectCategory(category.id);
  }

  function handleProductPress(
    product: Product
  ): void {
    router.push({
      pathname: "/product/[slug]",
      params: {
        slug: product.slug,
      },
    });
  }

  function handleAddToCart(
    product: Product
  ): void {
    let checkout =
      useCheckoutStore.getState();

    const orderStore =
      useOrderStore.getState();

    if (
      !shoppingReady ||
      !checkout.hasHydrated ||
      !orderStore.hasHydrated
    ) {
      setFeedback({
        type: "info",
        message:
          "Your shopping session is still loading.",
      });

      return;
    }

    let resetCompleted = false;
    if (checkout.status === "completed") {
      const reset = checkout.startNewCheckout();
      if (!reset.success) {
        setFeedback({ type: "error", message: reset.message });
        return;
      }
      checkout = useCheckoutStore.getState();
      resetCompleted = true;
    }

    if (
      checkout.requiresLegacyReconciliation ||
      checkout.idempotencyKey ||
      useOrderStore.getState().hasUnresolvedTransactions() ||
      (checkoutLocked && !resetCompleted)
    ) {
      setFeedback({
        type: "error",
        message:
          "Review your existing checkout before modifying the cart.",
      });

      return;
    }

    const result =
      addCartItem(product, 1);

    setFeedback({
      type:
        result.success
          ? "success"
          : "error",

      message:
        result.success
          ? `${product.name} added to your bag.`
          : result.message,
    });
  }

  function handleToggleWishlist(
    product: Product
  ): void {
    if (!wishlistHydrated) {
      setFeedback({
        type: "info",
        message:
          "Your wishlist is still loading.",
      });

      return;
    }

    const result =
      toggleWishlistItem(product);

    setFeedback({
      type:
        result.success
          ? "success"
          : "error",

      message: result.message,
    });
  }

  function resetFilters(): void {
    setSelectedCategory(null);

    setSearchQuery("");

    setCollection("all");

    setSort("recommended");
  }

  function handleResumeCheckout(): void {
    openProtectedRoute(
      "/checkout" as Href
    );
  }

  function handleNewCheckout(): void {
    const result =
      useCheckoutStore
        .getState()
        .startNewCheckout();

    setFeedback({
      type:
        result.success
          ? "success"
          : "error",

      message:
        result.success
          ? "Checkout reset. Review your retained cart before placing another order."
          : result.message,
    });
  }

  function renderFeedback() {
    if (!feedback) {
      return null;
    }

    const accent =
      feedback.type === "error"
        ? PALETTE.error
        : PALETTE.teal;

    return (
      <View
        accessibilityRole="alert"
        style={[
          styles.feedback,
          {
            backgroundColor:
              feedback.type === "error"
                ? "#FFF1F1"
                : PALETTE.green,
          },
        ]}
      >
        <Ionicons
          name={
            feedback.type === "error"
              ? "alert-circle-outline"
              : feedback.type === "success"
                ? "checkmark-circle-outline"
                : "information-circle-outline"
          }
          size={25}
          color={accent}
        />

        <AppText
          variant="bodySmall"
          color={accent}
          style={styles.flex}
        >
          {feedback.message}
        </AppText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss message"
          onPress={() => {
            setFeedback(null);
          }}
          hitSlop={8}
        >
          <Ionicons
            name="close"
            size={22}
            color={accent}
          />
        </Pressable>
      </View>
    );
  }

  function renderCheckoutNotice() {
    if (
      !shoppingReady ||
      !checkoutLocked
    ) {
      return null;
    }

    const completed =
      checkoutStatus === "completed" &&
      !unresolvedTransaction &&
      !legacyCheckout &&
      !legacyTransactions;

    return (
      <View style={styles.checkoutNotice}>
        <View style={styles.noticeIcon}>
          <Ionicons
            name={
              completed
                ? "checkmark-circle-outline"
                : "shield-checkmark-outline"
            }
            size={28}
            color={PALETTE.teal}
          />
        </View>

        <View style={styles.flex}>
          <AppText variant="h4">
            {completed
              ? "Your previous checkout is complete"
              : "Existing transaction requires attention"}
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            {completed
              ? "Start a new checkout when you are ready. Your previous transaction record will be retained."
              : "Review the existing transaction before creating another order."}
          </AppText>
        </View>

        <Button
          title={
            completed
              ? "Start new checkout"
              : "Review transaction"
          }
          size="sm"
          onPress={
            completed
              ? handleNewCheckout
              : handleResumeCheckout
          }
        />
      </View>
    );
  }

  function renderWelcome() {
    if (
      !auth.isAuthenticated ||
      !auth.user
    ) {
      return null;
    }

    const firstName =
      auth.user.fullName
        .trim()
        .split(/\s+/)[0] ||
      "Shopper";

    return (
      <View style={styles.welcomeBar}>
        <View style={styles.flex}>
          <AppText
            variant="overline"
            color={PALETTE.teal}
          >
            YOUR AUTOHEAL EXPERIENCE
          </AppText>

          <AppText variant="h3">
            Welcome back, {firstName}.
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            Discover something worth adding
            to your everyday.
          </AppText>
        </View>

        <Button
          title="My account"
          variant="outline"
          size="sm"
          onPress={() => {
            openProtectedRoute(
              "/profile" as Href
            );
          }}
        />
      </View>
    );
  }

  function renderCollections() {
    return (
      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <AppText
            variant="overline"
            color={PALETTE.teal}
          >
            CURATED FOR YOU
          </AppText>

          <AppText variant="h2">
            Find your kind of good.
          </AppText>

          <AppText
            variant="body"
            muted
          >
            Thoughtfully selected collections
            for the way you live.
          </AppText>
        </View>

        <View
          style={[
            styles.collectionGrid,
            tablet &&
              styles.collectionGridWide,
          ]}
        >
          {COLLECTIONS.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={() => {
                selectCategory(item.category);
              }}
              style={({ pressed }) => [
                styles.collectionCard,

                tablet &&
                  styles.collectionCardWide,

                {
                  backgroundColor:
                    item.background,
                },

                pressed &&
                  styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.collectionOrbit,
                  {
                    borderColor:
                      item.accent + "30",
                  },
                ]}
              />

              <View style={styles.collectionTop}>
                <View
                  style={[
                    styles.collectionIcon,
                    {
                      backgroundColor:
                        item.accent + "15",
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={34}
                    color={item.accent}
                  />
                </View>

                <Ionicons
                  name="arrow-up-outline"
                  size={25}
                  color={item.accent}
                  style={{
                    transform: [
                      {
                        rotate: "45deg",
                      },
                    ],
                  }}
                />
              </View>

              <View style={styles.sectionHeading}>
                <AppText
                  variant="h2"
                  color={item.accent}
                >
                  {item.title}
                </AppText>

                <AppText
                  variant="bodySmall"
                  color={item.accent}
                >
                  {item.subtitle}
                </AppText>
              </View>

              <AppText
                variant="label"
                color={item.accent}
              >
                Explore collection
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  function renderFilterChip(
    label: string,
    active: boolean,
    onPress: () => void,
    key?: string
  ) {
    return (
      <Pressable
        key={key ?? label}
        accessibilityRole="button"
        accessibilityState={{
          selected: active,
        }}
        onPress={onPress}
        style={[
          styles.filterChip,

          active &&
            styles.filterChipActive,
        ]}
      >
        <AppText
          variant="label"
          color={
            active
              ? PALETTE.white
              : PALETTE.navy
          }
        >
          {label}
        </AppText>
      </Pressable>
    );
  }

  function renderProductSection() {
    return (
      <View
        style={styles.section}
        onLayout={(event) => {
          sectionPositions.current.products =
            event.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sectionHeading}>
          <AppText
            variant="overline"
            color={PALETTE.teal}
          >
            THE AUTOHEAL MARKETPLACE
          </AppText>

          <AppText variant="h2">
            {searchQuery
              ? `Results for "${searchQuery}"`
              : "Discover your next favorite."}
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            Explore our live product catalog.
          </AppText>
        </View>

        <View style={styles.filterPanel}>
          <View style={styles.wrapRow}>
            {renderFilterChip(
              "All products",
              collection === "all",
              () => {
                setCollection("all");
              }
            )}

            {renderFilterChip(
              "Featured",
              collection === "featured",
              () => {
                setCollection("featured");
              }
            )}

            {renderFilterChip(
              "Bestsellers",
              collection === "bestsellers",
              () => {
                setCollection("bestsellers");
              }
            )}

            {renderFilterChip(
              "New arrivals",
              collection === "new",
              () => {
                setCollection("new");
              }
            )}
          </View>

          <View style={styles.divider} />

          <AppText
            variant="caption"
            muted
          >
            SHOP BY CATEGORY
          </AppText>

          <View style={styles.wrapRow}>
            {renderFilterChip(
              "All categories",
              selectedCategory === null,
              () => {
                setSelectedCategory(null);
              }
            )}

            {CATEGORIES.map((category) =>
              renderFilterChip(
                category.name,
                selectedCategory === category.id,
                () => {
                  setSelectedCategory(
                    category.id
                  );
                },
                category.id
              )
            )}
          </View>

          <View style={styles.divider} />

          <AppText
            variant="caption"
            muted
          >
            SORT PRODUCTS
          </AppText>

          <View style={styles.wrapRow}>
            {SORT_OPTIONS.map((option) =>
              renderFilterChip(
                option.label,
                sort === option.id,
                () => {
                  setSort(option.id);
                },
                option.id
              )
            )}
          </View>

          <View style={styles.betweenRow}>
            <AppText
              variant="bodySmall"
              muted
            >
              {catalogLoading
                ? "Loading live products..."
                : catalogError
                  ? "Catalog unavailable"
                  : catalogRefreshing
                    ? "Refreshing live products..."
                    : catalogRefreshFailed
                      ? "Showing last loaded catalog"
                      : `${filteredProducts.length} products found`}
            </AppText>

            <Button
              title="Reset filters"
              variant="ghost"
              size="sm"
              onPress={resetFilters}
            />
          </View>
        </View>

        {catalogRefreshFailed && (
          <View style={styles.filterPanel}>
            <AppText variant="bodySmall" muted>
              Live catalog refresh failed. Prices and stock
              will be checked again during checkout.
            </AppText>

            <Button
              title="Refresh products"
              variant="outline"
              size="sm"
              onPress={retryCatalog}
            />
          </View>
        )}

        {catalogLoading ? (
          <View style={styles.filterPanel}>
            <AppText variant="body" muted>
              Connecting to the live marketplace...
            </AppText>
          </View>
        ) : catalogError ? (
          <View style={styles.filterPanel}>
            <AppText variant="body" color={PALETTE.error}>
              {catalogError}
            </AppText>
            <Button
              title="Retry catalog"
              onPress={retryCatalog}
            />
          </View>
        ) : (
        <ProductGrid
          products={filteredProducts}
          wishlistIds={wishlistIds}
          onProductPress={handleProductPress}
          onAddToCart={handleAddToCart}
          onToggleWishlist={handleToggleWishlist}
          emptyMessage="No products match your filters. Try another category or search."
        />
        )}
      </View>
    );
  }

  function renderRecoverySection() {
    return (
      <View
        style={styles.section}
        onLayout={(event) => {
          sectionPositions.current.recovery =
            event.nativeEvent.layout.y;
        }}
      >
        <LinearGradient
          colors={[
            PALETTE.dark,
            PALETTE.navy,
            PALETTE.teal,
          ]}
          start={{
            x: 0,
            y: 0,
          }}
          end={{
            x: 1,
            y: 1,
          }}
          style={styles.recoverySection}
        >
          <View style={styles.recoveryOrbit} />

          <View style={styles.recoveryHeading}>
            <View style={styles.recoveryBadge}>
              <Ionicons
                name="pulse"
                size={19}
                color={PALETTE.lime}
              />

              <AppText
                variant="overline"
                color={PALETTE.lime}
              >
                THE INTELLIGENCE BEHIND AUTOHEAL
              </AppText>
            </View>

            <AppText
              variant="h1"
              color={PALETTE.white}
            >
              When things go wrong,
              intelligence takes over.
            </AppText>

            <AppText
              variant="body"
              color="#CBD5E1"
            >
              AutoHeal AI is designed to detect
              workflow failures, investigate their
              causes, execute controlled recovery
              actions and verify the final outcome.
            </AppText>
          </View>

          <View
            style={[
              styles.recoveryGrid,
              desktop &&
                styles.recoveryGridWide,
            ]}
          >
            {RECOVERY_STEPS.map((step) => (
              <View
                key={step.number}
                style={[
                  styles.recoveryStep,

                  desktop &&
                    styles.recoveryStepWide,
                ]}
              >
                <View style={styles.betweenRow}>
                  <View style={styles.recoveryStepIcon}>
                    <Ionicons
                      name={step.icon}
                      size={27}
                      color={PALETTE.lime}
                    />
                  </View>

                  <AppText
                    variant="overline"
                    color="#94A3B8"
                  >
                    {step.number}
                  </AppText>
                </View>

                <AppText
                  variant="h3"
                  color={PALETTE.white}
                >
                  {step.title}
                </AppText>

                <AppText
                  variant="bodySmall"
                  color="#CBD5E1"
                >
                  {step.description}
                </AppText>
              </View>
            ))}
          </View>

          <View style={styles.passportPanel}>
            <View style={styles.passportIcon}>
              <Ionicons
                name="document-text-outline"
                size={35}
                color={PALETTE.lime}
              />
            </View>

            <View style={styles.flex}>
              <AppText
                variant="h3"
                color={PALETTE.white}
              >
                Recovery Passport
              </AppText>

              <AppText
                variant="bodySmall"
                color="#CBD5E1"
              >
                Review the incident, recovery
                actions and recorded verification
                evidence after a supported recovery.
              </AppText>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                openProtectedRoute(
                  "/recovery" as Href
                );
              }}
              style={styles.limeButton}
            >
              <AppText
                variant="label"
                color={PALETTE.navy}
              >
                Explore recovery
              </AppText>

              <Ionicons
                name="arrow-forward"
                size={20}
                color={PALETTE.navy}
              />
            </Pressable>
          </View>

          <AppText
            variant="caption"
            color="#CBD5E1"
          >
            Illustrative workflow. Actual recovery
            execution and verification require the
            configured AutoHeal backend.
          </AppText>
        </LinearGradient>
      </View>
    );
  }

  function renderCustomerExperience() {
    return (
      <View style={styles.experiencePanel}>
        <View style={styles.experienceContent}>
          <AppText
            variant="overline"
            color={PALETTE.teal}
          >
            COMMERCE WITH CONFIDENCE
          </AppText>

          <AppText variant="h2">
            Your shopping journey.
            Your peace of mind.
          </AppText>

          <AppText
            variant="body"
            muted
          >
            Manage orders, explore your wishlist,
            follow recovery incidents and access
            transaction evidence from your account.
          </AppText>

          <View style={styles.wrapRow}>
            <Button
              title={
                auth.isAuthenticated
                  ? "My account"
                  : "Create an account"
              }
              onPress={() => {
                router.push(
                  auth.isAuthenticated
                    ? "/profile" as Href
                    : "/(auth)/register" as Href
                );
              }}
            />

            <Button
              title="Explore products"
              variant="outline"
              onPress={() => {
                scrollToSection("products");
              }}
            />
          </View>
        </View>

        <View style={styles.experienceVisual}>
          <View style={styles.experienceRingOuter} />

          <View style={styles.experienceRingInner} />

          <View style={styles.experienceIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={72}
              color={PALETTE.teal}
            />
          </View>

          <View style={styles.floatingLabel}>
            <Ionicons
              name="pulse"
              size={18}
              color={PALETTE.teal}
            />

            <AppText
              variant="caption"
              color={PALETTE.teal}
            >
              Reliability by design
            </AppText>
          </View>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "bottom"]}
    >
      <Header
        activePage={activePage}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        onNavigate={handleNavigate}
        onSearch={handleSearch}
      />

      {renderFeedback()}

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        <View
          style={[
            styles.mainContent,
            {
              paddingHorizontal:
                desktop ? 40 : 16,
            },
          ]}
        >
          {renderCheckoutNotice()}

          {renderWelcome()}

          <HeroBanner
            onShopNow={() => {
              setActivePage("shop");
              scrollToSection("products");
            }}
            onLearnMore={() => {
              scrollToSection("recovery");
            }}
          />

          <TrustBar />

          <View
            style={styles.section}
            onLayout={(event) => {
              sectionPositions.current.categories =
                event.nativeEvent.layout.y;
            }}
          >
            <CategorySection
              onCategoryPress={handleCategoryPress}
              onViewAll={() => {
                selectCategory(null);
              }}
            />
          </View>

          {renderCollections()}

          {!catalogLoading &&
            !catalogError &&
            featuredProducts.length > 0 && (
          <ProductGrid
            title="Trending right now"
            subtitle="Discover our featured favorites."
            products={featuredProducts.slice(0, 4)}
            wishlistIds={wishlistIds}
            onProductPress={handleProductPress}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            onViewAll={() => {
              setCollection("featured");
              setSelectedCategory(null);
              setSearchQuery("");
              scrollToSection("products");
            }}
          />

          )}

          {renderProductSection()}

          {renderRecoverySection()}

          {renderCustomerExperience()}

          <View style={styles.prototypeNotice}>
            <Ionicons
              name="information-circle-outline"
              size={22}
              color={PALETTE.teal}
            />

            <View style={styles.flex}>
              <AppText
                variant="label"
                color={PALETTE.teal}
              >
                AutoHeal AI — Hackathon Prototype
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                This store uses a live backend
                catalog with simulated commerce.
                Do not enter real
                payment credentials. Live order
                processing and autonomous recovery
                depend on backend configuration.
              </AppText>
            </View>
          </View>
        </View>

        <Footer
          onNavigate={handleFooterNavigate}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: PALETTE.white,
  },

  scrollContent: {
    flexGrow: 1,
  },

  mainContent: {
    width: "100%",
    maxWidth: 1440,
    alignSelf: "center",
    paddingTop: spacing.xl,
    paddingBottom: spacing["4xl"],
    gap: spacing["4xl"],
  },

  section: {
    gap: spacing.xl,
  },

  sectionHeading: {
    gap: spacing.sm,
  },

  flex: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  wrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },

  betweenRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  feedback: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },

  welcomeBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.lg,
    gap: spacing.base,
    backgroundColor: PALETTE.green,
    borderRadius: radius.xl,
  },

  checkoutNotice: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    padding: spacing.lg,
    gap: spacing.base,
    backgroundColor: "#FFF9ED",
    borderWidth: 1,
    borderColor: "#F2DFB5",
    borderRadius: radius.xl,
  },

  noticeIcon: {
    width: 50,
    height: 50,
    borderRadius: radius.lg,
    backgroundColor: PALETTE.white,
    alignItems: "center",
    justifyContent: "center",
  },

  collectionGrid: {
    gap: spacing.base,
  },

  collectionGridWide: {
    flexDirection: "row",
  },

  collectionCard: {
    minHeight: 230,
    borderRadius: radius["3xl"],
    padding: spacing.xl,
    justifyContent: "space-between",
    gap: spacing.xl,
    overflow: "hidden",
  },

  collectionCardWide: {
    flex: 1,
    minWidth: 0,
  },

  collectionOrbit: {
    position: "absolute",
    width: 250,
    height: 250,
    borderRadius: 125,
    borderWidth: 1,
    right: -80,
    bottom: -100,
  },

  collectionTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  collectionIcon: {
    width: 65,
    height: 65,
    borderRadius: radius["2xl"],
    alignItems: "center",
    justifyContent: "center",
  },

  filterPanel: {
    padding: spacing.lg,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor: "#F7F8FA",
  },

  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: PALETTE.white,
  },

  filterChipActive: {
    backgroundColor: PALETTE.teal,
    borderColor: PALETTE.teal,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border.light,
  },

  recoverySection: {
    borderRadius: radius["4xl"],
    padding: spacing.xl,
    gap: spacing["2xl"],
    overflow: "hidden",
  },

  recoveryOrbit: {
    position: "absolute",
    width: 650,
    height: 650,
    borderRadius: 325,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.12)",
    right: -250,
    top: -300,
  },

  recoveryHeading: {
    maxWidth: 760,
    gap: spacing.base,
  },

  recoveryBadge: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },

  recoveryGrid: {
    gap: spacing.base,
  },

  recoveryGridWide: {
    flexDirection: "row",
  },

  recoveryStep: {
    padding: spacing.lg,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor:
      "rgba(255,255,255,0.13)",
    backgroundColor:
      "rgba(255,255,255,0.06)",
    gap: spacing.md,
  },

  recoveryStepWide: {
    flex: 1,
    minWidth: 0,
  },

  recoveryStepIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor:
      "rgba(200,241,105,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  passportPanel: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.35)",
    backgroundColor:
      "rgba(200,241,105,0.06)",
  },

  passportIcon: {
    width: 65,
    height: 65,
    borderRadius: radius.xl,
    backgroundColor:
      "rgba(200,241,105,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  limeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: PALETTE.lime,
    gap: spacing.sm,
  },

  experiencePanel: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    backgroundColor: PALETTE.cream,
    borderRadius: radius["3xl"],
    padding: spacing.xl,
    gap: spacing.xl,
    overflow: "hidden",
  },

  experienceContent: {
    flexGrow: 1,
    flexBasis: 320,
    minWidth: 0,
    gap: spacing.base,
  },

  experienceVisual: {
    flexGrow: 1,
    flexBasis: 220,
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  experienceRingOuter: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: "#D3E5DA",
  },

  experienceRingInner: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: "#B8D6C5",
  },

  experienceIcon: {
    width: 135,
    height: 135,
    borderRadius: 68,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E1F0E6",
  },

  floatingLabel: {
    position: "absolute",
    bottom: 12,
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: PALETTE.white,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  prototypeNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: PALETTE.green,
  },

  pressed: {
    opacity: 0.8,
  },
});