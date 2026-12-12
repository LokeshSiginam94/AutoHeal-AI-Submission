"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ShieldCheck,
  BrainCircuit,
  Workflow,
  BarChart3,
  RefreshCw,
  LoaderCircle,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Fingerprint,
  Radio,
  X,
} from "lucide-react";
import { z } from "zod";
import {
  adminGet,
  formatAdminAmount,
  formatAdminDuration,
} from "@/lib/admin-api";

const POLL_MS = 2000;

const incidentSchema = z.object({
  id: z.string().uuid(),
  incident_type: z.string(),
  severity: z.string(),
  status: z.string(),
  recovery_stage: z.string().nullable(),
  root_cause: z.string().nullable(),
  proposed_action: z.string().nullable(),
  guardian_decision: z.string().nullable(),
  verification_status: z.string().nullable(),
  attempt_count: z.number(),
  manual_review_required: z.boolean(),
  detected_at: z.string(),
  resolved_at: z.string().nullable(),
});

const eventSchema = z.object({
  id: z.string().uuid(),
  recovery_id: z.string().uuid(),
  event_type: z.string(),
  recovery_stage: z.string(),
  event_source: z.string(),
  severity: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  created_at: z.string(),
});

const overviewSchema = z.object({
  environment: z.literal("sandbox"),
  isSimulated: z.literal(true),
  realMoneyMoved: z.literal(false),
  metrics: z.object({
    totalIncidents: z.number(),
    resolvedIncidents: z.number(),
    manualReviewIncidents: z.number(),
    verifiedPassports: z.number(),
    resolutionRatePercent: z.number().nullable(),
    sampleRecoveredAmountMinor: z.number(),
    sampleAverageRecoveryDurationMs: z.number().nullable(),
    sampleIntegrityViolations: z.number(),
  }),
  sample: z.object({
    incidentCount: z.number(),
    passportCount: z.number(),
    incidentsTruncated: z.boolean(),
    passportsTruncated: z.boolean(),
  }),
  statusDistribution: z.record(z.string(), z.number()),
  stageDistribution: z.record(z.string(), z.number()),
  incidentTypeDistribution: z.record(z.string(), z.number()),
  recentIncidents: z.array(incidentSchema),
  recentEvents: z.array(eventSchema),
  generatedAt: z.string(),
});

const detailSchema = z.object({
  incident: incidentSchema.extend({
    diagnosis: z.unknown(),
    recovery_plan: z.unknown(),
    simulation_result: z.unknown(),
    guardian_result: z.unknown(),
    verification_result: z.unknown(),
  }),
  events: z.array(eventSchema),
  evidence: z.array(
    z.object({
      id: z.string(),
      evidence_type: z.string(),
      evidence_source: z.string(),
      evidence_hash: z.string(),
    })
  ),
  passport: z.object({
    id: z.string(),
    passport_number: z.string(),
    content_hash: z.string(),
  }).nullable(),
  recoveryDurationMs: z.number().nullable(),
});

type Overview = z.infer<typeof overviewSchema>;
type Incident = z.infer<typeof incidentSchema>;
type RecoveryEvent = z.infer<typeof eventSchema>;
type Detail = z.infer<typeof detailSchema>;

type MonitoringSection =
  | "incidents"
  | "agents"
  | "recovery"
  | "guardian"
  | "analytics";

const sections = {
  incidents: {
    title: "Incident Intelligence",
    description: "Detect, investigate and monitor workflow failures.",
    icon: Activity,
  },
  agents: {
    title: "AI Agent Command Center",
    description: "Inspect recorded agent decisions and recovery activity.",
    icon: BrainCircuit,
  },
  recovery: {
    title: "Autonomous Recovery Engine",
    description: "Monitor recovery execution and independent verification.",
    icon: Workflow,
  },
  guardian: {
    title: "Safety Guardian",
    description: "Inspect authorization, safeguards and financial integrity.",
    icon: ShieldCheck,
  },
  analytics: {
    title: "Recovery Analytics",
    description: "Measure observed sandbox recovery performance.",
    icon: BarChart3,
  },
};

function humanize(value: string | null) {
  return value
    ? value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "Awaiting result";
}

function formatTime(value: string) {
  return new Date(value).toLocaleString("en-IN");
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#101a29] p-5 md:p-6">
      <h3 className="mb-5 font-semibold text-white">{title}</h3>
      {children}
    </section>
  );
}

function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#101a29] p-5">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-4 text-3xl font-bold text-lime-300">
        {value}
      </p>
      <p className="mt-3 text-xs leading-5 text-slate-500">
        {note}
      </p>
    </div>
  );
}

