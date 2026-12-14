"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { IndianRupee, ShieldAlert, TrendingDown, Users, Wallet } from "lucide-react";
import { useDashboard } from "@/components/layout/DashboardContext";
import { getSliceMetrics } from "@/lib/dashboard-data";

interface WaterfallDatum {
  step: string;
  base: number;
  value: number;
  amount: number;
  kind: "gross" | "deduction" | "net";
  fill: string;
}

interface RetentionDatum {
  day: string;
  healthy: number;
  highRisk: number;
}

function buildWaterfallData(netTakeHome: number): WaterfallDatum[] {
  const grossFare = Math.round(netTakeHome / 0.62);
  const platformComm = Math.round(grossFare * 0.18);
  const fuelBurn = Math.round(grossFare * 0.12);
  const deadheadMileage = Math.max(0, grossFare - platformComm - fuelBurn - netTakeHome);

  const afterComm = grossFare - platformComm;
  const afterFuel = afterComm - fuelBurn;

  return [
    {
      step: "Gross Fare/hr",
      base: 0,
      value: grossFare,
      amount: grossFare,
      kind: "gross",
      fill: "#38bdf8",
    },
    {
      step: "Platform Comm.",
      base: afterComm,
      value: platformComm,
      amount: -platformComm,
      kind: "deduction",
      fill: "#f59e0b",
    },
    {
      step: "Fuel Burn",
      base: afterFuel,
      value: fuelBurn,
      amount: -fuelBurn,
      kind: "deduction",
      fill: "#fb7185",
    },
    {
      step: "Deadhead Mileage",
      base: netTakeHome,
      value: deadheadMileage,
      amount: -deadheadMileage,
      kind: "deduction",
      fill: "#ef4444",
    },
    {
      step: "Net Take-Home",
      base: 0,
      value: netTakeHome,
      amount: netTakeHome,
      kind: "net",
      fill: "#10b981",
    },
  ];
}

function buildRetentionData(churn30: number): RetentionDatum[] {
  // Anchor Day 30 high-risk retention around city/slice churn pressure
  const riskDropFactor = Math.max(0.85, Math.min(1.18, churn30 / 18.4));
  const clampPct = (v: number) => Math.max(12, Math.min(100, Math.round(v)));

  return [
    { day: "Day 1", healthy: 100, highRisk: 100 },
    { day: "Day 7", healthy: 93, highRisk: clampPct(82 / riskDropFactor) },
    { day: "Day 14", healthy: 87, highRisk: clampPct(68 / riskDropFactor) },
    { day: "Day 30", healthy: 79, highRisk: clampPct(49 / riskDropFactor) },
    { day: "Day 45", healthy: 74, highRisk: clampPct(38 / riskDropFactor) },
    { day: "Day 60", healthy: 70, highRisk: clampPct(31 / riskDropFactor) },
    { day: "Day 75", healthy: 67, highRisk: clampPct(26 / riskDropFactor) },
    { day: "Day 90", healthy: 64, highRisk: clampPct(22 / riskDropFactor) },
  ];
}

interface WaterfallTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: WaterfallDatum }>;
}

function WaterfallTooltip({ active, payload }: WaterfallTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;
  const sign = d.amount < 0 ? "-" : "";
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs shadow-xl">
      <div className="font-semibold text-slate-100">{d.step}</div>
      <div className="mt-1 font-mono text-slate-300">
        {sign}₹{Math.abs(d.amount)}/hr
      </div>
    </div>
  );
}

interface RetentionTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
}

function RetentionTooltip({ active, label, payload }: RetentionTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs shadow-xl space-y-1">
      <div className="font-semibold text-slate-100">{label}</div>
      {payload.map((entry) => (
        <div
          key={entry.name}
          className="flex items-center justify-between gap-4 text-slate-300"
        >
          <span className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-slate-100">
            {entry.value}%
          </span>
        </div>
      ))}
    </div>
  );
}

