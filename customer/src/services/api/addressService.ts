import {
  apiGet,
  apiPost,
  apiPatch,
  apiDelete,
  type ApiRequestOptions,
} from "./client";

import { ADDRESS_ENDPOINTS } from "./endpoints";

import type {
  ShippingAddress,
} from "../../types/order";

import type {
  CreateAddressRequest,
  UpdateAddressRequest,
} from "../../types/user";

import {
  validateAddress,
  toCreateAddressRequest,
  addressToFormValues,
  isValidIndianPostalCode,
  normalizePostalCode,
} from "../../validation/addressSchema";

export const ADDRESS_SERVICE_CONFIG = {
  maximumAddresses: 10,
  defaultCountry: "India",
  requestTimeoutMs: 15000,
  minimumDeliveryDays: 1,
  maximumDeliveryDays: 30,
} as const;

export interface AddressServiceOptions
  extends ApiRequestOptions {}

export interface AddressListResponse {
  addresses: ShippingAddress[];
  total: number;
  defaultAddressId: string | null;
}

export interface AddressDetailsResponse {
  address: ShippingAddress;
}

export interface AddressMutationResponse {
  success: boolean;
  message: string;
  address: ShippingAddress | null;
}

export interface AddressDeleteResponse {
  success: boolean;
  message: string;
  deletedAddressId: string;
  defaultAddressId: string | null;
  remainingAddressCount: number;
}

export interface AddressValidationIssue {
  field: string;
  code: string;
  message: string;
}

export interface AddressValidationResponse {
  valid: boolean;
  message: string;
  issues: AddressValidationIssue[];
  normalizedAddress: CreateAddressRequest | null;
}

export interface AddressServiceabilityResponse {
  postalCode: string;
  serviceable: boolean;
  cashOnDeliveryAvailable: boolean;
  estimatedDeliveryDays: number | null;
  message: string;
}

export interface AddressBookSummary {
  totalAddresses: number;
  homeAddresses: number;
  workAddresses: number;
  otherAddresses: number;
  hasDefaultAddress: boolean;
  defaultAddress: ShippingAddress | null;
  remainingCapacity: number;
}

type OptionalAddressField =
  | "email"
  | "addressLine2"
  | "landmark";

type AddressUpdatePayload = Partial<
  Omit<CreateAddressRequest, OptionalAddressField>
> & {
  email?: string | null;
  addressLine2?: string | null;
  landmark?: string | null;
};

const ADDRESS_FIELDS = [
  "fullName",
  "phone",
  "email",
  "addressLine1",
  "addressLine2",
  "landmark",
  "city",
  "state",
  "postalCode",
  "country",
  "type",
  "isDefault",
] as const;

const OPTIONAL_ADDRESS_FIELDS = new Set<string>([
  "email",
  "addressLine2",
  "landmark",
]);

const ALLOWED_ADDRESS_FIELDS = new Set<string>(
  ADDRESS_FIELDS
);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ZERO_UUID =
  "00000000-0000-0000-0000-000000000000";

const activeMutations = new Set<string>();

function validateAddressId(id: string): string {
  if (typeof id !== "string") {
    throw new Error("Invalid address reference.");
  }

  const normalized = id.trim().toLowerCase();

  if (
    !UUID_PATTERN.test(normalized) ||
    normalized === ZERO_UUID
  ) {
    throw new Error("Invalid address reference.");
  }

  return normalized;
}

function normalizeAddressRequest(
  request: CreateAddressRequest
): CreateAddressRequest {
  const result = validateAddress(request);

  if (!result.success) {
    throw new Error(
      "Please provide a valid delivery address."
    );
  }

  return toCreateAddressRequest(result.data);
}

function normalizeOptionalString(
  value: unknown
): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new Error(
      "Invalid optional address field."
    );
  }

  return value;
}

