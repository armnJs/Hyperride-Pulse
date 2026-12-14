import argparse
import json
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parent
ROOT_DIR = PIPELINE_DIR.parent
DATA_DIR = PIPELINE_DIR / "data"
PUBLIC_DATA_DIR = ROOT_DIR / "public" / "data"

QA_REPORT_PATH = DATA_DIR / "last_qa_report.json"
PIPELINE_RUNS_PATH = DATA_DIR / "pipeline_runs.json"
TELEMETRY_SUMMARY_PATH = DATA_DIR / "telemetry_summary.json"

MAX_RUN_HISTORY = 25


def run_stage(name, script, extra_args=None):
    print(f"\n>>> Starting Stage: {name} ({script})")
    t0 = time.time()
    cmd = [sys.executable, script] + (extra_args or [])
    result = subprocess.run(cmd, cwd=PIPELINE_DIR, check=True)
    elapsed = round(time.time() - t0, 2)
    print(f"<<< Finished {name} in {elapsed}s (exit={result.returncode})")


def record_pipeline_run(mode: str):
    qa_stats = {}
    if QA_REPORT_PATH.exists():
        with open(QA_REPORT_PATH, "r", encoding="utf-8") as f:
            qa_stats = json.load(f)

    runs = []
    if PIPELINE_RUNS_PATH.exists():
        try:
            with open(PIPELINE_RUNS_PATH, "r", encoding="utf-8") as f:
                loaded = json.load(f)
                if isinstance(loaded, list):
                    runs = loaded
        except (json.JSONDecodeError, OSError):
            runs = []

    now = datetime.now()
    run_record = {
        "run_id": f"run_{now.strftime('%Y%m%d_%H%M%S')}_{len(runs) + 1:03d}",
        "timestamp": now.isoformat(timespec="seconds"),
        "mode": mode,
        "qa_stats": qa_stats,
    }
    runs.append(run_record)
    runs = runs[-MAX_RUN_HISTORY:]

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with open(PIPELINE_RUNS_PATH, "w", encoding="utf-8") as f:
        json.dump(runs, f, indent=2)

    print(f"Recorded run {run_record['run_id']} ({mode}) -> {PIPELINE_RUNS_PATH}")


def sync_public_data():
    PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)
    for src in (TELEMETRY_SUMMARY_PATH, PIPELINE_RUNS_PATH):
        if src.exists():
            dst = PUBLIC_DATA_DIR / src.name
            shutil.copy2(src, dst)
            print(f"Synced {src.name} -> {dst}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run HyperRide Pulse telemetry pipeline.")
    parser.add_argument(
        "--organic",
        action="store_true",
        help="Append an organic batch via organic_stream.py instead of overwriting raw data.",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=None,
        help="Optional batch size forwarded to organic_stream.py when --organic is set.",
    )
    parser.add_argument(
        "--load-db",
        action="store_true",
        help="Run Stage 4 to upsert outputs into Supabase.",
    )
    args = parser.parse_args()

    print("=== HyperRide Pulse: Automated Data Pipeline ===")
    if args.organic:
        extra = ["--batch-size", str(args.batch_size)] if args.batch_size is not None else []
        stages = [
            ("1. Organic Stream Ingestion", "organic_stream.py", extra),
            ("2. Cleaning & QA", "clean_data.py", []),
            ("3. Final Telemetry & Analysis", "analyze_telemetry.py", []),
        ]
        mode = "organic"
    else:
        stages = [
            ("1. Raw Data Ingestion", "generate_messy_data.py", []),
            ("2. Cleaning & QA", "clean_data.py", []),
            ("3. Final Telemetry & Analysis", "analyze_telemetry.py", []),
        ]
        mode = "full_reset"

    if args.load_db:
        stages.append(("4. Load to Supabase", "load_supabase.py", []))

    for name, script, extra in stages:
        run_stage(name, script, extra)

    record_pipeline_run(mode)
    sync_public_data()
    print("\n=== Pipeline Complete: All outputs ready in data/ and public/data/ ===")
