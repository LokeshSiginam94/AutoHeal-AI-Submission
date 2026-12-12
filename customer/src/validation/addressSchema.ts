import { z } from "zod";

import type {
  ShippingAddress,
} from "../types/order";

import type {
  CreateAddressRequest,
  UpdateAddressRequest,
} from "../types/user";

// Indian states and union territories

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;

export type IndianState =
  (typeof INDIAN_STATES)[number];

// Address categories

export const ADDRESS_TYPES = [
  {
    value: "home",
    label: "Home",
    description: "Your residential address",
    icon: "home-outline",
  },
  {
    value: "work",
    label: "Work",
    description: "Your office or workplace",
    icon: "business-outline",
  },
  {
    value: "other",
    label: "Other",
    description: "Another delivery location",
    icon: "location-outline",
  },
] as const;

export type AddressType =
  (typeof ADDRESS_TYPES)[number]["value"];

// Validation patterns

export const INDIAN_MOBILE_PATTERN =
  /^[6-9]\d{9}$/;

export const INDIAN_PINCODE_PATTERN =
  /^[1-9]\d{5}$/;

const NAME_PATTERN =
  /^[\p{L}\p{M}\s.'’-]+$/u;

// Normalization utilities

export function normalizeAddressText(
  value: string
): string {
  return value
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizeIndianPhone(
  value: string
): string {
  const cleaned = value
    .trim()
    .replace(/[\s()-]/g, "");

  if (
    /^\+91[6-9]\d{9}$/.test(cleaned)
  ) {
    return cleaned.slice(3);
  }

  if (
    /^91[6-9]\d{9}$/.test(cleaned)
  ) {
    return cleaned.slice(2);
  }

  if (
    /^0[6-9]\d{9}$/.test(cleaned)
  ) {
    return cleaned.slice(1);
  }

  return cleaned;
}

export function normalizePostalCode(
  value: string
): string {
  return value.trim().replace(/\s/g, "");
}

export function normalizeEmail(
  value: string
): string {
  return value.trim().toLowerCase();
}

export function normalizeIndianState(
  value: string
): string {
  const normalized =
    normalizeAddressText(value);

  return (
    INDIAN_STATES.find(
      (state) =>
        state.toLowerCase() ===
        normalized.toLowerCase()
    ) ?? normalized
  );
}

// Individual field schemas

export const fullNameSchema = z
  .string()
  .transform(normalizeAddressText)
  .pipe(
    z
      .string()
      .min(
        2,
        "Enter your full name."
      )
      .max(
        80,
        "Name cannot exceed 80 characters."
      )
      .regex(
        NAME_PATTERN,
        "Enter a valid name without numbers or unsupported symbols."
      )
      .refine(
        (value) => /\p{L}/u.test(value),
        "Name must contain letters."
      )
  );

export const indianPhoneSchema = z
  .string()
  .transform(normalizeIndianPhone)
  .pipe(
    z
      .string()
      .regex(
        INDIAN_MOBILE_PATTERN,
        "Enter a valid 10-digit Indian mobile number."
      )
  );

export const postalCodeSchema = z
  .string()
  .transform(normalizePostalCode)
  .pipe(
    z
      .string()
      .regex(
        INDIAN_PINCODE_PATTERN,
        "Enter a valid 6-digit PIN code."
      )
  );

export const addressLine1Schema = z
  .string()
  .transform(normalizeAddressText)
  .pipe(
    z
      .string()
      .min(
        5,
        "Enter your house number, building or street address."
      )
      .max(
        150,
        "Address cannot exceed 150 characters."
      )
  );

export const addressLine2Schema = z
  .string()
  .transform(normalizeAddressText)
  .pipe(
    z
      .string()
      .max(
        150,
        "Address cannot exceed 150 characters."
      )
  )
  .optional();

export const landmarkSchema = z
  .string()
  .transform(normalizeAddressText)
  .pipe(
    z
      .string()
      .max(
        100,
        "Landmark cannot exceed 100 characters."
      )
  )
  .optional();

export const citySchema = z
  .string()
  .transform(normalizeAddressText)
  .pipe(
    z
      .string()
      .min(
        2,
        "Enter your city or town."
      )
      .max(
        80,
        "City name cannot exceed 80 characters."
      )
      .refine(
        (value) => /\p{L}/u.test(value),
        "Enter a valid city or town."
      )
  );

export const stateSchema = z
  .string()
  .transform(normalizeIndianState)
  .pipe(
    z.enum(INDIAN_STATES)
  );

export const countrySchema = z
  .string()
  .transform(normalizeAddressText)
  .transform((value) =>
    value.toLowerCase() === "india"
      ? "India"
      : value
  )
  .pipe(
    z.literal("India")
  );

export const optionalEmailSchema = z
  .string()
  .transform(normalizeEmail)
  .pipe(
    z.union([
      z
        .string()
        .email(
          "Enter a valid email address."
        )
        .max(
          254,
          "Email address is too long."
        ),
      z.literal(""),
    ])
  )
  .optional();

export const addressTypeSchema = z.enum([
  "home",
  "work",
  "other",
]);

// Complete address validation schema

export const addressSchema = z.object({
  fullName: fullNameSchema,

  phone: indianPhoneSchema,

  email: optionalEmailSchema,

  addressLine1: addressLine1Schema,

  addressLine2: addressLine2Schema,

  landmark: landmarkSchema,

  city: citySchema,

  state: stateSchema,

  postalCode: postalCodeSchema,

  country: countrySchema,

  type: addressTypeSchema,

  isDefault: z.boolean(),
});

// Form types

export type AddressFormInput =
  z.input<typeof addressSchema>;

export type AddressFormData =
  z.output<typeof addressSchema>;

export type AddressFormField =
  keyof AddressFormInput;

export type AddressFormErrors =
  Partial<
    Record<AddressFormField, string>
  >;

export type AddressValidationResult =
  | {
      success: true;
      data: AddressFormData;
      errors: AddressFormErrors;
    }
  | {
      success: false;
      data: null;
      errors: AddressFormErrors;
    };

// Default form values

export const DEFAULT_ADDRESS_VALUES:
  AddressFormInput = {
    fullName: "",
    phone: "",
    email: "",
    addressLine1: "",
    addressLine2: "",
    landmark: "",
    city: "",
    state: "",
    postalCode: "",
    country: "India",
    type: "home",
    isDefault: false,
  };

// State selection options

export const STATE_OPTIONS =
  INDIAN_STATES.map((state) => ({
    label: state,
    value: state,
  }));

// Friendly validation messages

const FIELD_ERROR_MESSAGES:
  Partial<
    Record<AddressFormField, string>
  > = {
    state:
      "Select a valid Indian state or union territory.",

    country:
      "Delivery is currently available only within India.",

    type:
      "Select an address type.",

    isDefault:
      "Invalid default address selection.",
  };

// Structured Zod error conversion

export function getAddressErrors(
  error: z.ZodError
): AddressFormErrors {
  const errors: AddressFormErrors = {};

  for (const issue of error.issues) {
    const field = issue.path[0];

    if (
      typeof field !== "string" ||
      !Object.prototype.hasOwnProperty.call(
        DEFAULT_ADDRESS_VALUES,
        field
      )
    ) {
      continue;
    }

    const addressField =
      field as AddressFormField;

    if (!errors[addressField]) {
      errors[addressField] =
        FIELD_ERROR_MESSAGES[addressField] ??
        issue.message;
    }
  }

  return errors;
}

// Validate the entire address form

export function validateAddress(
  input: unknown
): AddressValidationResult {
  const result =
    addressSchema.safeParse(input);

  if (result.success) {
    return {
      success: true,
      data: result.data,
      errors: {},
    };
  }

  return {
    success: false,
    data: null,
    errors: getAddressErrors(
      result.error
    ),
  };
}

// Validate an individual field

export function validateAddressField(
  field: AddressFormField,
  value: unknown
): string | null {
  const fieldSchema =
    addressSchema.shape[field];

  const result =
    fieldSchema.safeParse(value);

  if (result.success) {
    return null;
  }

  return (
    FIELD_ERROR_MESSAGES[field] ??
    result.error.issues[0]?.message ??
    "Enter a valid value."
  );
}

// Check Indian mobile number

export function isValidIndianPhone(
  value: string
): boolean {
  return indianPhoneSchema
    .safeParse(value)
    .success;
}

// Check Indian PIN code format

export function isValidIndianPostalCode(
  value: string
): boolean {
  return postalCodeSchema
    .safeParse(value)
    .success;
}

// Check Indian state

export function isValidIndianState(
  value: string
): boolean {
  return stateSchema
    .safeParse(value)
    .success;
}

// Format phone for display

export function formatIndianPhone(
  value: string
): string {
  const phone =
    normalizeIndianPhone(value);

  if (
    !INDIAN_MOBILE_PATTERN.test(phone)
  ) {
    return value;
  }

  return `+91 ${phone.slice(
    0,
    5
  )} ${phone.slice(5)}`;
}

// Convert stored address to form values

export function addressToFormValues(
  address: ShippingAddress
): AddressFormInput {
  return {
    fullName: address.fullName,

    phone: normalizeIndianPhone(
      address.phone
    ),

    email: address.email ?? "",

    addressLine1:
      address.addressLine1,

    addressLine2:
      address.addressLine2 ?? "",

    landmark:
      address.landmark ?? "",

    city: address.city,

    state: address.state,

    postalCode:
      address.postalCode,

    country: address.country,

    type: address.type,

    isDefault: address.isDefault,
  };
}

// Convert validated form into API request

export function toCreateAddressRequest(
  input: AddressFormInput
): CreateAddressRequest {
  const data =
    addressSchema.parse(input);

  return {
    fullName: data.fullName,

    phone: `+91${data.phone}`,

    addressLine1:
      data.addressLine1,

    city: data.city,

    state: data.state,

    postalCode: data.postalCode,

    country: data.country,

    type: data.type,

    isDefault: data.isDefault,

    ...(data.email
      ? {
          email: data.email,
        }
      : {}),

    ...(data.addressLine2
      ? {
          addressLine2:
            data.addressLine2,
        }
      : {}),

    ...(data.landmark
      ? {
          landmark: data.landmark,
        }
      : {}),
  };
}

// Convert form into address update request

export function toUpdateAddressRequest(
  id: string,
  input: AddressFormInput
): UpdateAddressRequest {
  const normalizedId = id.trim();

  if (!normalizedId) {
    throw new Error(
      "A valid address ID is required."
    );
  }

  const data =
    addressSchema.parse(input);

  return {
    id: normalizedId,

    ...toCreateAddressRequest(input),

    // Explicit empty strings allow
    // previously saved optional fields
    // to be cleared during an update.

    email: data.email ?? "",

    addressLine2:
      data.addressLine2 ?? "",

    landmark:
      data.landmark ?? "",
  };
}

// Create a checkout shipping address

export function toShippingAddress(
  input: AddressFormInput,
  addressId: string,
  userId: string | null = null
): ShippingAddress {
  const normalizedId =
    addressId.trim();

  if (!normalizedId) {
    throw new Error(
      "A valid address ID is required."
    );
  }

  const request =
    toCreateAddressRequest(input);

  return {
    id: normalizedId,
    userId,
    ...request,
  };
}

// Human-readable address formatting

export function formatShippingAddress(
  address: ShippingAddress
): string {
  return [
    address.addressLine1,
    address.addressLine2,
    address.landmark
      ? `Near ${address.landmark}`
      : "",
    address.city,
    `${address.state} - ${address.postalCode}`,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");
}

// Compact address for order summaries

export function formatCompactAddress(
  address: ShippingAddress
): string {
  return [
    address.city,
    address.state,
    address.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
}

// Return the first available field error

export function getFirstAddressError(
  errors: AddressFormErrors
): string | null {
  const orderedFields:
    AddressFormField[] = [
      "fullName",
      "phone",
      "email",
      "addressLine1",
      "addressLine2",
      "landmark",
      "postalCode",
      "city",
      "state",
      "country",
      "type",
      "isDefault",
    ];

  for (const field of orderedFields) {
    const message = errors[field];

    if (message) {
      return message;
    }
  }

  return null;
}

export default addressSchema;