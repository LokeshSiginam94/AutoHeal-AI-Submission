import React, { useState } from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

import Logo from "../src/components/common/Logo";
import AppText from "../src/components/common/AppText";
import Button from "../src/components/common/Button";

import Container from "../src/components/layout/Container";

import CartItem from "../src/components/cart/CartItem";
import CouponInput from "../src/components/cart/CouponInput";
import CartSummary from "../src/components/cart/CartSummary";

import { useCartStore } from "../src/store/cartStore";

import {
  useCatalogCache,
  refreshLiveCatalog,
} from "../src/store/catalogCache";
import { useCheckoutStore } from "../src/store/checkoutStore";
import { useWishlistStore } from "../src/store/wishlistStore";

import { useResponsive } from "../src/hooks/useResponsive";

import {
  colors,
  spacing,
  radius,
} from "../src/theme";

export default function CartScreen() {
  const router = useRouter();

  const catalogStatus = useCatalogCache(
    (state) => state.status
  );

  const catalogProducts = useCatalogCache(
    (state) => state.products
  );

  const { width } = useResponsive();

  const desktopLayout = width >= 1100;

  const [feedback, setFeedback] =
    useState<string | null>(null);

  const [
    showClearConfirmation,
    setShowClearConfirmation,
  ] = useState(false);

  // Cart state

  const items = useCartStore(
    (state) => state.items
  );

  const cartHydrated = useCartStore(
    (state) => state.hasHydrated
  );

  const clearCart = useCartStore(
    (state) => state.clearCart
  );

  // Wishlist state

  const wishlistItems = useWishlistStore(
    (state) => state.items
  );

  // Checkout state

  const checkoutHydrated = useCheckoutStore(
    (state) => state.hasHydrated
  );

  const checkoutStatus = useCheckoutStore(
    (state) => state.status
  );

  const checkoutStep = useCheckoutStore(
    (state) => state.step
  );

  const idempotencyKey = useCheckoutStore(
    (state) => state.idempotencyKey
  );

  const removeCoupon = useCheckoutStore(
    (state) => state.removeCoupon
  );

  const resetCheckout = useCheckoutStore(
    (state) => state.resetCheckout
  );

  const revalidateCoupon = useCheckoutStore(
    (state) => state.revalidateCoupon
  );

  // Derived cart state

  const isHydrated =
    cartHydrated &&
    checkoutHydrated;

  const isProcessing =
    checkoutStatus === "processing";

  const isRecovering =
    checkoutStatus === "recovering";

  const isCompleted =
    checkoutStatus === "completed";

  const hasUnresolvedCheckout =
    checkoutStatus === "failed" &&
    idempotencyKey !== null;

  const isLocked =
    isProcessing ||
    isRecovering ||
    isCompleted ||
    hasUnresolvedCheckout;

  const cartProducts =
    useCartStore
      .getState()
      .getCartProducts();

  const totalQuantity =
    items.reduce(
      (total, item) =>
        total + item.quantity,
      0
    );

  const hasItems =
    cartProducts.length > 0;

  const catalogReady =
    catalogStatus === "ready";

  const unavailableItems = items.filter((item) => {

    const product =
      catalogProducts[item.productId];

    return (
      !product ||
      product.status !== "active" ||
      product.stock < item.quantity
    );

  });

  const hasUnavailableItems =
    unavailableItems.length > 0;

  const checkoutDisabled =
    isLocked ||
    !catalogReady ||
    hasUnavailableItems;

  const wishlistCount =
    wishlistItems.length;

  // Navigation

  function handleContinueShopping() {
    router.push("/");
  }

  function handleBack() {
    if (router.canGoBack()) {
      router.back();

      return;
    }

    router.replace("/");
  }

  // Revalidate coupon after item removal

  function handleItemRemoved() {
    const result =
      revalidateCoupon();

    setFeedback(
      result.success
        ? null
        : result.message
    );
  }

  // Clear cart safely

  function handleClearCart() {
    const checkout =
      useCheckoutStore.getState();

    const transactionLocked =
      checkout.status === "processing" ||
      checkout.status === "recovering" ||
      checkout.status === "completed" ||
      (
        checkout.status === "failed" &&
        checkout.idempotencyKey !== null
      );

    if (
      !isHydrated ||
      transactionLocked
    ) {
      setFeedback(
        "Your cart cannot be cleared while checkout is locked."
      );

      return;
    }

    clearCart();

    removeCoupon();

    resetCheckout();

    setShowClearConfirmation(false);

    setFeedback(null);
  }

  // Connect cart to checkout

  function handleCheckout() {
    setFeedback(null);

    const cart =
      useCartStore.getState();

    const checkout =
      useCheckoutStore.getState();

    if (
      !cart.hasHydrated ||
      !checkout.hasHydrated
    ) {
      setFeedback(
        "Your shopping cart is still loading."
      );

      return;
    }

    if (
      checkout.status === "processing" ||
      checkout.status === "recovering" ||
      checkout.status === "completed"
    ) {
      router.push("/checkout");

      return;
    }

    if (
      checkout.status === "failed" &&
      checkout.idempotencyKey !== null
    ) {
      setFeedback(
        "Your previous checkout requires reconciliation before another order can be placed."
      );

      return;
    }

    if (
      useCatalogCache.getState().status !== "ready"
    ) {
      setFeedback(
        "Live product information is not ready. Please retry."
      );

      return;
    }

    const liveProducts =
      useCatalogCache.getState().products;

    const unavailable = cart.items.some((item) => {

      const product =
        liveProducts[item.productId];

      return (
        !product ||
        product.status !== "active" ||
        product.stock < item.quantity
      );

    });

    if (unavailable) {
      setFeedback(
        "Some products are unavailable in the requested quantity. Please update your cart."
      );

      return;
    }

    const cartValidation =
      cart.validateCart();

    if (!cartValidation.success) {
      setFeedback(
        cartValidation.message
      );

      return;
    }

    if (
      cart.getCartProducts().length === 0
    ) {
      setFeedback(
        "Your shopping cart is empty."
      );

      return;
    }

    const couponValidation =
      checkout.revalidateCoupon();

    if (!couponValidation.success) {
      setFeedback(
        couponValidation.message
      );

      return;
    }

    // Start checkout from the cart stage.
    // This preserves valid coupon details.

    if (checkout.step !== "cart") {
      checkout.setStep("cart");
    }

    const nextResult =
      useCheckoutStore
        .getState()
        .nextStep();

    if (!nextResult.success) {
      setFeedback(
        nextResult.message
      );

      return;
    }

    // Navigate to the connected
    // delivery, payment and review flow.

    router.push("/checkout");
  }

  function handleResumeCheckout() {
    router.push("/checkout");
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "bottom"]}
    >
      {/* Shopping cart header */}

      <View style={styles.header}>
        <Container>
          <View style={styles.headerInner}>
            <View style={styles.headerLeft}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={handleBack}
                style={styles.backButton}
              >
                <Ionicons
                  name="arrow-back"
                  size={23}
                  color="#122339"
                />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="AutoHeal homepage"
                onPress={
                  handleContinueShopping
                }
              >
                <Logo />
              </Pressable>
            </View>

            <View style={styles.headerRight}>
              {width >= 600 && (
                <View style={styles.headerLabel}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={22}
                    color="#176B60"
                  />

                  <AppText
                    variant="label"
                    color="#176B60"
                  >
                    Intelligent shopping
                  </AppText>
                </View>
              )}

              <View style={styles.bagButton}>
                <Ionicons
                  name="bag-handle-outline"
                  size={25}
                  color="#122339"
                />

                {totalQuantity > 0 && (
                  <View style={styles.bagBadge}>
                    <AppText
                      variant="caption"
                      color="#FFFFFF"
                    >
                      {totalQuantity}
                    </AppText>
                  </View>
                )}
              </View>
            </View>
          </View>
        </Container>
      </View>

      {/* Shopping cart content */}

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={
          styles.scrollContent
        }
      >
        <Container maxWidth={1280}>
          <View style={styles.pageContent}>
            {/* Breadcrumb */}

            <View style={styles.breadcrumb}>
              <Pressable
                onPress={
                  handleContinueShopping
                }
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
                color="#176B60"
              >
                Shopping cart
              </AppText>
            </View>

            {/* Page heading */}

            <View style={styles.pageHeading}>
              <View style={styles.eyebrow}>
                <Ionicons
                  name="bag-check-outline"
                  size={18}
                  color="#176B60"
                />

                <AppText
                  variant="overline"
                  color="#176B60"
                >
                  YOUR SHOPPING JOURNEY
                </AppText>
              </View>

              <AppText variant="h1">
                Good choices. Great cart.
              </AppText>

              <AppText
                variant="body"
                muted
              >
                Review your favourites,
                unlock exclusive rewards
                and continue to checkout.
              </AppText>
            </View>

            {/* Checkout journey preview */}

            <View style={styles.journeyCard}>
              {(
                [
                  {
                    title: "Cart",
                    icon: "bag-handle-outline",
                  },
                  {
                    title: "Delivery",
                    icon: "location-outline",
                  },
                  {
                    title: "Payment",
                    icon: "card-outline",
                  },
                  {
                    title: "Review",
                    icon: "receipt-outline",
                  },
                ] as const
              ).map((stage, index) => (
                <React.Fragment
                  key={stage.title}
                >
                  {index > 0 && (
                    <View
                      style={styles.journeyConnector}
                    />
                  )}

                  <View style={styles.journeyStep}>
                    <View
                      style={[
                        styles.journeyIcon,
                        index === 0 &&
                          styles.activeJourneyIcon,
                      ]}
                    >
                      <Ionicons
                        name={stage.icon}
                        size={width < 480 ? 18 : 23}
                        color={
                          index === 0
                            ? "#FFFFFF"
                            : colors.text.muted
                        }
                      />
                    </View>

                    <AppText
                      variant="caption"
                      align="center"
                      color={
                        index === 0
                          ? "#176B60"
                          : colors.text.muted
                      }
                    >
                      {stage.title}
                    </AppText>
                  </View>
                </React.Fragment>
              ))}
            </View>

            {/* Loading state */}

            {!isHydrated ? (
              <View style={styles.emptyCard}>
                <ActivityIndicator
                  size="large"
                  color="#176B60"
                />

                <AppText variant="h3">
                  Restoring your shopping cart
                </AppText>

                <AppText
                  variant="bodySmall"
                  muted
                  align="center"
                >
                  Loading your saved products
                  and checkout preferences.
                </AppText>
              </View>
            ) : (
              <>
                {/* Existing checkout notice */}

                {isLocked && (
                  <View style={styles.lockCard}>
                    <View style={styles.lockIcon}>
                      <Ionicons
                        name={
                          isRecovering
                            ? "pulse-outline"
                            : isCompleted
                              ? "checkmark-done-outline"
                              : "lock-closed-outline"
                        }
                        size={29}
                        color="#B7791F"
                      />
                    </View>

                    <View style={styles.flexContent}>
                      <AppText
                        variant="h4"
                        color="#B7791F"
                      >
                        {isRecovering
                          ? "AutoHeal recovery in progress"
                          : isProcessing
                            ? "Checkout is processing"
                            : isCompleted
                              ? "Checkout marked complete"
                              : "Transaction reconciliation required"}
                      </AppText>

                      <AppText
                        variant="bodySmall"
                        muted
                      >
                        Cart modifications are
                        restricted while your
                        existing checkout state
                        remains locked.
                      </AppText>

                      <AppText
                        variant="caption"
                        muted
                      >
                        Current stage:{" "}
                        {checkoutStep}
                      </AppText>

                      <Button
                        title="View existing checkout"
                        variant="outline"
                        size="sm"
                        onPress={
                          handleResumeCheckout
                        }
                      />
                    </View>
                  </View>
                )}

                {/* Global feedback */}

                {feedback && (
                  <View style={styles.errorCard}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={23}
                      color={colors.status.error}
                    />

                    <AppText
                      variant="bodySmall"
                      color={colors.status.error}
                      style={{ flex: 1 }}
                    >
                      {feedback}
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
                        size={21}
                        color={colors.status.error}
                      />
                    </Pressable>
                  </View>
                )}

                {/* Live catalog synchronization */}

                {!catalogReady && (
                  <View style={styles.emptyCard}>

                    {catalogStatus !== "error" && (
                      <ActivityIndicator
                        size="large"
                        color="#176B60"
                      />
                    )}

                    <AppText
                      variant="h3"
                      align="center"
                    >
                      {catalogStatus === "error"
                        ? "Live catalog unavailable"
                        : "Synchronizing your cart"}
                    </AppText>

                    <AppText
                      variant="bodySmall"
                      muted
                      align="center"
                    >
                      Your saved products are safe.
                      We are checking current prices
                      and availability.
                    </AppText>

                    {catalogStatus === "error" && (
                      <Button
                        title="Retry synchronization"
                        onPress={() => {
                          void refreshLiveCatalog()
                            .catch(() => {});
                        }}
                      />
                    )}

                  </View>
                )}

                {catalogReady &&
                  hasUnavailableItems && (
                    <View style={styles.errorCard}>

                      <View style={styles.flexContent}>

                        <AppText
                          variant="h4"
                          color={colors.status.error}
                        >
                          Some products need attention
                        </AppText>

                        <AppText
                          variant="bodySmall"
                          muted
                        >
                          Update unavailable quantities
                          or remove unavailable products
                          before checkout.
                        </AppText>

                        {unavailableItems.map((item) => (
                          <View key={item.productId}>

                            <AppText variant="label">
                              {catalogProducts[item.productId]
                                ?.name ?? item.productId}
                            </AppText>

                            {!isLocked && (
                              <Button
                                title="Remove item"
                                variant="outline"
                                size="sm"
                                onPress={() => {

                                  const checkout =
                                    useCheckoutStore.getState();

                                  if (
                                    checkout.status === "processing" ||
                                    checkout.status === "recovering" ||
                                    checkout.status === "completed" ||
                                    (
                                      checkout.status === "failed" &&
                                      checkout.idempotencyKey !== null
                                    )
                                  ) {
                                    return;
                                  }

                                  useCartStore
                                    .getState()
                                    .removeItem(item.productId);

                                  handleItemRemoved();

                                }}
                              />
                            )}

                          </View>
                        ))}

                      </View>

                    </View>
                  )}

                {/* Empty shopping cart */}

                {!catalogReady ? null : !hasItems ? (
                  <View style={styles.emptyCard}>
                    <View style={styles.emptyIcon}>
                      <Ionicons
                        name="bag-handle-outline"
                        size={58}
                        color="#176B60"
                      />
                    </View>

                    <AppText
                      variant="h2"
                      align="center"
                    >
                      Your cart is waiting.
                    </AppText>

                    <AppText
                      variant="body"
                      muted
                      align="center"
                      style={styles.emptyDescription}
                    >
                      Discover something you love.
                      Your next favourite product
                      is just a few clicks away.
                    </AppText>

                    {wishlistCount > 0 && (
                      <View style={styles.wishlistNotice}>
                        <Ionicons
                          name="heart-outline"
                          size={20}
                          color="#176B60"
                        />

                        <AppText
                          variant="bodySmall"
                          color="#176B60"
                        >
                          {wishlistCount} saved{" "}
                          {wishlistCount === 1
                            ? "favourite"
                            : "favourites"}{" "}
                          in your wishlist
                        </AppText>
                      </View>
                    )}

                    <Button
                      title="Explore collection"
                      size="lg"
                      onPress={
                        handleContinueShopping
                      }
                      rightIcon={
                        <Ionicons
                          name="arrow-forward"
                          size={21}
                          color="#FFFFFF"
                        />
                      }
                    />
                  </View>
                ) : (
                  <View
                    style={[
                      styles.cartLayout,
                      !desktopLayout &&
                        styles.mobileLayout,
                    ]}
                  >
                    {/* Main cart column */}

                    <View style={styles.mainColumn}>
                      <View style={styles.productsCard}>
                        <View style={styles.productsHeader}>
                          <View style={styles.flexContent}>
                            <AppText variant="h3">
                              Your selected products
                            </AppText>

                            <AppText
                              variant="bodySmall"
                              muted
                            >
                              {totalQuantity}{" "}
                              {totalQuantity === 1
                                ? "item"
                                : "items"}{" "}
                              in your shopping cart
                            </AppText>
                          </View>

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Clear shopping cart"
                            disabled={isLocked}
                            onPress={() =>
                              setShowClearConfirmation(
                                true
                              )
                            }
                            style={[
                              styles.clearButton,
                              isLocked &&
                                styles.disabled,
                            ]}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={18}
                              color={colors.status.error}
                            />

                            <AppText
                              variant="caption"
                              color={colors.status.error}
                            >
                              Clear cart
                            </AppText>
                          </Pressable>
                        </View>

                        {/* Clear cart confirmation */}

                        {showClearConfirmation &&
                          !isLocked && (
                            <View style={styles.confirmationCard}>
                              <AppText variant="h4">
                                Clear your shopping cart?
                              </AppText>

                              <AppText
                                variant="bodySmall"
                                muted
                              >
                                All products and
                                applied coupon rewards
                                will be removed.
                              </AppText>

                              <View style={styles.confirmationActions}>
                                <Button
                                  title="Keep products"
                                  variant="outline"
                                  size="sm"
                                  onPress={() =>
                                    setShowClearConfirmation(
                                      false
                                    )
                                  }
                                />

                                <Button
                                  title="Clear cart"
                                  variant="danger"
                                  size="sm"
                                  onPress={
                                    handleClearCart
                                  }
                                />
                              </View>
                            </View>
                          )}

                        {/* Cart products */}

                        {cartProducts.map(
                          ({
                            product,
                            quantity,
                          }) => (
                            <CartItem
                              key={product.id}
                              product={product}
                              quantity={quantity}
                              disabled={isLocked}
                              onRemove={
                                handleItemRemoved
                              }
                            />
                          )
                        )}

                        <Pressable
                          accessibilityRole="button"
                          onPress={
                            handleContinueShopping
                          }
                          style={styles.continueShopping}
                        >
                          <Ionicons
                            name="arrow-back"
                            size={19}
                            color="#176B60"
                          />

                          <AppText
                            variant="label"
                            color="#176B60"
                          >
                            Continue shopping
                          </AppText>
                        </Pressable>
                      </View>

                      {/* Exclusive coupon rewards */}

                      <CouponInput
                        disabled={isLocked}
                      />

                      {/* AutoHeal protection architecture */}

                      <LinearGradient
                        colors={[
                          "#0B1829",
                          "#122339",
                          "#176B60",
                        ]}
                        start={{
                          x: 0,
                          y: 0,
                        }}
                        end={{
                          x: 1,
                          y: 1,
                        }}
                        style={styles.protectionCard}
                      >
                        <View
                          pointerEvents="none"
                          style={styles.decorativeCircle}
                        />

                        <View style={styles.protectionHeader}>
                          <View style={styles.protectionIcon}>
                            <Ionicons
                              name="shield-checkmark-outline"
                              size={32}
                              color="#C8F169"
                            />
                          </View>

                          <View style={styles.flexContent}>
                            <AppText
                              variant="overline"
                              color="#C8F169"
                            >
                              AUTOHEAL INTELLIGENCE
                            </AppText>

                            <AppText
                              variant="h3"
                              color="#FFFFFF"
                            >
                              Shop with confidence.
                            </AppText>
                          </View>
                        </View>

                        <AppText
                          variant="bodySmall"
                          color="#D5E4E1"
                        >
                          Designed to protect
                          shopping workflows from
                          unexpected interruptions
                          through controlled,
                          transparent recovery.
                        </AppText>

                        <View style={styles.protectionFeatures}>
                          {(
                            [
                              {
                                icon: "bag-check-outline",
                                title: "Cart integrity",
                                description:
                                  "Local product and quantity checks",
                              },
                              {
                                icon: "finger-print-outline",
                                title: "Payment integrity",
                                description:
                                  "Planned server-side idempotency",
                              },
                              {
                                icon: "pulse-outline",
                                title: "Intelligent recovery",
                                description:
                                  "Planned autonomous failure handling",
                              },
                              {
                                icon: "document-text-outline",
                                title: "Recovery Passport",
                                description:
                                  "Planned recovery audit record",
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
                                  size={23}
                                  color="#C8F169"
                                />
                              </View>

                              <View style={styles.flexContent}>
                                <AppText
                                  variant="label"
                                  color="#FFFFFF"
                                >
                                  {feature.title}
                                </AppText>

                                <AppText
                                  variant="caption"
                                  color="#D5E4E1"
                                >
                                  {feature.description}
                                </AppText>
                              </View>
                            </View>
                          ))}
                        </View>

                        <View style={styles.protectionDivider} />

                        <AppText
                          variant="caption"
                          color="#D5E4E1"
                        >
                          Checkout pricing and transaction integrity are verified by the server. Eligible simulated failures can enter autonomous recovery.
                        </AppText>
                      </LinearGradient>
                    </View>

                    {/* Order summary sidebar */}

                    <View
                      style={[
                        styles.sidebar,
                        !desktopLayout &&
                          styles.mobileSidebar,
                      ]}
                    >
                      <CartSummary
                        onCheckout={
                          handleCheckout
                        }
                        onContinueShopping={
                          handleContinueShopping
                        }
                        disabled={checkoutDisabled}
                        buttonTitle="Proceed to checkout"
                        showCheckoutButton
                      />

                      {/* Payment methods preview */}

                      <View style={styles.paymentCard}>
                        <View style={styles.paymentHeading}>
                          <Ionicons
                            name="card-outline"
                            size={23}
                            color="#176B60"
                          />

                          <AppText variant="h4">
                            Flexible payment options
                          </AppText>
                        </View>

                        <View style={styles.paymentMethods}>
                          {(
                            [
                              {
                                icon: "qr-code-outline",
                                label: "UPI",
                              },
                              {
                                icon: "card-outline",
                                label: "Cards",
                              },
                              {
                                icon: "business-outline",
                                label: "Banking",
                              },
                              {
                                icon: "wallet-outline",
                                label: "Wallets",
                              },
                              {
                                icon: "cash-outline",
                                label: "COD",
                              },
                            ] as const
                          ).map((method) => (
                            <View
                              key={method.label}
                              style={styles.paymentMethod}
                            >
                              <Ionicons
                                name={method.icon}
                                size={22}
                                color="#176B60"
                              />

                              <AppText
                                variant="caption"
                                muted
                              >
                                {method.label}
                              </AppText>
                            </View>
                          ))}
                        </View>

                        <AppText
                          variant="caption"
                          muted
                        >
                          Select your preferred
                          demonstration payment
                          method during checkout.
                        </AppText>
                      </View>

                      {/* Prototype environment */}

                      <View style={styles.demoCard}>
                        <Ionicons
                          name="flask-outline"
                          size={25}
                          color="#2563EB"
                        />

                        <View style={styles.flexContent}>
                          <AppText
                            variant="label"
                            color="#2563EB"
                          >
                            Prototype environment
                          </AppText>

                          <AppText
                            variant="caption"
                            muted
                          >
                            No real payments are
                            collected. Use fictional
                            details when testing.
                          </AppText>
                        </View>
                      </View>
                    </View>
                  </View>
                )}
              </>
            )}

            {/* Cart footer */}

            <View style={styles.footer}>
              <Logo />

              <AppText
                variant="caption"
                muted
                align="center"
              >
                AutoHeal Shop · Good things.
                Zero worries.
              </AppText>

              <AppText
                variant="caption"
                muted
                align="center"
              >
                Intelligent workflow reliability
                demonstration.
              </AppText>
            </View>
          </View>
        </Container>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F7F8FA",
  },

  header: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor:
      colors.border.light,
  },

  headerInner: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.base,
  },

  headerLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      colors.background.secondary,
  },

  bagButton: {
    position: "relative",
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      colors.background.secondary,
  },

  bagBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#176B60",
  },

  scrollContent: {
    flexGrow: 1,
  },

  pageContent: {
    paddingTop: spacing.xl,
    paddingBottom: spacing["2xl"],
    gap: spacing.xl,
  },

  breadcrumb: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  pageHeading: {
    gap: spacing.sm,
  },

  eyebrow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },

  journeyCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
  },

  journeyStep: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: spacing.sm,
  },

  journeyIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      colors.background.secondary,
  },

  activeJourneyIcon: {
    backgroundColor: "#176B60",
  },

  journeyConnector: {
    flex: 0.5,
    height: 2,
    marginTop: 21,
    borderRadius: radius.full,
    backgroundColor:
      colors.border.default,
  },

  cartLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.xl,
  },

  mobileLayout: {
    flexDirection: "column",
    alignItems: "stretch",
  },

  mainColumn: {
    flex: 1,
    minWidth: 0,
    gap: spacing.lg,
  },

  sidebar: {
    width: 360,
    gap: spacing.lg,
  },

  mobileSidebar: {
    width: "100%",
  },

  productsCard: {
    padding: spacing.lg,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
  },

  productsHeader: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
    paddingBottom: spacing.md,
  },

  flexContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.sm,
  },

  clearButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: "#FFF0F0",
  },

  confirmationCard: {
    padding: spacing.base,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: "#F2CACA",
    borderRadius: radius.lg,
    backgroundColor: "#FFF5F5",
  },

  confirmationActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  continueShopping: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },

  emptyCard: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing["3xl"],
    gap: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor: "#FFFFFF",
  },

  emptyIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF5EF",
  },

  emptyDescription: {
    maxWidth: 440,
  },

  wishlistNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
  },

  lockCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "#F2D9A7",
    borderRadius: radius.xl,
    backgroundColor: "#FFF7E6",
  },

  lockIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8E8C7",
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

  protectionCard: {
    position: "relative",
    overflow: "hidden",
    padding: spacing.xl,
    gap: spacing.base,
    borderRadius: radius["2xl"],
  },

  decorativeCircle: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    top: -120,
    right: -80,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.12)",
    backgroundColor:
      "rgba(200,241,105,0.05)",
  },

  protectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  protectionIcon: {
    width: 58,
    height: 58,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      "rgba(200,241,105,0.12)",
  },

  protectionFeatures: {
    gap: spacing.md,
  },

  protectionFeature: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor:
      "rgba(255,255,255,0.06)",
  },

  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      "rgba(200,241,105,0.10)",
  },

  protectionDivider: {
    height: 1,
    backgroundColor:
      "rgba(255,255,255,0.15)",
  },

  paymentCard: {
    padding: spacing.lg,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
    backgroundColor: "#FFFFFF",
  },

  paymentHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  paymentMethods: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  paymentMethod: {
    flexGrow: 1,
    minWidth: 52,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.md,
    backgroundColor:
      colors.background.secondary,
  },

  demoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    borderRadius: radius.xl,
    backgroundColor: "#EFF6FF",
  },

  footer: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingTop: spacing["2xl"],
    paddingBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor:
      colors.border.light,
  },

  disabled: {
    opacity: 0.45,
  },
});