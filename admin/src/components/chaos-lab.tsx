
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  FlaskConical,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  Zap,
  Server,
  Activity,
  CheckCircle2,
  Loader2,
  Clock3,
  Ban,
} from "lucide-react";

import { z } from "zod";

import {
  adminGet,
  adminPost,
  ADMIN_ENDPOINTS,
} from "@/lib/admin-api";

const scenarioSchema = z.object({
  scenario: z.string(),
  name: z.string(),
  description: z.string(),
  injectionPoint: z.string(),
  severity: z.string(),
  expectedRecovery: z.string(),
  implemented: z.boolean(),
  demoOnly: z.boolean(),
});

const statusSchema = z.object({
  enabled: z.boolean(),
  demoMode: z.boolean(),
  realPaymentsEnabled: z.boolean(),
  availableScenarios: z.array(scenarioSchema),
  activeInjectionCount: z.number().int().nonnegative(),
  totalTriggeredCount: z.number().int().nonnegative(),
});

type EngineStatus = z.infer<typeof statusSchema>;

const uuidSchema = z.string().uuid();

const injectionSchema = z.object({
  id: z.string().uuid(),
  scenario: z.string(),
  status: z.string(),
  expiresAt: z.string(),
});

type Injection = z.infer<typeof injectionSchema>;

function getError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "The operation could not be completed.";
}

function extractInjection(value: unknown): Injection | null {
  const direct = injectionSchema.safeParse(value);

  if (direct.success) {
    return direct.data;
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;

    const nested = injectionSchema.safeParse(
      record.injection
    );

    if (nested.success) {
      return nested.data;
    }
  }

  return null;
}

