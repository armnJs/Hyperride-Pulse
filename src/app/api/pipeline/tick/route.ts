import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { readTelemetryData } from "@/lib/telemetry-server";

export const dynamic = "force-dynamic";

const execFileAsync = promisify(execFile);

export async function POST() {
  try {
    await execFileAsync("python", ["pipeline/run_pipeline.py", "--organic"], {
      cwd: process.cwd(),
    });
    const data = await readTelemetryData();
    return NextResponse.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Pipeline execution failed";
    return NextResponse.json(
      { error: "Failed to run pipeline tick", details: message },
      { status: 500 }
    );
  }
}
