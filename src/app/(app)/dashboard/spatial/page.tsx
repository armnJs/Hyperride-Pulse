"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Hexagon,
  Navigation,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { useDashboard } from "@/components/layout/DashboardContext";
import { getSliceMetrics, type HexCluster } from "@/lib/dashboard-data";

type EnrichedHex = HexCluster & {
  ratio: number;
  boosted: boolean;
};

function getRatioTone(ratio: number) {
  if (ratio >= 0.9) {
    return {
      label: "Balanced",
      fill: "rgba(16, 185, 129, 0.16)",
      stroke: "#10b981",
      badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      textClass: "text-emerald-400",
      dotClass: "bg-emerald-400",
    };
  }
  if (ratio >= 0.7) {
    return {
      label: "Tightening",
      fill: "rgba(245, 158, 11, 0.16)",
      stroke: "#f59e0b",
      badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      textClass: "text-amber-400",
      dotClass: "bg-amber-400",
    };
  }
  return {
    label: "Deficit",
    fill: "rgba(239, 68, 68, 0.18)",
    stroke: "#ef4444",
    badgeClass: "bg-red-500/15 text-red-300 border-red-500/30",
    textClass: "text-red-400",
    dotClass: "bg-red-400",
  };
}

// Honeycomb positions for the 6 H3 clusters in a clean SVG coordinate space
const HEX_POSITIONS: Array<{ cx: number; cy: number }> = [
  { cx: 185, cy: 115 },
  { cx: 335, cy: 115 },
  { cx: 485, cy: 115 },
  { cx: 260, cy: 245 },
  { cx: 410, cy: 245 },
  { cx: 110, cy: 245 },
];

function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