export default function ChaosLab() {
  const [status, setStatus] =
    useState<EngineStatus | null>(null);

  const [selected, setSelected] = useState(
    "payment_success_order_failure"
  );

  const [targetUserId, setTargetUserId] =
    useState("");

  const [expiresInSeconds, setExpiresInSeconds] =
    useState(300);

  const [confirmed, setConfirmed] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [injection, setInjection] =
    useState<Injection | null>(null);

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const response = await adminGet<unknown>(
        ADMIN_ENDPOINTS.CHAOS.STATUS
      );

      setStatus(statusSchema.parse(response));

      setLastUpdated(new Date().toISOString());

      setError("");
    } catch (error) {
      setStatus(null);
      setError(getError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const sandboxSafe =
    status?.enabled === true &&
    status.demoMode === true &&
    status.realPaymentsEnabled === false;

  const selectedScenario =
    status?.availableScenarios.find(
      (item) => item.scenario === selected
    );

  const canArm =
    sandboxSafe &&
    selectedScenario?.implemented === true &&
    selectedScenario.demoOnly === true &&
    uuidSchema.safeParse(targetUserId.trim()).success &&
    confirmed &&
    !busy &&
    status?.activeInjectionCount === 0;

  async function armScenario() {
    if (!canArm) return;

    setBusy(true);
    setError("");
    setNotice("");
    setConfirmed(false);

    try {
      const response = await adminPost<unknown>(
        ADMIN_ENDPOINTS.CHAOS.ARM,
        {
          scenario: selected,
          targetUserId: targetUserId.trim(),
          expiresInSeconds,
          confirmation: true,
          reason:
            "Controlled AutoHeal hackathon demonstration",
        }
      );

      const armed = extractInjection(response);

      setInjection(armed);

      setNotice(
        armed
          ? "Failure injection registered. Perform one simulated customer checkout."
          : "Arm request accepted. Refresh engine status before continuing."
      );

      await loadStatus();
    } catch (error) {
      setError(
        getError(error) +
        " Refresh engine status before attempting another injection."
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancelInjection() {
    if (!injection || busy) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await adminPost<unknown>(
        ADMIN_ENDPOINTS.CHAOS.CANCEL(injection.id),
        {}
      );

      setInjection(null);

      setNotice("Cancellation request accepted.");

      await loadStatus();
    } catch (error) {
      setError(getError(error));
    } finally {
      setBusy(false);
    }
  }

  async function expireInjections() {
    if (busy || !sandboxSafe) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await adminPost<unknown>(
        ADMIN_ENDPOINTS.CHAOS.EXPIRE,
        {}
      );

      setNotice("Expired injection cleanup requested.");

      await loadStatus();
    } catch (error) {
      setError(getError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-lime-400">
            <FlaskConical size={16} />
            Reliability engineering
          </div>

          <h1 className="text-3xl font-semibold text-white">
            Chaos Lab
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Introduce controlled failures and observe
            autonomous recovery in a protected sandbox.
          </p>
        </div>

        <button
          type="button"
          disabled={busy || loading}
          onClick={() => void loadStatus()}
          className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm text-white disabled:opacity-40"
        >
          <RefreshCw size={16} />
          Refresh engine
        </button>
      </div>

      {loading && (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-800 p-6 text-slate-400">
          <Loader2 className="animate-spin" size={20} />
          Connecting to Chaos Engine...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-lime-500/30 bg-lime-500/10 p-4 text-sm text-lime-300">
          {notice}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            label: "Engine status",
            value: status
              ? status.enabled
                ? "Enabled"
                : "Disabled"
              : "Unknown",
            icon: Server,
          },
          {
            label: "Active injections",
            value: status?.activeInjectionCount ?? "—",
            icon: Zap,
          },
          {
            label: "Triggered experiments",
            value: status?.totalTriggeredCount ?? "—",
            icon: Activity,
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5"
          >
            <metric.icon
              size={20}
              className="mb-4 text-lime-400"
            />

            <p className="text-sm text-slate-400">
              {metric.label}
            </p>

            <p className="mt-2 text-2xl font-semibold text-white">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
        <ShieldCheck
          size={26}
          className={
            sandboxSafe
              ? "text-lime-400"
              : "text-amber-400"
          }
        />

        <div>
          <h2 className="font-semibold text-white">
            Sandbox safety controls
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            {sandboxSafe
              ? "Demo mode enabled. Real payments disabled. Controlled failure injection available."
              : "Failure injection is locked until the backend confirms safe sandbox configuration."}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-white">
            Failure scenarios
          </h2>

          {status?.availableScenarios.map((scenario) => (
            <button
              type="button"
              key={scenario.scenario}
              disabled={
                !scenario.implemented ||
                !scenario.demoOnly ||
                busy
              }
              onClick={() => {
                setSelected(scenario.scenario);
                setConfirmed(false);
              }}
              className={`w-full rounded-2xl border p-5 text-left transition ${
                selected === scenario.scenario
                  ? "border-lime-400/60 bg-lime-400/5"
                  : "border-slate-800 bg-slate-900/50"
              } disabled:opacity-50`}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-medium text-white">
                  {scenario.name}
                </h3>

                <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
                  {scenario.implemented
                    ? "Available"
                    : "Planned"}
                </span>
              </div>

              <p className="mt-2 text-sm text-slate-400">
                {scenario.description}
              </p>

              <p className="mt-3 text-xs text-lime-400">
                {scenario.expectedRecovery}
              </p>
            </button>
          ))}
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-white">
            Configure experiment
          </h2>

          <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500">
                Selected scenario
              </p>

              <p className="mt-2 font-medium text-white">
                {selectedScenario?.name ??
                  "Waiting for engine"}
              </p>
            </div>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">
                Test customer UUID
              </span>

              <input
                value={targetUserId}
                disabled={busy}
                onChange={(event) => {
                  setTargetUserId(event.target.value);
                  setConfirmed(false);
                }}
                placeholder="Enter authorized test customer UUID"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-lime-400"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">
                Injection expiry
              </span>

              <select
                value={expiresInSeconds}
                disabled={busy}
                onChange={(event) => {
                  setExpiresInSeconds(
                    Number(event.target.value)
                  );
                  setConfirmed(false);
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white"
              >
                <option value={60}>1 minute</option>
                <option value={180}>3 minutes</option>
                <option value={300}>5 minutes</option>
                <option value={600}>10 minutes</option>
              </select>
            </label>

            <div className="flex gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-300">
              <AlertTriangle
                size={20}
                className="shrink-0"
              />

              This experiment intentionally introduces
              a failure into an eligible simulated
              customer checkout.
            </div>

            <label className="flex items-start gap-3 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={confirmed}
                disabled={busy}
                onChange={(event) =>
                  setConfirmed(event.target.checked)
                }
                className="mt-1 accent-lime-400"
              />

              I authorize this controlled sandbox
              experiment for the specified test customer.
            </label>

            <button
              type="button"
              disabled={!canArm}
              onClick={() => void armScenario()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-4 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-30"
            >
              {busy ? (
                <Loader2
                  size={18}
                  className="animate-spin"
                />
              ) : (
                <Zap size={18} />
              )}

              Arm failure injection
            </button>

            <p className="text-xs text-slate-500">
              Only one active experiment is permitted
              through this interface.
            </p>
          </div>

          {injection && (
            <div className="space-y-3 rounded-2xl border border-lime-400/20 bg-slate-900/50 p-5">
              <div className="flex items-center gap-2 text-lime-400">
                <CheckCircle2 size={18} />
                Last registered injection
              </div>

              <p className="break-all text-xs text-slate-400">
                {injection.id}
              </p>

              <p className="text-sm text-white">
                Initial status: {injection.status}
              </p>

              <p className="flex items-center gap-2 text-sm text-slate-400">
                <Clock3 size={16} />

                Expires:{" "}
                {new Date(
                  injection.expiresAt
                ).toLocaleString()}
              </p>

              <button
                type="button"
                disabled={busy}
                onClick={() => void cancelInjection()}
                className="flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm text-red-300 disabled:opacity-40"
              >
                <Ban size={16} />
                Cancel injection
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={busy || !sandboxSafe}
            onClick={() => void expireInjections()}
            className="rounded-xl border border-slate-700 px-4 py-3 text-sm text-slate-300 disabled:opacity-40"
          >
            Clean up expired injections
          </button>

          {lastUpdated && (
            <p className="text-xs text-slate-500">
              Last engine verification:{" "}
              {new Date(lastUpdated).toLocaleTimeString()}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
