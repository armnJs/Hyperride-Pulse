"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  FileJson,
  Filter,
  Loader2,
  Play,
  Plus,
  ShieldAlert,
  Square,
  Wrench,
} from "lucide-react";
import { useDashboard } from "@/components/layout/DashboardContext";

export default function PipelinePage() {
  const { pipelineRuns, refreshTelemetry } = useDashboard();
  const [isIngesting, setIsIngesting] = useState(false);
  const [autoStream, setAutoStream] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const sortedRuns = useMemo(() => {
    return [...(pipelineRuns ?? [])].sort((a, b) => {
      const ta = a.run_at ? Date.parse(a.run_at) : 0;
      const tb = b.run_at ? Date.parse(b.run_at) : 0;
      return tb - ta;
    });
  }, [pipelineRuns]);

  const latestRun = sortedRuns[0] ?? null;

  const rawRows = latestRun?.raw_rows ?? 518;
  const cleanRows = latestRun?.clean_rows ?? 480;
  const duplicatesDropped = latestRun?.duplicates_dropped ?? 18;
  const missingTsDropped = latestRun?.missing_ts_dropped ?? 20;
  const invalidEtaFixed = latestRun?.invalid_eta_fixed ?? 45;
  const missingFareImputed = latestRun?.missing_fare_imputed ?? 14;
  const retentionPct = rawRows > 0 ? ((cleanRows / rawRows) * 100).toFixed(1) : "0.0";

  const ingestBatch = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsIngesting(true);
    setError(null);

    try {
      const res = await fetch("/api/pipeline/tick", { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Pipeline tick failed (${res.status})`);
      }
      await refreshTelemetry();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ingest organic batch");
    } finally {
      inFlightRef.current = false;
      setIsIngesting(false);
    }
  }, [refreshTelemetry]);

  useEffect(() => {
    if (!autoStream) return;

    const timer = setInterval(() => {
      void ingestBatch();
    }, 5000);

    return () => clearInterval(timer);
  }, [autoStream, ingestBatch]);

  const pipelineStages = [
    {
      stage: "Stage 1: Ingestion",
      value: `${rawRows.toLocaleString()} Raw`,
      detail: "Raw ride telemetry events ingested from batch stream",
      icon: Database,
    },
    {
      stage: "Stage 2: Validation",
      value: `${cleanRows.toLocaleString()} Clean`,
      detail: `Deduplicated & schema-validated records retained (${retentionPct}%)`,
      icon: CheckCircle2,
    },
    {
      stage: "Stage 3: Export",
      value: "Telemetry JSON",
      detail: "Aggregated city & H3 cluster summary published",
      icon: FileJson,
    },
  ] as const;

  const qaCards = [
    {
      title: "Duplicates Dropped",
      count: duplicatesDropped,
      badge: "Dedup",
      badgeTone: "amber" as const,
      description: `${duplicatesDropped.toLocaleString()} duplicates dropped during ingestion`,
      icon: Filter,
    },
    {
      title: "Missing Timestamps Dropped",
      count: missingTsDropped,
      badge: "Schema",
      badgeTone: "amber" as const,
      description: `${missingTsDropped.toLocaleString()} missing timestamps dropped`,
      icon: ShieldAlert,
    },
    {
      title: "Invalid ETAs Fixed",
      count: invalidEtaFixed,
      badge: "Sanitized",
      badgeTone: "emerald" as const,
      description: `${invalidEtaFixed.toLocaleString()} invalid ETAs fixed`,
      icon: Wrench,
    },
    {
      title: "Missing Fares Imputed",
      count: missingFareImputed,
      badge: "Imputed",
      badgeTone: "emerald" as const,
      description: `${missingFareImputed.toLocaleString()} missing fares imputed`,
      icon: CheckCircle2,
    },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#e6edf7]">
            Pipeline &amp; Data Quality
          </h1>
          <p className="mt-1 text-sm text-[#8b9bb4]">
            End-to-end ingestion, deduplication, validation, and imputation summary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void ingestBatch()}
            disabled={isIngesting}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isIngesting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Ingest +1 Organic Batch
          </button>

          <button
            type="button"
            onClick={() => setAutoStream((prev) => !prev)}
            aria-pressed={autoStream}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              autoStream
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                : "border-[#253047] bg-[#192235] text-[#8b9bb4] hover:border-[#344363] hover:text-[#e6edf7]"
            }`}
          >
            {autoStream ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            Auto-Stream (5s)
          </button>

          <span className="inline-flex items-center rounded-full border border-[#253047] bg-[#192235] px-3 py-1 text-xs font-medium text-[#8b9bb4]">
            Analyst Lens: Data Engineering
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300"
        >
          {error}
        </div>
      )}

      {/* 3-Stage Pipeline Summary */}
      <section className="rounded-2xl border border-[#253047] bg-[#121826] p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-[#e6edf7]">
              3-Stage Pipeline Summary
            </h2>
            <span className="rounded-md border border-[#253047] bg-[#192235] px-2 py-0.5 font-mono text-xs text-[#8b9bb4]">
              {rawRows.toLocaleString()} &rarr; {cleanRows.toLocaleString()}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
            <Activity className="h-3 w-3" />
            {autoStream ? "Streaming Live (5s)" : "Batch Run Healthy"}
          </span>
        </div>

        <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
          {pipelineStages.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={item.stage} className="contents">
                <div className="flex-1 rounded-xl border border-[#253047] bg-[#192235]/60 p-4 text-center">
                  <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b0f17] text-amber-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#8b9bb4]">
                    {item.stage}
                  </p>
                  <p className="mt-1 text-xl font-bold text-[#e6edf7]">
                    {item.value}
                  </p>
                  <p className="mt-1 text-xs text-[#8b9bb4]">{item.detail}</p>
                </div>
                {idx < pipelineStages.length - 1 && (
                  <div className="flex items-center justify-center text-[#8b9bb4]">
                    <ArrowRight className="h-5 w-5 rotate-90 md:rotate-0" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4 QA Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {qaCards.map((card) => {
          const Icon = card.icon;
          const badgeClass =
            card.badgeTone === "amber"
              ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";

          return (
            <div
              key={card.title}
              className="rounded-2xl border border-[#253047] bg-[#121826] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[#8b9bb4]" />
                  <h3 className="text-sm font-semibold text-[#e6edf7]">
                    {card.title}
                  </h3>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${badgeClass}`}
                >
                  {card.badge}
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-[#e6edf7]">
                {card.count.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[#8b9bb4]">{card.description}</p>
            </div>
          );
        })}
      </section>

      {/* Recent Pipeline Runs */}
      <section className="rounded-2xl border border-[#253047] bg-[#121826] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#e6edf7]">
            Recent Pipeline Runs
          </h2>
          <span className="text-xs text-[#8b9bb4]">
            {sortedRuns.length} {sortedRuns.length === 1 ? "run" : "runs"} recorded
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#253047] text-xs uppercase tracking-wider text-[#8b9bb4]">
                <th className="py-2.5 pr-4 font-medium">Run ID</th>
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
                <th className="px-4 py-2.5 text-right font-medium">Raw Rows</th>
                <th className="px-4 py-2.5 text-right font-medium">Clean Rows</th>
                <th className="px-4 py-2.5 text-right font-medium">Duplicates</th>
                <th className="pl-4 py-2.5 text-right font-medium">ETAs Fixed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#253047]/60">
              {sortedRuns.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-[#8b9bb4]"
                  >
                    No live pipeline runs recorded yet. Click &ldquo;Ingest +1 Organic Batch&rdquo; to trigger a run.
                  </td>
                </tr>
              ) : (
                sortedRuns.map((run) => (
                  <tr
                    key={run.id}
                    className="transition-colors hover:bg-[#192235]/50"
                  >
                    <td
                      className="py-3 pr-4 font-mono text-xs text-amber-300"
                      title={run.id}
                    >
                      {run.id}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#8b9bb4]">
                      {run.run_at ? new Date(run.run_at).toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#e6edf7]">
                      {run.raw_rows.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-emerald-400">
                      {run.clean_rows.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-amber-400">
                      {run.duplicates_dropped.toLocaleString()}
                    </td>
                    <td className="pl-4 py-3 text-right font-mono text-xs text-[#e6edf7]">
                      {run.invalid_eta_fixed.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
