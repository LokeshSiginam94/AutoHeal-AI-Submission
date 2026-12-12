
"use client";

import CommandCenter from "@/components/command-center";

import {
  useEffect,
  useState,
  useRef,
  type FormEvent,
} from "react";

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  ShieldAlert,
  Fingerprint,
  Workflow,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  LoaderCircle,
  FlaskConical,
  Cpu,
  RefreshCw,
} from "lucide-react";

import {
  signInAdmin,
  signOutAdmin,
  restoreAdminSession,
  getAdminSupabase,
  type AdminIdentity,
} from "@/lib/admin-api";

// ============================================================
// AUTOHEAL AI 3.0
// ADMIN COMMAND CENTER - AUTHENTICATION
// ============================================================

const features = [
  {
    icon: Activity,
    title: "Autonomous incident detection",
    description:
      "Identify interrupted business workflows.",
  },
  {
    icon: Workflow,
    title: "Guarded recovery execution",
    description:
      "Simulate, authorize and recover safely.",
  },
  {
    icon: Fingerprint,
    title: "Verifiable recovery evidence",
    description:
      "Inspect integrity-checked Recovery Passports.",
  },
];

const pipeline = [
  "Detect",
  "Diagnose",
  "Simulate",
  "Guard",
  "Recover",
  "Verify",
];

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-lime-300/20 bg-lime-300/10">
        <ShieldCheck
          size={29}
          className="text-lime-300"
        />
      </div>

      <div>
        <div className="text-2xl font-bold tracking-tight text-white">
          AutoHeal
          <span className="text-lime-300">
            .ai
          </span>
        </div>

        <div className="text-[9px] font-semibold tracking-[0.22em] text-slate-400">
          RELIABILITY INTELLIGENCE
        </div>
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080e18] text-white">
      <div className="flex flex-col items-center gap-5">
        <Brand />

        <LoaderCircle
          size={30}
          className="animate-spin text-lime-300"
        />

        <p className="text-sm text-slate-400">
          Validating administrator session...
        </p>
      </div>
    </main>
  );
}

// ============================================================
// AUTHENTICATED DASHBOARD ENTRY
// ============================================================



// ============================================================
// MAIN ADMIN LOGIN PAGE
// ============================================================

