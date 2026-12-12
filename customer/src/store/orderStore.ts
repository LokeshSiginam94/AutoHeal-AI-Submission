import { create } from "zustand";

import {
  persist,
  createJSONStorage,
} from "zustand/middleware";

import AsyncStorage from
  "@react-native-async-storage/async-storage";

import { useAuthStore } from "./authStore";

import type {
  Order,
  OrderStatus,
  PaymentStatus,
  OrderRecoverySnapshot,
} from "../types/order";

import type {
  TransactionAttempt,
} from "../utils/idempotency";

export type TransactionStatus =
  | "pending"
  | "processing"
  | "recovering"
  | "completed"
  | "failed"
  | "reconciliation_required";

export interface OrderActionResult {
  success: boolean;
  message: string;
}

export interface OrderTransaction {
  customerId: string;

  idempotencyKey: string;

  correlationId: string;

  fingerprint: string;

  orderId: string | null;

  recoveryId: string | null;

  status: TransactionStatus;

  attemptCount: number;

  error: string | null;

  createdAt: string;

  updatedAt: string;
}

export interface OrderState {
  customerId: string | null;

  orders: Order[];

  transactions: OrderTransaction[];

  transactionLedger: OrderTransaction[];

  recoverySnapshots: OrderRecoverySnapshot[];

  activeOrderId: string | null;

  activeTransactionKey: string | null;

  hasHydrated: boolean;

  isLoading: boolean;

  error: string | null;

  lastUpdatedAt: string | null;

  requiresLegacyReconciliation: boolean;

  setCustomerScope: (
    customerId: string | null
  ) => void;

  upsertOrder: (
    order: Order
  ) => OrderActionResult;

  replaceOrders: (
    orders: Order[]
  ) => OrderActionResult;

  getOrderById: (
    orderId: string
  ) => Order | undefined;

  getOrderByNumber: (
    orderNumber: string
  ) => Order | undefined;

  getOrdersByStatus: (
    status: OrderStatus
  ) => Order[];

  getOrdersByPaymentStatus: (
    status: PaymentStatus
  ) => Order[];

  getRecentOrders: (
    limit?: number
  ) => Order[];

  getActiveOrders: () => Order[];

  getRecoveringOrders: () => Order[];

  getOrderCount: () => number;

  setActiveOrder: (
    orderId: string | null
  ) => void;

  getActiveOrder: () =>
    Order | undefined;

  registerTransaction: (
    attempt: TransactionAttempt
  ) => OrderActionResult;

  getTransaction: (
    idempotencyKey: string
  ) => OrderTransaction | undefined;

  getActiveTransaction: () =>
    OrderTransaction | undefined;

  markTransactionProcessing: (
    idempotencyKey: string
  ) => OrderActionResult;

  markTransactionRecovering: (
    idempotencyKey: string,
    recoveryId: string
  ) => OrderActionResult;

  completeTransaction: (
    idempotencyKey: string,
    order: Order
  ) => OrderActionResult;

  markTransactionFailed: (
    idempotencyKey: string,
    message: string
  ) => OrderActionResult;

  requireReconciliation: (
    idempotencyKey: string,
    message: string
  ) => OrderActionResult;

  getUnresolvedTransactions: () =>
    OrderTransaction[];

  hasUnresolvedTransactions: () =>
    boolean;

  saveRecoverySnapshot: (
    snapshot: OrderRecoverySnapshot
  ) => OrderActionResult;

  getRecoverySnapshot: (
    orderId: string
  ) => OrderRecoverySnapshot | undefined;

  setLoading: (
    loading: boolean
  ) => void;

  setError: (
    error: string | null
  ) => void;

  clearError: () => void;

  setHasHydrated: (
    value: boolean
  ) => void;
}

const STORAGE_KEY =
  "autoheal-customer-orders";

const UNRESOLVED_STATUSES:
  readonly TransactionStatus[] = [
    "pending",
    "processing",
    "recovering",
    "reconciliation_required",
  ];

