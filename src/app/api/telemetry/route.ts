import { NextResponse } from "next/server";
import { readTelemetryData } from "@/lib/telemetry-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await readTelemetryData();
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load telemetry";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