function buildAddressUpdatePayload(
  request: UpdateAddressRequest
): AddressUpdatePayload {
  const payload: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(request)) {
    if (key === "id") {
      continue;
    }

    if (!ALLOWED_ADDRESS_FIELDS.has(key)) {
      throw new Error(
        `Unsupported address field: ${key}`
      );
    }

    if (value === undefined) {
      continue;
    }

    if (key === "isDefault") {
      if (typeof value !== "boolean") {
        throw new Error(
          "Invalid default address selection."
        );
      }

      payload[key] = value;
      continue;
    }

    if (OPTIONAL_ADDRESS_FIELDS.has(key)) {
      if (value === null) {
        payload[key] = null;
        continue;
      }

      if (typeof value !== "string") {
        throw new Error(
          `Invalid address field: ${key}`
        );
      }

      const normalized = value.trim();

      payload[key] =
        normalized.length === 0
          ? null
          : key === "email"
            ? normalized.toLowerCase()
            : normalized;

      continue;
    }

    if (
      typeof value !== "string" ||
      value.trim().length === 0
    ) {
      throw new Error(
        `Invalid address field: ${key}`
      );
    }

    const normalized = value.trim();

    if (key === "postalCode") {
      const postalCode =
        normalizePostalCode(normalized);

      if (
        !isValidIndianPostalCode(postalCode) ||
        !/^[1-9][0-9]{5}$/.test(postalCode)
      ) {
        throw new Error(
          "Please enter a valid Indian PIN code."
        );
      }

      payload[key] = postalCode;
      continue;
    }

    if (key === "country") {
      if (
        normalized.toLowerCase() !== "india"
      ) {
        throw new Error(
          "Only Indian delivery addresses are supported."
        );
      }

      payload[key] =
        ADDRESS_SERVICE_CONFIG.defaultCountry;

      continue;
    }

    if (key === "type") {
      if (
        !["home", "work", "other"].includes(
          normalized
        )
      ) {
        throw new Error(
          "Invalid address category."
        );
      }

      payload[key] = normalized;
      continue;
    }

    payload[key] = normalized;
  }

  if (Object.keys(payload).length === 0) {
    throw new Error(
      "No address changes were provided."
    );
  }

  return payload as AddressUpdatePayload;
}

export function validateAddressRecord(
  address: ShippingAddress
): ShippingAddress {
  if (
    !address ||
    typeof address !== "object"
  ) {
    throw new Error(
      "Invalid address response."
    );
  }

  const id = validateAddressId(address.id);

  if (
    typeof address.userId !== "string"
  ) {
    throw new Error(
      "Invalid address ownership reference."
    );
  }

  const userId = validateAddressId(
    address.userId
  );

  if (
    typeof address.fullName !== "string" ||
    typeof address.phone !== "string" ||
    typeof address.addressLine1 !== "string" ||
    typeof address.city !== "string" ||
    typeof address.state !== "string" ||
    typeof address.postalCode !== "string" ||
    typeof address.country !== "string" ||
    typeof address.isDefault !== "boolean"
  ) {
    throw new Error(
      "Incomplete address record received."
    );
  }

  if (
    !["home", "work", "other"].includes(
      address.type
    )
  ) {
    throw new Error(
      "Invalid address category."
    );
  }

  if (
    address.country !==
      ADDRESS_SERVICE_CONFIG.defaultCountry ||
    !/^[1-9][0-9]{5}$/.test(
      address.postalCode
    )
  ) {
    throw new Error(
      "Invalid address country or PIN code."
    );
  }

  const normalizedAddress: ShippingAddress = {
    ...address,
    id,
    userId,
    email: normalizeOptionalString(
      address.email
    ),
    addressLine2: normalizeOptionalString(
      address.addressLine2
    ),
    landmark: normalizeOptionalString(
      address.landmark
    ),
  };

  const result = validateAddress(
    addressToFormValues(normalizedAddress)
  );

  if (!result.success) {
    throw new Error(
      "The server returned an invalid delivery address."
    );
  }

  return normalizedAddress;
}

function validateAddressCollection(
  response: AddressListResponse
): AddressListResponse {
  if (
    !response ||
    !Array.isArray(response.addresses) ||
    !Number.isInteger(response.total) ||
    response.total < 0 ||
    response.total >
      ADDRESS_SERVICE_CONFIG.maximumAddresses ||
    response.total !==
      response.addresses.length
  ) {
    throw new Error(
      "Invalid address book response."
    );
  }

  const addresses =
    response.addresses.map(
      validateAddressRecord
    );

  const ids = new Set<string>();
  const owners = new Set<string>();

  for (const address of addresses) {
    if (ids.has(address.id)) {
      throw new Error(
        "Duplicate address reference detected."
      );
    }

    ids.add(address.id);

    if (address.userId) {
      owners.add(address.userId);
    }
  }

  if (owners.size > 1) {
    throw new Error(
      "Inconsistent address ownership detected."
    );
  }

  const defaults = addresses.filter(
    (address) => address.isDefault
  );

  if (
    addresses.length > 0 &&
    defaults.length !== 1
  ) {
    throw new Error(
      "A nonempty address book must have exactly one default address."
    );
  }

  const defaultAddressId =
    defaults[0]?.id ?? null;

  if (
    response.defaultAddressId !==
    defaultAddressId
  ) {
    throw new Error(
      "Default address reference mismatch."
    );
  }

  return {
    addresses,
    total: addresses.length,
    defaultAddressId,
  };
}

