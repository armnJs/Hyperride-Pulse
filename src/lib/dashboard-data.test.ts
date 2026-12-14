import { describe, expect, it } from "vitest";
import {
  getSliceMetrics,
  MARKETPLACE_DATA,
  TIME_SLICE_MODIFIERS,
  type TelemetrySummaryJson,
} from "./dashboard-data";

describe("getSliceMetrics", () => {
  it("applies time-slice modifiers to city KPIs and hex demand", () => {
    const peakAm = getSliceMetrics("bengaluru", "peak_am");
    const base = MARKETPLACE_DATA.bengaluru;
    const peakMod = TIME_SLICE_MODIFIERS.peak_am;

    expect(peakAm.cityLabel).toBe(base.label);
    expect(peakAm.timeLabel).toBe(peakMod.label);
    expect(peakAm.rcr).toBe(70.0);
    expect(peakAm.etaDelta).toBe(3.3);
    expect(peakAm.earningsHr).toBe(217);
    expect(peakAm.churn30).toBe(19.5);
    expect(peakAm.demandMult).toBe(1.25);

    const koramangalaAm = peakAm.hexes[0];
    expect(koramangalaAm.demand).toBe(Math.round(420 * 1.25));
    expect(koramangalaAm.boosted).toBe(false);

    const midday = getSliceMetrics("bengaluru", "midday");
    expect(midday.rcr).toBe(79.3);
    expect(midday.etaDelta).toBe(1.7);
    expect(midday.earningsHr).toBe(177);
    expect(midday.churn30).toBe(17.6);
    expect(midday.demandMult).toBe(0.78);
    expect(midday.hexes[0].demand).toBe(Math.round(420 * 0.78));
  });

  it("boosts supply and lowers stress for repositioned hexes with a 25 stress floor", () => {
    const koramangalaId = "89618925a3fffff"; // base supply 265, stress 86
    const mgRoadId = "89618925f3fffff"; // base supply 270, stress 31
    const repositioned = new Set([koramangalaId, mgRoadId]);

    const metrics = getSliceMetrics("bengaluru", "peak_am", repositioned);

    const koramangala = metrics.hexes.find((h) => h.id === koramangalaId);
    expect(koramangala).toBeDefined();
    expect(koramangala?.boosted).toBe(true);
    expect(koramangala?.supply).toBe(Math.round(265 * 1.28));
    expect(koramangala?.stress).toBe(86 - 28);
    expect(koramangala?.ratio).toBe(
      +(Math.round(265 * 1.28) / Math.round(420 * 1.25)).toFixed(2)
    );

    const mgRoad = metrics.hexes.find((h) => h.id === mgRoadId);
    expect(mgRoad).toBeDefined();
    expect(mgRoad?.boosted).toBe(true);
    expect(mgRoad?.supply).toBe(Math.round(270 * 1.28));
    expect(mgRoad?.stress).toBe(25);

    const bellandur = metrics.hexes.find((h) => h.id === "89618925b7fffff");
    expect(bellandur?.boosted).toBe(false);
    expect(bellandur?.supply).toBe(210);
    expect(bellandur?.stress).toBe(91);
  });

  it("overrides base RCR and ETA delta when liveSummary provides city telemetry", () => {
    const liveSummary: TelemetrySummaryJson = {
      cities: {
        hyderabad: {
          rcr_pct: 84.0,
          avg_eta_p_delta_min: 1.2,
        },
      },
    };

    const withLive = getSliceMetrics("hyderabad", "peak_pm", new Set(), liveSummary);
    expect(withLive.rcr).toBe(+(84.0 + TIME_SLICE_MODIFIERS.peak_pm.rcr).toFixed(1));
    expect(withLive.etaDelta).toBe(+(1.2 + TIME_SLICE_MODIFIERS.peak_pm.eta).toFixed(1));
    expect(withLive.earningsHr).toBe(
      Math.round(MARKETPLACE_DATA.hyderabad.baseEarningsHr + TIME_SLICE_MODIFIERS.peak_pm.earn)
    );

    const withoutCityMatch = getSliceMetrics("delhi_ncr", "peak_pm", new Set(), liveSummary);
    expect(withoutCityMatch.rcr).toBe(
      +(MARKETPLACE_DATA.delhi_ncr.baseRcr + TIME_SLICE_MODIFIERS.peak_pm.rcr).toFixed(1)
    );
    expect(withoutCityMatch.etaDelta).toBe(
      +(MARKETPLACE_DATA.delhi_ncr.baseEtaDelta + TIME_SLICE_MODIFIERS.peak_pm.eta).toFixed(1)
    );
  });
});