export default function SpatialHexGridPage() {
  const { city, timeSlice, repositionedHexes, toggleReposition, liveSummary } =
    useDashboard();
  const m = getSliceMetrics(city, timeSlice, repositionedHexes, liveSummary);

  const [selectedHexId, setSelectedHexId] = useState<string | null>(null);
  const sel: EnrichedHex =
    m.hexes.find((h) => h.id === selectedHexId) ?? m.hexes[0];

  const selTone = getRatioTone(sel.ratio);
  const deficitCount = m.hexes.filter((h) => h.ratio < 0.7).length;
  const totalDemand = m.hexes.reduce((acc, h) => acc + h.demand, 0);
  const totalSupply = m.hexes.reduce((acc, h) => acc + h.supply, 0);
  const avgRatio = +(totalSupply / Math.max(1, totalDemand)).toFixed(2);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-slate-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-cyan-400">
            <Hexagon className="h-3.5 w-3.5" />
            <span>Spatial Liquidity Telemetry</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-50">
            H3 Hex-Grid Supply &amp; Demand Dispatch
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {m.cityLabel} &middot; {m.timeLabel} &middot; Resolution-8 cluster
            balancing and captain reposition incentives
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            <span className="text-slate-300">S/D &ge; 0.90</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="text-slate-300">0.70 &ndash; 0.89</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
            <span className="text-slate-300">S/D &lt; 0.70</span>
          </div>
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Citywide S/D Ratio</span>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-50">
            {avgRatio.toFixed(2)}x
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {totalSupply.toLocaleString()} captains / {totalDemand.toLocaleString()} rides
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Deficit Hexes (&lt;0.70)</span>
            <AlertTriangle className="h-4 w-4 text-red-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-50">
            {deficitCount} / {m.hexes.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Clusters requiring surge or reposition
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Reposition Boosts</span>
            <Zap className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-50">
            {repositionedHexes.size}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            ₹40/ride incentive (+28% supply lift)
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>City RCR / ETA P-Delta</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-50">
            {m.rcr}%{" "}
            <span className="text-sm font-normal text-slate-400">
              / {m.etaDelta >= 0 ? `+${m.etaDelta}` : m.etaDelta}m
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Ride completion &amp; pickup delay
          </div>
        </div>
      </div>

      {/* Main Split: Interactive H3 Hex-Grid + Selected Hex Telemetry */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive 6-Cluster H3 Hex-Grid */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                6-Cluster H3 Hex-Grid ({m.cityLabel})
              </h2>
              <p className="text-xs text-slate-400">
                Click any hexagon to inspect cluster telemetry and dispatch
                captain incentives
              </p>
            </div>
            <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-mono text-slate-300">
              res-8
            </span>
          </div>

          <div className="flex-1 flex items-center justify-center rounded-lg border border-slate-800/80 bg-slate-950/80 p-3">
            <svg
              viewBox="0 0 600 360"
              className="w-full max-w-[600px] h-auto select-none"
              role="img"
              aria-label={`Interactive H3 Hex-Grid for ${m.cityLabel}`}
            >
              {m.hexes.map((hex, idx) => {
                const pos = HEX_POSITIONS[idx] ?? { cx: 120 + idx * 90, cy: 180 };
                const tone = getRatioTone(hex.ratio);
                const isSelected = hex.id === sel.id;
                return (
                  <g
                    key={hex.id}
                    onClick={() => setSelectedHexId(hex.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedHexId(hex.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    aria-label={`${hex.name}, S/D Ratio ${hex.ratio}`}
                    className="cursor-pointer focus:outline-none group"
                  >
                    {isSelected && (
                      <polygon
                        points={hexPoints(pos.cx, pos.cy, 77)}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={2.5}
                        strokeDasharray="6 4"
                      />
                    )}
                    <polygon
                      points={hexPoints(pos.cx, pos.cy, 70)}
                      fill={tone.fill}
                      stroke={isSelected ? "#38bdf8" : tone.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.75}
                      className="transition-all duration-200 group-hover:opacity-90"
                    />
                    <text
                      x={pos.cx}
                      y={pos.cy - 18}
                      textAnchor="middle"
                      className="fill-slate-100 text-[12px] font-semibold"
                    >
                      {hex.name}
                    </text>
                    <text
                      x={pos.cx}
                      y={pos.cy + 6}
                      textAnchor="middle"
                      fill={tone.stroke}
                      className="text-[20px] font-bold tabular-nums"
                    >
                      {hex.ratio.toFixed(2)}
                    </text>
                    <text
                      x={pos.cx}
                      y={pos.cy + 24}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] tabular-nums"
                    >
                      S {hex.supply} / D {hex.demand}
                    </text>
                    {hex.boosted && (
                      <g transform={`translate(${pos.cx - 28}, ${pos.cy + 32})`}>
                        <rect
                          width={56}
                          height={16}
                          rx={8}
                          fill="rgba(56, 189, 248, 0.22)"
                          stroke="#38bdf8"
                          strokeWidth={1}
                        />
                        <text
                          x={28}
                          y={11}
                          textAnchor="middle"
                          className="fill-sky-300 text-[9px] font-semibold"
                        >
                          BOOSTED
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Quick Cluster Strip */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {m.hexes.map((hex) => {
              const tone = getRatioTone(hex.ratio);
              const isSelected = hex.id === sel.id;
              return (
                <button
                  key={hex.id}
                  type="button"
                  onClick={() => setSelectedHexId(hex.id)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${
                    isSelected
                      ? "border-sky-400/70 bg-sky-500/10"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <span className="truncate font-medium text-slate-200">
                    {hex.name}
                  </span>
                  <span className={`ml-2 font-mono font-semibold ${tone.textClass}`}>
                    {hex.ratio.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Hex Telemetry & Action Panel */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${selTone.dotClass}`} />
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Selected Cluster
                  </span>
                </div>
                <h2 className="mt-1 text-xl font-semibold text-slate-50">
                  {sel.name}
                </h2>
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${selTone.badgeClass}`}
              >
                {selTone.label}
              </span>
            </div>

            {/* H3 Index */}
            <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs text-slate-400">H3 Index</span>
              <span className="font-mono text-xs text-sky-300">{sel.id}</span>
            </div>

            {/* Telemetry Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Navigation className="h-3.5 w-3.5 text-slate-400" />
                  <span>Demand</span>
                </div>
                <div className="mt-1.5 text-xl font-semibold tabular-nums text-slate-100">
                  {sel.demand}
                </div>
                <div className="text-[11px] text-slate-500">requests / hr</div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  <span>Supply</span>
                </div>
                <div className="mt-1.5 text-xl font-semibold tabular-nums text-slate-100">
                  {sel.supply}
                </div>
                <div className="text-[11px] text-slate-500">
                  {sel.boosted ? "+28% reposition boost" : "active captains"}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Activity className="h-3.5 w-3.5 text-slate-400" />
                  <span>S/D Ratio</span>
                </div>
                <div className={`mt-1.5 text-xl font-semibold tabular-nums ${selTone.textClass}`}>
                  {sel.ratio.toFixed(2)}x
                </div>
                <div className="text-[11px] text-slate-500">target &ge; 0.90x</div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>ETA P-Delta</span>
                </div>
                <div className="mt-1.5 text-xl font-semibold tabular-nums text-slate-100">
                  +{sel.etaDelta.toFixed(1)}m
                </div>
                <div className="text-[11px] text-slate-500">pickup variance</div>
              </div>

              <div className="col-span-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Cancel Rate</div>
                  <div className="mt-1 text-xl font-semibold tabular-nums text-slate-100">
                    {sel.cancelRate.toFixed(1)}%
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-400">Stress Index</div>
                  <div className="mt-1 text-xl font-semibold tabular-nums text-slate-100">
                    {sel.stress}
                    <span className="text-xs font-normal text-slate-500"> / 100</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1-Click Reposition Incentive Action */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
            <button
              type="button"
              onClick={() => toggleReposition(sel.id)}
              className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition cursor-pointer ${
                sel.boosted
                  ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                  : "bg-sky-500 text-slate-950 hover:bg-sky-400"
              }`}
            >
              {sel.boosted ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Reposition Active (+28% Supply) &mdash; Click to Recall</span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  <span>Dispatch Reposition Incentive (₹40/ride)</span>
                </>
              )}
            </button>
            <p className="text-[11px] text-center text-slate-500">
              Simulates targeted captain migration into {sel.name} for{" "}
              {m.timeLabel}.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