export default function AdminPage() {
  const [identity, setIdentity] =
    useState<AdminIdentity | null>(null);

  const [initializing, setInitializing] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [revision, setRevision] =
    useState(0);

  const actionLock = useRef(false);

  const sessionGeneration = useRef(0);

  // Restore existing session and verify
  // administrator access through FastAPI.

  useEffect(() => {
    let active = true;

    const generation =
      ++sessionGeneration.current;

    let unsubscribe:
      (() => void) | undefined;

    async function initialize() {
      setInitializing(true);
      setError(null);
      setIdentity(null);

      try {
        const supabase =
          getAdminSupabase();

        const { data } =
          supabase.auth.onAuthStateChange(
            (event) => {
              if (
                event === "SIGNED_OUT" &&
                active
              ) {
                sessionGeneration.current++;

                setIdentity(null);
                setPassword("");
                setInitializing(false);
              }
            }
          );

        unsubscribe = () =>
          data.subscription.unsubscribe();

        const restored =
          await restoreAdminSession();

        if (
          active &&
          generation ===
            sessionGeneration.current
        ) {
          setIdentity(restored);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to restore session."
          );
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    }

    void initialize();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [revision]);

  // ==========================================================
  // LOGIN
  // ==========================================================

  async function handleLogin(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (actionLock.current) {
      return;
    }

    actionLock.current = true;

    const generation =
      sessionGeneration.current;

    setBusy(true);
    setError(null);

    try {
      const result =
        await signInAdmin(
          email.trim(),
          password
        );

      if (
        generation ===
        sessionGeneration.current
      ) {
        setIdentity(result);
        setPassword("");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Administrator login failed."
      );

      setPassword("");
    } finally {
      setBusy(false);
      actionLock.current = false;
    }
  }

  // ==========================================================
  // LOGOUT
  // ==========================================================

  async function handleLogout() {
    if (actionLock.current) {
      return;
    }

    actionLock.current = true;

    setBusy(true);
    setError(null);

    try {
      await signOutAdmin();

      setIdentity(null);
      setPassword("");
      setShowPassword(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign out."
      );
    } finally {
      setBusy(false);
      actionLock.current = false;
    }
  }

  if (initializing) {
    return <LoadingScreen />;
  }

  if (identity) {
    return (
      <CommandCenter
        identity={identity}
        busy={busy}
        error={error}
        onLogout={() =>
          void handleLogout()
        }
      />
    );
  }

  return (
    <main className="min-h-screen bg-[#080e18] text-white">
      <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">

        {/* LEFT: PRODUCT IDENTITY */}

        <section className="relative hidden overflow-hidden border-r border-white/10 bg-[#0c1523] p-12 lg:flex lg:flex-col xl:p-16">

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(#334155 1px, transparent 1px), linear-gradient(90deg, #334155 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-20 h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]"
          />

          <div className="relative z-10">
            <Brand />
          </div>

          <div className="relative z-10 my-auto py-12">

            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-lime-300/20 bg-lime-300/5 px-4 py-2 text-[10px] font-bold tracking-widest text-lime-300">
              <Cpu size={15} />
              AUTONOMOUS RELIABILITY ENGINE
            </div>

            <h1 className="max-w-xl text-5xl font-bold leading-[1.08] tracking-[-0.045em] xl:text-7xl">
              Failure is
              <br />
              inevitable.
              <br />

              <span className="text-lime-300">
                Recovery is
                <br />
                intelligent.
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-base leading-8 text-slate-400">
              One command center for detecting,
              understanding and safely recovering
              interrupted business workflows.
            </p>

            <div className="mt-10 space-y-6">
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className="flex items-start gap-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                    <feature.icon
                      size={21}
                      className="text-lime-300"
                    />
                  </div>

                  <div>
                    <h2 className="text-sm font-semibold">
                      {feature.title}
                    </h2>

                    <p className="mt-1 text-xs leading-6 text-slate-400">
                      {feature.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 rounded-2xl border border-white/10 bg-[#080e18]/70 p-5">

              <div className="mb-5 flex items-center justify-between">
                <span className="text-[10px] font-bold tracking-widest text-slate-400">
                  RECOVERY PIPELINE
                </span>

                <Workflow
                  size={17}
                  className="text-lime-300"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pipeline.map((stage, index) => (
                  <div
                    key={stage}
                    className="flex items-center gap-2"
                  >
                    <span className="rounded-lg border border-lime-300/10 bg-lime-300/5 px-3 py-2 text-[11px] font-medium text-lime-300">
                      {stage}
                    </span>

                    {index <
                      pipeline.length - 1 && (
                        <ArrowRight
                          size={13}
                          className="text-slate-600"
                        />
                      )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-500">
            <span>AutoHeal AI · Version 3.0</span>

            <span className="flex items-center gap-2">
              Reliability by design
              <ArrowUpRight size={14} />
            </span>
          </footer>
        </section>

        {/* RIGHT: AUTHENTICATION */}

        <section className="flex min-h-screen flex-col justify-center px-6 py-12 sm:px-12 xl:px-20">

          <div className="mx-auto w-full max-w-md">

            <div className="mb-12 lg:hidden">
              <Brand />
            </div>

            <div className="mb-8 flex items-center gap-2 text-xs font-semibold tracking-widest text-slate-400">
              <LockKeyhole
                size={15}
                className="text-lime-300"
              />

              RESTRICTED WORKSPACE
            </div>

            <h2 className="text-4xl font-bold tracking-tight">
              Command Center
            </h2>

            <p className="mt-3 text-sm leading-7 text-slate-400">
              Sign in with your authorized
              administrator account.
            </p>

            <form
              onSubmit={handleLogin}
              className="mt-9 space-y-6"
            >
              <div>
                <label
                  htmlFor="email"
                  className="mb-3 block text-sm font-medium text-slate-200"
                >
                  Administrator email
                </label>

                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101a29] px-4 transition focus-within:border-lime-300/60">
                  <Mail
                    size={19}
                    className="shrink-0 text-slate-500"
                  />

                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    placeholder="Enter administrator email"
                    required
                    disabled={busy}
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    className="h-14 w-full min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-slate-600 disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-3 block text-sm font-medium text-slate-200"
                >
                  Password
                </label>

                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101a29] px-4 transition focus-within:border-lime-300/60">
                  <LockKeyhole
                    size={19}
                    className="shrink-0 text-slate-500"
                  />

                  <input
                    id="password"
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    disabled={busy}
                    value={password}
                    onChange={(event) =>
                      setPassword(
                        event.target.value
                      )
                    }
                    className="h-14 w-full min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-slate-600 disabled:opacity-50"
                  />

                  <button
                    type="button"
                    disabled={busy}
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    onClick={() =>
                      setShowPassword(
                        (value) => !value
                      )
                    }
                    className="text-slate-400 transition hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm leading-6 text-red-300"
                >
                  <ShieldAlert
                    size={20}
                    className="mt-0.5 shrink-0"
                  />

                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-lime-300 text-sm font-bold text-[#101810] transition hover:bg-lime-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <LoaderCircle
                      size={20}
                      className="animate-spin"
                    />

                    Verifying access...
                  </>
                ) : (
                  <>
                    Access Command Center

                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            </form>

            {error && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setRevision(
                    (value) => value + 1
                  )
                }
                className="mt-4 flex items-center gap-2 text-xs text-slate-400 hover:text-white"
              >
                <RefreshCw size={14} />
                Recheck existing session
              </button>
            )}

            <div className="mt-9 rounded-xl border border-white/10 bg-white/[0.025] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                <ShieldCheck
                  size={18}
                  className="text-lime-300"
                />

                Protected administrator access
              </div>

              <p className="mt-3 text-xs leading-6 text-slate-500">
                Administrator permissions are
                verified by the backend.
                Customer accounts cannot access
                this workspace.
              </p>
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-400/10 bg-amber-400/5 p-4">
              <FlaskConical
                size={18}
                className="shrink-0 text-amber-300"
              />

              <p className="text-xs leading-5 text-amber-200/80">
                Sandbox environment.
                No real payments or financial
                transactions are processed.
              </p>
            </div>

            <footer className="mt-10 text-center text-[11px] text-slate-600">
              AutoHeal AI · Reliability Command Center
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}