async function runAddressMutation<T>(
  operation: string,
  action: () => Promise<T>
): Promise<T> {
  if (activeMutations.size > 0) {
    throw new Error(
      "Another address update is already in progress."
    );
  }

  activeMutations.add(operation);

  try {
    return await action();
  } finally {
    activeMutations.delete(operation);
  }
}

function validateMutationResponse(
  response: AddressMutationResponse,
  expectedAddressId?: string
): AddressMutationResponse {
  if (response?.success !== true) {
    throw new Error(
      response?.message ||
        "Address operation failed."
    );
  }

  if (!response.address) {
    throw new Error(
      "Updated address was not returned."
    );
  }

  const address = validateAddressRecord(
    response.address
  );

  if (
    expectedAddressId &&
    address.id !== expectedAddressId
  ) {
    throw new Error(
      "Updated address reference mismatch."
    );
  }

  return {
    ...response,
    address,
  };
}

export async function getAddresses(
  options: AddressServiceOptions = {}
): Promise<AddressListResponse> {
  const response =
    await apiGet<AddressListResponse>(
      ADDRESS_ENDPOINTS.LIST,
      undefined,
      options
    );

  return validateAddressCollection(response);
}

export async function getAddressById(
  addressId: string,
  options: AddressServiceOptions = {}
): Promise<ShippingAddress> {
  const id = validateAddressId(addressId);

  const response =
    await apiGet<AddressDetailsResponse>(
      ADDRESS_ENDPOINTS.DETAILS(id),
      undefined,
      options
    );

  if (!response?.address) {
    throw new Error(
      "Address details were not returned."
    );
  }

  const address = validateAddressRecord(
    response.address
  );

  if (address.id !== id) {
    throw new Error(
      "Address reference mismatch."
    );
  }

  return address;
}

export async function getDefaultAddress(
  options: AddressServiceOptions = {}
): Promise<ShippingAddress | null> {
  const response = await getAddresses(options);

  return (
    response.addresses.find(
      (address) => address.isDefault
    ) ?? null
  );
}

export async function createAddress(
  request: CreateAddressRequest,
  options: AddressServiceOptions = {}
): Promise<AddressMutationResponse> {
  const payload =
    normalizeAddressRequest(request);

  return runAddressMutation(
    "create-address",
    async () => {
      const response = await apiPost<
        AddressMutationResponse,
        CreateAddressRequest
      >(
        ADDRESS_ENDPOINTS.CREATE,
        payload,
        options
      );

      return validateMutationResponse(response);
    }
  );
}

export async function updateAddress(
  request: UpdateAddressRequest,
  options: AddressServiceOptions = {}
): Promise<AddressMutationResponse> {
  const id = validateAddressId(request.id);

  const payload =
    buildAddressUpdatePayload(request);

  return runAddressMutation(
    `update-address:${id}`,
    async () => {
      const response = await apiPatch<
        AddressMutationResponse,
        AddressUpdatePayload
      >(
        ADDRESS_ENDPOINTS.UPDATE(id),
        payload,
        options
      );

      return validateMutationResponse(
        response,
        id
      );
    }
  );
}

export async function deleteAddress(
  addressId: string,
  options: AddressServiceOptions = {}
): Promise<AddressDeleteResponse> {
  const id = validateAddressId(addressId);

  return runAddressMutation(
    `delete-address:${id}`,
    async () => {
      const response =
        await apiDelete<AddressDeleteResponse>(
          ADDRESS_ENDPOINTS.DELETE(id),
          options
        );

      if (
        response?.success !== true ||
        response.deletedAddressId !== id
      ) {
        throw new Error(
          response?.message ||
            "Address deletion could not be confirmed."
        );
      }

      if (
        !Number.isInteger(
          response.remainingAddressCount
        ) ||
        response.remainingAddressCount < 0 ||
        response.remainingAddressCount >
          ADDRESS_SERVICE_CONFIG.maximumAddresses
      ) {
        throw new Error(
          "Invalid remaining address count."
        );
      }

      if (
        response.defaultAddressId === id
      ) {
        throw new Error(
          "Deleted address is still reported as the default address."
        );
      }

      if (
        response.remainingAddressCount === 0 &&
        response.defaultAddressId !== null
      ) {
        throw new Error(
          "Empty address book has an invalid default address."
        );
      }

      if (
        response.remainingAddressCount > 0 &&
        !response.defaultAddressId
      ) {
        throw new Error(
          "Remaining default address was not returned."
        );
      }

      if (
        response.defaultAddressId !== null
      ) {
        validateAddressId(
          response.defaultAddressId
        );
      }

      return response;
    }
  );
}

