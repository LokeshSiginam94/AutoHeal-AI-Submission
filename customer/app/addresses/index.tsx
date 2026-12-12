import React, {
  useCallback,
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
  useWindowDimensions,
} from "react-native";

import { SafeAreaView } from
  "react-native-safe-area-context";

import {
  useRouter,
  type Href,
} from "expo-router";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import {
  AuthGuard,
  useAuth,
} from "../../src/context/AuthContext";

import AppText from "../../src/components/common/AppText";
import Button from "../../src/components/common/Button";
import Input from "../../src/components/common/Input";
import Logo from "../../src/components/common/Logo";

import AddressForm from
  "../../src/components/checkout/AddressForm";

import {
  getAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
  searchAddresses,
  getAddressBookSummary,
  getAddressTypeLabel,
  canAddAddress,
  ADDRESS_SERVICE_CONFIG,
} from "../../src/services/api/addressService";

import type {
  ShippingAddress,
} from "../../src/types/order";

import type {
  CreateAddressRequest,
} from "../../src/types/user";

import {
  colors,
  spacing,
  radius,
} from "../../src/theme";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

type AddressFilter =
  | "all"
  | "home"
  | "work"
  | "other";

type ScreenMode =
  | "list"
  | "create"
  | "edit";

type Feedback = {
  type: "success" | "error" | "info";
  message: string;
};

const PALETTE = {
  navy: "#122339",
  dark: "#0B1829",
  teal: "#176B60",
  lime: "#C8F169",
  cream: "#F8F6F0",
  success: "#16845B",
  warning: "#B7791F",
  error: "#C53030",
  purple: "#7554C8",
  blue: "#4263C7",
};

const ADDRESS_ICONS: Record<
  ShippingAddress["type"],
  IconName
> = {
  home: "home-outline",
  work: "briefcase-outline",
  other: "location-outline",
};

const FILTERS: {
  id: AddressFilter;
  label: string;
  icon: IconName;
}[] = [
  {
    id: "all",
    label: "All addresses",
    icon: "grid-outline",
  },
  {
    id: "home",
    label: "Home",
    icon: "home-outline",
  },
  {
    id: "work",
    label: "Work",
    icon: "briefcase-outline",
  },
  {
    id: "other",
    label: "Other",
    icon: "location-outline",
  },
];

