import type { ShippingAddress } from "./order";

export type UserRole =
  | "customer"
  | "admin"
  | "operator";

export type UserStatus =
  | "active"
  | "inactive"
  | "suspended";

export interface UserPreferences {
  language: string;
  currency: string;

  emailNotifications: boolean;
  pushNotifications: boolean;
  orderUpdates: boolean;
  recoveryUpdates: boolean;
  promotionalEmails: boolean;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;

  role: UserRole;
  status: UserStatus;

  emailVerified: boolean;
  phoneVerified: boolean;

  addresses: ShippingAddress[];
  preferences: UserPreferences;

  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  acceptTerms: boolean;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
  user: User;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user: User | null;
  session: AuthSession | null;
  requiresEmailVerification?: boolean;
}

export interface UpdateProfileRequest {
  fullName?: string;
  phone?: string;
  avatarUrl?: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  newPassword: string;
}

export interface AuthError {
  code: string;
  message: string;
  field?: string;
}

export interface AuthState {
  user: User | null;
  session: AuthSession | null;

  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;

  error: AuthError | null;
}

export interface UserActivity {
  id: string;
  userId: string;

  action:
    | "login"
    | "logout"
    | "profile_updated"
    | "password_changed"
    | "order_created"
    | "recovery_completed";

  description: string;
  createdAt: string;
}

export type CreateAddressRequest = Omit<
  ShippingAddress,
  "id" | "userId"
>;

export type UpdateAddressRequest =
  Partial<CreateAddressRequest> & {
    id: string;
  };