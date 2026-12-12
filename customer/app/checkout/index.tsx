import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Modal,
  useWindowDimensions,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, type Href } from "expo-router";

import {
  getRecoveryIncident,
  getRecoveryStatus,
} from "../../src/services/api/recoveryService";

import Logo from "../../src/components/common/Logo";
import AppText from "../../src/components/common/AppText";
import Button from "../../src/components/common/Button";
import Container from "../../src/components/layout/Container";

import CheckoutProgress from "../../src/components/checkout/CheckoutProgress";
import AddressForm from "../../src/components/checkout/AddressForm";
import PaymentMethodSelector from "../../src/components/checkout/PaymentMethodSelector";
import OrderReview from "../../src/components/checkout/OrderReview";
import CartSummary from "../../src/components/cart/CartSummary";

import {
  AuthGuard,
  useAuth,
} from "../../src/context/AuthContext";

import { useCartStore } from "../../src/store/cartStore";

import {
  useCatalogCache,
  refreshLiveCatalog,
} from "../../src/store/catalogCache";

import {
  checkProductAvailability,
} from "../../src/services/api/productService";

import {
  useCheckoutStore,
  selectCheckoutLocked,
} from "../../src/store/checkoutStore";

import { useOrderStore } from "../../src/store/orderStore";

import {
  executeCheckout,
  refreshCheckoutStatus,
  reconcileCheckout,
} from "../../src/services/api/checkoutService";

import {
  getAddresses,
  createAddress,
  checkAddressServiceability,
} from "../../src/services/api/addressService";

import {
  useLiveRecoveryIncident,
} from "../../src/hooks/useRecoveryRealtime";

import {
  useDeliveryServiceability,
} from "../../src/hooks/useDeliveryServiceability";

import type {
  ShippingAddress,
} from "../../src/types/order";

import type {
  CreateAddressRequest,
} from "../../src/types/user";

import type {
  CheckoutStep,
} from "../../src/store/checkoutStore";

import {
  formatCurrency,
} from "../../src/utils/format";

const PALETTE = {
  navy: "#122339",
  dark: "#0B1829",
  teal: "#176B60",
  lime: "#C8F169",
  white: "#FFFFFF",
  background: "#F7F8FA",
  green: "#EAF5EF",
  muted: "#718096",
  border: "#E8ECF0",
  error: "#C53030",
  warning: "#B7791F",
  purple: "#7C3AED",
};

const STEP_INFO: Record<
  CheckoutStep,
  {
    title: string;
    description: string;
  }
> = {
  cart: {
    title: "Ready to checkout",
    description:
      "Review your cart before continuing.",
  },
  address: {
    title: "Where should we deliver?",
    description:
      "Choose a saved address or add a new one.",
  },
  payment: {
    title: "Choose your payment method",
    description:
      "Select how you would like to pay.",
  },
  review: {
    title: "One final checkpoint",
    description:
      "Review your details before placing your order.",
  },
  processing: {
    title: "Processing your order",
    description:
      "Your transaction is being checked.",
  },
  recovery: {
    title: "AutoHeal is working for you",
    description:
      "Track the recovery of your interrupted checkout.",
  },
  completed: {
    title: "Your order is confirmed",
    description:
      "Your checkout has been completed.",
  },
};

function getErrorMessage(
  error: unknown
): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function RecoveryMonitor({
  incidentId,
}: {
  incidentId: string;
}) {
  const recovery =
    useLiveRecoveryIncident(incidentId);

  const router = useRouter();

  const progress = Math.max(
    0,
    Math.min(
      100,
      recovery.progress ?? 0
    )
  );

  const progressWidth:
    `${number}%` = `${progress}%`;

  return (
    <View style={styles.card}>
      <View style={styles.recoveryIcon}>
        <Ionicons
          name="pulse-outline"
          size={36}
          color={PALETTE.purple}
        />
      </View>

      <AppText
        variant="overline"
        color={PALETTE.purple}
      >
        AUTOHEAL RECOVERY
      </AppText>

      <AppText variant="h2">
        {recovery.incident?.title ??
          "Checking recovery status"}
      </AppText>

      <AppText variant="body" muted>
        {recovery.incident?.customerMessage ??
          "We are waiting for recovery information from the server."}
      </AppText>

      <View style={styles.between}>
        <AppText variant="label">
          Recovery progress
        </AppText>

        <AppText
          variant="label"
          color={PALETTE.purple}
        >
          {progress}%
        </AppText>
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: progressWidth,
            },
          ]}
        />
      </View>

      {recovery.loading && (
        <ActivityIndicator
          color={PALETTE.purple}
        />
      )}

      {recovery.error && (
        <AppText
          variant="bodySmall"
          color={PALETTE.error}
        >
          {recovery.error}
        </AppText>
      )}

      <Button
        title="Refresh recovery"
        variant="outline"
        fullWidth
        onPress={() => {
          void recovery.refreshIncident();
        }}
      />

      <Button
        title="View recovery details"
        variant="outline"
        fullWidth
        onPress={() => {
          router.push({
            pathname: "/recovery/[id]",
            params: {
              id: incidentId,
            },
          } as Href);
        }}
      />
    </View>
  );
}

