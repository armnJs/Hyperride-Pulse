"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type {
  CityKey,
  PipelineRun,
  TelemetryApiResponse,
  TelemetrySummaryJson,
  TimeSliceKey,
} from "@/lib/dashboard-data";

interface DashboardContextValue {
  city: CityKey;
  setCity: (c: CityKey) => void;
  timeSlice: TimeSliceKey;
  setTimeSlice: (t: TimeSliceKey) => void;
  repositionedHexes: Set<string>;
  toggleReposition: (hexId: string) => void;
  liveSummary: TelemetrySummaryJson | null;
  pipelineRuns: PipelineRun[];
  refreshTelemetry: () => Promise<void>;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [city, setCity] = useState<CityKey>("bengaluru");
  const [timeSlice, setTimeSlice] = useState<TimeSliceKey>("peak_am");
  const [repositionedHexes, setRepositionedHexes] = useState<Set<string>>(new Set());
  const [liveSummary, setLiveSummary] = useState<TelemetrySummaryJson | null>(null);
  const [pipelineRuns, setPipelineRuns] = useState<PipelineRun[]>([]);

  const applyTelemetry = useCallback((data: TelemetryApiResponse | null) => {
    if (!data) return;
    if (data.summary !== undefined) {
      setLiveSummary(data.summary);
    }
    if (Array.isArray(data.runs)) {
      setPipelineRuns(data.runs);
    }
  }, []);

  const refreshTelemetry = useCallback(async () => {
    try {
      const res = await fetch("/api/telemetry", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as TelemetryApiResponse;
      applyTelemetry(json);
    } catch {
      // Ignore transient fetch errors
    }
  }, [applyTelemetry]);

  useEffect(() => {
    let active = true;
    fetch("/api/telemetry", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<TelemetryApiResponse>) : null))
      .then((json) => {
        if (active) applyTelemetry(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyTelemetry]);

  function toggleReposition(hexId: string) {
    setRepositionedHexes((prev) => {
      const next = new Set(prev);
      if (next.has(hexId)) next.delete(hexId);
      else next.add(hexId);
      return next;
    });
  }

  return (
    <DashboardContext.Provider
      value={{
        city,
        setCity: (c) => {
          setCity(c);
          setRepositionedHexes(new Set());
        },
        timeSlice,
        setTimeSlice,
        repositionedHexes,
        toggleReposition,
        liveSummary,
        pipelineRuns,
        refreshTelemetry,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used within DashboardProvider");
  return ctx;
}
