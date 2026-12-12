import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { useAuth } from "../../context/AuthContext";

import {
  getAddresses,
  sortAddresses,
  getAddressTypeLabel,
  checkAddressServiceability,
  type AddressServiceabilityResponse,
} from "../../services/api/addressService";

import type {
  ShippingAddress,
} from "../../types/order";

import AppText from "../common/AppText";
import Button from "../common/Button";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

export interface SavedAddressSelectorProps {
  selectedAddressId?: string | null;

  onSelect: (
    address: ShippingAddress
  ) => void;

  onContinue: (
    address: ShippingAddress
  ) => void | Promise<void>;

  onAddNew: () => void;

  onManageAddresses?: () => void;

  onBack?: () => void;

  disabled?: boolean;

  loading?: boolean;
}

const PALETTE = {
  navy: "#122339",
  dark: "#0B1829",
  teal: "#176B60",
  lime: "#C8F169",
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

interface AddressOptionProps {
  address: ShippingAddress;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}

function AddressOption({
  address,
  selected,
  disabled,
  onPress,
}: AddressOptionProps) {
  const accent =
    address.type === "home"
      ? PALETTE.teal
      : address.type === "work"
        ? PALETTE.blue
        : PALETTE.purple;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={
        `${getAddressTypeLabel(address.type)} address, ${address.fullName}, ${address.city}`
      }
      accessibilityState={{
        checked: selected,
        disabled,
      }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.addressCard,

        selected &&
          styles.selectedCard,

        pressed &&
          !disabled &&
          styles.pressedCard,

        disabled &&
          styles.disabledCard,
      ]}
    >
      <View style={styles.betweenRow}>
        <View style={styles.addressHeading}>
          <View style={styles.addressIcon}>
            <Ionicons
              name={
                ADDRESS_ICONS[address.type]
              }
              size={25}
              color={accent}
            />
          </View>

          <View style={styles.flex}>
            <AppText
              variant="caption"
              color={accent}
            >
              {getAddressTypeLabel(
                address.type
              ).toUpperCase()}
            </AppText>

            <AppText variant="h4">
              {address.fullName}
            </AppText>
          </View>
        </View>

        <View
          style={[
            styles.radioOuter,

            selected &&
              styles.radioSelected,
          ]}
        >
          {selected && (
            <View style={styles.radioInner} />
          )}
        </View>
      </View>

      {address.isDefault && (
        <View style={styles.defaultBadge}>
          <Ionicons
            name="star"
            size={14}
            color={PALETTE.teal}
          />

          <AppText
            variant="caption"
            color={PALETTE.teal}
          >
            Preferred destination
          </AppText>
        </View>
      )}

      <View style={styles.addressDetails}>
        <AppText
          variant="bodySmall"
          muted
        >
          {address.addressLine1}
        </AppText>

        {address.addressLine2 ? (
          <AppText
            variant="bodySmall"
            muted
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
        >
          {address.city}, {address.state}
        </AppText>

        <AppText variant="label">
          {address.postalCode},{" "}
          {address.country}
        </AppText>
      </View>

      <View style={styles.divider} />

      <View style={styles.contactRow}>
        <Ionicons
          name="call-outline"
          size={18}
          color={PALETTE.teal}
        />

        <AppText variant="bodySmall">
          {address.phone}
        </AppText>
      </View>

      {selected && (
        <View style={styles.selectedFooter}>
          <Ionicons
            name="checkmark-circle"
            size={19}
            color={PALETTE.teal}
          />

          <AppText
            variant="caption"
            color={PALETTE.teal}
          >
            Selected for this delivery
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

function SavedAddressContent({
  selectedAddressId = null,
  onSelect,
  onContinue,
  onAddNew,
  onManageAddresses,
  onBack,
  disabled = false,
  loading = false,
  customerId,
}: SavedAddressSelectorProps & {
  customerId: string;
}) {
  const { width } =
    useWindowDimensions();

  const desktop = width >= 1000;

  const [addresses, setAddresses] =
    useState<ShippingAddress[]>([]);

  const [selectedId, setSelectedId] =
    useState<string | null>(
      selectedAddressId
    );

  const [fetching, setFetching] =
    useState(true);

  const [checking, setChecking] =
    useState(false);

  const [continuing, setContinuing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [serviceabilityError, setServiceabilityError] =
    useState<string | null>(null);

  const [serviceability, setServiceability] =
    useState<AddressServiceabilityResponse | null>(
      null
    );

  const mountedRef = useRef(true);

  const continueLock = useRef(false);

  const addressRequestVersion =
    useRef(0);

  const deliveryRequestVersion =
    useRef(0);

  const addressController =
    useRef<AbortController | null>(
      null
    );

  const deliveryController =
    useRef<AbortController | null>(
      null
    );

  const selectedIdRef =
    useRef<string | null>(
      selectedAddressId
    );

  const onSelectRef =
    useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const selectedAddress =
    addresses.find(
      (address) =>
        address.id === selectedId
    ) ?? null;

  const busy =
    disabled ||
    loading ||
    fetching ||
    continuing;

  const loadAddresses = useCallback(
    async (): Promise<void> => {
      addressController.current?.abort();

      deliveryController.current?.abort();

      deliveryRequestVersion.current += 1;

      const controller =
        new AbortController();

      addressController.current =
        controller;

      const version =
        ++addressRequestVersion.current;

      setFetching(true);

      setChecking(false);

      setError(null);

      setServiceability(null);

      setServiceabilityError(null);

      try {
        const result =
          await getAddresses({
            signal: controller.signal,
          });

        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          version !==
            addressRequestVersion.current
        ) {
          return;
        }

        if (
          result.addresses.some(
            (address) =>
              address.userId !== customerId
          )
        ) {
          throw new Error(
            "Address ownership mismatch."
          );
        }

        const sorted =
          sortAddresses(
            result.addresses
          );

        setAddresses(sorted);

        const preferred =
          sorted.find(
            (address) =>
              address.id ===
              selectedIdRef.current
          ) ??
          sorted.find(
            (address) =>
              address.isDefault
          ) ??
          sorted[0] ??
          null;

        const nextId =
          preferred?.id ?? null;

        selectedIdRef.current =
          nextId;

        setSelectedId(nextId);
      } catch {
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          version !==
            addressRequestVersion.current
        ) {
          return;
        }

        setAddresses([]);

        selectedIdRef.current = null;

        setSelectedId(null);

        setError(
          "Saved addresses could not be retrieved. Please refresh or enter a new delivery address."
        );
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted &&
          version ===
            addressRequestVersion.current
        ) {
          setFetching(false);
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

      addressRequestVersion.current += 1;

      deliveryRequestVersion.current += 1;

      addressController.current?.abort();

      deliveryController.current?.abort();
    };
  }, [loadAddresses]);

  useEffect(() => {
    if (
      selectedAddressId &&
      addresses.some(
        (address) =>
          address.id === selectedAddressId
      ) &&
      !continueLock.current
    ) {
      selectedIdRef.current =
        selectedAddressId;

      setSelectedId(
        selectedAddressId
      );
    }
  }, [
    selectedAddressId,
    addresses,
  ]);

  const verifyDelivery = useCallback(
    async (
      address: ShippingAddress
    ): Promise<void> => {
      deliveryController.current?.abort();

      const controller =
        new AbortController();

      deliveryController.current =
        controller;

      const version =
        ++deliveryRequestVersion.current;

      setChecking(true);

      setServiceability(null);

      setServiceabilityError(null);

      try {
        const result =
          await checkAddressServiceability(
            address.postalCode,
            {
              signal: controller.signal,
            }
          );

        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          version !==
            deliveryRequestVersion.current ||
          selectedIdRef.current !==
            address.id
        ) {
          return;
        }

        if (
          result.postalCode !==
          address.postalCode
        ) {
          throw new Error(
            "Delivery PIN code mismatch."
          );
        }

        setServiceability(result);
      } catch {
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          version !==
            deliveryRequestVersion.current
        ) {
          return;
        }

        setServiceabilityError(
          "Delivery availability could not be confirmed. Please try again."
        );
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted &&
          version ===
            deliveryRequestVersion.current
        ) {
          setChecking(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (
      fetching ||
      !selectedAddress
    ) {
      return;
    }

    onSelectRef.current(
      selectedAddress
    );

    void verifyDelivery(
      selectedAddress
    );

    return () => {
      deliveryController.current?.abort();
    };
  }, [
    fetching,
    selectedAddress,
    verifyDelivery,
  ]);

  function handleSelect(
    address: ShippingAddress
  ): void {
    if (
      busy ||
      continueLock.current ||
      address.userId !== customerId ||
      selectedIdRef.current ===
        address.id
    ) {
      return;
    }

    deliveryController.current?.abort();

    deliveryRequestVersion.current += 1;

    selectedIdRef.current =
      address.id;

    setSelectedId(address.id);

    setServiceability(null);

    setServiceabilityError(null);

    setChecking(true);
  }

  const canContinue =
    selectedAddress !== null &&
    serviceability !== null &&
    serviceability.serviceable &&
    serviceability.postalCode ===
      selectedAddress.postalCode &&
    !checking &&
    !busy;

  async function handleContinue():
    Promise<void> {
    if (
      !canContinue ||
      !selectedAddress ||
      continueLock.current ||
      selectedIdRef.current !==
        selectedAddress.id
    ) {
      return;
    }

    continueLock.current = true;

    setContinuing(true);

    setServiceabilityError(null);

    try {
      await onContinue(
        selectedAddress
      );
    } catch {
      if (mountedRef.current) {
        setServiceabilityError(
          "The delivery address could not be applied. Please try again."
        );
      }
    } finally {
      continueLock.current = false;

      if (mountedRef.current) {
        setContinuing(false);
      }
    }
  }

  function renderHeader() {
    return (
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
        <View style={styles.heroOrbit} />

        <View style={styles.heroIcon}>
          <Ionicons
            name="navigate-outline"
            size={32}
            color={PALETTE.lime}
          />
        </View>

        <AppText
          variant="overline"
          color={PALETTE.lime}
        >
          DESTINATION CHECKPOINT
        </AppText>

        <AppText
          variant="h1"
          color="#FFFFFF"
        >
          Where should we deliver?
        </AppText>

        <AppText
          variant="bodySmall"
          color="#C7D8DD"
          style={styles.heroDescription}
        >
          Choose a saved destination or
          add a new address. We will check
          delivery availability before
          continuing to payment.
        </AppText>

        <View style={styles.heroFooter}>
          <Ionicons
            name="shield-checkmark-outline"
            size={19}
            color={PALETTE.lime}
          />

          <AppText
            variant="caption"
            color="#C7D8DD"
            style={styles.flex}
          >
            Address validation before
            checkout execution
          </AppText>
        </View>
      </LinearGradient>
    );
  }

  function renderDeliveryStatus() {
    if (!selectedAddress) {
      return null;
    }

    if (checking) {
      return (
        <View style={styles.statusCard}>
          <ActivityIndicator
            size="small"
            color={PALETTE.teal}
          />

          <View style={styles.flex}>
            <AppText variant="label">
              Checking delivery availability
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              Verifying PIN code{" "}
              {selectedAddress.postalCode}
            </AppText>
          </View>
        </View>
      );
    }

    if (serviceabilityError) {
      return (
        <View style={styles.warningCard}>
          <View style={styles.statusRow}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color={PALETTE.warning}
            />

            <View style={styles.flex}>
              <AppText
                variant="label"
                color={PALETTE.warning}
              >
                Delivery check unavailable
              </AppText>

              <AppText
                variant="bodySmall"
                muted
              >
                {serviceabilityError}
              </AppText>
            </View>
          </View>

          <Button
            title="Check again"
            variant="outline"
            size="sm"
            disabled={busy}
            onPress={() => {
              void verifyDelivery(
                selectedAddress
              );
            }}
          />
        </View>
      );
    }

    if (!serviceability) {
      return null;
    }

    if (!serviceability.serviceable) {
      return (
        <View style={styles.warningCard}>
          <View style={styles.statusRow}>
            <Ionicons
              name="location-outline"
              size={28}
              color={PALETTE.warning}
            />

            <View style={styles.flex}>
              <AppText
                variant="h4"
                color={PALETTE.warning}
              >
                Delivery unavailable
              </AppText>

              <AppText
                variant="bodySmall"
                muted
              >
                {serviceability.message ||
                  "Please choose another delivery destination."}
              </AppText>
            </View>
          </View>
        </View>
      );
    }

    const deliveryDays =
      serviceability.estimatedDeliveryDays;

    return (
      <View style={styles.deliveryCard}>
        <View style={styles.statusRow}>
          <View style={styles.deliveryIcon}>
            <Ionicons
              name="checkmark-circle"
              size={32}
              color={PALETTE.success}
            />
          </View>

          <View style={styles.flex}>
            <AppText
              variant="h4"
              color={PALETTE.success}
            >
              Delivery available
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              PIN code{" "}
              {selectedAddress.postalCode}
              {" is serviceable."}
            </AppText>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.deliveryDetail}>
          <Ionicons
            name="time-outline"
            size={23}
            color={PALETTE.teal}
          />

          <View style={styles.flex}>
            <AppText variant="label">
              Estimated delivery
            </AppText>

            <AppText
              variant="bodySmall"
              muted
            >
              {deliveryDays === null
                ? "Estimate unavailable"
                : deliveryDays === 0
                  ? "Same-day estimate"
                  : `${deliveryDays} business ${
                      deliveryDays === 1
                        ? "day"
                        : "days"
                    }`}
            </AppText>
          </View>
        </View>

        <View style={styles.deliveryDetail}>
          <Ionicons
            name="cash-outline"
            size={23}
            color={
              serviceability.cashOnDeliveryAvailable
                ? PALETTE.teal
                : colors.text.muted
            }
          />

          <View style={styles.flex}>
            <AppText variant="label">
              Cash on delivery
            </AppText>

            <AppText
              variant="bodySmall"
              color={
                serviceability.cashOnDeliveryAvailable
                  ? PALETTE.success
                  : colors.text.muted
              }
            >
              {serviceability.cashOnDeliveryAvailable
                ? "Available for this PIN code"
                : "Unavailable for this PIN code"}
            </AppText>
          </View>
        </View>

        <AppText
          variant="caption"
          muted
        >
          Delivery estimates and payment
          availability are subject to final
          checkout validation.
        </AppText>
      </View>
    );
  }

  function renderAddressList() {
    return (
      <>
        <View style={styles.betweenRow}>
          <View style={styles.flex}>
            <AppText variant="h3">
              Saved destinations
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              {addresses.length} saved{" "}
              {addresses.length === 1
                ? "address"
                : "addresses"}
            </AppText>
          </View>

          <Button
            title="Refresh"
            variant="outline"
            size="sm"
            disabled={busy}
            onPress={() => {
              void loadAddresses();
            }}
            leftIcon={
              <Ionicons
                name="refresh-outline"
                size={17}
                color={PALETTE.teal}
              />
            }
          />
        </View>

        <View
          accessibilityRole="radiogroup"
          style={styles.addressGrid}
        >
          {addresses.map((address) => (
            <View
              key={address.id}
              style={{
                width: desktop
                  ? "48.5%"
                  : "100%",
              }}
            >
              <AddressOption
                address={address}
                selected={
                  selectedId === address.id
                }
                disabled={busy}
                onPress={() => {
                  handleSelect(address);
                }}
              />
            </View>
          ))}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add new delivery address"
            disabled={busy}
            onPress={onAddNew}
            style={[
              styles.addCard,
              {
                width: desktop
                  ? "48.5%"
                  : "100%",
              },
            ]}
          >
            <View style={styles.addIcon}>
              <Ionicons
                name="add"
                size={30}
                color={PALETTE.teal}
              />
            </View>

            <AppText
              variant="h4"
              align="center"
            >
              Add a new destination
            </AppText>

            <AppText
              variant="bodySmall"
              muted
              align="center"
            >
              Deliver somewhere different.
            </AppText>
          </Pressable>
        </View>
      </>
    );
  }

  function renderEmptyState() {
    return (
      <View style={styles.stateCard}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name="map-outline"
            size={44}
            color={PALETTE.teal}
          />
        </View>

        <AppText
          variant="h3"
          align="center"
        >
          No saved addresses yet
        </AppText>

        <AppText
          variant="bodySmall"
          muted
          align="center"
        >
          Add your delivery destination
          to continue with checkout.
        </AppText>

        <Button
          title="Add delivery address"
          disabled={busy}
          onPress={onAddNew}
          leftIcon={
            <Ionicons
              name="add"
              size={20}
              color="#FFFFFF"
            />
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}

      {fetching ? (
        <View style={styles.stateCard}>
          <ActivityIndicator
            size="large"
            color={PALETTE.teal}
          />

          <AppText variant="h4">
            Retrieving saved addresses...
          </AppText>
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <Ionicons
            name="cloud-offline-outline"
            size={44}
            color={PALETTE.warning}
          />

          <AppText
            variant="h3"
            align="center"
          >
            Address book unavailable
          </AppText>

          <AppText
            variant="bodySmall"
            muted
            align="center"
          >
            {error}
          </AppText>

          <Button
            title="Try again"
            disabled={busy}
            onPress={() => {
              void loadAddresses();
            }}
          />

          <Button
            title="Enter new address"
            variant="outline"
            disabled={busy}
            onPress={onAddNew}
          />
        </View>
      ) : addresses.length === 0 ? (
        renderEmptyState()
      ) : (
        <>
          {renderAddressList()}

          {renderDeliveryStatus()}

          {selectedAddress && (
            <View style={styles.summaryCard}>
              <View style={styles.statusRow}>
                <Ionicons
                  name="location"
                  size={28}
                  color={PALETTE.teal}
                />

                <View style={styles.flex}>
                  <AppText
                    variant="caption"
                    color={PALETTE.teal}
                  >
                    YOUR ORDER DESTINATION
                  </AppText>

                  <AppText variant="h4">
                    {selectedAddress.fullName}
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    muted
                  >
                    {selectedAddress.addressLine1}
                    {", "}
                    {selectedAddress.city}
                    {" - "}
                    {selectedAddress.postalCode}
                  </AppText>
                </View>
              </View>

              <Button
                title={
                  checking
                    ? "Checking delivery..."
                    : "Continue to payment"
                }
                fullWidth
                size="lg"
                loading={
                  continuing ||
                  loading ||
                  checking
                }
                disabled={!canContinue}
                onPress={() => {
                  void handleContinue();
                }}
                rightIcon={
                  <Ionicons
                    name="arrow-forward"
                    size={22}
                    color="#FFFFFF"
                  />
                }
              />
            </View>
          )}
        </>
      )}

      <View style={styles.footerActions}>
        {onBack && (
          <Button
            title="Back"
            variant="outline"
            disabled={busy}
            onPress={onBack}
            leftIcon={
              <Ionicons
                name="arrow-back"
                size={19}
                color={PALETTE.teal}
              />
            }
          />
        )}

        {onManageAddresses && (
          <Button
            title="Manage address book"
            variant="ghost"
            disabled={busy}
            onPress={onManageAddresses}
          />
        )}
      </View>

      <View style={styles.privacyNote}>
        <Ionicons
          name="lock-closed-outline"
          size={19}
          color={PALETTE.teal}
        />

        <AppText
          variant="caption"
          muted
          style={styles.flex}
        >
          Your selected address is used
          for delivery. Final address
          ownership and serviceability
          must be validated by the server.
        </AppText>
      </View>
    </View>
  );
}

export function SavedAddressSelector(
  props: SavedAddressSelectorProps
) {
  const auth = useAuth();

  if (!auth.isInitialized) {
    return (
      <View style={styles.stateCard}>
        <ActivityIndicator
          size="large"
          color={PALETTE.teal}
        />

        <AppText
          variant="bodySmall"
          muted
        >
          Preparing delivery options...
        </AppText>
      </View>
    );
  }

  if (
    !auth.isAuthenticated ||
    !auth.user ||
    !auth.isEmailVerified
  ) {
    return (
      <View style={styles.stateCard}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name="location-outline"
            size={44}
            color={PALETTE.teal}
          />
        </View>

        <AppText
          variant="h3"
          align="center"
        >
          Enter your delivery address
        </AppText>

        <AppText
          variant="bodySmall"
          muted
          align="center"
        >
          Saved addresses are available
          to verified customer accounts.
          You can enter a new address
          for this checkout.
        </AppText>

        <Button
          title="Enter delivery address"
          disabled={
            props.disabled ||
            props.loading
          }
          onPress={props.onAddNew}
        />

        {props.onBack && (
          <Button
            title="Back to cart"
            variant="outline"
            disabled={
              props.disabled ||
              props.loading
            }
            onPress={props.onBack}
          />
        )}
      </View>
    );
  }

  return (
    <SavedAddressContent
      key={auth.user.id}
      {...props}
      customerId={auth.user.id}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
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
    overflow: "hidden",
    padding: spacing.xl,
    borderRadius: radius["2xl"],
    gap: spacing.md,
  },

  heroOrbit: {
    position: "absolute",
    width: 400,
    height: 400,
    borderRadius: 200,
    borderWidth: 1,
    borderColor:
      "rgba(200,241,105,0.18)",
    top: -200,
    right: -120,
  },

  heroIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.xl,
    backgroundColor:
      "rgba(200,241,105,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  heroDescription: {
    maxWidth: 560,
    lineHeight: 23,
  },

  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor:
      "rgba(255,255,255,0.15)",
  },

  addressGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "stretch",
    rowGap: spacing.base,
  },

  addressCard: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
  },

  selectedCard: {
    backgroundColor: "#F5FAF6",
    borderColor: PALETTE.teal,
  },

  pressedCard: {
    opacity: 0.85,
  },

  disabledCard: {
    opacity: 0.65,
  },

  addressHeading: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  addressIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border.dark,
    alignItems: "center",
    justifyContent: "center",
  },

  radioSelected: {
    borderColor: PALETTE.teal,
  },

  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: PALETTE.teal,
  },

  defaultBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: "#EAF5EF",
  },

  addressDetails: {
    flexGrow: 1,
    gap: spacing.xs,
  },

  divider: {
    height: 1,
    width: "100%",
    backgroundColor: colors.border.light,
  },

  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  selectedFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: "#EAF5EF",
    padding: spacing.sm,
    borderRadius: radius.md,
  },

  addCard: {
    minHeight: 220,
    padding: spacing.xl,
    gap: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#A6C8B6",
    borderRadius: radius.xl,
    backgroundColor: "#F0F7F2",
  },

  addIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  statusCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: "#F7F8FA",
    borderRadius: radius.xl,
  },

  statusRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  warningCard: {
    padding: spacing.lg,
    gap: spacing.base,
    backgroundColor: "#FFF9ED",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "#F0DFB6",
  },

  deliveryCard: {
    padding: spacing.lg,
    gap: spacing.base,
    backgroundColor: "#EAF7ED",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: "#C7E5D0",
  },

  deliveryIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  deliveryDetail: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  summaryCard: {
    padding: spacing.lg,
    gap: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: "#FFFFFF",
  },

  stateCard: {
    minHeight: 240,
    padding: spacing.xl,
    gap: spacing.base,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
    backgroundColor: "#FFFFFF",
  },

  emptyIcon: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  footerActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  privacyNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.base,
    backgroundColor: "#F7F8FA",
    borderRadius: radius.lg,
  },
});

export default SavedAddressSelector;