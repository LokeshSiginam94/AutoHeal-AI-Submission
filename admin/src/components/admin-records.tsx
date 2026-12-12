
"use client";

import { useEffect, useState } from "react";
import { adminGet } from "@/lib/admin-api";

type RecordRow = Record<string, unknown>;

function normalizePayment(value: unknown): string {
  const method = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  const aliases: Record<string, string> = {
    cod: "cash_on_delivery",
    cash_on_delivery: "cash_on_delivery",
    upi: "upi",
    card: "card",
    credit_card: "card",
    debit_card: "card",
    credit_debit_card: "card",
    netbanking: "net_banking",
    net_banking: "net_banking",
    internet_banking: "net_banking",
    wallet: "wallet",
    digital_wallet: "wallet",
  };

  return aliases[method] ?? (method || "unknown");
}

const PAYMENT_TYPES: Record<string, string> = {
  cash_on_delivery: "Cash on Delivery (COD)",
  upi: "UPI",
  card: "Credit / Debit Card",
  net_banking: "Net Banking",
  wallet: "Wallet",
};

function formatLabel(value: unknown): string {
  const text = String(value ?? "").trim();

  if (!text) return "—";

  return text
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function paymentLabel(value: unknown): string {
  const method = normalizePayment(value);

  return PAYMENT_TYPES[method] ?? formatLabel(method);
}

function statusColor(value: unknown): string {
  const status = String(value ?? "").toLowerCase();

  if (
    [
      "confirmed",
      "paid",
      "completed",
      "delivered",
      "verified",
      "recovered",
      "active",
    ].includes(status)
  ) {
    return "border-emerald-500/20 bg-emerald-500/10 text-emerald-400";
  }

  if (
    [
      "pending",
      "processing",
      "recovering",
      "shipped",
      "awaiting_approval",
      "reconciliation_required",
    ].includes(status)
  ) {
    return "border-amber-500/20 bg-amber-500/10 text-amber-400";
  }

  if (
    [
      "failed",
      "cancelled",
      "canceled",
      "rejected",
    ].includes(status)
  ) {
    return "border-red-500/20 bg-red-500/10 text-red-400";
  }

  return "border-white/10 bg-white/5 text-slate-300";
}

function StatusBadge({ value }: { value: unknown }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium ${statusColor(
        value
      )}`}
    >
      {formatLabel(value)}
    </span>
  );
}

export default function AdminRecords({
  section,
}: {
  section: "customers" | "orders";
}) {
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("all");
  const [orderStatus, setOrderStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const isOrders = section === "orders";

  // AUTOHEAL_DEMO_CLEANUP_V1

  const [hiddenRecords, setHiddenRecords] = useState<{
    section: string;
    ids: string[];
  }>({ section: "", ids: [] });

  const [cleanupNotice, setCleanupNotice] = useState("");

  const storageKey = `autoheal-demo-hidden-v1:${section}`;

  useEffect(() => {
    setCleanupNotice("");

    try {
      const saved = window.localStorage.getItem(storageKey);
      const parsed: unknown = saved ? JSON.parse(saved) : [];

      const ids = Array.isArray(parsed)
        ? parsed.filter(
            (value): value is string =>
              typeof value === "string"
          )
        : [];

      setHiddenRecords({ section, ids });
    } catch {
      setHiddenRecords({ section, ids: [] });
      setCleanupNotice("Unable to read saved cleanup settings.");
    }
  }, [section, storageKey]);

  function recordIdentity(row: RecordRow): string {
    return String(
      row.id ??
      (isOrders ? row.order_number : row.user_id) ??
      ""
    ).trim();
  }

  const hiddenIds = new Set(
    hiddenRecords.section === section
      ? hiddenRecords.ids
      : []
  );

  const visibleRows = rows.filter((row) => {
    const id = recordIdentity(row);
    return !id || !hiddenIds.has(id);
  });

  function clearDemoRecords() {
    if (loading || error || visibleRows.length === 0) return;

    const label = isOrders ? "orders" : "customers";

    const ids = visibleRows
      .map(recordIdentity)
      .filter(Boolean);

    if (ids.length !== visibleRows.length) {
      setCleanupNotice(
        "Cleanup stopped: some records have no stable identifier."
      );
      return;
    }

    const confirmed = window.confirm(
      `Hide ${visibleRows.length} loaded ${label} from this dashboard? ` +
      "No database records will be deleted. " +
      "You can restore them at any time."
    );

    if (!confirmed) return;

    const next = Array.from(
      new Set([...hiddenIds, ...ids])
    );

    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify(next)
      );

      setHiddenRecords({ section, ids: next });

      clearFilters();
      setCollapsed([]);

      setCleanupNotice(
        `${ids.length} ${label} hidden. New records remain visible.`
      );
    } catch {
      setCleanupNotice(
        "Unable to save cleanup settings. No records were hidden."
      );
    }
  }

  function restoreDemoRecords() {
    try {
      window.localStorage.removeItem(storageKey);

      setHiddenRecords({ section, ids: [] });

      clearFilters();
      setCollapsed([]);

      setCleanupNotice("Hidden records restored.");

      setRefresh((value) => value + 1);
    } catch {
      setCleanupNotice("Unable to restore cleanup settings.");
    }
  }


  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");
    setRows([]);

    adminGet<Record<string, unknown>>(
      `/admin/monitoring/${section}`,
      {
        params: { limit: 100 },
        signal: controller.signal,
      }
    )
      .then((data) => {
        if (controller.signal.aborted) return;

        const records = data[section];

        if (!Array.isArray(records)) {
          throw new Error("Invalid records response");
        }

        setRows(records);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Unable to load records. Please retry.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [section, refresh]);

  const columns = isOrders
    ? [
        { key: "order_number", label: "Order number" },
        { key: "products", label: "Products" },
        { key: "amount", label: "Amount" },
        { key: "payment_method", label: "Payment type" },
        { key: "payment_status", label: "Payment status" },
        { key: "status", label: "Order status" },
        { key: "recovery_reference", label: "Recovery link" },
        { key: "created_at", label: "Created" },
      ]
    : [
        { key: "full_name", label: "Customer name" },
        { key: "email", label: "Email address" },
        { key: "phone", label: "Phone number" },
      ];

  // All standard payment types plus methods
  // automatically discovered in database records.

  const paymentTypes = Array.from(
    new Set([
      ...Object.keys(PAYMENT_TYPES),
      ...rows.map((row) =>
        normalizePayment(row.payment_method)
      ),
    ])
  ).filter(
    (value) =>
      value !== "unknown" ||
      rows.some(
        (row) =>
          normalizePayment(row.payment_method) === "unknown"
      )
  );

  const orderStatuses = Array.from(
    new Set([
      "confirmed",
      "pending",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
      ...rows
        .map((row) => String(row.status ?? ""))
        .filter(Boolean),
    ])
  );

  const paymentStatuses = Array.from(
    new Set([
      "paid",
      "pending",
      "failed",
      "refunded",
      ...rows
        .map((row) => String(row.payment_status ?? ""))
        .filter(Boolean),
    ])
  );

  const query = search.trim().toLowerCase();

  const filtered = visibleRows.filter((row) => {
    if (isOrders) {
      if (
        method !== "all" &&
        normalizePayment(row.payment_method) !== method
      ) {
        return false;
      }

      if (
        orderStatus !== "all" &&
        String(row.status) !== orderStatus
      ) {
        return false;
      }

      if (
        paymentStatus !== "all" &&
        String(row.payment_status) !== paymentStatus
      ) {
        return false;
      }
    }

    const searchableValues = [
      row.customer_name,
      row.customer_email,
      row.user_id,
      row.id,
      ...columns.map((column) => row[column.key]),
    ];

    if (isOrders) {
      searchableValues.push(
        paymentLabel(row.payment_method)
      );
    }

    return searchableValues.some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(query)
    );
  });

  const groups = Array.from(
    filtered
      .reduce((result, row) => {
        const key = isOrders
          ? String(row.user_id ?? row.id ?? row.order_number)
          : "customers";

        const existing = result.get(key) ?? [];

        existing.push(row);
        result.set(key, existing);

        return result;
      }, new Map<string, RecordRow[]>())
      .entries()
  );

  const uniqueCustomers = new Set(
    visibleRows
      .map((row) => String(row.user_id ?? ""))
      .filter(Boolean)
  ).size;

  const confirmedOrders = visibleRows.filter(
    (row) => row.status === "confirmed"
  ).length;

  const paidOrders = visibleRows.filter(
    (row) => row.payment_status === "paid"
  ).length;

  const codOrders = visibleRows.filter(
    (row) =>
      normalizePayment(row.payment_method) ===
      "cash_on_delivery"
  ).length;

  function clearFilters() {
    setSearch("");
    setMethod("all");
    setOrderStatus("all");
    setPaymentStatus("all");
  }

  function toggleGroup(key: string) {
    setCollapsed((previous) =>
      previous.includes(key)
        ? previous.filter((value) => value !== key)
        : [...previous, key]
    );
  }

  function renderCell(row: RecordRow, key: string) {
    const value = row[key];

    if (key === "payment_method") {
      return (
        <span className="whitespace-nowrap font-medium text-slate-200">
          {paymentLabel(value)}
        </span>
      );
    }

    if (key === "payment_status" || key === "status") {
      return <StatusBadge value={value} />;
    }

    if (key === "created_at" && value) {
      const date = new Date(String(value));

      return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleString("en-IN");
    }

    if (key === "recovery_reference") {
      return value ? (
        <span
          title={String(value)}
          className="text-xs font-medium text-cyan-400"
        >
          Recovery linked
        </span>
      ) : (
        <span className="text-xs text-slate-500">
          No recovery link
        </span>
      );
    }

    if (key === "order_number") {
      return (
        <span className="font-mono text-xs font-medium text-slate-200">
          {String(value ?? "—")}
        </span>
      );
    }

    if (key === "amount") {
      return (
        <span className="whitespace-nowrap font-semibold text-white">
          {String(value ?? "—")}
        </span>
      );
    }

    if (key === "full_name") {
      return (
        <span className="font-medium text-white">
          {String(value || "Unnamed customer")}
        </span>
      );
    }

    return String(value ?? "").trim() || "—";
  }

  const selectClass =
    "rounded-md border border-white/10 bg-[#0e1724] px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-lime-300/50";

  return (
    <section className="space-y-5">

      {/* Page heading */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">
            {isOrders ? "Order management" : "Customer management"}
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            {isOrders
              ? "Monitor customer orders, payments and recovery references."
              : "View registered customer contact information."}
          </p>
        </div>

        <button
          onClick={() =>
            setRefresh((value) => value + 1)
          }
          disabled={loading}
          className="rounded-md border border-white/15 bg-white/5 px-4 py-2.5 text-sm hover:bg-white/10 disabled:opacity-40"
        >
          {loading ? "Refreshing..." : "Refresh records"}
        </button>
      </div>

      {/* Demo data cleanup */}

      <div className="rounded-lg border border-white/10 bg-[#101a29] p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-white">
              Demo data management
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              Hide existing loaded records without deleting database data.
            </p>

            <p className="mt-2 text-xs text-slate-400">
              {hiddenIds.size} record(s) hidden in this browser
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={clearDemoRecords}
              disabled={
                loading ||
                Boolean(error) ||
                visibleRows.length === 0 ||
                hiddenRecords.section !== section
              }
              className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/20 disabled:opacity-40"
            >
              {isOrders ? "Clear orders" : "Clear customers"}
            </button>

            <button
              type="button"
              onClick={restoreDemoRecords}
              disabled={hiddenIds.size === 0}
              className="rounded-md border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/10 disabled:opacity-40"
            >
              {isOrders ? "Restore orders" : "Restore customers"}
            </button>
          </div>
        </div>

        {cleanupNotice && (
          <p
            role="status"
            className="mt-3 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300"
          >
            {cleanupNotice}
          </p>
        )}
      </div>

      {/* Order statistics */}

      {isOrders && !loading && !error && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            {
              label: "Visible orders",
              value: visibleRows.length,
            },
            {
              label: "Customers",
              value: uniqueCustomers,
            },
            {
              label: "Confirmed",
              value: confirmedOrders,
            },
            {
              label: "Paid orders",
              value: paidOrders,
            },
            {
              label: "COD orders",
              value: codOrders,
            },
          ].map((metric) => (
            <div
              key={metric.label}
              className="rounded-lg border border-white/10 bg-[#101a29] p-4"
            >
              <p className="text-xs text-slate-400">
                {metric.label}
              </p>

              <p className="mt-2 text-2xl font-semibold text-white">
                {metric.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Search and filters */}

      <div className="rounded-lg border border-white/10 bg-[#101a29] p-4">
        <div className="flex flex-wrap items-center gap-3">

          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder={
              isOrders
                ? "Search customer, product or order ID..."
                : "Search name, email or phone..."
            }
            className="min-w-[220px] flex-1 rounded-md border border-white/10 bg-[#0e1724] px-4 py-2.5 text-sm outline-none focus:border-lime-300/50"
          />

          {isOrders && (
            <>
              <select
                aria-label="Payment type"
                value={method}
                onChange={(event) =>
                  setMethod(event.target.value)
                }
                className={selectClass}
              >
                <option value="all">
                  All payment types
                </option>

                {paymentTypes.map((value) => (
                  <option key={value} value={value}>
                    {paymentLabel(value)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Order status"
                value={orderStatus}
                onChange={(event) =>
                  setOrderStatus(event.target.value)
                }
                className={selectClass}
              >
                <option value="all">
                  All order statuses
                </option>

                {orderStatuses.map((value) => (
                  <option key={value} value={value}>
                    {formatLabel(value)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Payment status"
                value={paymentStatus}
                onChange={(event) =>
                  setPaymentStatus(event.target.value)
                }
                className={selectClass}
              >
                <option value="all">
                  All payment statuses
                </option>

                {paymentStatuses.map((value) => (
                  <option key={value} value={value}>
                    {formatLabel(value)}
                  </option>
                ))}
              </select>
            </>
          )}

          <button
            onClick={clearFilters}
            className="rounded-md border border-white/10 px-3 py-2.5 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Clear filters
          </button>
        </div>

        {!loading && !error && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3">

            <p className="text-xs text-slate-400">
              Showing {filtered.length} of {visibleRows.length} visible records
            </p>

            {isOrders && groups.length > 0 && (
              <div className="flex gap-4 text-xs">
                <button
                  onClick={() => setCollapsed([])}
                  className="text-slate-400 hover:text-white"
                >
                  Expand all
                </button>

                <button
                  onClick={() =>
                    setCollapsed(
                      groups.map(([key]) => key)
                    )
                  }
                  className="text-slate-400 hover:text-white"
                >
                  Collapse all
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Loading, error and empty states */}

      {error ? (
        <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-8 text-center">
          <p className="text-sm text-red-400">
            {error}
          </p>

          <button
            onClick={() =>
              setRefresh((value) => value + 1)
            }
            className="mt-4 rounded-md border border-red-500/20 px-4 py-2 text-sm"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="rounded-lg border border-white/10 bg-[#101a29] p-10 text-center text-sm text-slate-400">
          Loading records...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-white/10 bg-[#101a29] p-10 text-center">
          <p className="font-medium text-slate-200">
            {hiddenIds.size > 0 && visibleRows.length === 0
              ? "Dashboard cleared"
              : "No matching records"}
          </p>

          <p className="mt-2 text-sm text-slate-400">
            {hiddenIds.size > 0 && visibleRows.length === 0
              ? "New records will appear after refreshing. Restore records at any time."
              : "Try changing your search or filters."}
          </p>

          <button
            onClick={clearFilters}
            className="mt-4 text-sm text-lime-300"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">

          {/* Customer-wise order groups */}

          {groups.map(([key, group]) => {
            const first = group[0];

            const customerName = String(
              first.customer_name || "Unknown customer"
            );

            const customerEmail = String(
              first.customer_email ?? ""
            );

            const isCollapsed =
              isOrders && collapsed.includes(key);

            return (
              <div
                key={key}
                className="overflow-hidden rounded-lg border border-white/10 bg-[#101a29]"
              >

                {isOrders ? (
                  <button
                    onClick={() => toggleGroup(key)}
                    aria-expanded={!isCollapsed}
                    className="flex w-full flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-4 text-left hover:bg-white/5"
                  >
                    <div className="flex items-center gap-3">

                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-sm font-semibold text-lime-300">
                        {customerName
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((word) =>
                            word.charAt(0).toUpperCase()
                          )
                          .join("")}
                      </div>

                      <div>
                        <p className="font-semibold text-white">
                          {customerName}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {customerEmail || "Email unavailable"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300">
                        {group.length}{" "}
                        {group.length === 1
                          ? "order"
                          : "orders"}
                      </span>

                      <span className="text-slate-400">
                        {isCollapsed ? "+" : "−"}
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="border-b border-white/10 px-5 py-4">
                    <p className="font-semibold text-white">
                      Registered customers
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {group.length} matching customer records
                    </p>
                  </div>
                )}

                {!isCollapsed && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">

                      <thead className="border-b border-white/10 bg-black/10 text-xs text-slate-400">
                        <tr>
                          {columns.map((column) => (
                            <th
                              key={column.key}
                              className="whitespace-nowrap px-4 py-4 font-medium"
                            >
                              {column.label}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {group.map((row, index) => (
                          <tr
                            key={String(
                              row.id ??
                              row.order_number ??
                              index
                            )}
                            className="border-b border-white/5 transition-colors last:border-0 hover:bg-white/5"
                          >
                            {columns.map((column) => (
                              <td
                                key={column.key}
                                className="px-4 py-4 align-middle text-slate-300"
                              >
                                {renderCell(
                                  row,
                                  column.key
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>

                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}

      <div className="flex flex-wrap justify-between gap-2 px-1 text-xs text-slate-500">
        <span>
          AutoHeal AI · {isOrders ? "Order operations" : "Customer directory"}
        </span>

        <span>
          Sandbox environment · No real money moved
        </span>
      </div>

    </section>
  );
}