export async function setDefaultAddress(
  addressId: string,
  options: AddressServiceOptions = {}
): Promise<AddressMutationResponse> {
  const id = validateAddressId(addressId);

  return runAddressMutation(
    `default-address:${id}`,
    async () => {
      const response = await apiPatch<
        AddressMutationResponse,
        Record<string, never>
      >(
        ADDRESS_ENDPOINTS.SET_DEFAULT(id),
        {},
        options
      );

      const result =
        validateMutationResponse(response, id);

      if (
        result.address?.isDefault !== true
      ) {
        throw new Error(
          "Default address selection could not be confirmed."
        );
      }

      return result;
    }
  );
}

export async function validateAddressOnServer(
  request: CreateAddressRequest,
  options: AddressServiceOptions = {}
): Promise<AddressValidationResponse> {
  const localResult = validateAddress(request);

  if (!localResult.success) {
    return {
      valid: false,
      message:
        "Please correct the delivery address.",
      issues: [
        {
          field: "address",
          code: "INVALID_ADDRESS",
          message:
            "Local address validation failed.",
        },
      ],
      normalizedAddress: null,
    };
  }

  const payload = toCreateAddressRequest(
    localResult.data
  );

  const response = await apiPost<
    AddressValidationResponse,
    CreateAddressRequest
  >(
    ADDRESS_ENDPOINTS.VALIDATE,
    payload,
    options
  );

  if (
    !response ||
    typeof response.valid !== "boolean" ||
    typeof response.message !== "string" ||
    !Array.isArray(response.issues)
  ) {
    throw new Error(
      "Invalid address validation response."
    );
  }

  for (const issue of response.issues) {
    if (
      !issue ||
      typeof issue.field !== "string" ||
      typeof issue.code !== "string" ||
      typeof issue.message !== "string"
    ) {
      throw new Error(
        "Invalid address validation issue."
      );
    }
  }

  if (
    response.valid &&
    (
      response.issues.length > 0 ||
      !response.normalizedAddress
    )
  ) {
    throw new Error(
      "Inconsistent address validation response."
    );
  }

  if (
    !response.valid &&
    response.normalizedAddress !== null
  ) {
    throw new Error(
      "Invalid address normalization response."
    );
  }

  if (response.normalizedAddress) {
    const normalized = {
      ...response.normalizedAddress,
      email: normalizeOptionalString(
        response.normalizedAddress.email
      ),
      addressLine2: normalizeOptionalString(
        response.normalizedAddress.addressLine2
      ),
      landmark: normalizeOptionalString(
        response.normalizedAddress.landmark
      ),
    };

    return {
      ...response,
      normalizedAddress:
        normalizeAddressRequest(normalized),
    };
  }

  return response;
}

export async function checkAddressServiceability(
  postalCode: string,
  options: AddressServiceOptions = {}
): Promise<AddressServiceabilityResponse> {
  const normalized =
    normalizePostalCode(postalCode);

  if (
    !isValidIndianPostalCode(normalized) ||
    !/^[1-9][0-9]{5}$/.test(normalized)
  ) {
    return {
      postalCode: normalized,
      serviceable: false,
      cashOnDeliveryAvailable: false,
      estimatedDeliveryDays: null,
      message:
        "Please enter a valid six-digit Indian PIN code.",
    };
  }

  const response =
    await apiGet<AddressServiceabilityResponse>(
      ADDRESS_ENDPOINTS.SERVICEABILITY,
      {
        postalCode: normalized,
      },
      options
    );

  if (
    !response ||
    response.postalCode !== normalized ||
    typeof response.serviceable !== "boolean" ||
    typeof response.cashOnDeliveryAvailable !==
      "boolean" ||
    typeof response.message !== "string" ||
    response.message.trim().length === 0
  ) {
    throw new Error(
      "Invalid delivery serviceability response."
    );
  }

  if (!response.serviceable) {
    if (
      response.cashOnDeliveryAvailable ||
      response.estimatedDeliveryDays !== null
    ) {
      throw new Error(
        "Inconsistent delivery availability."
      );
    }

    return response;
  }

  const deliveryDays =
    response.estimatedDeliveryDays;

  if (
    typeof deliveryDays !== "number" ||
    !Number.isInteger(deliveryDays) ||
    deliveryDays <
      ADDRESS_SERVICE_CONFIG.minimumDeliveryDays ||
    deliveryDays >
      ADDRESS_SERVICE_CONFIG.maximumDeliveryDays
  ) {
    throw new Error(
      "Invalid estimated delivery duration."
    );
  }

  return response;
}

