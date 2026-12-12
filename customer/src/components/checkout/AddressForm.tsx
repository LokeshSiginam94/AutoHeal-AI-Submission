import React, { useState } from "react";

import {
  View,
  ScrollView,
  Pressable,
  Modal,
  StyleSheet,
  Switch,
  ActivityIndicator,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import AppText from "../common/AppText";
import Input from "../common/Input";
import Button from "../common/Button";

import { useResponsive } from "../../hooks/useResponsive";

import {
  useDeliveryServiceability,
} from "../../hooks/useDeliveryServiceability";

import {
  ADDRESS_TYPES,
  INDIAN_STATES,
  DEFAULT_ADDRESS_VALUES,
  validateAddress,
  validateAddressField,
  addressToFormValues,
  getFirstAddressError,
  toCreateAddressRequest,
} from "../../validation/addressSchema";

import type {
  AddressFormInput,
  AddressFormField,
  AddressFormErrors,
} from "../../validation/addressSchema";

import type {
  ShippingAddress,
} from "../../types/order";

import type {
  CreateAddressRequest,
} from "../../types/user";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

export interface AddressFormProps {
  initialAddress?: ShippingAddress | null;

  onSubmit: (
    address: CreateAddressRequest
  ) => void | Promise<void>;

  onCancel?: () => void;

  loading?: boolean;

  disabled?: boolean;

  submitTitle?: string;

  showDefaultOption?: boolean;
}

export function AddressForm({
  initialAddress = null,
  onSubmit,
  onCancel,
  loading = false,
  disabled = false,
  submitTitle = "Save and continue",
  showDefaultOption = false,
}: AddressFormProps) {
  const { width } = useResponsive();

  const compact = width < 768;

  const [values, setValues] =
    useState<AddressFormInput>(() =>
      initialAddress
        ? addressToFormValues(
            initialAddress
          )
        : {
            ...DEFAULT_ADDRESS_VALUES,
          }
    );

  const [errors, setErrors] =
    useState<AddressFormErrors>({});

  const [touched, setTouched] =
    useState<
      Partial<
        Record<AddressFormField, boolean>
      >
    >({});

  const [stateModalOpen, setStateModalOpen] =
    useState(false);

  const [stateSearch, setStateSearch] =
    useState("");

  const [submitting, setSubmitting] =
    useState(false);

  const [submitError, setSubmitError] =
    useState<string | null>(null);

  const isLocked =
    disabled || loading || submitting;

  const validPostalCode =
    /^[1-9][0-9]{5}$/.test(values.postalCode);

  const delivery = useDeliveryServiceability({
    postalCode: values.postalCode,
    enabled: validPostalCode,
  });

  const deliveryAvailable =
    delivery.canContinue &&
    delivery.postalCode === values.postalCode;

  const deliveryColor =
    delivery.loading
      ? "#B7791F"
      : deliveryAvailable
        ? "#176B60"
        : "#C53030";

  // Update and validate a field

  function updateField<
    K extends AddressFormField
  >(
    field: K,
    value: AddressFormInput[K]
  ) {
    if (isLocked) return;

    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSubmitError(null);

    if (touched[field]) {
      const error =
        validateAddressField(
          field,
          value
        );

      setErrors((previous) => ({
        ...previous,
        [field]: error ?? undefined,
      }));
    }
  }

  // Validate after leaving a field

  function handleBlur(
    field: AddressFormField
  ) {
    setTouched((previous) => ({
      ...previous,
      [field]: true,
    }));

    const error =
      validateAddressField(
        field,
        values[field]
      );

    setErrors((previous) => ({
      ...previous,
      [field]: error ?? undefined,
    }));
  }

  // State selection

  function openStateSelector() {
    if (isLocked) return;

    setStateSearch("");

    setStateModalOpen(true);
  }

  function selectState(state: string) {
    if (isLocked) return;

    updateField("state", state);

    setTouched((previous) => ({
      ...previous,
      state: true,
    }));

    setErrors((previous) => ({
      ...previous,
      state: undefined,
    }));

    setStateModalOpen(false);
  }

  const filteredStates =
    INDIAN_STATES.filter((state) =>
      state
        .toLowerCase()
        .includes(
          stateSearch
            .trim()
            .toLowerCase()
        )
    );

  // Required field completion

  const requiredFields:
    AddressFormField[] = [
      "fullName",
      "phone",
      "addressLine1",
      "postalCode",
      "city",
      "state",
    ];

  const completedFields =
    requiredFields.filter(
      (field) =>
        validateAddressField(
          field,
          values[field]
        ) === null
    ).length;

  const completionPercentage =
    Math.round(
      (completedFields /
        requiredFields.length) *
        100
    );

  const completionWidth =
    `${completionPercentage}%` as `${number}%`;

  // Submit validated address

  async function handleSubmit() {
    if (isLocked) return;

    setSubmitError(null);

    const result =
      validateAddress(values);

    if (!result.success) {
      setErrors(result.errors);

      const allTouched:
        Partial<
          Record<
            AddressFormField,
            boolean
          >
        > = {};

      for (const field of Object.keys(
        DEFAULT_ADDRESS_VALUES
      ) as AddressFormField[]) {
        allTouched[field] = true;
      }

      setTouched(allTouched);

      setSubmitError(
        getFirstAddressError(
          result.errors
        ) ??
          "Please review your delivery details."
      );

      return;
    }

    setErrors({});

    setSubmitting(true);

    try {
      const request =
        toCreateAddressRequest(
          values
        );

      await onSubmit(request);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Unable to save your address. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Shared field layout

  const rowStyle = [
    styles.fieldRow,
    compact && styles.compactFieldRow,
  ];

  return (
    <View style={styles.container}>
      {/* Address form heading */}

      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons
            name="location-outline"
            size={28}
            color="#176B60"
          />
        </View>

        <View style={styles.headerContent}>
          <AppText
            variant="overline"
            color="#176B60"
          >
            DELIVERY DESTINATION
          </AppText>

          <AppText variant="h2">
            {initialAddress
              ? "Edit delivery address"
              : "Where should we deliver?"}
          </AppText>

          <AppText
            variant="bodySmall"
            muted
          >
            Tell us where your next
            favourite products should arrive.
          </AppText>
        </View>
      </View>

      {/* Address completion indicator */}

      <View style={styles.completionCard}>
        <View style={styles.completionHeader}>
          <View style={styles.completionLabel}>
            <Ionicons
              name={
                completionPercentage === 100
                  ? "checkmark-circle"
                  : "document-text-outline"
              }
              size={21}
              color="#176B60"
            />

            <AppText
              variant="label"
              color="#176B60"
            >
              Address completeness
            </AppText>
          </View>

          <AppText
            variant="h4"
            color="#176B60"
          >
            {completionPercentage}%
          </AppText>
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Address completeness"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: completionPercentage,
          }}
          style={styles.progressTrack}
        >
          <View
            style={[
              styles.progressFill,
              {
                width: completionWidth,
              },
            ]}
          />
        </View>

        <AppText
          variant="caption"
          muted
        >
          {completionPercentage === 100
            ? "All required fields have valid formats."
            : `${completedFields} of ${requiredFields.length} required fields completed.`}
        </AppText>
      </View>

      {/* Contact details */}

      <View style={styles.formSection}>
        <View style={styles.sectionHeading}>
          <View style={styles.sectionNumber}>
            <AppText
              variant="label"
              color="#176B60"
            >
              01
            </AppText>
          </View>

          <View style={styles.sectionText}>
            <AppText variant="h4">
              Contact information
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              Details for delivery communication.
            </AppText>
          </View>
        </View>

        <Input
          label="Full name"
          placeholder="Enter your full name"
          value={values.fullName}
          required
          editable={!isLocked}
          autoCapitalize="words"
          autoComplete="name"
          maxLength={80}
          error={errors.fullName}
          onChangeText={(value) =>
            updateField(
              "fullName",
              value
            )
          }
          onBlur={() =>
            handleBlur("fullName")
          }
          leftIcon={
            <Ionicons
              name="person-outline"
              size={20}
              color={colors.text.muted}
            />
          }
        />

        <View style={rowStyle}>
          <View style={styles.field}>
            <Input
              label="Mobile number"
              placeholder="9876543210"
              value={values.phone}
              required
              editable={!isLocked}
              keyboardType="phone-pad"
              autoComplete="tel"
              maxLength={18}
              error={errors.phone}
              helperText="Indian mobile number"
              onChangeText={(value) =>
                updateField(
                  "phone",
                  value
                )
              }
              onBlur={() =>
                handleBlur("phone")
              }
              leftIcon={
                <View style={styles.phonePrefix}>
                  <AppText
                    variant="label"
                    color="#176B60"
                  >
                    IN
                  </AppText>
                </View>
              }
            />
          </View>

          <View style={styles.field}>
            <Input
              label="Email address (optional)"
              placeholder="you@example.com"
              value={values.email ?? ""}
              editable={!isLocked}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              maxLength={254}
              error={errors.email}
              onChangeText={(value) =>
                updateField(
                  "email",
                  value
                )
              }
              onBlur={() =>
                handleBlur("email")
              }
              leftIcon={
                <Ionicons
                  name="mail-outline"
                  size={20}
                  color={colors.text.muted}
                />
              }
            />
          </View>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Delivery location */}

      <View style={styles.formSection}>
        <View style={styles.sectionHeading}>
          <View style={styles.sectionNumber}>
            <AppText
              variant="label"
              color="#176B60"
            >
              02
            </AppText>
          </View>

          <View style={styles.sectionText}>
            <AppText variant="h4">
              Delivery location
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              Help us find your destination.
            </AppText>
          </View>
        </View>

        <Input
          label="House / Flat / Building / Street"
          placeholder="House number and street name"
          value={values.addressLine1}
          required
          editable={!isLocked}
          autoComplete="street-address"
          maxLength={150}
          error={errors.addressLine1}
          onChangeText={(value) =>
            updateField(
              "addressLine1",
              value
            )
          }
          onBlur={() =>
            handleBlur("addressLine1")
          }
          leftIcon={
            <Ionicons
              name="home-outline"
              size={20}
              color={colors.text.muted}
            />
          }
        />

        <Input
          label="Area / Locality (optional)"
          placeholder="Apartment, area or locality"
          value={values.addressLine2 ?? ""}
          editable={!isLocked}
          maxLength={150}
          error={errors.addressLine2}
          onChangeText={(value) =>
            updateField(
              "addressLine2",
              value
            )
          }
          onBlur={() =>
            handleBlur("addressLine2")
          }
        />

        <Input
          label="Landmark (optional)"
          placeholder="Nearby school, hospital or landmark"
          value={values.landmark ?? ""}
          editable={!isLocked}
          maxLength={100}
          error={errors.landmark}
          onChangeText={(value) =>
            updateField(
              "landmark",
              value
            )
          }
          onBlur={() =>
            handleBlur("landmark")
          }
          leftIcon={
            <Ionicons
              name="flag-outline"
              size={20}
              color={colors.text.muted}
            />
          }
        />

        <View style={rowStyle}>
          <View style={styles.field}>
            <Input
              label="PIN code"
              placeholder="Enter 6-digit PIN code"
              value={values.postalCode}
              required
              editable={!isLocked}
              keyboardType="number-pad"
              autoComplete="postal-code"
              maxLength={6}
              error={errors.postalCode}
              onChangeText={(value) =>
                updateField(
                  "postalCode",
                  value
                    .replace(/\D/g, "")
                    .slice(0, 6)
                )
              }
              onBlur={() =>
                handleBlur("postalCode")
              }
              leftIcon={
                <Ionicons
                  name="navigate-outline"
                  size={20}
                  color={colors.text.muted}
                />
              }
            />
          </View>

          <View style={styles.field}>
            <Input
              label="City / Town"
              placeholder="Enter your city"
              value={values.city}
              required
              editable={!isLocked}
              autoCapitalize="words"
              maxLength={80}
              error={errors.city}
              onChangeText={(value) =>
                updateField(
                  "city",
                  value
                )
              }
              onBlur={() =>
                handleBlur("city")
              }
              leftIcon={
                <Ionicons
                  name="business-outline"
                  size={20}
                  color={colors.text.muted}
                />
              }
            />
          </View>
        </View>

        <View style={rowStyle}>
          {/* State selector */}

          <View style={styles.field}>
            <View style={styles.selectContainer}>
              <AppText variant="label">
                State / Union territory{" "}
                <AppText
                  variant="label"
                  color={colors.status.error}
                >
                  *
                </AppText>
              </AppText>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Select state"
                accessibilityState={{
                  disabled: isLocked,
                  expanded: stateModalOpen,
                }}
                disabled={isLocked}
                onPress={openStateSelector}
                style={[
                  styles.selectButton,
                  errors.state &&
                    styles.invalidSelect,
                  isLocked &&
                    styles.disabled,
                ]}
              >
                <Ionicons
                  name="map-outline"
                  size={20}
                  color={colors.text.muted}
                />

                <AppText
                  variant="bodySmall"
                  color={
                    values.state
                      ? colors.text.primary
                      : colors.text.muted
                  }
                  style={{ flex: 1 }}
                  numberOfLines={2}
                >
                  {values.state ||
                    "Select your state"}
                </AppText>

                <Ionicons
                  name="chevron-down"
                  size={19}
                  color={colors.text.muted}
                />
              </Pressable>

              {errors.state && (
                <AppText
                  variant="caption"
                  color={colors.status.error}
                >
                  {errors.state}
                </AppText>
              )}
            </View>
          </View>

          {/* Country display */}

          <View style={styles.field}>
            <View style={styles.selectContainer}>
              <AppText variant="label">
                Country
              </AppText>

              <View style={styles.countryField}>
                <Ionicons
                  name="globe-outline"
                  size={21}
                  color="#176B60"
                />

                <AppText
                  variant="body"
                  style={{ flex: 1 }}
                >
                  India
                </AppText>

                <Ionicons
                  name="lock-closed-outline"
                  size={17}
                  color={colors.text.muted}
                />
              </View>

              <AppText
                variant="caption"
                muted
              >
                Domestic delivery only
              </AppText>
            </View>
          </View>
        </View>

        {/* Live delivery serviceability */}

        {validPostalCode && (
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.pinNotice,
              {
                backgroundColor: delivery.loading
                  ? "#FFF8E8"
                  : deliveryAvailable
                    ? "#EAF5EF"
                    : "#FFF0F0",
                alignItems: "flex-start",
              },
            ]}
          >
            {delivery.loading ? (
              <ActivityIndicator
                size="small"
                color={deliveryColor}
              />
            ) : (
              <Ionicons
                name={
                  deliveryAvailable
                    ? "checkmark-circle-outline"
                    : "alert-circle-outline"
                }
                size={24}
                color={deliveryColor}
              />
            )}

            <View style={styles.sectionText}>
              <AppText
                variant="label"
                color={deliveryColor}
              >
                {delivery.loading
                  ? "Checking delivery availability..."
                  : deliveryAvailable
                    ? "Delivery available"
                    : delivery.status === "error"
                      ? "Unable to verify delivery"
                      : "Delivery unavailable"}
              </AppText>

              <AppText variant="caption" muted>
                {delivery.message}
              </AppText>

              {deliveryAvailable && (
                <>
                  <View style={styles.deliveryDetail}>
                    <Ionicons
                      name="time-outline"
                      size={18}
                      color="#176B60"
                    />

                    <AppText
                      variant="bodySmall"
                      color="#176B60"
                    >
                      Estimated delivery:{" "}
                      {delivery.estimatedDeliveryDays} days
                    </AppText>
                  </View>

                  <View style={styles.deliveryDetail}>
                    <Ionicons
                      name="cash-outline"
                      size={18}
                      color={
                        delivery.cashOnDeliveryAvailable
                          ? "#176B60"
                          : "#B7791F"
                      }
                    />

                    <AppText
                      variant="bodySmall"
                      color={
                        delivery.cashOnDeliveryAvailable
                          ? "#176B60"
                          : "#B7791F"
                      }
                    >
                      {delivery.cashOnDeliveryAvailable
                        ? "Cash on Delivery available"
                        : "Online payment only"}
                    </AppText>
                  </View>
                </>
              )}

              {delivery.status === "error" && (
                <Button
                  title="Retry delivery check"
                  variant="outline"
                  size="sm"
                  disabled={isLocked}
                  onPress={delivery.refresh}
                />
              )}

              <AppText variant="caption" muted>
                Demo delivery policy. Actual courier
                coverage is not connected.
              </AppText>

              {!delivery.loading &&
                !deliveryAvailable && (
                  <AppText variant="caption" muted>
                    You may save this address, but checkout
                    requires verified delivery availability.
                  </AppText>
                )}
            </View>
          </View>
        )}
      </View>

      <View style={styles.divider} />

      {/* Address type selection */}

      <View style={styles.formSection}>
        <View style={styles.sectionHeading}>
          <View style={styles.sectionNumber}>
            <AppText
              variant="label"
              color="#176B60"
            >
              03
            </AppText>
          </View>

          <View style={styles.sectionText}>
            <AppText variant="h4">
              Address type
            </AppText>

            <AppText
              variant="caption"
              muted
            >
              Personalize your delivery destination.
            </AppText>
          </View>
        </View>

        <View
          style={[
            styles.addressTypes,
            compact &&
              styles.compactAddressTypes,
          ]}
        >
          {ADDRESS_TYPES.map((type) => {
            const selected =
              values.type === type.value;

            return (
              <Pressable
                key={type.value}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: selected,
                  disabled: isLocked,
                }}
                disabled={isLocked}
                onPress={() =>
                  updateField(
                    "type",
                    type.value
                  )
                }
                style={[
                  styles.addressTypeCard,
                  selected &&
                    styles.selectedAddressType,
                  isLocked &&
                    styles.disabled,
                ]}
              >
                <View style={styles.typeTopRow}>
                  <View
                    style={[
                      styles.typeIcon,
                      selected &&
                        styles.selectedTypeIcon,
                    ]}
                  >
                    <Ionicons
                      name={type.icon}
                      size={24}
                      color={
                        selected
                          ? "#FFFFFF"
                          : "#176B60"
                      }
                    />
                  </View>

                  <View
                    style={[
                      styles.radioOuter,
                      selected &&
                        styles.selectedRadio,
                    ]}
                  >
                    {selected && (
                      <View
                        style={
                          styles.radioInner
                        }
                      />
                    )}
                  </View>
                </View>

                <AppText
                  variant="h4"
                  color={
                    selected
                      ? "#176B60"
                      : colors.text.primary
                  }
                >
                  {type.label}
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  {type.description}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {errors.type && (
          <AppText
            variant="caption"
            color={colors.status.error}
          >
            {errors.type}
          </AppText>
        )}

        {/* Optional default address */}

        {showDefaultOption && (
          <View style={styles.defaultCard}>
            <View style={styles.defaultIcon}>
              <Ionicons
                name="bookmark-outline"
                size={24}
                color="#176B60"
              />
            </View>

            <View style={styles.sectionText}>
              <AppText variant="label">
                Set as default address
              </AppText>

              <AppText
                variant="caption"
                muted
              >
                Prefer this address for future orders.
              </AppText>
            </View>

            <Switch
              accessibilityLabel="Set as default address"
              value={values.isDefault}
              disabled={isLocked}
              onValueChange={(value) =>
                updateField(
                  "isDefault",
                  value
                )
              }
              trackColor={{
                false: "#D8DFE7",
                true: "#176B60",
              }}
              thumbColor="#FFFFFF"
            />
          </View>
        )}
      </View>

      {/* Address privacy notice */}

      <View style={styles.privacyCard}>
        <View style={styles.privacyIcon}>
          <Ionicons
            name="shield-checkmark-outline"
            size={26}
            color="#C8F169"
          />
        </View>

        <View style={styles.sectionText}>
          <AppText
            variant="label"
            color="#FFFFFF"
          >
            Your address. Your privacy.
          </AppText>

          <AppText
            variant="caption"
            color="#D5E4E1"
          >
            This form validates address details locally
            and checks PIN code delivery eligibility
            through the connected backend.
            Address information is intended
            for delivery and order processing.
            Use fictional details when testing
            the prototype.
          </AppText>
        </View>
      </View>

      {/* Form submission errors */}

      {submitError && (
        <View
          accessibilityLiveRegion="polite"
          style={styles.errorCard}
        >
          <Ionicons
            name="alert-circle-outline"
            size={24}
            color={colors.status.error}
          />

          <AppText
            variant="bodySmall"
            color={colors.status.error}
            style={{ flex: 1 }}
          >
            {submitError}
          </AppText>
        </View>
      )}

      {/* Form actions */}

      <View style={styles.actions}>
        <Button
          title={submitTitle}
          size="lg"
          fullWidth
          loading={loading || submitting}
          disabled={isLocked}
          onPress={handleSubmit}
          leftIcon={
            <Ionicons
              name="location-outline"
              size={21}
              color="#FFFFFF"
            />
          }
          rightIcon={
            <Ionicons
              name="arrow-forward"
              size={21}
              color="#FFFFFF"
            />
          }
        />

        {onCancel && (
          <Button
            title="Cancel"
            variant="ghost"
            fullWidth
            disabled={isLocked}
            onPress={onCancel}
          />
        )}

        <AppText
          variant="caption"
          muted
          align="center"
        >
          Fields marked with * are required.
        </AppText>
      </View>

      {/* Searchable state selection modal */}

      <Modal
        visible={stateModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setStateModalOpen(false)
        }
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityLabel="Close state selection"
            style={
              StyleSheet.absoluteFillObject
            }
            onPress={() =>
              setStateModalOpen(false)
            }
          />

          <View style={styles.stateModal}>
            <View style={styles.modalHeader}>
              <View style={styles.headerIcon}>
                <Ionicons
                  name="map-outline"
                  size={26}
                  color="#176B60"
                />
              </View>

              <View style={styles.sectionText}>
                <AppText variant="h3">
                  Select your state
                </AppText>

                <AppText
                  variant="caption"
                  muted
                >
                  Indian states and union territories
                </AppText>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() =>
                  setStateModalOpen(false)
                }
                style={styles.closeButton}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color={colors.text.secondary}
                />
              </Pressable>
            </View>

            <Input
              placeholder="Search state or union territory"
              value={stateSearch}
              onChangeText={setStateSearch}
              autoCapitalize="none"
              leftIcon={
                <Ionicons
                  name="search-outline"
                  size={21}
                  color={colors.text.muted}
                />
              }
            />

            <AppText
              variant="caption"
              muted
            >
              {filteredStates.length} locations
              available for selection
            </AppText>

            <ScrollView
              style={styles.stateList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
            >
              {filteredStates.map((state) => {
                const selected =
                  values.state === state;

                return (
                  <Pressable
                    key={state}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: selected,
                    }}
                    onPress={() =>
                      selectState(state)
                    }
                    style={[
                      styles.stateOption,
                      selected &&
                        styles.selectedStateOption,
                    ]}
                  >
                    <Ionicons
                      name="location-outline"
                      size={19}
                      color={
                        selected
                          ? "#176B60"
                          : colors.text.muted
                      }
                    />

                    <AppText
                      variant="body"
                      color={
                        selected
                          ? "#176B60"
                          : colors.text.primary
                      }
                      style={{ flex: 1 }}
                    >
                      {state}
                    </AppText>

                    {selected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={22}
                        color="#176B60"
                      />
                    )}
                  </Pressable>
                );
              })}

              {filteredStates.length === 0 && (
                <View style={styles.emptySearch}>
                  <Ionicons
                    name="search-outline"
                    size={36}
                    color={colors.text.muted}
                  />

                  <AppText variant="h4">
                    No matching states
                  </AppText>

                  <AppText
                    variant="bodySmall"
                    muted
                    align="center"
                  >
                    Try another state name.
                  </AppText>
                </View>
              )}
            </ScrollView>

            <Button
              title="Close"
              variant="outline"
              fullWidth
              onPress={() =>
                setStateModalOpen(false)
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius["2xl"],
    backgroundColor:
      colors.background.primary,
  },

  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  headerIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  headerContent: {
    flex: 1,
    minWidth: 0,
    gap: spacing.sm,
  },

  completionCard: {
    padding: spacing.base,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: "#DCEAE2",
    borderRadius: radius.xl,
    backgroundColor: "#F0F7F2",
  },

  completionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  completionLabel: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  progressTrack: {
    height: 7,
    borderRadius: radius.full,
    backgroundColor: "#D6E7DC",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: radius.full,
    backgroundColor: "#176B60",
  },

  formSection: {
    gap: spacing.base,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.xs,
  },

  sectionNumber: {
    width: 38,
    height: 38,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  sectionText: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },

  fieldRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.base,
  },

  compactFieldRow: {
    flexDirection: "column",
    alignItems: "stretch",
  },

  field: {
    flex: 1,
    minWidth: 0,
  },

  phonePrefix: {
    paddingRight: spacing.sm,
    borderRightWidth: 1,
    borderRightColor:
      colors.border.default,
  },

  divider: {
    height: 1,
    backgroundColor:
      colors.border.light,
  },

  selectContainer: {
    gap: spacing.sm,
  },

  selectButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.lg,
    backgroundColor:
      colors.background.primary,
  },

  invalidSelect: {
    borderColor: colors.status.error,
  },

  countryField: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.lg,
    backgroundColor:
      colors.background.secondary,
  },

  pinNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
  },

  deliveryDetail: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },

  addressTypes: {
    flexDirection: "row",
    gap: spacing.md,
  },

  compactAddressTypes: {
    flexDirection: "column",
  },

  addressTypeCard: {
    flex: 1,
    minWidth: 0,
    padding: spacing.base,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.xl,
    backgroundColor:
      colors.background.primary,
  },

  selectedAddressType: {
    borderColor: "#176B60",
    backgroundColor: "#F0F7F2",
  },

  typeTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },

  typeIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  selectedTypeIcon: {
    backgroundColor: "#176B60",
  },

  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border.dark,
    alignItems: "center",
    justifyContent: "center",
  },

  selectedRadio: {
    borderColor: "#176B60",
  },

  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#176B60",
  },

  defaultCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radius.xl,
    backgroundColor:
      colors.background.secondary,
  },

  defaultIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF5EF",
  },

  privacyCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.xl,
    backgroundColor: "#122339",
  },

  privacyIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor:
      "rgba(200,241,105,0.10)",
    alignItems: "center",
    justifyContent: "center",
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

  actions: {
    gap: spacing.md,
  },

  modalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.base,
    backgroundColor:
      "rgba(11,24,41,0.60)",
  },

  stateModal: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "85%",
    padding: spacing.lg,
    gap: spacing.base,
    borderRadius: radius["2xl"],
    backgroundColor:
      colors.background.primary,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  closeButton: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor:
      colors.background.secondary,
  },

  stateList: {
    flexShrink: 1,
    minHeight: 100,
    maxHeight: 340,
  },

  stateOption: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    marginBottom: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "transparent",
  },

  selectedStateOption: {
    backgroundColor: "#EAF5EF",
    borderColor: "#DCEAE2",
  },

  emptySearch: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.md,
  },

  disabled: {
    opacity: 0.55,
  },
});

export default AddressForm;