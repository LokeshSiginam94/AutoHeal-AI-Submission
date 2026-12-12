
"use client";

import Image from "next/image";
import ChaosLab from "@/components/chaos-lab";
import SystemSettings from "@/components/system-settings";


import LiveMonitoring from "@/components/live-monitoring";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import {
  Activity,
  LayoutDashboard,
  BrainCircuit,
  Workflow,
  FlaskConical,
  ShieldCheck,
  Fingerprint,
  BarChart3,
  Settings,
  LogOut,
  RefreshCw,
  Menu,
  X,
  ArrowUpRight,
  CircleCheck,
  AlertCircle,
  Wallet,
  Layers3,
  LoaderCircle,
  Clock3,
  ChevronRight,
  Radio,
} from "lucide-react";

import { z } from "zod";

import {
  adminGet,
  ADMIN_ENDPOINTS,
  formatAdminAmount,
  formatAdminDuration,
  type AdminIdentity,
} from "@/lib/admin-api";

// ============================================================
// AUTOHEAL AI 3.0
// ADMIN COMMAND CENTER
// ============================================================

import AdminRecords from "@/components/admin-records";

const navigation = [
  { id: "customers", label: "Customers", icon: Layers3 },
  { id: "orders", label: "Orders", icon: Wallet },
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
  },
  {
    id: "incidents",
    label: "Incidents",
    icon: Activity,
  },
  {
    id: "agents",
    label: "AI Agents",
    icon: BrainCircuit,
  },
  {
    id: "recovery",
    label: "Recovery Engine",
    icon: Workflow,
  },
  {
    id: "chaos",
    label: "Chaos Lab",
    icon: FlaskConical,
  },
  {
    id: "guardian",
    label: "Safety Guardian",
    icon: ShieldCheck,
  },
  {
    id: "passports",
    label: "Recovery Passports",
    icon: Fingerprint,
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: BarChart3,
  },
  {
    id: "settings",
    label: "Settings",
    icon: Settings,
  },
] as const;

type Section =
  (typeof navigation)[number]["id"];

// ============================================================
// LIVE PASSPORT VALIDATION
// ============================================================

const passportSchema = z.object({
  id: z.string().uuid(),
  passportNumber: z.string(),
  recoveryId: z.string().uuid(),
  orderId: z.string().uuid(),
  status: z.literal("verified"),
  incidentType: z.string(),
  recoveryDurationMs: z.number().nonnegative(),
  customerSummary: z.string(),

  financialIntegrity: z.object({
    currency: z.literal("INR"),
    recoveredAmountMinor: z.number().int().positive(),
    paymentCount: z.literal(1),
    captureCount: z.literal(1),
    orderCount: z.literal(1),
    originalPaymentPreserved: z.literal(true),
    additionalPaymentCreated: z.literal(false),
    isSimulated: z.literal(true),
    realMoneyMoved: z.literal(false),
  }),

  integrity: z.object({
    algorithm: z.literal("SHA-256"),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    integrityVerified: z.literal(true),
  }),

  verifiedAt: z.string(),
  createdAt: z.string(),
  isSimulated: z.literal(true),
  realMoneyMoved: z.literal(false),
});

const passportListSchema = z.object({
  passports: z.array(passportSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  hasNextPage: z.boolean(),
});

type Passport = z.infer<typeof passportSchema>;

type PassportList =
  z.infer<typeof passportListSchema>;

const stages = [
  {
    title: "Detection",
    description: "Identify interrupted workflows",
  },
  {
    title: "Evidence collection",
    description: "Collect transaction facts",
  },
  {
    title: "Diagnosis",
    description: "Evaluate possible failure causes",
  },
  {
    title: "Planning",
    description: "Prepare a safe recovery action",
  },
  {
    title: "Simulation",
    description: "Evaluate recovery preconditions",
  },
  {
    title: "Safety Guardian",
    description: "Authorize guarded execution",
  },
  {
    title: "Execution",
    description: "Recover the existing order",
  },
  {
    title: "Verification",
    description: "Independently validate results",
  },
];

// ============================================================
// REUSABLE UI
// ============================================================

function Metric({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: string;
  description: string;
  icon: typeof Activity;
}) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#101a29] p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-400">
          {title}
        </p>

        <div className="rounded-xl bg-lime-300/10 p-2.5">
          <Icon
            size={19}
            className="text-lime-300"
          />
        </div>
      </div>

      <div className="mt-5 text-3xl font-bold tracking-tight text-white">
        {value}
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-500">
        {description}
      </p>
    </article>
  );
}

