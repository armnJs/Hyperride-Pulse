"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Filter,
  Search,
  ShieldAlert,
} from "lucide-react";
import type { AuditLogRecord } from "@/lib/audit";

interface AuditLogClientProps {
  initialLogs: AuditLogRecord[];
  isConfigured: boolean;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getActionBadgeClass(action: string): string {
  const normalized = action.toLowerCase();
  if (normalized.includes("delete") || normalized.includes("suspend") || normalized.includes("revoke")) {
    return "border-rose-500/30 bg-rose-500/10 text-rose-300";
  }
  if (normalized.includes("create") || normalized.includes("grant") || normalized.includes("activate")) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  }
  if (normalized.includes("update") || normalized.includes("assign")) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  }
  return "border-cyan-500/30 bg-cyan-500/10 text-cyan-300";
}

export function AuditLogClient({ initialLogs, isConfigured }: AuditLogClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [targetFilter, setTargetFilter] = useState("all");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const uniqueActions = useMemo(() => {
    return Array.from(new Set(initialLogs.map((log) => log.action))).sort();
  }, [initialLogs]);

  const uniqueTargets = useMemo(() => {
    return Array.from(new Set(initialLogs.map((log) => log.target_type))).sort();
  }, [initialLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialLogs.filter((log) => {
      if (actionFilter !== "all" && log.action !== actionFilter) {
        return false;
      }
      if (targetFilter !== "all" && log.target_type !== targetFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack = [
        log.action,
        log.target_type,
        log.target_id ?? "",
        log.actor_id ?? "",
        log.actor_email ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [initialLogs, actionFilter, targetFilter, searchQuery]);

  function toggleRow(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleExportCsv() {
    if (filteredLogs.length === 0) {
      return;
    }

    const headers = [
      "id",
      "created_at",
      "actor_id",
      "actor_email",
      "action",
      "target_type",
      "target_id",
      "before",
      "after",
    ];

    const rows = filteredLogs.map((log) => [
      log.id,
      log.created_at,
      log.actor_id ?? "",
      log.actor_email ?? "",
      log.action,
      log.target_type,
      log.target_id ?? "",
      log.before ? JSON.stringify(log.before) : "",
      log.after ? JSON.stringify(log.after) : "",
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(","))
      .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `audit-logs-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 || actionFilter !== "all" || targetFilter !== "all";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">Audit Log</h1>
          <p className="mt-1 text-sm text-slate-400">
            Immutable security, RBAC, and administrative mutation trail.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredLogs.length === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          Export CSV ({filteredLogs.length})
        </button>
      </div>

      {!isConfigured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-medium">Supabase is not configured in this local environment.</p>
            <p className="mt-0.5 text-amber-200/80">
              Set <code className="rounded bg-black/30 px-1 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
              and{" "}
              <code className="rounded bg-black/30 px-1 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
              (plus <code className="rounded bg-black/30 px-1 py-0.5">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
              for writes) to stream live audit events.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#253047] bg-[#0f1623] p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Visible Events
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-100">{filteredLogs.length}</div>
          <div className="mt-1 text-xs text-slate-500">of {initialLogs.length} loaded</div>
        </div>

        <div className="rounded-xl border border-[#253047] bg-[#0f1623] p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Distinct Actions
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-100">{uniqueActions.length}</div>
          <div className="mt-1 text-xs text-slate-500">across all recorded events</div>
        </div>

        <div className="rounded-xl border border-[#253047] bg-[#0f1623] p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Target Types
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-100">{uniqueTargets.length}</div>
          <div className="mt-1 text-xs text-slate-500">monitored resource categories</div>
        </div>
      </div>

      <div className="rounded-xl border border-[#253047] bg-[#0f1623] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by actor, target ID, action, or resource..."
              className="w-full rounded-lg border border-[#253047] bg-[#0a0f18] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-500" />
              <select
                aria-label="Filter by action"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="rounded-lg border border-[#253047] bg-[#0a0f18] px-3 py-2 text-sm text-slate-200 focus:border-cyan-500/50 focus:outline-none"
              >
                <option value="all">All Actions</option>
                {uniqueActions.map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </div>

            <select
              aria-label="Filter by target type"
              value={targetFilter}
              onChange={(e) => setTargetFilter(e.target.value)}
              className="rounded-lg border border-[#253047] bg-[#0a0f18] px-3 py-2 text-sm text-slate-200 focus:border-cyan-500/50 focus:outline-none"
            >
              <option value="all">All Targets</option>
              {uniqueTargets.map((target) => (
                <option key={target} value={target}>
                  {target}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setActionFilter("all");
                  setTargetFilter("all");
                }}
                className="rounded-lg border border-[#253047] px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-[#162032]"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#253047] bg-[#0f1623]">
        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <FileText className="h-10 w-10 text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-300">No audit events found</p>
            <p className="mt-1 text-xs text-slate-500">
              {hasActiveFilters
                ? "Try clearing or adjusting your active filters."
                : "Administrative actions and RBAC mutations will appear here once recorded."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#253047] bg-[#0a0f18] text-xs font-medium uppercase tracking-wider text-slate-400">
                  <th className="w-10 px-4 py-3" />
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Target ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]">
                {filteredLogs.map((log) => {
                  const isExpanded = Boolean(expandedIds[log.id]);
                  const hasPayload = log.before !== null || log.after !== null;

                  return (
                    <React.Fragment key={log.id}>
                      <tr className="transition hover:bg-[#141e30]">
                        <td className="px-4 py-3">
                          {hasPayload && (
                            <button
                              type="button"
                              onClick={() => toggleRow(log.id)}
                              aria-label={isExpanded ? "Collapse diff" : "Expand diff"}
                              className="rounded p-1 text-slate-400 hover:bg-[#1e293b] hover:text-slate-200"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </button>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-300">
                          {formatTimestamp(log.created_at)}
                        </td>
                        <td className="px-4 py-3 text-slate-200">
                          {log.actor_email ?? log.actor_id ?? "system"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${getActionBadgeClass(
                              log.action
                            )}`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{log.target_type}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-400">
                          {log.target_id ?? "—"}
                        </td>
                      </tr>
                      {isExpanded && hasPayload && (
                        <tr className="bg-[#0a0f18]">
                          <td colSpan={6} className="px-6 py-4">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                              <div>
                                <div className="mb-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
                                  Before
                                </div>
                                <pre className="max-h-48 overflow-auto rounded-lg border border-[#253047] bg-[#0f1623] p-3 font-mono text-xs text-slate-300">
                                  {log.before ? JSON.stringify(log.before, null, 2) : "null"}
                                </pre>
                              </div>
                              <div>
                                <div className="mb-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
                                  After
                                </div>
                                <pre className="max-h-48 overflow-auto rounded-lg border border-[#253047] bg-[#0f1623] p-3 font-mono text-xs text-slate-300">
                                  {log.after ? JSON.stringify(log.after, null, 2) : "null"}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
