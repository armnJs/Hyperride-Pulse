"use client";

import { useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal, TrendingDown, TrendingUp } from "lucide-react";

const BASELINE = {
  surge: 1.2,
  bonus: 120,
  radius: 2.0,
  rcr: 74.2,
  margin: 14.5,
  churn: 18.4,
} as const;

interface ImpactMetric {
  id: string;
  label: string;
  value: string;
  delta: number;
  unit: string;
  invert?: boolean;
  helper: string;
}

export default function PolicySandboxPage() {
  const [surge, setSurge] = useState<number>(BASELINE.surge);
  const [bonus, setBonus] = useState<number>(BASELINE.bonus);
  const [radius, setRadius] = useState<number>(BASELINE.radius);

  const isBaseline =
    surge === BASELINE.surge && bonus === BASELINE.bonus && radius === BASELINE.radius;

  const metrics: ImpactMetric[] = useMemo(() => {
    const rcrDelta =
      (surge - BASELINE.surge) * 8.5 +
      (bonus - BASELINE.bonus) * 0.025 -
      Math.max(0, radius - BASELINE.radius) * 2.8;
    const marginDelta =
      (surge - BASELINE.surge) * 11.0 - (bonus - BASELINE.bonus) * 0.032;
    const churnDelta =
      -(bonus - BASELINE.bonus) * 0.02 + Math.max(0, radius - BASELINE.radius) * 1.4;

    return [
      {
        id: "rcr",
        label: "Predicted RCR",
        value: `${(BASELINE.rcr + rcrDelta).toFixed(1)}%`,
        delta: rcrDelta,
        unit: "%",
        helper: "Ride completion rate elasticity",
      },
      {
        id: "margin",
        label: "Net Take-Rate Margin",
        value: `${(BASELINE.margin + marginDelta).toFixed(1)}%`,
        delta: marginDelta,
        unit: "%",
        helper: "Platform unit economics after incentives",
      },
      {
        id: "churn",
        label: "30-Day Churn",
        value: `${(BASELINE.churn + churnDelta).toFixed(1)}%`,
        delta: churnDelta,
        unit: "%",
        invert: true,
        helper: "Projected captain retention risk",
      },
    ];
  }, [surge, bonus, radius]);

  function handleReset() {
    setSurge(BASELINE.surge);
    setBonus(BASELINE.bonus);
    setRadius(BASELINE.radius);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#e6edf7]">
            Policy Sandbox
          </h1>
          <p className="mt-1 text-sm text-[#8b9bb4]">
            Interactive Switchback Simulator — test surge multipliers, milestone bonuses,
            and dispatch radii before nationwide rollout.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          disabled={isBaseline}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#253047] bg-[#192235] px-4 py-2 text-sm font-semibold text-[#e6edf7] transition hover:border-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4 text-amber-400" />
          Reset Baseline
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls Panel */}
        <section className="rounded-2xl border border-[#253047] bg-[#121826] p-6 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-semibold text-[#e6edf7]">
                Switchback Levers
              </h2>
            </div>
            <span className="rounded-full border border-[#253047] bg-[#192235] px-2.5 py-0.5 text-xs font-medium text-[#8b9bb4]">
              {isBaseline ? "Baseline" : "Simulated"}
            </span>
          </div>

          <div className="space-y-6">
            {/* Surge Multiplier */}
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <label htmlFor="surge-slider" className="font-medium text-[#e6edf7]">
                  Surge Multiplier
                </label>
                <span className="font-mono font-semibold text-amber-400">
                  {surge.toFixed(2)}x
                </span>
              </div>
              <input
                id="surge-slider"
                type="range"
                min={1.0}
                max={2.2}
                step={0.05}
                value={surge}
                onChange={(e) => setSurge(parseFloat(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#192235] accent-amber-500"
              />
              <div className="mt-1 flex justify-between text-xs text-[#8b9bb4]">
                <span>1.00x</span>
                <span>Baseline: {BASELINE.surge.toFixed(2)}x</span>
                <span>2.20x</span>
              </div>
            </div>

            {/* Captain Milestone Bonus */}
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <label htmlFor="bonus-slider" className="font-medium text-[#e6edf7]">
                  Captain Milestone Bonus
                </label>
                <span className="font-mono font-semibold text-amber-400">
                  ₹{bonus}
                </span>
              </div>
              <input
                id="bonus-slider"
                type="range"
                min={0}
                max={300}
                step={10}
                value={bonus}
                onChange={(e) => setBonus(parseInt(e.target.value, 10))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#192235] accent-amber-500"
              />
              <div className="mt-1 flex justify-between text-xs text-[#8b9bb4]">
                <span>₹0</span>
                <span>Baseline: ₹{BASELINE.bonus}</span>
                <span>₹300</span>
              </div>
            </div>

            {/* Max Dispatch Radius */}
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <label htmlFor="radius-slider" className="font-medium text-[#e6edf7]">
                  Max Dispatch Radius
                </label>
                <span className="font-mono font-semibold text-amber-400">
                  {radius.toFixed(1)} km
                </span>
              </div>
              <input
                id="radius-slider"
                type="range"
                min={0.8}
                max={4.0}
                step={0.2}
                value={radius}
                onChange={(e) => setRadius(parseFloat(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#192235] accent-amber-500"
              />
              <div className="mt-1 flex justify-between text-xs text-[#8b9bb4]">
                <span>0.8 km</span>
                <span>Baseline: {BASELINE.radius.toFixed(1)} km</span>
                <span>4.0 km</span>
              </div>
            </div>
          </div>
        </section>

        {/* Impact Metrics Panel */}
        <section className="space-y-4 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-3">
            {metrics.map((m) => {
              const isNeutral = Math.abs(m.delta) < 0.005;
              const isGood = m.invert ? m.delta <= 0 : m.delta >= 0;
              const sign = m.delta >= 0 ? "+" : "";
              const deltaColor = isNeutral
                ? "text-[#8b9bb4]"
                : isGood
                  ? "text-emerald-400"
                  : "text-red-400";

              return (
                <div
                  key={m.id}
                  className="rounded-2xl border border-[#253047] bg-[#121826] p-5"
                >
                  <p className="text-xs font-medium uppercase tracking-wider text-[#8b9bb4]">
                    {m.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-[#e6edf7]">
                    {m.value}
                  </p>
                  <div className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${deltaColor}`}>
                    {!isNeutral &&
                      (isGood ? (
                        <TrendingUp className="h-3.5 w-3.5" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5" />
                      ))}
                    <span>
                      {sign}
                      {m.delta.toFixed(2)}
                      {m.unit} vs baseline
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-[#8b9bb4]">{m.helper}</p>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[#253047] bg-[#121826] p-5">
            <h3 className="text-sm font-semibold text-[#e6edf7]">
              Switchback Experiment Protocol
            </h3>
            <p className="mt-1.5 text-sm text-[#8b9bb4]">
              Validate parameter shifts over a 14-day geofenced time-slice switchback
              (30-minute washout windows) before promoting to city-wide production.
              Expanding dispatch radius beyond {BASELINE.radius.toFixed(1)} km increases
              deadhead pickup distance and elevates 30-day captain churn.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
