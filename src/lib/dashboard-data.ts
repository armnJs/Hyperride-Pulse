export type CityKey = "bengaluru" | "hyderabad" | "delhi_ncr";
export type TimeSliceKey = "peak_am" | "midday" | "peak_pm" | "late_night";

export interface HexCluster {
  id: string;
  name: string;
  demand: number;
  supply: number;
  stress: number;
  etaDelta: number;
  cancelRate: number;
}

export interface CityConfig {
  label: string;
  baseRcr: number;
  baseEtaDelta: number;
  baseEarningsHr: number;
  baseChurn30: number;
  hexes: HexCluster[];
}

export const MARKETPLACE_DATA: Record<CityKey, CityConfig> = {
  bengaluru: {
    label: "Bengaluru",
    baseRcr: 74.2,
    baseEtaDelta: 2.4,
    baseEarningsHr: 195,
    baseChurn30: 18.4,
    hexes: [
      { id: "89618925a3fffff", name: "Koramangala", demand: 420, supply: 265, stress: 86, etaDelta: 3.1, cancelRate: 24.5 },
      { id: "89618925b7fffff", name: "Bellandur", demand: 380, supply: 210, stress: 91, etaDelta: 3.8, cancelRate: 28.2 },
      { id: "89618925c3fffff", name: "ITPL / Whitefield", demand: 350, supply: 240, stress: 78, etaDelta: 2.7, cancelRate: 21.0 },
      { id: "89618925d3fffff", name: "Indiranagar", demand: 310, supply: 295, stress: 42, etaDelta: 1.1, cancelRate: 12.4 },
      { id: "89618925e3fffff", name: "HSR Layout", demand: 290, supply: 250, stress: 58, etaDelta: 1.8, cancelRate: 16.1 },
      { id: "89618925f3fffff", name: "MG Road", demand: 260, supply: 270, stress: 31, etaDelta: 0.9, cancelRate: 10.2 },
    ],
  },
  hyderabad: {
    label: "Hyderabad",
    baseRcr: 78.5,
    baseEtaDelta: 1.9,
    baseEarningsHr: 182,
    baseChurn30: 16.1,
    hexes: [
      { id: "8960a241a3fffff", name: "HITEC City", demand: 390, supply: 270, stress: 81, etaDelta: 2.6, cancelRate: 22.1 },
      { id: "8960a241b7fffff", name: "Gachibowli", demand: 340, supply: 225, stress: 84, etaDelta: 2.9, cancelRate: 23.8 },
      { id: "8960a241c3fffff", name: "Madhapur", demand: 310, supply: 280, stress: 52, etaDelta: 1.4, cancelRate: 14.5 },
      { id: "8960a241d3fffff", name: "Banjara Hills", demand: 230, supply: 235, stress: 35, etaDelta: 0.8, cancelRate: 11.0 },
      { id: "8960a241e3fffff", name: "Kukatpally", demand: 280, supply: 215, stress: 71, etaDelta: 2.2, cancelRate: 19.4 },
      { id: "8960a241f3fffff", name: "Secunderabad", demand: 250, supply: 245, stress: 40, etaDelta: 1.1, cancelRate: 12.8 },
    ],
  },
  delhi_ncr: {
    label: "Delhi NCR",
    baseRcr: 71.8,
    baseEtaDelta: 2.8,
    baseEarningsHr: 205,
    baseChurn30: 20.2,
    hexes: [
      { id: "893da112a3fffff", name: "CyberHub", demand: 450, supply: 270, stress: 92, etaDelta: 3.9, cancelRate: 29.1 },
      { id: "893da112b7fffff", name: "Connaught Place", demand: 370, supply: 310, stress: 61, etaDelta: 1.9, cancelRate: 17.5 },
      { id: "893da112c3fffff", name: "Noida Sec 62", demand: 330, supply: 220, stress: 83, etaDelta: 3.0, cancelRate: 24.0 },
      { id: "893da112d3fffff", name: "Hauz Khas", demand: 260, supply: 255, stress: 39, etaDelta: 1.0, cancelRate: 11.8 },
      { id: "893da112e3fffff", name: "Saket", demand: 275, supply: 230, stress: 64, etaDelta: 2.1, cancelRate: 18.2 },
      { id: "893da112f3fffff", name: "Dwarka", demand: 240, supply: 245, stress: 34, etaDelta: 0.9, cancelRate: 10.6 },
    ],
  },
};

export const TIME_SLICE_MODIFIERS: Record<
  TimeSliceKey,
  { label: string; rcr: number; eta: number; earn: number; churn: number; demandMult: number }
> = {
  peak_am: { label: "Peak AM (8–11 AM)", rcr: -4.2, eta: 0.9, earn: 22, churn: 1.1, demandMult: 1.25 },
  midday: { label: "Midday (11 AM–4 PM)", rcr: 5.1, eta: -0.7, earn: -18, churn: -0.8, demandMult: 0.78 },
  peak_pm: { label: "Peak PM (5–9 PM)", rcr: -5.4, eta: 1.2, earn: 28, churn: 1.4, demandMult: 1.32 },
  late_night: { label: "Late Night (9 PM–1 AM)", rcr: -2.1, eta: 0.4, earn: 12, churn: 0.5, demandMult: 0.85 },
};

export interface TelemetrySummaryJson {
  generated_at?: string;
  cities?: Record<string, { rcr_pct?: number; avg_eta_p_delta_min?: number }>;
  clusters?: Record<string, { cancel_rate_pct?: number; avg_eta_p_delta_min?: number }>;
}

export interface PipelineRun {
  id: string;
  run_at: string;
  raw_rows: number;
  clean_rows: number;
  duplicates_dropped: number;
  missing_ts_dropped: number;
  invalid_eta_fixed: number;
  missing_fare_imputed: number;
}

export interface TelemetryApiResponse {
  summary: TelemetrySummaryJson | null;
  runs: PipelineRun[];
}

export function getSliceMetrics(
  cityKey: CityKey,
  timeSlice: TimeSliceKey,
  repositionedHexes: Set<string> = new Set(),
  liveSummary?: TelemetrySummaryJson | null
) {
  const base = MARKETPLACE_DATA[cityKey];
  const liveCity = liveSummary?.cities?.[cityKey];
  const baseRcr = typeof liveCity?.rcr_pct === "number" ? liveCity.rcr_pct : base.baseRcr;
  const baseEta =
    typeof liveCity?.avg_eta_p_delta_min === "number"
      ? liveCity.avg_eta_p_delta_min
      : base.baseEtaDelta;

  const mod = TIME_SLICE_MODIFIERS[timeSlice];
  const hexes = base.hexes.map((h) => {
    const boosted = repositionedHexes.has(h.id);
    const supply = boosted ? Math.round(h.supply * 1.28) : h.supply;
    const demand = Math.round(h.demand * mod.demandMult);
    const ratio = +(supply / demand).toFixed(2);
    const stress = boosted ? Math.max(25, h.stress - 28) : h.stress;
    return { ...h, supply, demand, ratio, stress, boosted };
  });

  return {
    cityLabel: base.label,
    timeLabel: mod.label,
    rcr: +(baseRcr + mod.rcr).toFixed(1),
    etaDelta: +(baseEta + mod.eta).toFixed(1),
    earningsHr: Math.round(base.baseEarningsHr + mod.earn),
    churn30: +(base.baseChurn30 + mod.churn).toFixed(1),
    demandMult: mod.demandMult,
    hexes,
  };
}