export default function CaptainEconomicsPage() {
  const { city, timeSlice, repositionedHexes, liveSummary } = useDashboard();
  const m = getSliceMetrics(city, timeSlice, repositionedHexes, liveSummary);

  const waterfallData = buildWaterfallData(m.earningsHr);
  const retentionData = buildRetentionData(m.churn30);

  const grossFare = waterfallData[0].amount;
  const totalDeductions =
    Math.abs(waterfallData[1].amount) +
    Math.abs(waterfallData[2].amount) +
    Math.abs(waterfallData[3].amount);
  const takeHomeMargin = Math.round((m.earningsHr / grossFare) * 100);
  const day90Spread =
    retentionData[retentionData.length - 1].healthy -
    retentionData[retentionData.length - 1].highRisk;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 space-y-6">
      {/* Header */}
      <div className="border-b border-slate-800/80 pb-5">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-emerald-400">
          <Wallet className="h-3.5 w-3.5" />
          <span>Captain Unit Economics &amp; Retention</span>
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-50">
          Captain Hourly Waterfall &amp; Cohort Survival
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {m.cityLabel} &middot; {m.timeLabel} &middot; Net take-home margin and
          90-day retention sensitivity to unpaid pickup transit
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Gross Fare / hr</span>
            <IndianRupee className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-50">
            ₹{grossFare}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Pre-commission &amp; operating burn
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Net Take-Home / hr</span>
            <Wallet className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-emerald-400">
            ₹{m.earningsHr}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {takeHomeMargin}% net margin (-₹{totalDeductions} deductions)
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>30-Day Cohort Churn</span>
            <TrendingDown className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-50">
            {m.churn30}%
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Driven by unpaid deadhead transit
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Day-90 Retention Spread</span>
            <Users className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-50">
            +{day90Spread} pts
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Healthy (&le;10m) vs High-Risk (&gt;15m)
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Captain Hourly Net Take-Home Waterfall */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Captain Hourly Net Take-Home Waterfall
              </h2>
              <p className="text-xs text-slate-400">
                Derived from {m.cityLabel} hourly earnings (₹{m.earningsHr}/hr
                net)
              </p>
            </div>
            <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-mono text-emerald-300">
              ₹{m.earningsHr}/hr
            </span>
          </div>

          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={waterfallData}
                margin={{ top: 16, right: 16, left: 0, bottom: 12 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#1e293b"
                  vertical={false}
                />
                <XAxis
                  dataKey="step"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${v}`}
                />
                <Tooltip
                  content={<WaterfallTooltip />}
                  cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
                />
                <Bar dataKey="base" stackId="wf" fill="transparent" />
                <Bar dataKey="value" stackId="wf" radius={[4, 4, 0, 0]}>
                  {waterfallData.map((entry) => (
                    <Cell key={entry.step} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 text-xs">
            <div className="rounded-lg bg-slate-950/60 px-3 py-2">
              <div className="text-slate-400">Platform Comm.</div>
              <div className="mt-0.5 font-mono font-semibold text-amber-400">
                -₹{Math.abs(waterfallData[1].amount)}/hr
              </div>
            </div>
            <div className="rounded-lg bg-slate-950/60 px-3 py-2">
              <div className="text-slate-400">Fuel Burn</div>
              <div className="mt-0.5 font-mono font-semibold text-rose-400">
                -₹{Math.abs(waterfallData[2].amount)}/hr
              </div>
            </div>
            <div className="rounded-lg bg-slate-950/60 px-3 py-2">
              <div className="text-slate-400">Deadhead Mileage</div>
              <div className="mt-0.5 font-mono font-semibold text-red-400">
                -₹{Math.abs(waterfallData[3].amount)}/hr
              </div>
            </div>
          </div>
        </div>

        {/* Captain Cohort Retention Curve */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Captain Cohort Retention Curve (Day 1 &ndash; Day 90)
              </h2>
              <p className="text-xs text-slate-400">
                Healthy (&le;10m Unpaid Transit) vs High-Risk (&gt;15m Unpaid
                Transit)
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs text-red-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Deadhead Risk
            </span>
          </div>

          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={retentionData}
                margin={{ top: 16, right: 16, left: 0, bottom: 12 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#1e293b"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip content={<RetentionTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                />
                <Line
                  type="monotone"
                  dataKey="healthy"
                  name="Healthy (<=10m Unpaid Transit)"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#10b981" }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="highRisk"
                  name="High-Risk (>15m Unpaid Transit)"
                  stroke="#ef4444"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: "#ef4444" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 rounded-lg border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-400">
            Captains averaging &gt;15m unpaid pickup transit churn{" "}
            <span className="font-semibold text-red-400">
              {Math.round(
                retentionData[retentionData.length - 1].healthy /
                  Math.max(1, retentionData[retentionData.length - 1].highRisk)
              )}
              x faster
            </span>{" "}
            by Day 90 compared to &le;10m cohorts.
          </div>
        </div>
      </div>
    </div>
  );
}
