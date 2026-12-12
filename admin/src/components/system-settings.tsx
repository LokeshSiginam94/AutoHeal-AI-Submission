
"use client";

import { useEffect, useState } from "react";

import {
  ShieldCheck,
  Database,
  Server,
  BrainCircuit,
  RefreshCw,
  Settings,
} from "lucide-react";

import { z } from "zod";

import {
  adminGet,
  ADMIN_ENDPOINTS,
} from "@/lib/admin-api";

const configurationSchema = z.object({
  enabled: z.boolean(),
  demoMode: z.boolean(),
  realPaymentsEnabled: z.boolean(),
});

type Configuration =
  z.infer<typeof configurationSchema>;

export default function SystemSettings() {
  const [configuration, setConfiguration] =
    useState<Configuration | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");

    try {
      const response = await adminGet<unknown>(
        ADMIN_ENDPOINTS.CHAOS.STATUS
      );

      setConfiguration(
        configurationSchema.parse(response)
      );
    } catch (error) {
      setConfiguration(null);

      setError(
        error instanceof Error
          ? error.message
          : "Configuration unavailable."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const modules = [
    {
      name: "Backend API",
      icon: Server,
      description: "FastAPI transaction and recovery services",
      status: configuration
        ? "Authenticated API reachable"
        : "Not verified",
    },
    {
      name: "Database architecture",
      icon: Database,
      description: "Supabase PostgreSQL",
      status: "Configured architecture",
    },
    {
      name: "Local AI architecture",
      icon: BrainCircuit,
      description: "Ollama · Qwen2.5:3b",
      status: "Runtime health not checked here",
    },
    {
      name: "Safety Guardian",
      icon: ShieldCheck,
      description: "Policy-based recovery authorization",
      status: "Configured architecture",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-widest text-lime-400">
            <Settings size={16} />
            System configuration
          </div>

          <h1 className="text-3xl font-semibold text-white">
            Settings
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Read-only architecture and sandbox controls.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void refresh()}
          className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm text-white disabled:opacity-40"
        >
          <RefreshCw size={16} />
          Refresh configuration
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
        <h2 className="mb-5 font-semibold text-white">
          Backend safety configuration
        </h2>

        {[
          [
            "Demo mode",
            configuration
              ? configuration.demoMode
                ? "Enabled"
                : "Disabled"
              : "Unknown",
          ],
          [
            "Real payments",
            configuration
              ? configuration.realPaymentsEnabled
                ? "Enabled"
                : "Disabled"
              : "Unknown",
          ],
          [
            "Chaos Engine",
            configuration
              ? configuration.enabled
                ? "Enabled"
                : "Disabled"
              : "Unknown",
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-4 border-b border-slate-800 py-4 text-sm"
          >
            <span className="text-slate-400">
              {label}
            </span>

            <span className="font-medium text-white">
              {value}
            </span>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {modules.map((module) => (
          <div
            key={module.name}
            className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6"
          >
            <module.icon
              size={24}
              className="mb-4 text-lime-400"
            />

            <h2 className="font-semibold text-white">
              {module.name}
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              {module.description}
            </p>

            <p className="mt-4 text-xs text-slate-300">
              {module.status}
            </p>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-500">
        Architecture information is not a live health
        check. Runtime configuration changes require
        authorized backend access.
      </p>
    </div>
  );
}
