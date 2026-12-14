import { readFile } from "node:fs/promises";
import path from "node:path";
import type {
  PipelineRun,
  TelemetryApiResponse,
  TelemetrySummaryJson,
} from "@/lib/dashboard-data";

interface RawPipelineRunEntry {
  id?: string;
  run_id?: string;
  run_at?: string;
  timestamp?: string;
  raw_rows?: number;
  clean_rows?: number;
  duplicates_dropped?: number;
  missing_ts_dropped?: number;
  invalid_eta_fixed?: number;
  missing_fare_imputed?: number;
  qa_stats?: {
    raw_rows?: number;
    clean_rows?: number;
    duplicates_dropped?: number;
    missing_ts_dropped?: number;
    invalid_eta_fixed?: number;
    missing_fare_imputed?: number;
  };
}

function normalizeRun(entry: RawPipelineRunEntry): PipelineRun {
  const qa = entry.qa_stats ?? {};
  return {
    id: entry.id ?? entry.run_id ?? "unknown_run",
    run_at: entry.run_at ?? entry.timestamp ?? new Date().toISOString(),
    raw_rows: entry.raw_rows ?? qa.raw_rows ?? 0,
    clean_rows: entry.clean_rows ?? qa.clean_rows ?? 0,
    duplicates_dropped: entry.duplicates_dropped ?? qa.duplicates_dropped ?? 0,
    missing_ts_dropped: entry.missing_ts_dropped ?? qa.missing_ts_dropped ?? 0,
    invalid_eta_fixed: entry.invalid_eta_fixed ?? qa.invalid_eta_fixed ?? 0,
    missing_fare_imputed: entry.missing_fare_imputed ?? qa.missing_fare_imputed ?? 0,
  };
}

async function readJsonWithFallback<T>(filename: string): Promise<T | null> {
  const candidates = [
    path.join(process.cwd(), "pipeline", "data", filename),
    path.join(process.cwd(), "public", "data", filename),
  ];

  for (const filePath of candidates) {
    try {
      const raw = await readFile(filePath, "utf8");
      return JSON.parse(raw) as T;
    } catch {
      // Try next fallback path
    }
  }

  return null;
}

export async function readTelemetryData(): Promise<TelemetryApiResponse> {
  const [summary, rawRuns] = await Promise.all([
    readJsonWithFallback<TelemetrySummaryJson>("telemetry_summary.json"),
    readJsonWithFallback<RawPipelineRunEntry[]>("pipeline_runs.json"),
  ]);

  return {
    summary,
    runs: Array.isArray(rawRuns) ? rawRuns.map(normalizeRun) : [],
  };
}