export function sortAddresses(
  addresses: readonly ShippingAddress[]
): ShippingAddress[] {
  const categoryOrder = {
    home: 0,
    work: 1,
    other: 2,
  } as const;

  return [...addresses].sort(
    (first, second) => {
      if (
        first.isDefault !== second.isDefault
      ) {
        return first.isDefault ? -1 : 1;
      }

      const categoryDifference =
        categoryOrder[first.type] -
        categoryOrder[second.type];

      if (categoryDifference !== 0) {
        return categoryDifference;
      }

      return first.fullName.localeCompare(
        second.fullName
      );
    }
  );
}

export function getAddressesByType(
  addresses: readonly ShippingAddress[],
  type: ShippingAddress["type"]
): ShippingAddress[] {
  return sortAddresses(
    addresses.filter(
      (address) => address.type === type
    )
  );
}

export function searchAddresses(
  addresses: readonly ShippingAddress[],
  query: string
): ShippingAddress[] {
  const normalized =
    query.trim().toLowerCase();

  if (!normalized) {
    return sortAddresses(addresses);
  }

  const matches = addresses.filter(
    (address) => {
      const searchableText = [
        address.fullName,
        address.addressLine1,
        address.addressLine2 ?? "",
        address.landmark ?? "",
        address.city,
        address.state,
        address.postalCode,
        address.type,
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(
        normalized
      );
    }
  );

  return sortAddresses(matches);
}

export function getAddressTypeLabel(
  type: ShippingAddress["type"]
): string {
  switch (type) {
    case "home":
      return "Home";

    case "work":
      return "Work";

    case "other":
      return "Other";

    default:
      return "Address";
  }
}

export function getAddressBookSummary(
  addresses: readonly ShippingAddress[]
): AddressBookSummary {
  const defaultAddress =
    addresses.find(
      (address) => address.isDefault
    ) ?? null;

  return {
    totalAddresses: addresses.length,

    homeAddresses: addresses.filter(
      (address) => address.type === "home"
    ).length,

    workAddresses: addresses.filter(
      (address) => address.type === "work"
    ).length,

    otherAddresses: addresses.filter(
      (address) => address.type === "other"
    ).length,

    hasDefaultAddress:
      defaultAddress !== null,

    defaultAddress,

    remainingCapacity: Math.max(
      0,
      ADDRESS_SERVICE_CONFIG.maximumAddresses -
        addresses.length
    ),
  };
}

export function canAddAddress(
  addresses: readonly ShippingAddress[]
): boolean {
  return (
    addresses.length <
    ADDRESS_SERVICE_CONFIG.maximumAddresses
  );
}

export function isAddressMutationInProgress():
  boolean {
  return activeMutations.size > 0;
}

export function getCompactAddressLabel(
  address: ShippingAddress
): string {
  return [
    address.addressLine1,
    address.addressLine2,
    address.city,
    address.state,
    address.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
}

export function getFullAddressLabel(
  address: ShippingAddress
): string {
  return [
    address.fullName,
    address.addressLine1,
    address.addressLine2,
    address.landmark,
    `${address.city}, ${address.state} - ${address.postalCode}`,
    address.country,
    `Phone: ${address.phone}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export const addressService = {
  getAddresses,
  getAddressById,
  getDefaultAddress,

  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,

  validateAddressOnServer,
  checkAddressServiceability,
  validateAddressRecord,

  sortAddresses,
  searchAddresses,
  getAddressesByType,
  getAddressTypeLabel,
  getAddressBookSummary,

  canAddAddress,
  isAddressMutationInProgress,

  getCompactAddressLabel,
  getFullAddressLabel,
};

export default addressService;