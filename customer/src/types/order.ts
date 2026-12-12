import type { Product } from "./product";
import type { CartSummary } from "./cart";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "packed"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "failed"
  | "recovering"
  | "refunded";

export type PaymentStatus =
  | "pending"
  | "processing"
  | "authorized"
  | "paid"
  | "failed"
  | "recovering"
  | "refunded"
  | "partially_refunded";

export type PaymentMethod =
  | "upi"
  | "card"
  | "net_banking"
  | "wallet"
  | "cash_on_delivery";

export interface ShippingAddress {
  id: string;
  userId: string | null;

  fullName: string;
  phone: string;
  email?: string;

  addressLine1: string;
  addressLine2?: string;
  landmark?: string;

  city: string;
  state: string;
  postalCode: string;
  country: string;

  type: "home" | "work" | "other";
  isDefault: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  product: Product;

  variantId: string | null;
  variantName: string | null;

  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderPayment {
  id: string;
  orderId: string;

  method: PaymentMethod;
  status: PaymentStatus;

  amount: number;
  currency: string;

  transactionId: string | null;
  failureReason: string | null;

  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
}

export interface OrderTimelineEvent {
  id: string;
  status: OrderStatus;
  title: string;
  description: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  cartId: string;

  items: OrderItem[];
  summary: CartSummary;

  status: OrderStatus;
  payment: OrderPayment;

  shippingAddress: ShippingAddress;

  trackingNumber: string | null;
  trackingUrl: string | null;
  estimatedDelivery: string | null;

  timeline: OrderTimelineEvent[];

  recoveryId: string | null;
  recoveryCount: number;

  customerNote: string | null;
  cancellationReason: string | null;

  createdAt: string;
  updatedAt: string;
  deliveredAt: string | null;
}

export interface CreateOrderRequest {
  cartId: string;
  shippingAddressId: string;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
  customerNote?: string;
}

export interface CreateOrderResponse {
  success: boolean;
  message: string;
  order: Order | null;
  recoveryId?: string;
  errorCode?: string;
}

export interface OrderListResponse {
  orders: Order[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface OrderFilters {
  status?: OrderStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CancelOrderRequest {
  orderId: string;
  reason: string;
  idempotencyKey: string;
}

export interface OrderRecoverySnapshot {
  orderId: string;
  recoveryId: string;
  previousStatus: OrderStatus;
  currentStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  customerActionRequired: boolean;
  message: string;
  updatedAt: string;
}