"use client";

import React, { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Filter } from "lucide-react";
import { useDashboard } from "@/components/layout/DashboardContext";
import { getSliceMetrics } from "@/lib/dashboard-data";

interface FunnelStage {
  stage: string;
  count: number;
  color: string;
}

interface CancelAttributionRow {
  reason: string;
  captain: number;
  rider: number;
}

interface ElasticityPoint {
  eta: string;
  cancelProb: number;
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
  suffix?: string;
}

const ETA_ELASTICITY_DATA: ElasticityPoint[] = [
  { eta: "2 min", cancelProb: 4 },
  { eta: "3 min", cancelProb: 6 },
  { eta: "4 min", cancelProb: 9 },
  { eta: "5 min", cancelProb: 13 },
  { eta: "6 min", cancelProb: 19 },
  { eta: "6.5 min", cancelProb: 27 },
  { eta: "7 min", cancelProb: 38 },
  { eta: "8 min", cancelProb: 52 },
  { eta: "10 min", cancelProb: 68 },
];

function DarkTooltip({ active, payload, label, suffix = "" }: CustomTooltipProps) {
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
                style={{ backgroundColor: entry.color ?? "#38bdf8" }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {entry.value?.toLocaleString()}
              {suffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function FunnelCancellationsPage() {
  const { city, timeSlice, repositionedHexes, liveSummary } = useDashboard();

  const m = useMemo(
    () => getSliceMetrics(city, timeSlice, repositionedHexes, liveSummary),
    [city, timeSlice, repositionedHexes, liveSummary]
  );

  const funnelData: FunnelStage[] = useMemo(() => {
    const searches = Math.round(10000 * m.demandMult);
    const fareViewed = Math.round(searches * 0.84);
    const reqSent = Math.round(fareViewed * 0.82);
    const matched = Math.round(reqSent * (0.76 + (m.rcr - 70) * 0.006));
    const pickup = Math.round(matched * (0.86 + (m.rcr - 70) * 0.003));
    const completed = Math.round(reqSent * (m.rcr / 100));

    return [
      { stage: "Search", count: searches, color: "#38bdf8" },
      { stage: "Fare Viewed", count: fareViewed, color: "#38bdf8" },
      { stage: "Request Sent", count: reqSent, color: "#f59e0b" },
      { stage: "Captain Matched", count: matched, color: "#f59e0b" },
      { stage: "Pickup Complete", count: pickup, color: "#10b981" },
      { stage: "Ride Completed", count: completed, color: "#10b981" },
    ];
  }, [m.demandMult, m.rcr]);

  const cancelBreakdownData: CancelAttributionRow[] = useMemo(() => {
    const etaFactor = Math.max(0.6, m.etaDelta / 2.4);
    return [
      { reason: "Unfavorable Dest.", captain: 34, rider: 0 },
      { reason: "Low Fare / No Surge", captain: 24, rider: 8 },
      {
        reason: "High ETA (>6.5m)",
        captain: Math.round(12 * etaFactor),
        rider: Math.round(29 * etaFactor),
      },
      { reason: "Dry Zone Return", captain: 18, rider: 0 },
      { reason: "Rider Changed Mind", captain: 0, rider: 15 },
    ];
  }, [m.etaDelta]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            Conversion &amp; Cancellation Funnel Diagnostics
          </h1>
          <p className="text-sm text-slate-400">
            Event pipeline drop-off, dual-sided cancellation attribution, and ETA sensitivity for{" "}
            <span className="font-medium text-slate-200">{m.cityLabel}</span> •{" "}
            <span className="font-medium text-slate-200">{m.timeLabel}</span>
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#253047] bg-[#131b2b] px-3 py-1 text-xs font-medium text-sky-400">
          <Filter className="h-3.5 w-3.5" />
          Analyst Lens: Root-Cause Drop-off
        </span>
      </div>

      {/* Funnel + Cancellation Attribution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Ride Request Funnel</h2>
              <p className="text-xs text-slate-400">
                Scaled by {m.demandMult}x demand &amp; {m.rcr}% RCR
              </p>
            </div>
            <span className="rounded-md border border-[#253047] bg-[#131b2b] px-2.5 py-1 text-xs font-medium text-slate-300">
              Search → Completed
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={funnelData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 16, bottom: 0 }}
              >
                <CartesianGrid stroke="#253047" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="#8b9bb4"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: "#253047" }}
                />
                <YAxis
                  type="category"
                  dataKey="stage"
                  stroke="#8b9bb4"
                  fontSize={12}
                  width={118}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<DarkTooltip />} cursor={{ fill: "rgba(56, 189, 248, 0.06)" }} />
                <Bar dataKey="count" name="Sessions / Rides" radius={[0, 6, 6, 0]}>
                  {funnelData.map((entry) => (
                    <Cell key={entry.stage} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Cancellation Attribution (Captain vs. Rider)
              </h2>
              <p className="text-xs text-slate-400">
                High-ETA cancels scaled by +{m.etaDelta}m P-Delta
              </p>
            </div>
            <span className="rounded-md border border-[#253047] bg-[#131b2b] px-2.5 py-1 text-xs font-medium text-slate-300">
              Pre-Assignment vs. En-Route
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={cancelBreakdownData}
                margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid stroke="#253047" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="reason"
                  stroke="#8b9bb4"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: "#253047" }}
                />
                <YAxis
                  stroke="#8b9bb4"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  unit="%"
                />
                <Tooltip
                  content={<DarkTooltip suffix="%" />}
                  cursor={{ fill: "rgba(255, 255, 255, 0.04)" }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "12px", paddingTop: "8px", color: "#cbd5e1" }}
                />
                <Bar
                  dataKey="captain"
                  name="Captain Initiated (%)"
                  stackId="cancel"
                  fill="#ef4444"
                  radius={[0, 0, 4, 4]}
                />
                <Bar
                  dataKey="rider"
                  name="Rider Initiated (%)"
                  stackId="cancel"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ETA-Sensitivity Elasticity Curve */}
      <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              ETA-Sensitivity Elasticity Curve (Drop-off Tipping Point)
            </h2>
            <p className="text-xs text-slate-400">
              Rider cancellation probability accelerates sharply past 6.5 min pickup ETA
            </p>
          </div>
          <span className="w-fit rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-400">
            Tipping Point: ~6.5 min
          </span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={ETA_ELASTICITY_DATA}
              margin={{ top: 12, right: 20, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id="etaCancelFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#253047" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="eta"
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
                unit="%"
              />
              <Tooltip content={<DarkTooltip suffix="%" />} />
              <ReferenceLine
                x="6.5 min"
                stroke="#f59e0b"
                strokeDasharray="4 4"
                strokeWidth={2}
                label={{
                  value: "~6.5m Tipping Point",
                  position: "top",
                  fill: "#f59e0b",
                  fontSize: 11,
                }}
              />
              <Area
                type="monotone"
                dataKey="cancelProb"
                name="Rider Cancellation Probability"
                stroke="#ef4444"
                strokeWidth={2.5}
                fill="url(#etaCancelFill)"
                dot={{ r: 3, fill: "#ef4444", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