function Status({ value }: { value: string | null }) {
  const positive = [
    "resolved", "approved", "passed",
    "completed", "verified", "recovered",
  ].includes(value ?? "");

  const negative = [
    "failed", "rejected", "blocked",
    "manual_review", "denied",
  ].includes(value ?? "");

  return (
    <span className={`inline-flex rounded-full px-3 py-1.5 text-xs ${
      positive
        ? "bg-lime-300/10 text-lime-300"
        : negative
          ? "bg-red-400/10 text-red-300"
          : "bg-amber-300/10 text-amber-300"
    }`}>
      {humanize(value)}
    </span>
  );
}

function Distribution({
  title,
  values,
}: {
  title: string;
  values: Record<string, number>;
}) {
  const total = Object.values(values).reduce(
    (sum, value) => sum + value, 0
  );

  return (
    <Panel title={title}>
      <div className="space-y-5">
        {Object.entries(values).map(([key, value]) => (
          <div key={key}>
            <div className="mb-2 flex justify-between text-xs">
              <span>{humanize(key)}</span>
              <span className="text-lime-300">{value}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-lime-300 transition-all duration-500"
                style={{ width: `${total ? value / total * 100 : 0}%` }}
              />
            </div>
          </div>
        ))}
        {!total && (
          <p className="text-sm text-slate-500">
            No observations available.
          </p>
        )}
      </div>
    </Panel>
  );
}