function CheckoutContent({
  customerId,
}: {
  customerId: string;
}) {
  const router = useRouter();

  const { width } =
    useWindowDimensions();

  const desktop = width >= 1100;

  const scrollRef =
    useRef<ScrollView>(null);

  const submissionLock =
    useRef(false);

  const [notificationIncident, setNotificationIncident] =
    useState<string | null>(null);

  const [recoveryNotice, setRecoveryNotice] =
    useState<"payment_confirmed" | "generic" | null>(null);

  const [feedback, setFeedback] =
    useState<string | null>(null);

  const [busy, setBusy] =
    useState(false);

  const [addressesLoading, setAddressesLoading] =
    useState(false);

  const [addresses, setAddresses] =
    useState<ShippingAddress[]>([]);

  const [showAddressForm, setShowAddressForm] =
    useState(false);

  const [addressError, setAddressError] =
    useState<string | null>(null);

  const catalogStatus = useCatalogCache(
    (state) => state.status
  );

  const catalogProducts = useCatalogCache(
    (state) => state.products
  );

  const cartItems = useCartStore(
    (state) => state.items
  );

  const catalogReady =
    catalogStatus === "ready";

  const unavailableItems = cartItems.filter((item) => {

    const product =
      catalogProducts[item.productId];

    return (
      !product ||
      product.status !== "active" ||
      product.stock < item.quantity
    );

  });

  const cartHydrated = useCartStore(
    (state) => state.hasHydrated
  );

  const checkout = useCheckoutStore();

  const orderHydrated = useOrderStore(
    (state) => state.hasHydrated
  );

  const orderCustomerId = useOrderStore(
    (state) => state.customerId
  );

  const transactions = useOrderStore(
    (state) => state.transactions
  );

  const legacyTransactions = useOrderStore(
    (state) =>
      state.requiresLegacyReconciliation
  );

  const checkoutLocked = useCheckoutStore(
    selectCheckoutLocked
  );

  const ready =
    cartHydrated &&
    checkout.hasHydrated &&
    orderHydrated &&
    checkout.customerId === customerId &&
    orderCustomerId === customerId;

  const unresolved =
    transactions.find(
      (transaction) =>
        transaction.status === "pending" ||
        transaction.status === "processing" ||
        transaction.status === "recovering" ||
        transaction.status ===
          "reconciliation_required"
    );

  const legacyBlocked =
    checkout.requiresLegacyReconciliation ||
    legacyTransactions;

  const locked =
    checkoutLocked ||
    Boolean(unresolved) ||
    legacyBlocked;

  const transactionKey =
    unresolved?.idempotencyKey ??
    checkout.idempotencyKey;

  const incidentId =
    unresolved?.recoveryId ??
    checkout.recoveryId;

  const summary =
    checkout.getSummary();

  const quantity =
    cartItems.reduce(
      (total, item) =>
        total + item.quantity,
      0
    );

  const activeStep: CheckoutStep =
    checkout.status === "completed"
      ? "completed"
      : checkout.status === "recovering" ||
          unresolved?.status === "recovering"
        ? "recovery"
        : checkout.status === "processing" ||
            Boolean(unresolved)
          ? "processing"
          : checkout.step;

  useEffect(() => {
    if (
      ready &&
      !legacyBlocked &&
      incidentId &&
      (
        activeStep === "recovery" ||
        checkout.status === "recovering" ||
        unresolved?.status === "recovering"
      )
    ) {
      setNotificationIncident(incidentId);
      setRecoveryNotice((previous) =>
        previous ?? "generic"
      );
    }
  }, [
    ready,
    legacyBlocked,
    incidentId,
    activeStep,
    checkout.paymentMethod,
  ]);

  const info =
    STEP_INFO[activeStep];

  const delivery = useDeliveryServiceability({
    postalCode: checkout.shippingAddress?.postalCode,
    enabled:
      ready &&
      !locked &&
      activeStep !== "completed" &&
      checkout.shippingAddress?.userId === customerId,
  });

  function verifyDeliverySelection(
    requirePayment = false
  ): boolean {
    const current = useCheckoutStore.getState();

    if (
      current.customerId !== customerId ||
      !current.shippingAddress ||
      current.shippingAddress.userId !== customerId
    ) {
      setFeedback("Please select your delivery address.");
      return false;
    }

    if (
      !delivery.canContinue ||
      delivery.postalCode !==
        current.shippingAddress.postalCode.trim()
    ) {
      setFeedback(delivery.message);
      return false;
    }

    if (requirePayment) {
      if (!current.paymentMethod) {
        setFeedback("Please select a payment method.");
        return false;
      }

      if (
        current.paymentMethod === "cash_on_delivery" &&
        !delivery.cashOnDeliveryAvailable
      ) {
        setFeedback(
          "Cash on Delivery is unavailable for this PIN code. Choose an online payment method."
        );
        return false;
      }
    }

    return true;
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({
      y: 0,
      animated: false,
    });
  }, [activeStep]);

  useEffect(() => {
    if (
      !ready ||
      locked ||
      cartItems.length === 0
    ) {
      return;
    }

    const current =
      useCheckoutStore.getState();

    if (current.step === "cart") {
      const result =
        current.nextStep();

      if (!result.success) {
        setFeedback(result.message);
      }

      return;
    }

    if (
      !current.shippingAddress &&
      (
        current.step === "payment" ||
        current.step === "review"
      )
    ) {
      current.setStep("address");
      return;
    }

    if (
      current.step === "review" &&
      !current.paymentMethod
    ) {
      current.setStep("payment");
    }
  }, [
    ready,
    locked,
    cartItems.length,
    checkout.step,
    checkout.shippingAddress,
    checkout.paymentMethod,
  ]);

  useEffect(() => {
    if (
      !ready ||
      locked ||
      activeStep !== "address"
    ) {
      return;
    }

    let cancelled = false;

    setAddressesLoading(true);
    setAddressError(null);

    async function loadAddresses() {
      try {
        const result =
          await getAddresses();

        if (cancelled) {
          return;
        }

        const ownedAddresses =
          result.addresses.filter(
            (address) =>
              address.userId === customerId
          );

        setAddresses(ownedAddresses);

        if (
          ownedAddresses.length === 0
        ) {
          setShowAddressForm(true);
        }
      } catch (error) {
        if (!cancelled) {
          setAddressError(
            getErrorMessage(error)
          );
        }
      } finally {
        if (!cancelled) {
          setAddressesLoading(false);
        }
      }
    }

    void loadAddresses();

    return () => {
      cancelled = true;
    };
  }, [
    ready,
    locked,
    activeStep,
    customerId,
  ]);

  function goHome() {
    router.replace("/");
  }

  function goCart() {
    if (
      selectCheckoutLocked(
        useCheckoutStore.getState()
      ) ||
      useOrderStore
        .getState()
        .hasUnresolvedTransactions()
    ) {
      setFeedback(
        "Resolve your existing transaction before editing the cart."
      );

      return;
    }

    useCheckoutStore
      .getState()
      .setStep("cart");

    router.replace("/cart");
  }

  function goStep(
    step:
      | "cart"
      | "address"
      | "payment"
      | "review"
      | "completed"
  ) {
    if (
      locked ||
      busy ||
      step === "completed"
    ) {
      return;
    }

    setFeedback(null);

    if (step === "cart") {
      goCart();
      return;
    }

    if (
      (step === "payment" || step === "review") &&
      !verifyDeliverySelection(step === "review")
    ) {
      return;
    }

    useCheckoutStore
      .getState()
      .setStep(step);
  }

  function goNext() {
    if (locked || busy || submissionLock.current) {
      return;
    }

    const current = useCheckoutStore.getState();

    if (
      current.step === "address" &&
      (
        addressesLoading ||
        addressError ||
        showAddressForm ||
        !verifyDeliverySelection()
      )
    ) {
      return;
    }

    if (
      current.step === "payment" &&
      !verifyDeliverySelection(true)
    ) {
      return;
    }

    if (
      current.step !== "cart" &&
      current.step !== "address" &&
      current.step !== "payment"
    ) {
      return;
    }

    const result =
      useCheckoutStore
        .getState()
        .nextStep();

    setFeedback(
      result.success
        ? null
        : result.message
    );
  }

  function selectAddress(
    address: ShippingAddress
  ) {
    if (locked || busy) {
      return;
    }

    if (
      address.userId !== customerId
    ) {
      setFeedback(
        "This address does not belong to your account."
      );

      return;
    }

    const result =
      useCheckoutStore
        .getState()
        .setShippingAddress(address);

    setFeedback(
      result.success
        ? null
        : result.message
    );
  }

  async function saveAddress(
    request: CreateAddressRequest
  ) {
    if (
      locked ||
      submissionLock.current
    ) {
      throw new Error(
        "Checkout is currently locked."
      );
    }

    submissionLock.current = true;
    setBusy(true);

    try {
      const response = await createAddress(request);
      if (!response.success || !response.address) {
        throw new Error(response.message || "Unable to save address.");
      }
      const address = response.address;

      if (
        address.userId !== customerId ||
        useCheckoutStore
          .getState()
          .customerId !== customerId
      ) {
        throw new Error(
          "Customer account changed. Please reopen checkout."
        );
      }

      const result =
        useCheckoutStore
          .getState()
          .setShippingAddress(address);

      if (!result.success) {
        throw new Error(
          result.message
        );
      }

      setAddresses((previous) => [
        address,
        ...previous.filter(
          (item) =>
            item.id !== address.id
        ),
      ]);

      setShowAddressForm(false);
      setFeedback(null);

      setFeedback(
        "Address saved. Verify delivery availability before continuing."
      );
    } finally {
      submissionLock.current = false;
      setBusy(false);
    }
  }

  async function placeOrder() {
    if (
      submissionLock.current ||
      locked ||
      busy
    ) {
      return;
    }

    const liveCatalog =
      useCatalogCache.getState();

    if (liveCatalog.status !== "ready") {

      setFeedback(
        "Live product information is not ready. Please retry."
      );

      return;

    }

    const latestCart =
      useCartStore.getState();

    if (!latestCart.hasHydrated) {

      setFeedback(
        "Your shopping cart is still loading."
      );

      return;

    }

    const unavailable = latestCart.items.some((item) => {

      const product =
        liveCatalog.products[item.productId];

      return (
        !product ||
        product.status !== "active" ||
        product.stock < item.quantity
      );

    });

    if (unavailable) {

      setFeedback(
        "Some products are unavailable. Please update your cart."
      );

      return;

    }

    const current =
      useCheckoutStore.getState();

    const orderState =
      useOrderStore.getState();

    if (
      current.customerId !== customerId ||
      orderState.customerId !== customerId ||
      !current.hasHydrated ||
      !orderState.hasHydrated ||
      orderState.hasUnresolvedTransactions()
    ) {
      throw new Error(
        "Your checkout is not ready for a new transaction."
      );
    }

    if (
      current.step !== "review" ||
      !verifyDeliverySelection(true)
    ) {
      return;
    }

    const validation =
      current.validateCheckout();

    if (!validation.valid) {
      throw new Error(
        validation.errors[0] ??
          "Checkout validation failed."
      );
    }

    submissionLock.current = true;

    setBusy(true);
    setFeedback(null);

    try {
      const selectedAddress = current.shippingAddress;
      const selectedPayment = current.paymentMethod;

      if (!selectedAddress || !selectedPayment) {
        throw new Error("Checkout details are incomplete.");
      }

      const eligibility =
        await checkAddressServiceability(
          selectedAddress.postalCode
        );

      const latest = useCheckoutStore.getState();
      const latestOrders = useOrderStore.getState();

      if (
        latest.customerId !== customerId ||
        latestOrders.customerId !== customerId ||
        latestOrders.hasUnresolvedTransactions() ||
        selectCheckoutLocked(latest) ||
        latest.step !== "review" ||
        latest.shippingAddress !== selectedAddress ||
        latest.paymentMethod !== selectedPayment
      ) {
        throw new Error(
          "Checkout details changed. Please review your order again."
        );
      }

      if (
        eligibility.postalCode !==
          selectedAddress.postalCode.trim() ||
        !eligibility.serviceable
      ) {
        delivery.refresh();
        throw new Error(
          "Delivery availability could not be confirmed."
        );
      }

      if (
        selectedPayment === "cash_on_delivery" &&
        !eligibility.cashOnDeliveryAvailable
      ) {
        delivery.refresh();
        throw new Error(
          "Cash on Delivery is unavailable. Choose online payment."
        );
      }

      const currentCart =
        useCartStore.getState().items;

      const cartSnapshot =
        JSON.stringify(currentCart);

      if (currentCart.length === 0) {
        throw new Error(
          "Your shopping cart is empty."
        );
      }

      const availabilityResults =
        await Promise.all(
          currentCart.map(async (item) => ({
            item,
            availability:
              await checkProductAvailability(
                item.productId
              ),
          }))
        );

      for (const entry of availabilityResults) {
        if (
          !entry.availability.available ||
          entry.availability.stock <
            entry.item.quantity
        ) {
          throw new Error(
            "One or more products are no longer available in the requested quantity. Please review your cart."
          );
        }
      }

      if (
        JSON.stringify(
          useCartStore.getState().items
        ) !== cartSnapshot
      ) {
        throw new Error(
          "Your cart changed. Please review your order again."
        );
      }

      const finalCheckout =
        useCheckoutStore.getState();

      const finalOrders =
        useOrderStore.getState();

      if (
        finalCheckout.customerId !== customerId ||
        finalOrders.customerId !== customerId ||
        finalOrders.hasUnresolvedTransactions() ||
        selectCheckoutLocked(finalCheckout) ||
        finalCheckout.step !== "review" ||
        finalCheckout.shippingAddress !== selectedAddress ||
        finalCheckout.paymentMethod !== selectedPayment
      ) {
        throw new Error(
          "Checkout details changed. Please review your order again."
        );
      }

      const result =
        await executeCheckout();

      setFeedback(result.message);

      if (
        result.recoveryId &&
        (
          result.status === "recovering" ||
          result.status === "completed"
        ) &&
        useCheckoutStore.getState().customerId === customerId
      ) {
        setNotificationIncident(result.recoveryId);
        setRecoveryNotice((previous) =>
          previous ?? "generic"
        );
      }
    } catch (error) {
      setFeedback(
        getErrorMessage(error)
      );
    } finally {
      submissionLock.current = false;
      setBusy(false);
    }
  }

  async function refreshTransaction(
    reconcile = false
  ) {
    if (
      !transactionKey ||
      submissionLock.current
    ) {
      return;
    }

    submissionLock.current = true;

    setBusy(true);
    setFeedback(null);

    try {
      const result = reconcile
        ? await reconcileCheckout(
            transactionKey
          )
        : await refreshCheckoutStatus(
            transactionKey
          );

      setFeedback(result.message);
    } catch (error) {
      setFeedback(
        getErrorMessage(error)
      );
    } finally {
      submissionLock.current = false;
      setBusy(false);
    }
  }

  // Poll the existing transaction only; never submit another payment.
  useEffect(() => {
    if (!ready || !transactionKey || !unresolved || legacyBlocked) return;
    let stopped = false;
    let running = false;
    const poll = async () => {
      if (stopped || running || submissionLock.current) return;
      running = true;
      try {
        await refreshCheckoutStatus(transactionKey);
      } catch {
        // Keep the existing transaction protected; retry status later.
      } finally {
        running = false;
      }
    };
    const timer = setInterval(() => { void poll(); }, 2000);
    void poll();
    return () => { stopped = true; clearInterval(timer); };
  }, [ready, transactionKey, unresolved?.status, legacyBlocked]);


  // AUTOHEAL_STABLE_POPUP_V2

  // Confirm the incident independently of navigation.
  useEffect(() => {
    if (!ready || legacyBlocked || !notificationIncident) {
      return;
    }

    let stopped = false;
    const recoveryId = notificationIncident;

    function isCurrent() {
      return !stopped &&
        useCheckoutStore.getState().customerId === customerId;
    }

    setRecoveryNotice(previous => previous ?? "generic");

    async function confirmIncident() {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (!isCurrent()) return;

        try {
          const status = await getRecoveryStatus(
            recoveryId,
            {
              timeout: 12000,
              retry: false,
            }
          );

          if (!isCurrent()) return;

          if (
            status.incidentId === recoveryId &&
            status.paymentSuccessOrderMissing === true
          ) {
            setRecoveryNotice("payment_confirmed");

            console.info(
              "[AutoHeal Popup] Verified classification:",
              true
            );

            return;
          }
        } catch {
          if (!isCurrent()) return;
        }

        if (attempt < 2) {
          await new Promise<void>(resolve => {
            setTimeout(resolve, 750);
          });
        }
      }
    }

    void confirmIncident();

    return () => {
      stopped = true;
    };

  }, [
    ready,
    legacyBlocked,
    notificationIncident,
    customerId,
  ]);

  // Navigation starts from the rendered popup state.
  useEffect(() => {
    if (
      !ready ||
      legacyBlocked ||
      !notificationIncident ||
      !recoveryNotice
    ) {
      return;
    }

    const recoveryId = notificationIncident;

    const delay =
      recoveryNotice === "payment_confirmed"
        ? 4000
        : 18000;

    const timer = setTimeout(() => {
      if (
        useCheckoutStore.getState().customerId !== customerId
      ) {
        return;
      }

      router.replace({
        pathname: "/recovery/[id]",
        params: { id: recoveryId },
      } as Href);

    }, delay);

    return () => clearTimeout(timer);

  }, [
    ready,
    legacyBlocked,
    notificationIncident,
    customerId,
    recoveryNotice,
    router,
  ]);

  function renderDeliveryStatus() {
    if (!checkout.shippingAddress) {
      return null;
    }

    const available = delivery.serviceable;

    return (
      <View
        style={[
          styles.referenceBox,
          {
            backgroundColor: available
              ? PALETTE.green
              : delivery.loading
                ? PALETTE.background
                : "#FFF1F1",
          },
        ]}
      >
        <View style={styles.row}>
          {delivery.loading ? (
            <ActivityIndicator color={PALETTE.teal} />
          ) : (
            <Ionicons
              name={
                available
                  ? "checkmark-circle-outline"
                  : "alert-circle-outline"
              }
              size={24}
              color={
                available
                  ? PALETTE.teal
                  : PALETTE.error
              }
            />
          )}

          <AppText variant="label" style={styles.flex}>
            {delivery.loading
              ? "Checking delivery"
              : available
                ? "Delivery available"
                : "Delivery not confirmed"}
          </AppText>
        </View>

        <AppText variant="caption">
          PIN code: {checkout.shippingAddress.postalCode}
        </AppText>

        <AppText variant="bodySmall">
          {delivery.message}
        </AppText>

        {available && (
          <>
            <AppText variant="label" color={PALETTE.teal}>
              Estimated delivery: {delivery.estimatedDeliveryDays} days
            </AppText>

            <AppText variant="bodySmall">
              {delivery.cashOnDeliveryAvailable
                ? "Online payment and Cash on Delivery available"
                : "Online payment only. Cash on Delivery unavailable."}
            </AppText>
          </>
        )}

        {!delivery.loading && (
          <Button
            title="Recheck delivery"
            variant="outline"
            size="sm"
            disabled={busy || locked}
            onPress={delivery.refresh}
          />
        )}

        <AppText variant="caption" muted>
          Demo delivery estimate. Real courier coverage is not connected.
        </AppText>
      </View>
    );
  }

  function renderAddressStage() {
    return (
      <View style={styles.stack}>
        <View style={styles.card}>
          <View style={styles.between}>
            <AppText variant="h3">
              Delivery address
            </AppText>

            <Button
              title="Manage"
              variant="ghost"
              size="sm"
              onPress={() => {
                router.push(
                  "/addresses" as Href
                );
              }}
            />
          </View>

          {addressesLoading && (
            <ActivityIndicator
              color={PALETTE.teal}
            />
          )}

          {addressError && (
            <View style={styles.errorBox}>
              <AppText
                variant="bodySmall"
                color={PALETTE.error}
              >
                {addressError}
              </AppText>
            </View>
          )}

          {addresses.map((address) => {
            const selected =
              checkout.shippingAddress?.id ===
              address.id;

            return (
              <Pressable
                key={address.id}
                accessibilityRole="button"
                accessibilityState={{
                  selected,
                }}
                disabled={busy || locked}
                onPress={() =>
                  selectAddress(address)
                }
                style={[
                  styles.addressCard,
                  selected &&
                    styles.addressSelected,
                ]}
              >
                <Ionicons
                  name={
                    selected
                      ? "radio-button-on"
                      : "radio-button-off"
                  }
                  size={24}
                  color={
                    selected
                      ? PALETTE.teal
                      : PALETTE.muted
                  }
                />

                <View style={styles.flex}>
                  <AppText variant="h4">
                    {address.fullName}
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    muted
                  >
                    {address.addressLine1}
                    {address.addressLine2
                      ? `, ${address.addressLine2}`
                      : ""}
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    muted
                  >
                    {address.city},{" "}
                    {address.state}{" "}
                    {address.postalCode}
                  </AppText>

                  <AppText variant="caption">
                    {address.phone}
                  </AppText>

                  {address.isDefault && (
                    <AppText
                      variant="caption"
                      color={PALETTE.teal}
                    >
                      Default address
                    </AppText>
                  )}
                </View>
              </Pressable>
            );
          })}

          <Button
            title="Add a new address"
            variant="outline"
            fullWidth
            disabled={busy || locked}
            onPress={() =>
              setShowAddressForm(
                (previous) => !previous
              )
            }
            leftIcon={
              <Ionicons
                name="add-circle-outline"
                size={20}
                color={PALETTE.teal}
              />
            }
          />

          {!showAddressForm && renderDeliveryStatus()}

          {!showAddressForm &&
            checkout.shippingAddress && (
              <Button
                title="Continue to payment"
                fullWidth
                disabled={
                  busy ||
                  locked ||
                  addressesLoading ||
                  Boolean(addressError) ||
                  !delivery.canContinue
                }
                onPress={goNext}
              />
            )}
        </View>

        {showAddressForm && (
          <AddressForm
            initialAddress={null}
            onSubmit={saveAddress}
            onCancel={() =>
              setShowAddressForm(false)
            }
            loading={busy}
            disabled={locked}
            submitTitle="Save address"
            showDefaultOption
          />
        )}
      </View>
    );
  }

  function renderTransactionStage() {
    return (
      <View style={styles.stack}>
        <View style={styles.card}>
          <View style={styles.stateIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={38}
              color={PALETTE.teal}
            />
          </View>

          <AppText variant="h2">
            Transaction protection active
          </AppText>

          <AppText variant="body" muted>
            Another checkout cannot be
            submitted until the existing
            transaction is resolved.
          </AppText>

          {transactionKey && (
            <View style={styles.referenceBox}>
              <AppText variant="label">
                Transaction reference
              </AppText>

              <AppText
                variant="caption"
                selectable
                muted
              >
                {transactionKey}
              </AppText>
            </View>
          )}

          {busy && (
            <ActivityIndicator
              color={PALETTE.teal}
            />
          )}

          <Button
            title="Check transaction status"
            fullWidth
            disabled={
              busy ||
              !transactionKey
            }
            onPress={() => {
              void refreshTransaction();
            }}
          />

          <Button
            title="Reconcile transaction"
            variant="outline"
            fullWidth
            disabled={
              busy ||
              !transactionKey
            }
            onPress={() => {
              void refreshTransaction(true);
            }}
          />

          <Button
            title="Return to homepage"
            variant="ghost"
            fullWidth
            onPress={goHome}
          />
        </View>

        {incidentId && activeStep === "recovery" && (
          <View style={styles.card}>
            <View style={styles.recoveryIcon}>
              <Ionicons
                name="shield-checkmark-outline"
                size={38}
                color={PALETTE.teal}
              />
            </View>

            <AppText variant="overline" color={PALETTE.teal}>
              AUTOHEAL TRANSACTION PROTECTION
            </AppText>

            <AppText variant="h3">
              Connecting to recovery engine
            </AppText>

            <AppText variant="bodySmall" muted>
              Waiting for verified recovery information.
              Please do not submit another payment.
            </AppText>

            <ActivityIndicator color={PALETTE.teal} />

            <Button
              title="Open recovery details"
              variant="outline"
              fullWidth
              onPress={async () => {
                try {
                  const incident =
                    await getRecoveryIncident(incidentId);

                  if (
                    incident.id === incidentId &&
                    useCheckoutStore.getState().customerId === customerId
                  ) {
                    router.push({
                      pathname: "/recovery/[id]",
                      params: { id: incidentId },
                    } as Href);
                  }
                } catch {
                  setFeedback(
                    "Recovery details are not available yet. Please do not pay again."
                  );
                }
              }}
            />
          </View>
        )}

        {incidentId && activeStep !== "recovery" && (
          <RecoveryMonitor incidentId={incidentId} />
        )}
      </View>
    );
  }

  function renderCompletedStage() {
    const orderId =
      checkout.orderId;

    const order = orderId
      ? useOrderStore
          .getState()
          .getOrderById(orderId)
      : undefined;

    if (!orderId || !order) {
      return (
        <View style={styles.card}>
          <AppText variant="h3">
            Order confirmation required
          </AppText>

          <AppText variant="body" muted>
            Checkout is marked complete,
            but the order record is not
            currently available.
          </AppText>

          <Button
            title="View my orders"
            onPress={() =>
              router.push("/orders")
            }
          />
        </View>
      );
    }

    return (
      <View style={styles.card}>
        <View style={styles.stateIcon}>
          <Ionicons
            name="checkmark-done"
            size={42}
            color={PALETTE.teal}
          />
        </View>

        <AppText
          variant="overline"
          color={PALETTE.teal}
        >
          ORDER CONFIRMED
        </AppText>

        <AppText variant="h2">
          Order placed successfully!
        </AppText>

        <AppText variant="body" muted>
          Your confirmed order is ready
          to view.
        </AppText>

        <View style={styles.referenceBox}>
          <AppText variant="label">
            Order number
          </AppText>

          <AppText
            variant="h3"
            color={PALETTE.teal}
            selectable
          >
            {order.orderNumber}
          </AppText>
        </View>

        <Button
          title="View order"
          fullWidth
          onPress={() =>
            router.push({
              pathname: "/order/[id]",
              params: {
                id: orderId,
              },
            } as Href)
          }
        />

        <Button
          title="Continue shopping"
          variant="outline"
          fullWidth
          onPress={goHome}
        />
      </View>
    );
  }

  function renderStage() {
    if (!ready) {
      return (
        <View style={styles.card}>
          <ActivityIndicator
            size="large"
            color={PALETTE.teal}
          />

          <AppText
            variant="h3"
            align="center"
          >
            Restoring checkout
          </AppText>

          <AppText
            variant="bodySmall"
            muted
            align="center"
          >
            Loading your shopping session.
          </AppText>
        </View>
      );
    }

    if (legacyBlocked) {
      return (
        <View style={styles.card}>
          <AppText variant="h3">
            Previous transaction requires review
          </AppText>

          <AppText variant="body" muted>
            An older transaction record
            needs reconciliation before
            another order can be placed.
          </AppText>

          <Button
            title="Return to homepage"
            variant="outline"
            onPress={goHome}
          />
        </View>
      );
    }

    if (
      activeStep === "completed"
    ) {
      return renderCompletedStage();
    }

    if (
      locked ||
      activeStep === "processing" ||
      activeStep === "recovery"
    ) {
      return renderTransactionStage();
    }

    if (!catalogReady) {

      return (
        <View style={styles.card}>

          {catalogStatus !== "error" && (
            <ActivityIndicator
              size="large"
              color={PALETTE.teal}
            />
          )}

          <AppText
            variant="h3"
            align="center"
          >
            {catalogStatus === "error"
              ? "Live catalog unavailable"
              : "Verifying your shopping cart"}
          </AppText>

          <AppText
            variant="bodySmall"
            muted
            align="center"
          >
            We need current product prices and
            availability before continuing checkout.
            Your saved shopping cart is preserved.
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

          <Button
            title="Return to cart"
            variant="outline"
            onPress={() => router.push("/cart")}
          />

        </View>
      );

    }

    if (unavailableItems.length > 0) {

      return (
        <View style={styles.card}>

          <AppText
            variant="h3"
            color={PALETTE.error}
          >
            Your cart needs attention
          </AppText>

          <AppText variant="bodySmall" muted>
            Some products are no longer available
            in the requested quantity.
          </AppText>

          {unavailableItems.map((item) => (
            <AppText
              key={item.productId}
              variant="label"
            >
              {catalogProducts[item.productId]
                ?.name ?? item.productId}
              {" - "}
              Requested: {item.quantity}
              {" | "}
              Available: {
                catalogProducts[item.productId]
                  ?.status === "active"
                  ? (catalogProducts[item.productId]?.stock ?? 0)
                  : 0
              }
            </AppText>
          ))}

          <Button
            title="Update shopping cart"
            onPress={() => router.push("/cart")}
          />

          <Button
            title="Refresh availability"
            variant="outline"
            onPress={() => {
              void refreshLiveCatalog()
                .catch(() => {});
            }}
          />

        </View>
      );

    }

    if (cartItems.length === 0) {
      return (
        <View style={styles.card}>
          <View style={styles.stateIcon}>
            <Ionicons
              name="bag-handle-outline"
              size={38}
              color={PALETTE.teal}
            />
          </View>

          <AppText variant="h2">
            Your cart is empty
          </AppText>

          <Button
            title="Continue shopping"
            fullWidth
            onPress={goHome}
          />
        </View>
      );
    }

    switch (activeStep) {
      case "address":
        return renderAddressStage();

      case "payment":
        return (
          <View style={styles.stack}>
            {renderDeliveryStatus()}
            <PaymentMethodSelector
            deliveryVerified={delivery.canContinue}
            cashOnDeliveryAvailable={
              delivery.cashOnDeliveryAvailable
            }
            onContinue={goNext}
            onBack={() =>
              goStep("address")
            }
            disabled={locked}
            loading={busy}
          />
          </View>
        );

      case "review":
        return (
          <View style={styles.stack}>
            {renderDeliveryStatus()}
            <OrderReview
            onPlaceOrder={placeOrder}
            onEditCart={goCart}
            onEditAddress={() =>
              goStep("address")
            }
            onEditPayment={() =>
              goStep("payment")
            }
            onBack={() =>
              goStep("payment")
            }
            disabled={
              locked ||
              !delivery.canContinue ||
              (
                checkout.paymentMethod === "cash_on_delivery" &&
                !delivery.cashOnDeliveryAvailable
              )
            }
            loading={busy}
          />
          </View>
        );

      default:
        return (
          <View style={styles.card}>
            <AppText variant="h3">
              Begin checkout
            </AppText>

            <Button
              title="Continue to delivery"
              fullWidth
              onPress={goNext}
            />

            <Button
              title="Return to cart"
              variant="outline"
              fullWidth
              onPress={goCart}
            />
          </View>
        );
    }
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "bottom"]}
    >
      <View style={styles.header}>
        <Container>
          <View style={styles.headerInner}>
            <View style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Return to homepage"
                onPress={goHome}
                style={styles.backButton}
              >
                <Ionicons
                  name="arrow-back"
                  size={23}
                  color={PALETTE.navy}
                />
              </Pressable>

              <Pressable
                onPress={goHome}
                accessibilityLabel="AutoHeal homepage"
              >
                <Logo />
              </Pressable>
            </View>

            <View style={styles.row}>
              {width >= 650 && (
                <View style={styles.row}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={21}
                    color={PALETTE.teal}
                  />

                  <AppText
                    variant="label"
                    color={PALETTE.teal}
                  >
                    Intelligent checkout
                  </AppText>
                </View>
              )}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Shopping cart"
                disabled={locked || busy}
                onPress={goCart}
                style={styles.cartButton}
              >
                <Ionicons
                  name="bag-handle-outline"
                  size={24}
                  color={PALETTE.navy}
                />

                <View style={styles.cartBadge}>
                  <AppText
                    variant="caption"
                    color={PALETTE.white}
                  >
                    {quantity}
                  </AppText>
                </View>
              </Pressable>
            </View>
          </View>
        </Container>
      </View>

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          styles.scrollContent
        }
      >
        <Container maxWidth={1200}>
          <View style={styles.page}>
            <View style={styles.row}>
              <Pressable onPress={goHome}>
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
                color={PALETTE.muted}
              />

              <Pressable
                disabled={locked}
                onPress={goCart}
              >
                <AppText
                  variant="caption"
                  muted
                >
                  Cart
                </AppText>
              </Pressable>

              <Ionicons
                name="chevron-forward"
                size={14}
                color={PALETTE.muted}
              />

              <AppText
                variant="caption"
                color={PALETTE.teal}
              >
                Checkout
              </AppText>
            </View>

            <LinearGradient
              colors={[
                PALETTE.dark,
                PALETTE.navy,
                PALETTE.teal,
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View style={styles.heroTag}>
                <Ionicons
                  name="flash-outline"
                  size={18}
                  color={PALETTE.lime}
                />

                <AppText
                  variant="overline"
                  color={PALETTE.lime}
                >
                  AUTOHEAL CHECKOUT
                </AppText>
              </View>

              <AppText
                variant="h1"
                color={PALETTE.white}
              >
                {info.title}
              </AppText>

              <AppText
                variant="body"
                color="#D6E4E7"
              >
                {info.description}
              </AppText>

              <View style={styles.heroTotal}>
                <AppText
                  variant="caption"
                  color="#D6E4E7"
                >
                  {checkout.paymentMethod
                    ? "Order total"
                    : "Estimated total"}
                </AppText>

                <AppText
                  variant="h2"
                  color={PALETTE.lime}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                >
                  {formatCurrency(
                    summary.total
                  )}
                </AppText>
              </View>
            </LinearGradient>

            {ready && (
              <CheckoutProgress
                currentStep={activeStep}
                allowNavigation={
                  !locked && !busy
                }
                onStepPress={goStep}
                showDescription
              />
            )}

            {feedback && (
              <View style={styles.feedback}>
                <Ionicons
                  name="information-circle-outline"
                  size={24}
                  color={PALETTE.teal}
                />

                <AppText
                  variant="bodySmall"
                  style={styles.flex}
                >
                  {feedback}
                </AppText>

                <Pressable
                  accessibilityLabel="Dismiss message"
                  onPress={() =>
                    setFeedback(null)
                  }
                >
                  <Ionicons
                    name="close"
                    size={22}
                    color={PALETTE.muted}
                  />
                </Pressable>
              </View>
            )}

            <View
              style={[
                styles.layout,
                desktop &&
                  styles.desktopLayout,
              ]}
            >
              <View style={styles.main}>
                {renderStage()}
              </View>

              {ready &&
                !locked &&
                activeStep !== "completed" &&
                cartItems.length > 0 && (
                  <View
                    style={[
                      styles.sidebar,
                      desktop &&
                        styles.desktopSidebar,
                    ]}
                  >
                    <CartSummary
                      onCheckout={goNext}
                      onContinueShopping={goCart}
                      showCheckoutButton={false}
                      disabled={busy || locked}
                    />

                    <View style={styles.card}>
                      <View style={styles.row}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={25}
                          color={PALETTE.teal}
                        />

                        <AppText variant="h4">
                          AutoHeal protection
                        </AppText>
                      </View>

                      <AppText
                        variant="bodySmall"
                        muted
                      >
                        Checkout is designed
                        to prevent duplicate
                        submissions and track
                        interrupted transactions.
                      </AppText>

                      <AppText
                        variant="caption"
                        muted
                      >
                        Recovery is managed by the connected backend when an eligible failure occurs.
                      </AppText>
                    </View>
                  </View>
                )}
            </View>

            <View style={styles.demoNotice}>
              <Ionicons
                name="flask-outline"
                size={21}
                color={PALETTE.warning}
              />

              <AppText
                variant="caption"
                style={styles.flex}
              >
                Hackathon prototype.
                Payments are intended for
                simulation only. Do not enter
                real payment credentials.
              </AppText>
            </View>
          </View>
        </Container>
      </ScrollView>
      <Modal
        transparent
        animationType="fade"
        visible={ready && !legacyBlocked && recoveryNotice !== null && notificationIncident !== null}
        onRequestClose={() => {}}
      >
        <View style={{
          flex: 1,
          backgroundColor: "rgba(11,24,41,0.72)",
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}>
          <View style={{
            width: "100%",
            maxWidth: 480,
            backgroundColor: PALETTE.white,
            borderRadius: 28,
            padding: 28,
            gap: 20,
          }}>
            <View style={{
              alignItems: "center",
              gap: 10,
            }}>
              <Ionicons
                name={recoveryNotice === "payment_confirmed"
                  ? "checkmark-circle"
                  : "shield-checkmark-outline"}
                size={76}
                color={PALETTE.teal}
              />

              <AppText variant="h2" align="center">
                {recoveryNotice === "payment_confirmed"
                  ? "Payment successful!"
                  : "Transaction protection active"}
              </AppText>

              <AppText variant="caption" muted align="center">
                Simulated transaction
              </AppText>
            </View>

            <View style={{
              backgroundColor: "#FFF7E6",
              padding: 18,
              borderRadius: 16,
              gap: 10,
            }}>
              <View style={styles.row}>
                <Ionicons
                  name="alert-circle-outline"
                  size={28}
                  color={PALETTE.warning}
                />

                <AppText variant="h4" style={styles.flex}>
                  {recoveryNotice === "payment_confirmed"
                    ? "Order placement failed"
                    : "Transaction requires recovery"}
                </AppText>
              </View>

              <AppText variant="bodySmall">
                {recoveryNotice === "payment_confirmed"
                  ? "Payment successful. Your simulated payment was confirmed, but a technical interruption prevented order placement."
                  : "The recovery engine is checking your transaction."}
              </AppText>

              <AppText variant="label" color={PALETTE.warning}>
                Please do not pay again.
              </AppText>
            </View>

            <View style={{
              backgroundColor: PALETTE.green,
              padding: 18,
              borderRadius: 16,
              gap: 12,
            }}>
              <View style={styles.row}>
                <Ionicons
                  name="shield-checkmark"
                  size={30}
                  color={PALETTE.teal}
                />

                <AppText variant="h4" color={PALETTE.teal}>
                  AutoHeal AI activated
                </AppText>
              </View>

              <AppText variant="bodySmall">
                Your existing transaction is being handled
                automatically. No new payment is requested.
              </AppText>

              <ActivityIndicator color={PALETTE.teal} />

              <AppText variant="caption" muted align="center">
                Opening live recovery automatically...
              </AppText>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="fade"
        visible={ready && activeStep === "completed" && !checkout.recoveryId && !notificationIncident && Boolean(checkout.orderId && useOrderStore.getState().getOrderById(checkout.orderId))}
        onRequestClose={goHome}>
        <View style={{ flex: 1, backgroundColor: "rgba(11,24,41,0.65)", justifyContent: "center", alignItems: "center", padding: 20 }}>
          <View style={{ width: "100%", maxWidth: 520 }}>
            {renderCompletedStage()}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function CheckoutScreen() {
  const router = useRouter();

  const auth = useAuth();

  return (
    <AuthGuard
      requireVerifiedEmail
      onSignIn={() =>
        router.push(
          "/(auth)/login" as Href
        )
      }
      onContinueShopping={() =>
        router.replace("/")
      }
    >
      {auth.user ? (
        <CheckoutContent
          key={auth.user.id}
          customerId={auth.user.id}
        />
      ) : null}
    </AuthGuard>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor:
      PALETTE.background,
  },

  header: {
    backgroundColor: PALETTE.white,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.border,
  },

  headerInner: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  flex: {
    flex: 1,
    minWidth: 0,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor:
      PALETTE.background,
    alignItems: "center",
    justifyContent: "center",
  },

  cartButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  cartBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    borderRadius: 20,
    backgroundColor: PALETTE.teal,
    alignItems: "center",
    justifyContent: "center",
  },

  scrollContent: {
    paddingBottom: 48,
  },

  page: {
    paddingTop: 24,
    gap: 24,
  },

  hero: {
    padding: 26,
    borderRadius: 24,
    gap: 14,
  },

  heroTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  heroTotal: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    borderRadius: 14,
    padding: 14,
    backgroundColor:
      "rgba(255,255,255,0.09)",
    gap: 5,
  },

  layout: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 24,
  },

  desktopLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  main: {
    flex: 1,
    minWidth: 0,
    gap: 20,
  },

  sidebar: {
    width: "100%",
    gap: 18,
  },

  desktopSidebar: {
    width: 350,
    flexShrink: 0,
  },

  stack: {
    gap: 18,
  },

  card: {
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: PALETTE.border,
    backgroundColor: PALETTE.white,
    gap: 16,
    minWidth: 0,
  },

  addressCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PALETTE.border,
    backgroundColor: PALETTE.white,
  },

  addressSelected: {
    borderColor: PALETTE.teal,
    backgroundColor: PALETTE.green,
  },

  stateIcon: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: PALETTE.green,
    alignItems: "center",
    justifyContent: "center",
  },

  recoveryIcon: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: "#F3E8FF",
    alignItems: "center",
    justifyContent: "center",
  },

  progressTrack: {
    height: 10,
    borderRadius: 10,
    backgroundColor: "#EDE9FE",
    overflow: "hidden",
  },

  progressFill: {
    height: 10,
    borderRadius: 10,
    backgroundColor: PALETTE.purple,
  },

  referenceBox: {
    padding: 16,
    borderRadius: 14,
    backgroundColor:
      PALETTE.background,
    gap: 8,
  },

  feedback: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
    borderRadius: 14,
    backgroundColor: PALETTE.green,
    borderWidth: 1,
    borderColor: "#CDE4D8",
  },

  errorBox: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FFF1F1",
  },

  demoNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 14,
    backgroundColor: "#FFF8E8",
  },
});