"use client";

import React, { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  IndianRupee,
  ShieldAlert,
  TrendingDown,
  Users,
} from "lucide-react";
import { useDashboard } from "@/components/layout/DashboardContext";
import { getSliceMetrics, MARKETPLACE_DATA } from "@/lib/dashboard-data";

type GuardrailStatus = "ok" | "warn" | "bad";

interface KpiCardItem {
  label: string;
  value: string;
  delta: string;
  status: GuardrailStatus;
  icon: React.ComponentType<{ className?: string }>;
}

interface HourlyPoint {
  hour: string;
  requests: number;
  captains: number;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}

const STATUS_STYLES: Record<
  GuardrailStatus,
  { badge: string; border: string; iconBg: string }
> = {
  ok: {
    badge: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
    border: "border-[#253047] hover:border-emerald-500/40",
    iconBg: "bg-emerald-500/10 text-emerald-400",
  },
  warn: {
    badge: "text-amber-400 bg-amber-500/10 border-amber-500/25",
    border: "border-[#253047] hover:border-amber-500/40",
    iconBg: "bg-amber-500/10 text-amber-400",
  },
  bad: {
    badge: "text-rose-400 bg-rose-500/10 border-rose-500/25",
    border: "border-[#253047] hover:border-rose-500/40",
    iconBg: "bg-rose-500/10 text-rose-400",
  },
};

const HOURS = ["6AM", "8AM", "10AM", "12PM", "2PM", "4PM", "6PM", "8PM", "10PM"];
const BASE_REQUESTS = [180, 460, 410, 260, 240, 310, 510, 470, 290];
const BASE_CAPTAINS = [170, 310, 300, 250, 235, 270, 330, 320, 240];

function HourlyTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-[#253047] bg-[#0f1624] px-3 py-2 shadow-xl">
      <p className="mb-1.5 text-xs font-semibold text-slate-200">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.name}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {entry.value?.toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ExecutiveControlPage() {
  const { city, timeSlice, repositionedHexes, liveSummary } = useDashboard();

  const m = useMemo(
    () => getSliceMetrics(city, timeSlice, repositionedHexes, liveSummary),
    [city, timeSlice, repositionedHexes, liveSummary]
  );

  const kpis: KpiCardItem[] = [
    {
      label: "Ride Completion Rate (RCR)",
      value: `${m.rcr}%`,
      delta: m.rcr >= 75 ? "On Target (≥75%)" : "Below 75% Guardrail",
      status: m.rcr >= 75 ? "ok" : "bad",
      icon: Activity,
    },
    {
      label: "Median ETA P-Delta",
      value: `+${m.etaDelta} min`,
      delta: m.etaDelta <= 2.0 ? "Healthy (≤2.0m)" : "4W Routing Bias Detected",
      status: m.etaDelta <= 2.0 ? "ok" : "warn",
      icon: Clock,
    },
    {
      label: "Captain Net Earnings / Hr",
      value: `₹${m.earningsHr}`,
      delta: m.earningsHr >= 190 ? "Above ₹190 Benchmark" : "Below ₹190 Benchmark",
      status: m.earningsHr >= 190 ? "ok" : "warn",
      icon: IndianRupee,
    },
    {
      label: "30-Day Captain Churn",
      value: `${m.churn30}%`,
      delta: m.churn30 <= 17 ? "Controlled (≤17%)" : "Elevated (>17% Threshold)",
      status: m.churn30 <= 17 ? "ok" : "bad",
      icon: Users,
    },
  ];

  const hourlyData: HourlyPoint[] = useMemo(
    () =>
      HOURS.map((hour, idx) => ({
        hour,
        requests: Math.round(BASE_REQUESTS[idx] * m.demandMult),
        captains: Math.round(BASE_CAPTAINS[idx] * (0.85 + (m.rcr - 70) * 0.015)),
      })),
    [m.demandMult, m.rcr]
  );

  const deficitClusterName =
    m.hexes[1]?.name ?? MARKETPLACE_DATA[city].hexes[1]?.name ?? "Core Deficit Cluster";

  const alerts = [
    {
      critical: true,
      title: `${deficitClusterName}: Supply Deficit Spike`,
      desc: "Demand-to-Supply ratio > 1.7x. Recommend 1-click Reposition Incentive in H3 Spatial Hex-Grid.",
    },
    {
      critical: false,
      title: `ETA P-Delta Drift (+${m.etaDelta}m vs ≤2.0m target)`,
      desc: "OSRM/4-wheeler routing over-predicts speed on arterial roads; calibrate 2W trajectory model.",
    },
    {
      critical: false,
      title: "Captain Churn Leading Signal",
      desc: "14% of active captains logged 3+ consecutive trips with >15 min unpaid transit.",
    },
  ];

  const recommendations = [
    {
      critical: m.rcr < 75,
      title: `RCR (${m.rcr}% vs ≥75% Guardrail) — ${m.rcr < 75 ? "Action Needed" : "Upside Opportunity"}`,
      desc:
        m.rcr < 75
          ? "Dispatch ₹40/ride Reposition Incentives in top deficit H3 hexes and cap dispatch radius at 2.0 km to cut en-route cancellations."
          : "RCR is above guardrail. Test lowering surge by 0.05x in balanced hexes to capture higher rider conversion.",
    },
    {
      critical: m.etaDelta > 2.0,
      title: `ETA P-Delta (+${m.etaDelta}m vs ≤2.0m Guardrail) — ${m.etaDelta > 2.0 ? "Action Needed" : "Healthy"}`,
      desc:
        m.etaDelta > 2.0
          ? "Recalibrate 2-wheeler speed profiles on arterial roads to eliminate 4W routing bias and keep pickup ETAs under the 6.5m drop-off tipping point."
          : "ETA accuracy is within guardrail; maintain current 2W trajectory weights.",
    },
    {
      critical: m.earningsHr < 190 || m.churn30 > 17,
      title: `Captain Economics & Churn (₹${m.earningsHr}/hr, ${m.churn30}% Churn) — ${
        m.churn30 > 17 ? "Action Needed" : "Healthy"
      }`,
      desc: "Shift flat bonuses to cluster-specific earnings guarantees during peak windows and trigger retention outreach for captains with 3+ trips >15m unpaid transit.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            Executive Operations Control
          </h1>
          <p className="text-sm text-slate-400">
            North Star &amp; guardrail metrics for{" "}
            <span className="font-medium text-slate-200">{m.cityLabel}</span> •{" "}
            <span className="font-medium text-slate-200">{m.timeLabel}</span>
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#253047] bg-[#131b2b] px-3 py-1 text-xs font-medium text-sky-400">
          <TrendingDown className="h-3.5 w-3.5" />
          Analyst Lens: Marketplace Health
        </span>
      </div>

      {/* 4 Guardrail KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const style = STATUS_STYLES[kpi.status];
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`rounded-xl border bg-[#111827] p-4 transition-colors ${style.border}`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                <span className={`rounded-lg p-1.5 ${style.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-100 tabular-nums">
                {kpi.value}
              </div>
              <div className="mt-3">
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${style.badge}`}
                >
                  {kpi.delta}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Hourly Chart + Live Operational Alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[#253047] bg-[#111827] p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Hourly Ride Requests vs. Active Captains
              </h2>
              <p className="text-xs text-slate-400">
                Scaled by demand multiplier ({m.demandMult}x) and completion rate ({m.rcr}%)
              </p>
            </div>
            <span className="rounded-md border border-[#253047] bg-[#131b2b] px-2.5 py-1 text-xs font-medium text-slate-300">
              24h Telemetry
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={hourlyData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#253047" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="hour"
                  stroke="#8b9bb4"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: "#253047" }}
                />
                <YAxis
                  stroke="#8b9bb4"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<HourlyTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: "12px", paddingTop: "8px", color: "#cbd5e1" }}
                />
                <Line
                  type="monotone"
                  dataKey="requests"
                  name="Ride Requests"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#f59e0b", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="captains"
                  name="Active Captains"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#38bdf8", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">Live Operational Alerts</h2>
            <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-400">
              Auto-Detected
            </span>
          </div>

          <div className="space-y-3">
            {alerts.map((alert) => (
              <div
                key={alert.title}
                className={`rounded-lg border p-3.5 ${
                  alert.critical
                    ? "border-rose-500/35 bg-rose-500/5"
                    : "border-amber-500/25 bg-[#131b2b]"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {alert.critical ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  )}
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-100">{alert.title}</p>
                    <p className="text-xs leading-relaxed text-slate-400">{alert.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Guardrail Recommendations & Action Plan */}
      <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            Guardrail Recommendations &amp; Action Plan
          </h2>
          <span className="w-fit rounded-md border border-[#253047] bg-[#131b2b] px-2.5 py-1 text-xs font-medium text-slate-300">
            How to Hit Targets &amp; Capture Upside
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {recommendations.map((rec) => (
            <div
              key={rec.title}
              className={`rounded-lg border p-4 ${
                rec.critical
                  ? "border-rose-500/35 bg-rose-500/5"
                  : "border-emerald-500/25 bg-emerald-500/5"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {rec.critical ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                )}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-100">{rec.title}</p>
                  <p className="text-xs leading-relaxed text-slate-400">{rec.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