function EventTimeline({
  events,
}: {
  events: RecoveryEvent[];
}) {
  const ordered = [...events].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
  );

  if (!ordered.length) {
    return (
      <p className="text-sm text-slate-500">
        Waiting for recorded recovery activity.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {ordered.map((event, index) => (
        <div key={event.id} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-300/20 bg-lime-300/10 text-lime-300">
              <Activity size={18} />
            </div>
            {index < ordered.length - 1 && (
              <div className="mt-2 min-h-8 w-px flex-1 bg-lime-300/20" />
            )}
          </div>
          <div className="min-w-0 flex-1 rounded-xl border border-white/5 bg-white/[0.02] p-4">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="text-sm font-semibold">{event.title}</p>
              <span className="text-xs text-slate-500">
                {formatTime(event.created_at)}
              </span>
            </div>
            <p className="mt-2 text-xs text-lime-300">
              {humanize(event.event_source)} · {humanize(event.recovery_stage)}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Incident: {event.recovery_id.slice(0, 8)}
              {" · "}
              {humanize(event.severity)}
            </p>
            {event.description && (
              <p className="mt-3 text-sm leading-6 text-slate-400">
                {event.description}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function IncidentTable({
  incidents,
  onSelect,
  selected,
}: {
  incidents: Incident[];
  onSelect: (id: string) => void;
  selected: string | null;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-xs">
        <thead>
          <tr className="border-b border-white/10 text-slate-500">
            {[
              "Incident", "Severity", "Status",
              "Stage", "Attempts", "Guardian", "Action",
            ].map((label) => (
              <th key={label} className="pb-4 pr-4 font-medium">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr
              key={incident.id}
              className={`border-b border-white/5 ${
                selected === incident.id ? "bg-lime-300/5" : ""
              }`}
            >
              <td className="py-4 pr-4">
                <p className="font-mono text-lime-300">
                  {incident.id.slice(0, 8)}
                </p>
                <p className="mt-2 text-slate-300">
                  {humanize(incident.incident_type)}
                </p>
              </td>
              <td className="pr-4">{humanize(incident.severity)}</td>
              <td className="pr-4"><Status value={incident.status} /></td>
              <td className="pr-4">{humanize(incident.recovery_stage)}</td>
              <td className="pr-4">{incident.attempt_count}</td>
              <td className="pr-4">
                <Status value={incident.guardian_decision} />
              </td>
              <td>
                <button
                  onClick={() => onSelect(incident.id)}
                  className="rounded-lg border border-lime-300/20 px-3 py-2 text-lime-300 hover:bg-lime-300/10"
                >
                  Inspect
                </button>
              </td>
            </tr>
          ))}
          {!incidents.length && (
            <tr>
              <td colSpan={7} className="py-8 text-center text-slate-500">
                No incidents recorded.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function IncidentDetail({
  id,
  onClose,
  autoRefresh,
  revision,
}: {
  id: string;
  onClose: () => void;
  autoRefresh: boolean;
  revision: number;
}) {
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let running = false;

    async function load() {
      if (running || controller.signal.aborted) return;
      running = true;

      try {
        const result = await adminGet<unknown>(
          `/admin/monitoring/incidents/${id}`,
          { signal: controller.signal }
        );

        const validated = detailSchema.parse(result);

        if (!controller.signal.aborted) {
          setData(validated);
          setError(null);
          setUpdated(new Date().toISOString());
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve incident."
          );
        }
      } finally {
        running = false;
      }
    }

    void load();

    const timer = autoRefresh
      ? window.setInterval(() => {
          if (!document.hidden) void load();
        }, POLL_MS)
      : null;

    return () => {
      controller.abort();
      if (timer !== null) window.clearInterval(timer);
    };
  }, [id, autoRefresh, revision]);

  const decisions: Array<[string, unknown]> = data
    ? [
        ["Diagnosis", data.incident.diagnosis],
        ["Recovery plan", data.incident.recovery_plan],
        ["Simulation", data.incident.simulation_result],
        ["Safety Guardian", data.incident.guardian_result],
        ["Independent verification", data.incident.verification_result],
      ]
    : [];

  return (
    <section className="space-y-5 rounded-2xl border border-lime-300/20 bg-[#0c1523] p-5 md:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-lime-300">
            <Radio size={16} />
            RECOVERY INTELLIGENCE
          </div>
          <h3 className="mt-3 break-all font-mono text-sm">{id}</h3>
          <p className="mt-2 text-xs text-slate-500">
            {updated ? `Last received: ${formatTime(updated)}` : "Connecting"}
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close incident details"
          className="rounded-lg border border-white/10 p-2"
        >
          <X size={19} />
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-400/10 p-4 text-sm text-red-300">
          {error}
          {data && " — Showing last received data."}
        </p>
      )}

      {!data && !error && (
        <LoaderCircle className="animate-spin text-lime-300" />
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              label="Recovery status"
              value={humanize(data.incident.status)}
              note="Persisted incident state"
            />
            <Metric
              label="Current stage"
              value={humanize(data.incident.recovery_stage)}
              note="Latest recorded backend stage"
            />
            <Metric
              label="Guardian"
              value={humanize(data.incident.guardian_decision)}
              note="Recorded authorization"
            />
            <Metric
              label="Recovery duration"
              value={
                data.recoveryDurationMs === null
                  ? "—"
                  : formatAdminDuration(data.recoveryDurationMs)
              }
              note="Detection to resolution"
            />
          </div>

          {data.incident.manual_review_required && (
            <div className="rounded-xl border border-amber-300/20 bg-amber-300/10 p-4 text-sm text-amber-300">
              Manual review required. Autonomous completion is not confirmed.
            </div>
          )}

          <Panel title="Root cause and recovery action">
            <p className="text-sm leading-7 text-slate-300">
              {data.incident.root_cause ?? "Diagnosis not yet recorded."}
            </p>
            <p className="mt-4 text-sm text-lime-300">
              {humanize(data.incident.proposed_action)}
            </p>
          </Panel>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Live recovery timeline">
              <EventTimeline events={data.events} />
            </Panel>

            <Panel title="Recorded agent decisions">
              {decisions.map(([label, value]) => (
                <details
                  key={label}
                  className="border-b border-white/10 py-4"
                >
                  <summary className="cursor-pointer text-sm">
                    <span>{label}</span>
                    <span className="ml-3 text-xs text-slate-500">
                      {value == null ? "Awaiting record" : "Recorded"}
                    </span>
                  </summary>
                  <pre className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-black/20 p-4 text-xs leading-6 text-slate-400">
                    {value == null
                      ? "No recorded result yet."
                      : JSON.stringify(value, null, 2)}
                  </pre>
                </details>
              ))}
            </Panel>
          </div>

          <Panel title={`Evidence ledger · ${data.evidence.length} records`}>
            <div className="grid gap-4 md:grid-cols-2">
              {data.evidence.map((evidence) => (
                <div key={evidence.id} className="rounded-xl border border-white/10 p-4">
                  <p className="text-sm text-lime-300">
                    {humanize(evidence.evidence_type)}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    {humanize(evidence.evidence_source)}
                  </p>
                  <p className="mt-3 break-all font-mono text-xs text-slate-500">
                    {evidence.evidence_hash}
                  </p>
                </div>
              ))}
              {!data.evidence.length && (
                <p className="text-sm text-slate-500">
                  No evidence recorded yet.
                </p>
              )}
            </div>
          </Panel>

          <Panel title="Independent verification">
            <Status value={data.incident.verification_status} />
          </Panel>

          {data.passport && (
            <section className="rounded-2xl border border-lime-300/30 bg-lime-300/5 p-6">
              <div className="flex items-center gap-3 text-lime-300">
                <Fingerprint size={30} />
                <h3 className="text-lg font-bold">Recovery Passport</h3>
              </div>
              <p className="mt-4 break-all font-mono text-sm">
                {data.passport.passport_number}
              </p>
              <p className="mt-4 text-xs text-slate-400">Content hash</p>
              <p className="mt-2 break-all font-mono text-xs text-slate-400">
                {data.passport.content_hash}
              </p>
            </section>
          )}
        </>
      )}
    </section>
  );
}

export default function LiveMonitoring({
  section,
}: {
  section: MonitoringSection;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [followLatest, setFollowLatest] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let running = false;

    async function load() {
      if (running || controller.signal.aborted) return;

      running = true;
      setLoading(true);

      try {
        const result = await adminGet<unknown>(
          "/admin/monitoring/overview",
          { signal: controller.signal }
        );

        const validated = overviewSchema.parse(result);

        if (!controller.signal.aborted) {
          setData(validated);
          setError(null);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Monitoring request failed."
          );
        }
      } finally {
        running = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();

    const timer = autoRefresh
      ? window.setInterval(() => {
          if (!document.hidden) void load();
        }, POLL_MS)
      : null;

    return () => {
      controller.abort();
      if (timer !== null) window.clearInterval(timer);
    };
  }, [revision, autoRefresh]);

  const config = sections[section];
  const Icon = config.icon;
  const metrics = data?.metrics;

  const incidents = [...(data?.recentIncidents ?? [])].sort(
    (a, b) => Date.parse(b.detected_at) - Date.parse(a.detected_at)
  );

  const latest = incidents[0];

  const activeSelection = followLatest &&
    (section === "agents" || section === "recovery")
      ? latest?.id ?? null
      : selected;

  function selectIncident(id: string) {
    setFollowLatest(false);
    setSelected(id);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-lime-300">
            <Icon size={18} />
            AUTOHEAL AI · LIVE OPERATIONS
          </div>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">
            {config.title}
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            {config.description}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setAutoRefresh((v) => !v)}
            className={`rounded-xl border px-4 py-3 text-xs ${
              autoRefresh
                ? "border-lime-300/20 bg-lime-300/10 text-lime-300"
                : "border-white/10 text-slate-400"
            }`}
          >
            Auto refresh: {autoRefresh ? "2 sec" : "Off"}
          </button>

          <button
            onClick={() => setRevision((v) => v + 1)}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#101a29] p-4 text-xs">
        <Radio
          size={16}
          className={error ? "text-red-300" : data ? "text-lime-300" : "text-slate-500"}
        />
        <span className={error ? "text-red-300" : "text-slate-300"}>
          {error
            ? "Connection degraded"
            : data
              ? autoRefresh ? "Polling connected" : "Auto refresh paused"
              : "Connecting"}
        </span>
        <span className="text-slate-500">· Sandbox only</span>
        <span className="text-slate-500">· No real money moved</span>
        {data && (
          <span className="ml-auto flex items-center gap-2 text-slate-500">
            <Clock3 size={14} />
            {formatTime(data.generatedAt)}
          </span>
        )}
      </div>

      {error && (
        <div role="alert" className="flex gap-3 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
          <AlertTriangle size={20} />
          <span>
            {error}
            {data && " — Showing last received data."}
          </span>
        </div>
      )}

      {loading && !data && (
        <div className="flex items-center gap-3 rounded-xl border border-white/10 p-5 text-sm text-slate-400">
          <LoaderCircle className="animate-spin text-lime-300" />
          Connecting to recovery intelligence...
        </div>
      )}

      {data && metrics && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              label="Total incidents"
              value={String(metrics.totalIncidents)}
              note="All recorded sandbox incidents"
            />
            <Metric
              label="Resolved incidents"
              value={String(metrics.resolvedIncidents)}
              note="Persisted resolved status"
            />
            <Metric
              label="Manual review"
              value={String(metrics.manualReviewIncidents)}
              note="Incidents requiring human review"
            />
            <Metric
              label="Resolution rate"
              value={
                metrics.resolutionRatePercent === null
                  ? "—"
                  : `${metrics.resolutionRatePercent}%`
              }
              note="Resolved divided by total incidents"
            />
          </div>

          {(section === "agents" || section === "recovery") && (
            <section className="rounded-2xl border border-lime-300/20 bg-gradient-to-br from-[#142638] to-[#10251f] p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold tracking-widest text-lime-300">
                    LATEST DETECTED INCIDENT
                  </p>
                  <h3 className="mt-3 text-xl font-bold">
                    {latest
                      ? humanize(latest.incident_type)
                      : "Waiting for incidents"}
                  </h3>
                </div>
                <button
                  onClick={() => setFollowLatest(true)}
                  className={`rounded-xl border px-4 py-3 text-xs ${
                    followLatest
                      ? "border-lime-300/20 bg-lime-300/10 text-lime-300"
                      : "border-white/10 text-slate-300"
                  }`}
                >
                  Follow latest: {followLatest ? "On" : "Off"}
                </button>
              </div>

              {latest && (
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Status value={latest.status} />
                  <Status value={latest.recovery_stage} />
                  <span className="font-mono text-xs text-slate-400">
                    {latest.id}
                  </span>
                </div>
              )}
            </section>
          )}

          {activeSelection && (
            <IncidentDetail
              key={activeSelection}
              id={activeSelection}
              autoRefresh={autoRefresh}
              revision={revision}
              onClose={() => {
                setFollowLatest(false);
                setSelected(null);
              }}
            />
          )}

          {(section === "incidents" ||
            section === "recovery" ||
            section === "agents") && (
            <Panel title="Recent incident records">
              <IncidentTable
                incidents={incidents}
                onSelect={selectIncident}
                selected={activeSelection}
              />
            </Panel>
          )}

          {section === "agents" && (
            <Panel title="Recorded agent activity">
              <p className="mb-5 text-xs text-slate-500">
                Backend-recorded events, not a worker heartbeat or model availability indicator.
              </p>
              <EventTimeline events={data.recentEvents} />
            </Panel>
          )}

          {section === "recovery" && (
            <div className="grid gap-5 xl:grid-cols-2">
              <Distribution
                title="Recovery stages"
                values={data.stageDistribution}
              />
              <Distribution
                title="Recovery outcomes"
                values={data.statusDistribution}
              />
            </div>
          )}

          {section === "guardian" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Metric
                  label="Verified Passports"
                  value={String(metrics.verifiedPassports)}
                  note="Persisted verified recovery records"
                />
                <Metric
                  label="Count invariant violations"
                  value={String(metrics.sampleIntegrityViolations)}
                  note={`Across ${data.sample.passportCount} sampled Passports`}
                />
              </div>

              <Panel title="Guardian decisions">
                <div className="space-y-4">
                  {incidents.map((incident) => (
                    <button
                      key={incident.id}
                      onClick={() => selectIncident(incident.id)}
                      className="flex w-full flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 p-4 text-left hover:bg-white/5"
                    >
                      <div className="flex items-center gap-3">
                        <ShieldCheck size={24} className="text-lime-300" />
                        <div>
                          <p className="text-sm">
                            {humanize(incident.incident_type)}
                          </p>
                          <p className="mt-1 font-mono text-xs text-slate-500">
                            {incident.id.slice(0, 8)}
                          </p>
                        </div>
                      </div>
                      <Status value={incident.guardian_decision} />
                    </button>
                  ))}
                  {!incidents.length && (
                    <p className="text-sm text-slate-500">
                      No Guardian decisions recorded.
                    </p>
                  )}
                </div>
              </Panel>
            </>
          )}

          {section === "analytics" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Metric
                  label="Recovered value"
                  value={formatAdminAmount(metrics.sampleRecoveredAmountMinor)}
                  note="Simulated value across sampled Passports"
                />
                <Metric
                  label="Average recovery duration"
                  value={
                    metrics.sampleAverageRecoveryDurationMs === null
                      ? "—"
                      : formatAdminDuration(metrics.sampleAverageRecoveryDurationMs)
                  }
                  note="Observed recovery duration"
                />
                <Metric
                  label="Passport records sampled"
                  value={String(data.sample.passportCount)}
                  note={`Out of ${metrics.verifiedPassports} verified records`}
                />
              </div>

              <div className="grid gap-5 xl:grid-cols-2">
                <Distribution
                  title="Incident types"
                  values={data.incidentTypeDistribution}
                />
                <Distribution
                  title="Recovery outcomes"
                  values={data.statusDistribution}
                />
              </div>

              <Panel title="Measurement scope">
                <div className="flex gap-3">
                  <CheckCircle2 size={20} className="shrink-0 text-lime-300" />
                  <p className="text-xs leading-6 text-slate-400">
                    Incident distributions use {data.sample.incidentCount} records.
                    Financial and duration metrics use {data.sample.passportCount}
                    {" "}verified Passports. These are observed sandbox results,
                    not controlled benchmark measurements.
                  </p>
                </div>
              </Panel>
            </>
          )}
        </>
      )}
    </div>
  );
}