function AddressCard({
  address,
  disabled,
  onEdit,
  onDelete,
  onSetDefault,
}: {
  address: ShippingAddress;
  disabled: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
}) {
  const accent =
    address.type === "home"
      ? PALETTE.teal
      : address.type === "work"
        ? PALETTE.blue
        : PALETTE.purple;

  const background =
    address.type === "home"
      ? "#EAF5EF"
      : address.type === "work"
        ? "#EDF2FF"
        : "#F2EEFF";

  return (
    <View
      style={[
        styles.addressCard,
        address.isDefault &&
          styles.defaultAddressCard,
      ]}
    >
      {address.isDefault && (
        <View style={styles.defaultRibbon}>
          <Ionicons
            name="checkmark-circle"
            size={17}
            color={PALETTE.teal}
          />

          <AppText
            variant="caption"
            color={PALETTE.teal}
          >
            PREFERRED DELIVERY ADDRESS
          </AppText>
        </View>
      )}

      <View style={styles.betweenRow}>
        <View
          style={[
            styles.addressIcon,
            {
              backgroundColor: background,
            },
          ]}
        >
          <Ionicons
            name={
              ADDRESS_ICONS[address.type]
            }
            size={28}
            color={accent}
          />
        </View>

        <View
          style={[
            styles.typeBadge,
            {
              backgroundColor: background,
            },
          ]}
        >
          <AppText
            variant="caption"
            color={accent}
          >
            {getAddressTypeLabel(
              address.type
            )}
          </AppText>
        </View>
      </View>

      <View style={styles.addressBody}>
        <AppText variant="h3">
          {address.fullName}
        </AppText>

        <AppText
          variant="body"
          muted
          selectable
        >
          {address.addressLine1}
        </AppText>

        {address.addressLine2 ? (
          <AppText
            variant="bodySmall"
            muted
            selectable
          >
            {address.addressLine2}
          </AppText>
        ) : null}

        {address.landmark ? (
          <AppText
            variant="bodySmall"
            muted
          >
            Near {address.landmark}
          </AppText>
        ) : null}

        <AppText
          variant="bodySmall"
          muted
          selectable
        >
          {address.city}, {address.state}
        </AppText>

        <AppText
          variant="label"
          selectable
        >
          {address.postalCode},{" "}
          {address.country}
        </AppText>
      </View>

      <View style={styles.divider} />

      <View style={styles.contactRow}>
        <Ionicons
          name="call-outline"
          size={19}
          color={PALETTE.teal}
        />

        <AppText
          variant="bodySmall"
          selectable
        >
          {address.phone}
        </AppText>
      </View>

      {address.email ? (
        <View style={styles.contactRow}>
          <Ionicons
            name="mail-outline"
            size={19}
            color={PALETTE.teal}
          />

          <AppText
            variant="bodySmall"
            selectable
            style={styles.flex}
          >
            {address.email}
          </AppText>
        </View>
      ) : null}

      <View style={styles.divider} />

      <View style={styles.cardActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit address"
          disabled={disabled}
          onPress={onEdit}
          style={[
            styles.actionButton,
            disabled &&
              styles.disabledAction,
          ]}
        >
          <Ionicons
            name="create-outline"
            size={19}
            color={PALETTE.teal}
          />

          <AppText
            variant="label"
            color={PALETTE.teal}
          >
            Edit
          </AppText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete address"
          disabled={disabled}
          onPress={onDelete}
          style={[
            styles.actionButton,
            disabled &&
              styles.disabledAction,
          ]}
        >
          <Ionicons
            name="trash-outline"
            size={19}
            color={PALETTE.error}
          />

          <AppText
            variant="label"
            color={PALETTE.error}
          >
            Delete
          </AppText>
        </Pressable>
      </View>

      {!address.isDefault && (
        <Button
          title="Set as default"
          variant="outline"
          size="sm"
          fullWidth
          disabled={disabled}
          onPress={onSetDefault}
          leftIcon={
            <Ionicons
              name="checkmark-circle-outline"
              size={19}
              color={PALETTE.teal}
            />
          }
        />
      )}
    </View>
  );
}

function AddressBookDashboard() {
  const router = useRouter();

  const auth = useAuth();

  const { width } =
    useWindowDimensions();

  const desktop = width >= 1050;

  const tablet = width >= 768;

  const customerId =
    auth.user?.id ?? "";

  const [addresses, setAddresses] =
    useState<ShippingAddress[]>([]);

  const [mode, setMode] =
    useState<ScreenMode>("list");

  const [filter, setFilter] =
    useState<AddressFilter>("all");

  const [query, setQuery] =
    useState("");

  const [editingAddress, setEditingAddress] =
    useState<ShippingAddress | null>(
      null
    );

  const [pendingDelete, setPendingDelete] =
    useState<ShippingAddress | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [hasLoaded, setHasLoaded] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [feedback, setFeedback] =
    useState<Feedback | null>(null);

  const mountedRef = useRef(true);

  const mutationLock = useRef(false);

  const requestVersion = useRef(0);

  const readController =
    useRef<AbortController | null>(
      null
    );

  const mutationController =
    useRef<AbortController | null>(
      null
    );

  const loadAddresses = useCallback(
    async (
      refresh = false
    ): Promise<boolean> => {
      readController.current?.abort();

      const controller =
        new AbortController();

      readController.current =
        controller;

      const version =
        ++requestVersion.current;

      setLoading(!refresh);

      setRefreshing(refresh);

      setError(null);

      try {
        const result =
          await getAddresses({
            signal: controller.signal,
          });

        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          version !== requestVersion.current
        ) {
          return false;
        }

        const ownershipMismatch =
          result.addresses.some(
            (address) =>
              address.userId !== customerId
          );

        if (ownershipMismatch) {
          throw new Error(
            "Address ownership mismatch."
          );
        }

        setAddresses(result.addresses);

        setHasLoaded(true);

        return true;
      } catch {
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          version !== requestVersion.current
        ) {
          return false;
        }

        setAddresses([]);

        setHasLoaded(false);

        setError(
          "Your address book could not be retrieved. Please check your connection and try again."
        );

        return false;
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted &&
          version === requestVersion.current
        ) {
          setLoading(false);

          setRefreshing(false);
        }
      }
    },
    [customerId]
  );

  useEffect(() => {
    mountedRef.current = true;

    void loadAddresses();

    return () => {
      mountedRef.current = false;

      requestVersion.current += 1;

      readController.current?.abort();

      mutationController.current?.abort();
    };
  }, [loadAddresses]);

  const summary =
    getAddressBookSummary(addresses);

  const filteredAddresses =
    searchAddresses(
      addresses.filter(
        (address) =>
          filter === "all" ||
          address.type === filter
      ),
      query
    );

  const busy =
    loading ||
    refreshing ||
    saving;

  function showFeedback(
    type: Feedback["type"],
    message: string
  ): void {
    if (!mountedRef.current) {
      return;
    }

    setFeedback({
      type,
      message,
    });
  }

  function handleRefresh(): void {
    if (
      busy ||
      mutationLock.current
    ) {
      return;
    }

    setFeedback(null);

    void loadAddresses(true);
  }

  function handleCreate(): void {
    if (
      busy ||
      !hasLoaded ||
      mutationLock.current
    ) {
      return;
    }

    if (!canAddAddress(addresses)) {
      showFeedback(
        "info",
        `You can save up to ${ADDRESS_SERVICE_CONFIG.maximumAddresses} addresses. Delete an unused address before adding another.`
      );

      return;
    }

    setEditingAddress(null);

    setPendingDelete(null);

    setFeedback(null);

    setMode("create");
  }

  function handleEdit(
    address: ShippingAddress
  ): void {
    if (
      busy ||
      !hasLoaded ||
      mutationLock.current
    ) {
      return;
    }

    setEditingAddress(address);

    setPendingDelete(null);

    setFeedback(null);

    setMode("edit");
  }

  function handleCancelForm(): void {
    if (mutationLock.current) {
      return;
    }

    setEditingAddress(null);

    setMode("list");

    setFeedback(null);
  }

  async function runMutation(
    action: (
      signal: AbortSignal
    ) => Promise<unknown>,
    successMessage: string
  ): Promise<void> {
    if (
      mutationLock.current ||
      !hasLoaded ||
      busy
    ) {
      return;
    }

    mutationLock.current = true;

    setSaving(true);

    setFeedback(null);

    const controller =
      new AbortController();

    mutationController.current =
      controller;

    try {
      await action(
        controller.signal
      );

      if (
        !mountedRef.current ||
        controller.signal.aborted
      ) {
        return;
      }

      setMode("list");

      setEditingAddress(null);

      setPendingDelete(null);

      const refreshed =
        await loadAddresses(true);

      if (refreshed) {
        showFeedback(
          "success",
          successMessage
        );
      } else {
        showFeedback(
          "info",
          "The update was acknowledged, but the address book could not be refreshed. Refresh before making another change."
        );
      }
    } catch {
      if (
        !mountedRef.current ||
        controller.signal.aborted
      ) {
        return;
      }

      setMode("list");

      setEditingAddress(null);

      setPendingDelete(null);

      const refreshed =
        await loadAddresses(true);

      showFeedback(
        "error",
        refreshed
          ? "The update could not be confirmed. Your address book has been refreshed. Check the current records before trying again."
          : "The update outcome is uncertain. Refresh your address book before attempting another change."
      );
    } finally {
      mutationLock.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
    }
  }

  async function handleSaveAddress(
    request: CreateAddressRequest
  ): Promise<void> {
    if (
      mode !== "create" &&
      mode !== "edit"
    ) {
      return;
    }

    if (
      mode === "create" &&
      !canAddAddress(addresses)
    ) {
      showFeedback(
        "error",
        "Your address book is full."
      );

      return;
    }

    const payload: CreateAddressRequest = {
      ...request,

      isDefault:
        addresses.length === 0
          ? true
          : request.isDefault,
    };

    if (
      mode === "edit" &&
      editingAddress
    ) {
      const addressId =
        editingAddress.id;

      await runMutation(
        (signal) =>
          updateAddress(
            {
              ...payload,
              id: addressId,
            },
            { signal }
          ),
        "Delivery address updated."
      );

      return;
    }

    if (mode === "create") {
      await runMutation(
        (signal) =>
          createAddress(
            payload,
            { signal }
          ),
        "New delivery address saved."
      );
    }
  }

  async function handleSetDefault(
    address: ShippingAddress
  ): Promise<void> {
    if (address.isDefault) {
      return;
    }

    await runMutation(
      (signal) =>
        setDefaultAddress(
          address.id,
          { signal }
        ),
      "Preferred delivery address updated."
    );
  }

  function handleDeleteRequest(
    address: ShippingAddress
  ): void {
    if (
      busy ||
      !hasLoaded ||
      mutationLock.current
    ) {
      return;
    }

    setPendingDelete(address);

    setFeedback(null);
  }

  async function confirmDelete():
    Promise<void> {
    if (!pendingDelete) {
      return;
    }

    const addressId =
      pendingDelete.id;

    await runMutation(
      (signal) =>
        deleteAddress(
          addressId,
          { signal }
        ),
      "Delivery address removed."
    );
  }

  function renderHero() {
    return (
      <LinearGradient
        colors={[
          PALETTE.dark,
          PALETTE.navy,
          PALETTE.teal,
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.hero,
          desktop &&
            styles.heroDesktop,
        ]}
      >
        <View style={styles.heroOrbit} />

        <View style={styles.heroContent}>
          <View style={styles.heroEyebrow}>
            <Ionicons
              name="navigate-outline"
              size={20}
              color={PALETTE.lime}
            />

            <AppText
              variant="overline"
              color={PALETTE.lime}
            >
              YOUR DELIVERY NETWORK
            </AppText>
          </View>

          <AppText
            variant="hero"
            color="#FFFFFF"
          >
            Every delivery.
            {"\n"}
            The right destination.
          </AppText>

          <AppText
            variant="body"
            color="#C7D8DD"
            style={styles.heroDescription}
          >
            Manage the places that matter.
            Save your home, workplace and
            preferred delivery destinations
            in one organized address book.
          </AppText>

          <View style={styles.heroActions}>
            <Button
              title="Add new address"
              variant="secondary"
              disabled={
                busy ||
                !hasLoaded ||
                !canAddAddress(addresses)
              }
              onPress={handleCreate}
              leftIcon={
                <Ionicons
                  name="add"
                  size={22}
                  color={PALETTE.navy}
                />
              }
            />
          </View>
        </View>

        <View style={styles.heroVisual}>
          <View style={styles.visualOuter}>
            <View style={styles.visualMiddle}>
              <View style={styles.visualInner}>
                <Ionicons
                  name="location"
                  size={62}
                  color={PALETTE.lime}
                />
              </View>
            </View>

            <View style={styles.floatingHome}>
              <Ionicons
                name="home-outline"
                size={25}
                color={PALETTE.lime}
              />
            </View>

            <View style={styles.floatingWork}>
              <Ionicons
                name="briefcase-outline"
                size={25}
                color={PALETTE.lime}
              />
            </View>
          </View>

          <AppText
            variant="caption"
            color="#C7D8DD"
            align="center"
          >
            YOUR PLACES. YOUR PREFERENCES.
          </AppText>
        </View>
      </LinearGradient>
    );
  }

  function renderMetrics() {
    const metrics: {
      title: string;
      value: string;
      icon: IconName;
      accent: string;
    }[] = [
      {
        title: "Saved addresses",
        value: String(
          summary.totalAddresses
        ),
        icon: "location-outline",
        accent: PALETTE.teal,
      },
      {
        title: "Home destinations",
        value: String(
          summary.homeAddresses
        ),
        icon: "home-outline",
        accent: PALETTE.blue,
      },
      {
        title: "Work destinations",
        value: String(
          summary.workAddresses
        ),
        icon: "briefcase-outline",
        accent: PALETTE.purple,
      },
      {
        title: "Available slots",
        value: String(
          summary.remainingCapacity
        ),
        icon: "add-circle-outline",
        accent: PALETTE.teal,
      },
    ];

    return (
      <View style={styles.metricGrid}>
        {metrics.map((metric) => (
          <View
            key={metric.title}
            style={[
              styles.metricCard,
              {
                width: tablet
                  ? "24%"
                  : "48.5%",
              },
            ]}
          >
            <Ionicons
              name={metric.icon}
              size={26}
              color={metric.accent}
            />

            <AppText
              variant="h2"
              color={metric.accent}
            >
              {metric.value}
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {metric.title}
            </AppText>
          </View>
        ))}
      </View>
    );
  }

  function renderFeedback() {
    if (!feedback) {
      return null;
    }

    const accent =
      feedback.type === "success"
        ? PALETTE.success
        : feedback.type === "error"
          ? PALETTE.error
          : PALETTE.teal;

    return (
      <View
        accessibilityRole="alert"
        style={[
          styles.feedbackCard,
          {
            backgroundColor:
              feedback.type === "error"
                ? "#FFF1F1"
                : "#EAF5EF",
          },
        ]}
      >
        <Ionicons
          name={
            feedback.type === "success"
              ? "checkmark-circle-outline"
              : feedback.type === "error"
                ? "alert-circle-outline"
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

  function renderDeleteConfirmation() {
    if (!pendingDelete) {
      return null;
    }

    return (
      <View style={styles.deleteCard}>
        <View style={styles.deleteIcon}>
          <Ionicons
            name="trash-outline"
            size={32}
            color={PALETTE.error}
          />
        </View>

        <AppText variant="h3">
          Remove this address?
        </AppText>

        <AppText
          variant="bodySmall"
          muted
        >
          {pendingDelete.fullName}
          {"\n"}
          {pendingDelete.addressLine1}
          {"\n"}
          {pendingDelete.city},{" "}
          {pendingDelete.postalCode}
        </AppText>

        {pendingDelete.isDefault && (
          <View style={styles.warningBox}>
            <Ionicons
              name="alert-circle-outline"
              size={23}
              color={PALETTE.warning}
            />

            <AppText
              variant="bodySmall"
              color={PALETTE.warning}
              style={styles.flex}
            >
              This is your preferred delivery
              address. Review your default
              address after removing it.
            </AppText>
          </View>
        )}

        <View style={styles.formActions}>
          <Button
            title="Keep address"
            variant="outline"
            disabled={saving}
            onPress={() => {
              setPendingDelete(null);
            }}
          />

          <Button
            title="Remove address"
            variant="danger"
            loading={saving}
            disabled={saving}
            onPress={() => {
              void confirmDelete();
            }}
          />
        </View>
      </View>
    );
  }

  function renderAddressForm() {
    return (
      <View style={styles.formCard}>
        <View style={styles.betweenRow}>
          <View style={styles.flex}>
            <AppText
              variant="overline"
              color={PALETTE.teal}
            >
              DELIVERY DESTINATION
            </AppText>

            <AppText variant="h2">
              {mode === "edit"
                ? "Edit delivery address"
                : "Add a new address"}
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              Enter accurate delivery
              information for your orders.
            </AppText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close address form"
            disabled={saving}
            onPress={handleCancelForm}
            style={styles.closeButton}
          >
            <Ionicons
              name="close"
              size={25}
              color={PALETTE.navy}
            />
          </Pressable>
        </View>

        <View style={styles.divider} />

        <AddressForm
          key={
            editingAddress?.id ??
            "new-address"
          }
          initialAddress={
            editingAddress
          }
          onSubmit={
            handleSaveAddress
          }
          onCancel={
            handleCancelForm
          }
          loading={saving}
          disabled={saving}
          showDefaultOption={true}
          submitTitle={
            mode === "edit"
              ? "Save changes"
              : "Save delivery address"
          }
        />
      </View>
    );
  }

  function renderFilters() {
    return (
      <View style={styles.filterCard}>
        <Input
          placeholder="Search name, city or PIN code"
          value={query}
          onChangeText={setQuery}
          editable={!saving}
          leftIcon={
            <Ionicons
              name="search-outline"
              size={22}
              color={colors.text.muted}
            />
          }
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={
            styles.filterRow
          }
        >
          {FILTERS.map((item) => {
            const active =
              filter === item.id;

            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{
                  selected: active,
                }}
                onPress={() => {
                  setFilter(item.id);
                }}
                style={[
                  styles.filterButton,
                  active &&
                    styles.activeFilter,
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={19}
                  color={
                    active
                      ? "#FFFFFF"
                      : PALETTE.teal
                  }
                />

                <AppText
                  variant="label"
                  color={
                    active
                      ? "#FFFFFF"
                      : PALETTE.teal
                  }
                >
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  function renderEmptyState() {
    const hasAddresses =
      addresses.length > 0;

    return (
      <View style={styles.stateCard}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name={
              hasAddresses
                ? "search-outline"
                : "map-outline"
            }
            size={52}
            color={PALETTE.teal}
          />
        </View>

        <AppText
          variant="h2"
          align="center"
        >
          {hasAddresses
            ? "No matching addresses"
            : "Your address book starts here"}
        </AppText>

        <AppText
          variant="body"
          muted
          align="center"
          style={styles.stateDescription}
        >
          {hasAddresses
            ? "Try another search or select a different address category."
            : "Save your first delivery address to make future checkouts easier."}
        </AppText>

        <Button
          title={
            hasAddresses
              ? "Clear filters"
              : "Add first address"
          }
          disabled={busy}
          onPress={() => {
            if (hasAddresses) {
              setQuery("");

              setFilter("all");

              return;
            }

            handleCreate();
          }}
        />
      </View>
    );
  }

  function renderAddressList() {
    return (
      <>
        {renderFilters()}

        <View style={styles.betweenRow}>
          <View style={styles.flex}>
            <AppText variant="h2">
              Saved destinations
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              {filteredAddresses.length} of{" "}
              {addresses.length} addresses
            </AppText>
          </View>

          <Button
            title="Add address"
            variant="outline"
            size="sm"
            disabled={
              busy ||
              !canAddAddress(addresses)
            }
            onPress={handleCreate}
            leftIcon={
              <Ionicons
                name="add"
                size={20}
                color={PALETTE.teal}
              />
            }
          />
        </View>

        {filteredAddresses.length === 0
          ? renderEmptyState()
          : (
            <View style={styles.addressGrid}>
              {filteredAddresses.map(
                (address) => (
                  <View
                    key={address.id}
                    style={{
                      width: desktop
                        ? "32%"
                        : tablet
                          ? "48.5%"
                          : "100%",
                    }}
                  >
                    <AddressCard
                      address={address}
                      disabled={
                        busy ||
                        pendingDelete !== null
                      }
                      onEdit={() => {
                        handleEdit(address);
                      }}
                      onDelete={() => {
                        handleDeleteRequest(
                          address
                        );
                      }}
                      onSetDefault={() => {
                        void handleSetDefault(
                          address
                        );
                      }}
                    />
                  </View>
                )
              )}

              {canAddAddress(addresses) &&
                filter === "all" &&
                query.trim() === "" && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add another delivery address"
                    disabled={busy}
                    onPress={handleCreate}
                    style={[
                      styles.addAddressCard,
                      {
                        width: desktop
                          ? "32%"
                          : tablet
                            ? "48.5%"
                            : "100%",
                      },
                    ]}
                  >
                    <View style={styles.addIcon}>
                      <Ionicons
                        name="add"
                        size={35}
                        color={PALETTE.teal}
                      />
                    </View>

                    <AppText
                      variant="h3"
                      align="center"
                    >
                      Add another destination
                    </AppText>

                    <AppText
                      variant="bodySmall"
                      muted
                      align="center"
                    >
                      Home, work or somewhere
                      new.
                    </AppText>
                  </Pressable>
                )}
            </View>
          )}
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AutoHeal homepage"
          onPress={() => {
            router.replace("/");
          }}
        >
          <Logo size={28} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          style={styles.backButton}
          onPress={() => {
            router.replace(
              "/profile" as Href
            );
          }}
        >
          <Ionicons
            name="arrow-back"
            size={20}
            color={PALETTE.teal}
          />

          <AppText
            variant="label"
            color={PALETTE.teal}
          >
            My account
          </AppText>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={
          styles.scrollContent
        }
      >
        <View style={styles.container}>
          <View style={styles.betweenRow}>
            <AppText
              variant="caption"
              muted
            >
              Home / Account / Addresses
            </AppText>

            <Button
              title="Refresh"
              variant="outline"
              size="sm"
              loading={refreshing}
              disabled={
                busy ||
                mode !== "list"
              }
              onPress={handleRefresh}
              leftIcon={
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color={PALETTE.teal}
                />
              }
            />
          </View>

          {renderHero()}

          {renderFeedback()}

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator
                size="large"
                color={PALETTE.teal}
              />

              <AppText variant="h3">
                Loading your address book...
              </AppText>

              <AppText
                variant="bodySmall"
                muted
                align="center"
              >
                Retrieving saved delivery
                destinations.
              </AppText>
            </View>
          ) : error || !hasLoaded ? (
            <View style={styles.stateCard}>
              <Ionicons
                name="cloud-offline-outline"
                size={54}
                color={PALETTE.warning}
              />

              <AppText
                variant="h2"
                align="center"
              >
                Address book unavailable
              </AppText>

              <AppText
                variant="bodySmall"
                muted
                align="center"
                style={styles.stateDescription}
              >
                {error ??
                  "Your saved addresses are unavailable."}
              </AppText>

              <Button
                title="Try again"
                disabled={saving}
                onPress={() => {
                  void loadAddresses();
                }}
              />
            </View>
          ) : (
            <>
              {renderMetrics()}

              {renderDeleteConfirmation()}

              {mode === "list"
                ? renderAddressList()
                : renderAddressForm()}

              <View style={styles.privacyCard}>
                <View style={styles.privacyIcon}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={29}
                    color={PALETTE.teal}
                  />
                </View>

                <View style={styles.flex}>
                  <AppText variant="h4">
                    Your delivery information
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    muted
                  >
                    Saved addresses are retrieved
                    through your authenticated
                    account. Only provide information
                    necessary for order delivery.
                    Address availability is subject
                    to server validation.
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
              From your cart to your doorstep.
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

export default function AddressBookScreen() {
  const router = useRouter();

  const auth = useAuth();

  return (
    <AuthGuard
      requireVerifiedEmail={true}
      onSignIn={() => {
        router.push(
          "/(auth)/login" as Href
        );
      }}
      onContinueShopping={() => {
        router.replace("/");
      }}
    >
      {auth.user && (
        <AddressBookDashboard
          key={auth.user.id}
        />
      )}
    </AuthGuard>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F7F8FA",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.base,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
    gap: spacing.sm,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  scrollContent: {
    flexGrow: 1,
    padding: spacing.base,
  },

  container: {
    width: "100%",
    maxWidth: 1280,
    alignSelf: "center",
    gap: spacing.xl,
  },

  flex: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  betweenRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  hero: {
    padding: spacing["2xl"],
    borderRadius: radius["3xl"],
    overflow: "hidden",
    gap: spacing["2xl"],
  },

  heroDesktop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 350,
  },

  heroOrbit: {
    position: "absolute",
    width: 700,
    height: 700,
    borderRadius: 350,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.13)",
    top: -350,
    right: -200,
  },

  heroContent: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    gap: spacing.lg,
  },

  heroEyebrow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  heroDescription: {
    maxWidth: 580,
    lineHeight: 25,
  },

  heroActions: {
    alignItems: "flex-start",
  },

  heroVisual: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
    paddingVertical: spacing.base,
  },

  visualOuter: {
    width: 210,
    height: 210,
    borderRadius: 105,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },

  visualMiddle: {
    width: 165,
    height: 165,
    borderRadius: 83,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },

  visualInner: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor:
      "rgba(200,241,105,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  floatingHome: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: "#234B46",
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },

  floatingWork: {
    position: "absolute",
    bottom: 0,
    left: 0,
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: "#234B46",
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },

  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.md,
  },

  metricCard: {
    minHeight: 125,
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  filterCard: {
    padding: spacing.base,
    gap: spacing.base,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    backgroundColor: "#EAF5EF",
    borderRadius: radius.full,
  },

  activeFilter: {
    backgroundColor: PALETTE.teal,
  },

  addressGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "stretch",
    rowGap: spacing.lg,
  },

  addressCard: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  defaultAddressCard: {
    borderColor: PALETTE.teal,
    borderWidth: 1.5,
  },

  defaultRibbon: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs,
    backgroundColor: "#EAF5EF",
    padding: spacing.sm,
    borderRadius: radius.md,
  },

  addressIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
  },

  typeBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },

  addressBody: {
    flexGrow: 1,
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },

  divider: {
    width: "100%",
    height: 1,
    backgroundColor: colors.border.light,
  },

  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },

  disabledAction: {
    opacity: 0.4,
  },

  addAddressCard: {
    minHeight: 320,
    padding: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.base,
    backgroundColor: "#F0F7F2",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#A6C8B6",
    borderRadius: radius["2xl"],
  },

  addIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  formCard: {
    width: "100%",
    maxWidth: 780,
    alignSelf: "center",
    padding: spacing.lg,
    gap: spacing.xl,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  closeButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
  },

  formActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.md,
  },

  feedbackCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.lg,
  },

  deleteCard: {
    padding: spacing.xl,
    gap: spacing.base,
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: "#F2C7C7",
  },

  deleteIcon: {
    width: 58,
    height: 58,
    borderRadius: radius.xl,
    backgroundColor: "#FFF1F1",
    alignItems: "center",
    justifyContent: "center",
  },

  warningBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    backgroundColor: "#FFF9ED",
    borderRadius: radius.lg,
  },

  stateCard: {
    minHeight: 320,
    padding: spacing["2xl"],
    gap: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  stateDescription: {
    maxWidth: 480,
    lineHeight: 24,
  },

  emptyIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  privacyCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: "#EAF5EF",
    borderRadius: radius.xl,
  },

  privacyIcon: {
    width: 50,
    height: 50,
    borderRadius: radius.lg,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  footer: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing["3xl"],
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
});