const CONFIRMED_ORDER_STATUSES:
  readonly OrderStatus[] = [
    "confirmed",
    "processing",
    "packed",
    "shipped",
    "out_for_delivery",
    "delivered",
  ];

const ACTIVE_ORDER_STATUSES:
  readonly OrderStatus[] = [
    "pending",
    "confirmed",
    "processing",
    "packed",
    "shipped",
    "out_for_delivery",
    "recovering",
  ];

function success(
  message: string
): OrderActionResult {
  return {
    success: true,
    message,
  };
}

function failure(
  message: string
): OrderActionResult {
  return {
    success: false,
    message,
  };
}

function now(): string {
  return new Date().toISOString();
}

function getVerifiedCustomerId():
  string | null {
  const auth =
    useAuthStore.getState();

  if (
    !auth.isAuthenticated ||
    !auth.user ||
    !auth.user.emailVerified
  ) {
    return null;
  }

  return auth.user.id;
}

function isUnresolved(
  transaction: OrderTransaction
): boolean {
  return UNRESOLVED_STATUSES.includes(
    transaction.status
  );
}

function sortOrders(
  orders: Order[]
): Order[] {
  return [...orders].sort(
    (first, second) =>
      new Date(second.createdAt)
        .getTime() -
      new Date(first.createdAt)
        .getTime()
  );
}

function sortTransactions(
  transactions: OrderTransaction[]
): OrderTransaction[] {
  return [...transactions].sort(
    (first, second) =>
      new Date(second.updatedAt)
        .getTime() -
      new Date(first.updatedAt)
        .getTime()
  );
}

function getCustomerTransactions(
  ledger: OrderTransaction[],
  customerId: string | null
): OrderTransaction[] {
  if (!customerId) {
    return [];
  }

  return sortTransactions(
    ledger.filter(
      (transaction) =>
        transaction.customerId ===
        customerId
    )
  );
}

function getActiveTransactionKey(
  transactions: OrderTransaction[]
): string | null {
  return (
    transactions.find(
      isUnresolved
    )?.idempotencyKey ??
    transactions[0]?.idempotencyKey ??
    null
  );
}

function mergeOrder(
  orders: Order[],
  order: Order
): Order[] {
  const existing =
    orders.find(
      (item) =>
        item.id === order.id
    );

  if (
    existing &&
    new Date(existing.updatedAt)
      .getTime() >
    new Date(order.updatedAt)
      .getTime()
  ) {
    return orders;
  }

  return sortOrders([
    order,

    ...orders.filter(
      (item) =>
        item.id !== order.id
    ),
  ]);
}

function isOwnedOrder(
  order: Order,
  customerId: string | null
): boolean {
  return Boolean(
    customerId &&
    order &&
    order.id &&
    order.userId === customerId
  );
}

function isConfirmedOrder(
  order: Order
): boolean {
  if (
    !CONFIRMED_ORDER_STATUSES.includes(
      order.status
    )
  ) {
    return false;
  }

  if (
    order.payment.status === "paid"
  ) {
    return true;
  }

  return (
    order.payment.method ===
      "cash_on_delivery" &&
    order.payment.status ===
      "pending"
  );
}

function isValidTransaction(
  value: unknown
): value is OrderTransaction {
  if (
    !value ||
    typeof value !== "object"
  ) {
    return false;
  }

  const item =
    value as Partial<OrderTransaction>;

  const validStatuses:
    TransactionStatus[] = [
      "pending",
      "processing",
      "recovering",
      "completed",
      "failed",
      "reconciliation_required",
    ];

  return (
    typeof item.customerId ===
      "string" &&
    item.customerId.length > 0 &&

    typeof item.idempotencyKey ===
      "string" &&
    item.idempotencyKey.length >= 16 &&

    typeof item.correlationId ===
      "string" &&
    item.correlationId.length > 0 &&

    typeof item.fingerprint ===
      "string" &&
    item.fingerprint.length > 0 &&

    typeof item.status === "string" &&
    validStatuses.includes(
      item.status
    ) &&

    typeof item.attemptCount ===
      "number" &&
    Number.isInteger(
      item.attemptCount
    ) &&
    item.attemptCount >= 0 &&

    (
      item.orderId === null ||
      typeof item.orderId === "string"
    ) &&

    (
      item.recoveryId === null ||
      typeof item.recoveryId === "string"
    ) &&

    typeof item.createdAt ===
      "string" &&
    Number.isFinite(
      Date.parse(item.createdAt)
    ) &&

    typeof item.updatedAt ===
      "string" &&
    Number.isFinite(
      Date.parse(item.updatedAt)
    )
  );
}