function PassportCard({
  passport,
}: {
  passport: Passport;
}) {
  return (
    <article className="rounded-2xl border border-lime-300/15 bg-gradient-to-br from-[#132339] to-[#102b30] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Fingerprint
            size={26}
            className="text-lime-300"
          />

          <div>
            <p className="text-[10px] font-bold tracking-widest text-lime-300">
              AUTOHEAL INTELLIGENCE
            </p>

            <h3 className="text-lg font-semibold">
              Recovery Passport
            </h3>
          </div>
        </div>

        <span className="rounded-full bg-lime-300/10 px-3 py-1.5 text-xs text-lime-300">
          Verified
        </span>
      </div>

      <p className="mt-7 text-xs text-slate-400">
        SIMULATED VALUE RECOVERED
      </p>

      <p className="mt-2 text-4xl font-bold text-lime-300">
        {formatAdminAmount(
          passport.financialIntegrity.recoveredAmountMinor
        )}
      </p>

      <p className="mt-5 text-sm leading-7 text-slate-300">
        {passport.customerSummary}
      </p>

      <div className="mt-6 grid grid-cols-3 gap-3">
        {[
          {
            label: "Payment",
            value: passport.financialIntegrity.paymentCount,
          },
          {
            label: "Capture",
            value: passport.financialIntegrity.captureCount,
          },
          {
            label: "Order",
            value: passport.financialIntegrity.orderCount,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl bg-white/5 p-4 text-center"
          >
            <p className="text-2xl font-bold">
              {String(item.value).padStart(2, "0")}
            </p>

            <p className="mt-1 text-xs text-slate-400">
              {item.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-3">
        {[
          "Original payment preserved",
          "No additional payment created",
          "Independent verification passed",
          "SHA-256 integrity verified",
        ].map((label) => (
          <div
            key={label}
            className="flex items-center gap-3 text-xs text-slate-200"
          >
            <CircleCheck
              size={16}
              className="shrink-0 text-lime-300"
            />

            {label}
          </div>
        ))}
      </div>

      <div className="mt-6 border-t border-white/10 pt-5">
        <p className="text-[10px] tracking-widest text-slate-400">
          PASSPORT NUMBER
        </p>

        <p className="mt-2 break-all font-mono text-xs text-slate-300">
          {passport.passportNumber}
        </p>

        <p className="mt-4 text-[10px] tracking-widest text-slate-400">
          CONTENT HASH
        </p>

        <p className="mt-2 break-all font-mono text-[10px] leading-5 text-slate-400">
          {passport.integrity.contentHash}
        </p>
      </div>
    </article>
  );
}

// ============================================================
// MAIN COMMAND CENTER
// ============================================================

export default function CommandCenter({
  identity,
  onLogout,
  busy,
  error: authError,
}: {
  identity: AdminIdentity;
  onLogout: () => void;
  busy: boolean;
  error: string | null;
}) {
  const [section, setSection] =
    useState<Section>("overview");

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const [data, setData] =
    useState<PassportList | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(null);

  const [page, setPage] = useState(1);

  const requestRef =
    useRef<AbortController | null>(null);

  const loadPassports = useCallback(
    async (targetPage: number) => {
      requestRef.current?.abort();

      const controller =
        new AbortController();

      requestRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const response = await adminGet<unknown>(
          ADMIN_ENDPOINTS.PASSPORTS.LIST,
          {
            params: {
              page: targetPage,
              limit: 20,
            },
            signal: controller.signal,
          }
        );

        const validated =
          passportListSchema.parse(response);

        if (controller.signal.aborted) {
          return;
        }

        setData(validated);
        setLastUpdated(new Date().toISOString());
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setData(null);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to retrieve live recovery data."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void loadPassports(page);

    return () => {
      requestRef.current?.abort();
    };
  }, [page, loadPassports]);

  const passports = data?.passports ?? [];

  const recoveredAmount = passports.reduce(
    (sum, passport) =>
      sum +
      passport.financialIntegrity.recoveredAmountMinor,
    0
  );

  const averageDuration =
    passports.length > 0
      ? passports.reduce(
          (sum, passport) =>
            sum + passport.recoveryDurationMs,
          0
        ) / passports.length
      : 0;

  const latest = passports[0];

  const currentSection =
    navigation.find(
      (item) => item.id === section
    );

  function navigate(target: Section) {
    setSection(target);
    setMobileOpen(false);

    if (target === "overview") {
      setPage(1);
    }
  }

  return (
    <main className="min-h-screen bg-[#080e18] text-white">

      {/* MOBILE OVERLAY */}

      {mobileOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col border-r border-white/10 bg-[#0c1523] transition-transform lg:translate-x-0 ${
          mobileOpen
            ? "translate-x-0"
            : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 px-5 py-7">
          <Image
            src="/autoheal-icon.png"
            alt="AutoHeal.ai"
            width={48}
            height={48}
            priority
            className="shrink-0 rounded-xl object-contain"
          />

          <div>
            <p className="text-xl font-bold tracking-tight">
              AutoHeal
              <span className="text-lime-300">
                .ai
              </span>
            </p>

            <p className="text-[9px] tracking-widest text-slate-500">
              COMMAND CENTER
            </p>
          </div>

          <button
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
            className="ml-auto lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mx-5 rounded-xl border border-amber-400/15 bg-amber-400/5 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <FlaskConical size={15} />
            Sandbox workspace
          </div>

          <p className="mt-2 text-[10px] leading-5 text-slate-400">
            Real payments disabled
          </p>
        </div>

        <nav className="mt-7 flex-1 overflow-y-auto px-3">
          <p className="mb-3 px-3 text-[10px] font-semibold tracking-widest text-slate-500">
            WORKSPACE
          </p>

          <div className="space-y-1">
            {navigation.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                aria-current={
                  section === item.id
                    ? "page"
                    : undefined
                }
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-xs font-medium transition ${
                  section === item.id
                    ? "bg-lime-300/10 text-lime-300"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <item.icon size={18} />

                {item.label}

                {section === item.id && (
                  <ChevronRight
                    size={14}
                    className="ml-auto"
                  />
                )}
              </button>
            ))}
          </div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime-300/10 font-bold text-lime-300">
              {identity.email.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">
                {identity.email}
              </p>

              <p className="mt-1 text-[10px] text-slate-500">
                Administrator
              </p>
            </div>
          </div>

          <button
            disabled={busy}
            onClick={onLogout}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-3 text-xs text-slate-400 hover:bg-white/5 disabled:opacity-50"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}

      <div className="lg:ml-[252px]">

        <header className="sticky top-0 z-20 flex min-h-[74px] flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#080e18]/95 px-5 py-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden"
            >
              <Menu size={23} />
            </button>

            <div>
              <p className="text-[10px] tracking-widest text-slate-500">
                COMMAND CENTER / WORKSPACE
              </p>

              <h1 className="mt-1 text-lg font-semibold">
                {currentSection?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className={`flex items-center gap-2 text-xs ${
              error
                ? "text-red-300"
                : loading
                  ? "text-slate-400"
                  : "text-lime-300"
            }`}>
              <Radio size={15} />

              {error
                ? "API unavailable"
                : loading
                  ? "Connecting"
                  : "API connected"}
            </span>

            <button
              disabled={loading}
              onClick={() => void loadPassports(page)}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={
                  loading ? "animate-spin" : ""
                }
              />

              Refresh
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-[1600px] space-y-7 p-5 md:p-8">

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300"
            >
              {authError}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300"
            >
              <AlertCircle
                size={20}
                className="shrink-0"
              />

              {error}
            </div>
          )}

          {loading && !data && (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 p-5 text-sm text-slate-400">
              <LoaderCircle
                size={20}
                className="animate-spin text-lime-300"
              />

              Retrieving verified recovery data...
            </div>
          )}

          {/* OVERVIEW */}

          {section === "overview" && (
            <>
              <section className="flex flex-wrap items-end justify-between gap-5">
                <div>
                  <p className="text-xs font-semibold tracking-widest text-lime-300">
                    RELIABILITY INTELLIGENCE
                  </p>

                  <h2 className="mt-3 text-3xl font-bold tracking-tight md:text-4xl">
                    System overview
                  </h2>

                  <p className="mt-3 text-sm leading-6 text-slate-400">
                    Monitor verified autonomous
                    workflow recoveries.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Clock3 size={15} />

                  {lastUpdated
                    ? `Updated ${new Date(
                        lastUpdated
                      ).toLocaleTimeString()}`
                    : "Awaiting live data"}
                </div>
              </section>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric
                  title="Verified recoveries"
                  value={
                    data
                      ? String(data.total)
                      : "—"
                  }
                  description="Total verified Recovery Passports"
                  icon={ShieldCheck}
                />

                <Metric
                  title="Recovered value"
                  value={
                    data
                      ? formatAdminAmount(recoveredAmount)
                      : "—"
                  }
                  description="Simulated value in loaded records"
                  icon={Wallet}
                />

                <Metric
                  title="Additional payments"
                  value={data ? "0" : "—"}
                  description="Across loaded verified Passports"
                  icon={Layers3}
                />

                <Metric
                  title="Average recovery time"
                  value={
                    data && passports.length
                      ? formatAdminDuration(averageDuration)
                      : "—"
                  }
                  description="Average across loaded records"
                  icon={Activity}
                />
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <section className="rounded-2xl border border-white/10 bg-[#101a29] p-6">
                  <div className="flex items-center gap-3">
                    <Workflow
                      size={22}
                      className="text-lime-300"
                    />

                    <h3 className="font-semibold">
                      Recovery pipeline
                    </h3>
                  </div>

                  <p className="mt-3 text-xs leading-6 text-slate-400">
                    Guarded recovery architecture.
                    This is the workflow design,
                    not live agent execution status.
                  </p>

                  <div className="mt-6 space-y-4">
                    {stages.map((stage, index) => (
                      <div
                        key={stage.title}
                        className="flex items-center gap-4"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-lime-300/15 bg-lime-300/5 font-mono text-xs text-lime-300">
                          {String(index + 1).padStart(2, "0")}
                        </div>

                        <div>
                          <p className="text-sm font-medium">
                            {stage.title}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {stage.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {latest ? (
                  <PassportCard passport={latest} />
                ) : (
                  <section className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#101a29] p-6 text-center">
                    <Fingerprint
                      size={38}
                      className="text-slate-600"
                    />

                    <h3 className="mt-4 font-semibold">
                      Latest recovery
                    </h3>

                    <p className="mt-3 text-sm text-slate-400">
                      {data
                        ? "No verified Passports found."
                        : "Awaiting recovery data."}
                    </p>
                  </section>
                )}
              </div>

              <section className="rounded-2xl border border-white/10 bg-[#101a29] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-semibold">
                      Recent verified recoveries
                    </h3>

                    <p className="mt-2 text-xs text-slate-500">
                      Live records from the backend
                    </p>
                  </div>

                  <button
                    onClick={() => navigate("passports")}
                    className="flex items-center gap-2 text-xs text-lime-300"
                  >
                    View Passports
                    <ArrowUpRight size={15} />
                  </button>
                </div>

                <div className="mt-6 overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="text-slate-500">
                      <tr className="border-b border-white/10">
                        <th className="pb-4 font-medium">
                          Recovery
                        </th>
                        <th className="pb-4 font-medium">
                          Amount
                        </th>
                        <th className="pb-4 font-medium">
                          Duration
                        </th>
                        <th className="pb-4 font-medium">
                          Status
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {passports.slice(0, 5).map(
                        (passport) => (
                          <tr
                            key={passport.id}
                            className="border-b border-white/5"
                          >
                            <td className="py-4">
                              <p className="font-mono text-slate-300">
                                {passport.recoveryId.slice(0, 8)}
                              </p>

                              <p className="mt-1 text-slate-500">
                                {passport.incidentType}
                              </p>
                            </td>

                            <td className="py-4">
                              {formatAdminAmount(
                                passport.financialIntegrity.recoveredAmountMinor
                              )}
                            </td>

                            <td className="py-4 text-slate-400">
                              {formatAdminDuration(
                                passport.recoveryDurationMs
                              )}
                            </td>

                            <td className="py-4">
                              <span className="rounded-full bg-lime-300/10 px-3 py-1.5 text-lime-300">
                                Verified
                              </span>
                            </td>
                          </tr>
                        )
                      )}

                      {!passports.length && (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-8 text-center text-slate-500"
                          >
                            No recovery records loaded.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* PASSPORT EXPLORER */}

          {section === "passports" && (
            <>
              <div>
                <h2 className="text-3xl font-bold">
                  Recovery Passports
                </h2>

                <p className="mt-3 text-sm text-slate-400">
                  Inspect verified recovery records
                  and their integrity hashes.
                </p>
              </div>

              <div className="grid gap-5 xl:grid-cols-2">
                {passports.map((passport) => (
                  <PassportCard
                    key={passport.id}
                    passport={passport}
                  />
                ))}
              </div>

              {data && passports.length === 0 && (
                <p className="rounded-xl border border-white/10 p-6 text-sm text-slate-400">
                  No verified Passports available.
                </p>
              )}

              {data && (
                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs text-slate-400">
                    Page {data.page} · {data.total} records
                  </p>

                  <div className="flex gap-3">
                    <button
                      disabled={loading || page <= 1}
                      onClick={() => setPage(page - 1)}
                      className="rounded-lg border border-white/10 px-4 py-2 text-xs disabled:opacity-30"
                    >
                      Previous
                    </button>

                    <button
                      disabled={loading || !data.hasNextPage}
                      onClick={() => setPage(page + 1)}
                      className="rounded-lg border border-white/10 px-4 py-2 text-xs disabled:opacity-30"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* LIVE MONITORING MODULES */}

          {(section === "incidents" ||
            section === "agents" ||
            section === "recovery" ||
            section === "guardian" ||
            section === "analytics") && (
              <LiveMonitoring
                key={section}
                section={section}
              />
            )}

          
          {/* AUTOHEAL_FINAL_ADMIN_MODULES_V1 */}

          {(section === "customers" || section === "orders") && <AdminRecords key={section} section={section} />}

          {section === "chaos" && (
            <ChaosLab />
          )}

          {section === "settings" && (
            <SystemSettings />
          )}


          {false && (
              <section className="rounded-2xl border border-white/10 bg-[#101a29] p-8">
                <p className="text-xs font-semibold tracking-widest text-lime-300">
                  MODULE WORKSPACE
                </p>

                <h2 className="mt-4 text-3xl font-bold">
                  {currentSection?.label}
                </h2>

                <p className="mt-4 max-w-xl text-sm leading-7 text-slate-400">
                  Navigation is connected.
                  This module is awaiting its live
                  backend integration.
                  No simulated dashboard metrics
                  are presented as real results.
                </p>

                <button
                  onClick={() => navigate("overview")}
                  className="mt-6 rounded-xl bg-lime-300 px-5 py-3 text-xs font-bold text-[#101810]"
                >
                  Return to overview
                </button>
              </section>
            )}

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-[10px] text-slate-600">
            <span>
              AutoHeal AI 3.0 · Reliability Command Center
            </span>

            <span>
              Sandbox only · No real money moved
            </span>
          </footer>
        </div>
      </div>
    </main>
  );
}