function sanitizeLedger(
  value: unknown
): OrderTransaction[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const records =
    new Map<string, OrderTransaction>();

  for (const item of value) {
    if (!isValidTransaction(item)) {
      continue;
    }

    const key =
      `${item.customerId}:${item.idempotencyKey}`;

    const previous =
      records.get(key);

    if (
      !previous ||
      Date.parse(item.updatedAt) >=
        Date.parse(previous.updatedAt)
    ) {
      records.set(key, {
        ...item,

        error: null,
      });
    }
  }

  return sortTransactions(
    Array.from(records.values())
  );
}

function replaceTransaction(
  ledger: OrderTransaction[],
  transaction: OrderTransaction
): OrderTransaction[] {
  return sortTransactions([
    transaction,

    ...ledger.filter(
      (item) =>
        !(
          item.customerId ===
            transaction.customerId &&
          item.idempotencyKey ===
            transaction.idempotencyKey
        )
    ),
  ]);
}

export const useOrderStore =
  create<OrderState>()(
    persist(
      (set, get) => {
        function currentCustomer():
          string | null {
          const customerId =
            getVerifiedCustomerId();

          if (
            get().customerId !==
            customerId
          ) {
            get().setCustomerScope(
              customerId
            );
          }

          return customerId;
        }

        function updateTransaction(
          idempotencyKey: string,

          updater: (
            transaction: OrderTransaction
          ) => OrderTransaction | null
        ): OrderActionResult {
          const customerId =
            currentCustomer();

          if (!customerId) {
            return failure(
              "Authentication is required."
            );
          }

          if (!get().hasHydrated) {
            return failure(
              "Transaction storage is not ready."
            );
          }

          const transaction =
            get().transactionLedger.find(
              (item) =>
                item.customerId ===
                  customerId &&
                item.idempotencyKey ===
                  idempotencyKey
            );

          if (!transaction) {
            return failure(
              "Transaction was not found in this account."
            );
          }

          const updated =
            updater(transaction);

          if (!updated) {
            return failure(
              "Invalid transaction state transition."
            );
          }

          const ledger =
            replaceTransaction(
              get().transactionLedger,
              {
                ...updated,

                customerId,

                updatedAt: now(),
              }
            );

          const transactions =
            getCustomerTransactions(
              ledger,
              customerId
            );

          set({
            transactionLedger: ledger,

            transactions,

            activeTransactionKey:
              getActiveTransactionKey(
                transactions
              ),

            lastUpdatedAt: now(),
          });

          return success(
            "Transaction updated."
          );
        }

        return {
          customerId: null,

          orders: [],

          transactions: [],

          transactionLedger: [],

          recoverySnapshots: [],

          activeOrderId: null,

          activeTransactionKey: null,

          hasHydrated: false,

          isLoading: false,

          error: null,

          lastUpdatedAt: null,

          requiresLegacyReconciliation:
            false,

          setCustomerScope:
            (customerId) => {
              const verifiedId =
                getVerifiedCustomerId();

              const safeCustomerId =
                customerId === verifiedId
                  ? customerId
                  : null;

              if (
                get().customerId ===
                safeCustomerId
              ) {
                return;
              }

              const transactions =
                getCustomerTransactions(
                  get().transactionLedger,

                  safeCustomerId
                );

              set({
                customerId:
                  safeCustomerId,

                orders: [],

                recoverySnapshots: [],

                activeOrderId: null,

                transactions,

                activeTransactionKey:
                  getActiveTransactionKey(
                    transactions
                  ),

                isLoading: false,

                error: null,

                lastUpdatedAt: now(),
              });
            },

          upsertOrder: (order) => {
            const customerId =
              currentCustomer();

            if (
              !isOwnedOrder(
                order,
                customerId
              )
            ) {
              return failure(
                "Order ownership could not be verified."
              );
            }

            set({
              orders: mergeOrder(
                get().orders,
                order
              ),

              lastUpdatedAt: now(),
            });

            return success(
              "Order synchronized."
            );
          },

          replaceOrders: (orders) => {
            const customerId =
              currentCustomer();

            if (!customerId) {
              return failure(
                "Authentication is required."
              );
            }

            if (
              orders.some(
                (order) =>
                  !isOwnedOrder(
                    order,
                    customerId
                  )
              )
            ) {
              return failure(
                "Order ownership mismatch."
              );
            }

            const unique =
              new Map<string, Order>();

            for (const order of orders) {
              const previous =
                unique.get(order.id);

              if (
                !previous ||
                Date.parse(
                  order.updatedAt
                ) >=
                Date.parse(
                  previous.updatedAt
                )
              ) {
                unique.set(
                  order.id,
                  order
                );
              }
            }

            const records =
              sortOrders(
                Array.from(
                  unique.values()
                )
              );

            set({
              orders: records,

              activeOrderId:
                records.some(
                  (order) =>
                    order.id ===
                    get().activeOrderId
                )
                  ? get().activeOrderId
                  : null,

              lastUpdatedAt: now(),
            });

            return success(
              "Orders synchronized."
            );
          },

          getOrderById: (orderId) => {
            if (!currentCustomer()) {
              return undefined;
            }

            return get().orders.find(
              (order) =>
                order.id === orderId
            );
          },

          getOrderByNumber:
            (orderNumber) => {
              if (!currentCustomer()) {
                return undefined;
              }

              return get().orders.find(
                (order) =>
                  order.orderNumber ===
                  orderNumber
              );
            },

          getOrdersByStatus: (status) => {
            if (!currentCustomer()) {
              return [];
            }

            return get().orders.filter(
              (order) =>
                order.status === status
            );
          },

          getOrdersByPaymentStatus:
            (status) => {
              if (!currentCustomer()) {
                return [];
              }

              return get().orders.filter(
                (order) =>
                  order.payment.status ===
                  status
              );
            },

          getRecentOrders:
            (limit = 5) => {
              if (!currentCustomer()) {
                return [];
              }

              const safeLimit =
                Number.isFinite(limit)
                  ? Math.max(
                      0,
                      Math.floor(limit)
                    )
                  : 5;

              return sortOrders(
                get().orders
              ).slice(0, safeLimit);
            },

          getActiveOrders: () => {
            if (!currentCustomer()) {
              return [];
            }

            return get().orders.filter(
              (order) =>
                ACTIVE_ORDER_STATUSES
                  .includes(order.status)
            );
          },

          getRecoveringOrders: () => {
            if (!currentCustomer()) {
              return [];
            }

            return get().orders.filter(
              (order) =>
                order.status ===
                  "recovering" ||
                order.payment.status ===
                  "recovering"
            );
          },

          getOrderCount: () => {
            return currentCustomer()
              ? get().orders.length
              : 0;
          },

          setActiveOrder: (orderId) => {
            if (!currentCustomer()) {
              return;
            }

            if (
              orderId !== null &&
              !get().getOrderById(orderId)
            ) {
              return;
            }

            set({
              activeOrderId: orderId,
            });
          },

          getActiveOrder: () => {
            const orderId =
              get().activeOrderId;

            return orderId
              ? get().getOrderById(orderId)
              : undefined;
          },

          registerTransaction:
            (attempt) => {
              const customerId =
                currentCustomer();

              if (!customerId) {
                return failure(
                  "Sign in before starting checkout."
                );
              }

              if (!get().hasHydrated) {
                return failure(
                  "Transaction storage is not ready."
                );
              }

              if (
                get()
                  .requiresLegacyReconciliation
              ) {
                return failure(
                  "An older transaction requires reconciliation before checkout can continue."
                );
              }

              if (
                get()
                  .hasUnresolvedTransactions()
              ) {
                return failure(
                  "An unresolved transaction already exists."
                );
              }

              const identity =
                attempt.identity;

              if (
                !identity ||
                typeof identity.idempotencyKey !==
                  "string" ||
                identity.idempotencyKey
                  .length < 16 ||
                !identity.correlationId ||
                !attempt.fingerprint
              ) {
                return failure(
                  "Invalid transaction identity."
                );
              }

              const existing =
                get().transactionLedger.find(
                  (transaction) =>
                    transaction.idempotencyKey ===
                    identity.idempotencyKey
                );

              if (existing) {
                return failure(
                  "This transaction identity has already been registered."
                );
              }

              const transaction:
                OrderTransaction = {
                  customerId,

                  idempotencyKey:
                    identity.idempotencyKey,

                  correlationId:
                    identity.correlationId,

                  fingerprint:
                    attempt.fingerprint,

                  orderId: null,

                  recoveryId: null,

                  status: "pending",

                  attemptCount:
                    Number.isInteger(
                      attempt.attemptCount
                    ) &&
                    attempt.attemptCount >= 0
                      ? attempt.attemptCount
                      : 0,

                  error: null,

                  createdAt:
                    identity.createdAt,

                  updatedAt: now(),
                };

              const ledger =
                replaceTransaction(
                  get().transactionLedger,

                  transaction
                );

              set({
                transactionLedger:
                  ledger,

                transactions:
                  getCustomerTransactions(
                    ledger,
                    customerId
                  ),

                activeTransactionKey:
                  transaction.idempotencyKey,

                lastUpdatedAt: now(),
              });

              return success(
                "Customer transaction registered."
              );
            },

          getTransaction:
            (idempotencyKey) => {
              if (!currentCustomer()) {
                return undefined;
              }

              return get().transactions.find(
                (transaction) =>
                  transaction.idempotencyKey ===
                  idempotencyKey
              );
            },

          getActiveTransaction: () => {
            if (!currentCustomer()) {
              return undefined;
            }

            const key =
              get().activeTransactionKey;

            return key
              ? get().getTransaction(key)
              : undefined;
          },

          markTransactionProcessing:
            (idempotencyKey) =>
              updateTransaction(
                idempotencyKey,

                (transaction) => {
                  if (
                    transaction.status !==
                      "pending" &&
                    transaction.status !==
                      "processing"
                  ) {
                    return null;
                  }

                  return {
                    ...transaction,

                    status: "processing",

                    attemptCount:
                      transaction.status ===
                      "pending"
                        ? transaction.attemptCount + 1
                        : transaction.attemptCount,

                    error: null,
                  };
                }
              ),

          markTransactionRecovering:
            (
              idempotencyKey,
              recoveryId
            ) => {
              if (!recoveryId.trim()) {
                return failure(
                  "Recovery reference is required."
                );
              }

              return updateTransaction(
                idempotencyKey,

                (transaction) => {
                  if (
                    !isUnresolved(transaction)
                  ) {
                    return null;
                  }

                  if (
                    transaction.recoveryId &&
                    transaction.recoveryId !==
                      recoveryId
                  ) {
                    return null;
                  }

                  return {
                    ...transaction,

                    recoveryId,

                    status: "recovering",

                    error: null,
                  };
                }
              );
            },

          completeTransaction:
            (
              idempotencyKey,
              order
            ) => {
              const customerId =
                currentCustomer();

              if (
                !isOwnedOrder(
                  order,
                  customerId
                )
              ) {
                return failure(
                  "Order ownership mismatch."
                );
              }

              if (
                !isConfirmedOrder(order)
              ) {
                return failure(
                  "Order or payment confirmation is incomplete."
                );
              }

              const result =
                updateTransaction(
                  idempotencyKey,

                  (transaction) => {
                    if (
                      transaction.orderId &&
                      transaction.orderId !==
                        order.id
                    ) {
                      return null;
                    }

                    if (
                      transaction.status ===
                      "completed"
                    ) {
                      return transaction
                        .orderId === order.id
                        ? transaction
                        : null;
                    }

                    if (
                      !isUnresolved(transaction)
                    ) {
                      return null;
                    }

                    return {
                      ...transaction,

                      orderId: order.id,

                      status: "completed",

                      error: null,
                    };
                  }
                );

              if (!result.success) {
                return result;
              }

              set({
                orders: mergeOrder(
                  get().orders,
                  order
                ),

                activeOrderId: order.id,

                lastUpdatedAt: now(),
              });

              return success(
                "Transaction and order synchronized."
              );
            },

          markTransactionFailed:
            (
              idempotencyKey,
              message
            ) =>
              updateTransaction(
                idempotencyKey,

                (transaction) => {
                  if (
                    transaction.status ===
                      "completed" ||
                    transaction.status ===
                      "failed"
                  ) {
                    return null;
                  }

                  return {
                    ...transaction,

                    status:
                      "reconciliation_required",

                    error:
                      message ||
                      "Transaction outcome requires verification.",
                  };
                }
              ),

          requireReconciliation:
            (
              idempotencyKey,
              message
            ) =>
              updateTransaction(
                idempotencyKey,

                (transaction) => {
                  if (
                    transaction.status ===
                      "completed"
                  ) {
                    return null;
                  }

                  return {
                    ...transaction,

                    status:
                      "reconciliation_required",

                    error:
                      message ||
                      "Transaction reconciliation required.",
                  };
                }
              ),

          getUnresolvedTransactions:
            () => {
              if (!currentCustomer()) {
                return [];
              }

              return get()
                .transactions.filter(
                  isUnresolved
                );
            },

          hasUnresolvedTransactions:
            () =>
              get()
                .requiresLegacyReconciliation ||
              get()
                .getUnresolvedTransactions()
                .length > 0,

          saveRecoverySnapshot:
            (snapshot) => {
              const customerId =
                currentCustomer();

              if (!customerId) {
                return failure(
                  "Authentication is required."
                );
              }

              const ownedOrder =
                get().getOrderById(
                  snapshot.orderId
                );

              const ownedTransaction =
                get().transactions.find(
                  (transaction) =>
                    transaction.orderId ===
                      snapshot.orderId &&
                    transaction.recoveryId ===
                      snapshot.recoveryId
                );

              if (
                !ownedOrder &&
                !ownedTransaction
              ) {
                return failure(
                  "Recovery snapshot ownership could not be verified."
                );
              }

              const existing =
                get().recoverySnapshots.find(
                  (item) =>
                    item.orderId ===
                    snapshot.orderId
                );

              if (
                existing &&
                Date.parse(
                  existing.updatedAt
                ) >
                Date.parse(
                  snapshot.updatedAt
                )
              ) {
                return failure(
                  "An updated recovery snapshot already exists."
                );
              }

              set({
                recoverySnapshots: [
                  snapshot,

                  ...get()
                    .recoverySnapshots.filter(
                      (item) =>
                        item.orderId !==
                        snapshot.orderId
                    ),
                ],

                lastUpdatedAt: now(),
              });

              return success(
                "Recovery snapshot synchronized."
              );
            },

          getRecoverySnapshot:
            (orderId) => {
              if (!currentCustomer()) {
                return undefined;
              }

              return get()
                .recoverySnapshots.find(
                  (snapshot) =>
                    snapshot.orderId ===
                    orderId
                );
            },

          setLoading: (isLoading) => {
            set({ isLoading });
          },

          setError: (error) => {
            set({ error });
          },

          clearError: () => {
            set({
              error: null,
            });
          },

          setHasHydrated:
            (hasHydrated) => {
              const customerId =
                getVerifiedCustomerId();

              const transactions =
                getCustomerTransactions(
                  get().transactionLedger,
                  customerId
                );

              set({
                hasHydrated,

                customerId,

                transactions,

                activeTransactionKey:
                  getActiveTransactionKey(
                    transactions
                  ),
              });
            },
        };
      },

      {
        name: STORAGE_KEY,

        version: 2,

        storage: createJSONStorage(
          () => AsyncStorage
        ),

        partialize: (state) => ({
          transactionLedger:
            state.transactionLedger.map(
              (transaction) => ({
                ...transaction,

                error: null,
              })
            ),

          requiresLegacyReconciliation:
            state.requiresLegacyReconciliation,

          lastUpdatedAt:
            state.lastUpdatedAt,
        }),

        migrate: (
          persistedState,
          version
        ) => {
          const previous =
            (
              persistedState ?? {}
            ) as {
              transactions?: unknown[];

              transactionLedger?: unknown[];

              requiresLegacyReconciliation?:
                boolean;

              lastUpdatedAt?:
                string | null;
            };

          const oldTransactions =
            Array.isArray(
              previous.transactions
            )
              ? previous.transactions
              : [];

          const unownedTransactions =
            oldTransactions.filter(
              (item) =>
                !isValidTransaction(item)
            );

          const ledger =
            sanitizeLedger([
              ...(
                previous.transactionLedger ??
                []
              ),

              ...oldTransactions.filter(
                isValidTransaction
              ),
            ]);

          return {
            transactionLedger: ledger,

            requiresLegacyReconciliation:
              previous
                .requiresLegacyReconciliation ===
                true ||
              (
                version < 2 &&
                unownedTransactions.length > 0
              ),

            lastUpdatedAt:
              previous.lastUpdatedAt ??
              null,
          };
        },

        merge: (
          persistedState,
          currentState
        ) => {
          const persisted =
            (
              persistedState ?? {}
            ) as Partial<OrderState>;

          const ledger =
            sanitizeLedger(
              persisted.transactionLedger
            );

          const customerId =
            getVerifiedCustomerId();

          const transactions =
            getCustomerTransactions(
              ledger,
              customerId
            );

          return {
            ...currentState,

            customerId,

            transactionLedger: ledger,

            transactions,

            orders: [],

            recoverySnapshots: [],

            activeOrderId: null,

            activeTransactionKey:
              getActiveTransactionKey(
                transactions
              ),

            requiresLegacyReconciliation:
              persisted
                .requiresLegacyReconciliation ===
              true,

            lastUpdatedAt:
              persisted.lastUpdatedAt ??
              null,
          };
        },

        onRehydrateStorage:
          (state) =>
            (_restoredState, error) => {
              if (error) {
                state.setHasHydrated(false);

                state.setError(
                  "Transaction storage could not be restored."
                );

                return;
              }

              state.setHasHydrated(true);
            },
      }
    )
  );

useAuthStore.subscribe(
  (state, previousState) => {
    const currentId =
      state.isAuthenticated &&
      state.user?.emailVerified
        ? state.user.id
        : null;

    const previousId =
      previousState.isAuthenticated &&
      previousState.user?.emailVerified
        ? previousState.user.id
        : null;

    if (currentId !== previousId) {
      useOrderStore
        .getState()
        .setCustomerScope(currentId);
    }
  }
);

export function selectCustomerOrders(
  state: OrderState
): Order[] {
  return state.orders;
}

export function selectCustomerTransactions(
  state: OrderState
): OrderTransaction[] {
  return state.transactions;
}

export function selectUnresolvedTransactions(
  state: OrderState
): OrderTransaction[] {
  return state.transactions.filter(
    isUnresolved
  );
}

export function selectHasUnresolvedTransactions(
  state: OrderState
): boolean {
  return (
    state.requiresLegacyReconciliation ||
    state.transactions.some(
      isUnresolved
    )
  );
}

export function selectOrderStorageReady(
  state: OrderState
): boolean {
  return (
    state.hasHydrated &&
    state.customerId !== null &&
    !state.requiresLegacyReconciliation
  );
}

export default useOrderStore;