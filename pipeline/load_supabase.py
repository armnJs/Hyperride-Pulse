import csv
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent / "data"
CLEAN_CSV_PATH = DATA_DIR / "cleaned_ride_telemetry.csv"
SUMMARY_JSON_PATH = DATA_DIR / "telemetry_summary.json"


def _postgrest_request(base_url: str, service_key: str, table: str, payload: list[dict], on_conflict: str | None = None) -> None:
    url = f"{base_url.rstrip('/')}/rest/v1/{table}"
    if on_conflict:
        url = f"{url}?on_conflict={on_conflict}"

    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal" if on_conflict else "return=minimal",
    }

    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            if resp.status not in (200, 201, 204):
                raise RuntimeError(f"Unexpected HTTP {resp.status} from {table}")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Supabase REST error on {table} (HTTP {exc.code}): {body}") from exc


def load_to_supabase() -> None:
    supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

    missing = []
    if not supabase_url:
        missing.append("SUPABASE_URL")
    if not service_key:
        missing.append("SUPABASE_SERVICE_ROLE_KEY")

    if missing:
        print(
            f"[load_supabase] Missing required environment variable(s): {', '.join(missing)}.\n"
            "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running with --load-db.",
            file=sys.stderr,
        )
        sys.exit(1)

    if not SUMMARY_JSON_PATH.exists():
        print(f"[load_supabase] Missing summary file: {SUMMARY_JSON_PATH}", file=sys.stderr)
        sys.exit(1)
    if not CLEAN_CSV_PATH.exists():
        print(f"[load_supabase] Missing cleaned CSV file: {CLEAN_CSV_PATH}", file=sys.stderr)
        sys.exit(1)

    with SUMMARY_JSON_PATH.open("r", encoding="utf-8") as f:
        summary = json.load(f)

    now_iso = datetime.now(timezone.utc).isoformat()

    city_rows = [
        {
            "city": city,
            "total_rides": m["total_rides"],
            "completed_rides": m["completed_rides"],
            "rcr_pct": m["rcr_pct"],
            "avg_eta_p_delta_min": m["avg_eta_p_delta_min"],
            "avg_completed_fare_inr": m["avg_completed_fare_inr"],
            "updated_at": now_iso,
        }
        for city, m in summary.get("cities", {}).items()
    ]

    cluster_rows = [
        {
            "cluster_name": cluster,
            "city": m["city"],
            "total_rides": m["total_rides"],
            "cancel_rate_pct": m["cancel_rate_pct"],
            "avg_eta_p_delta_min": m["avg_eta_p_delta_min"],
            "updated_at": now_iso,
        }
        for cluster, m in summary.get("clusters", {}).items()
    ]

    clean_rows = []
    with CLEAN_CSV_PATH.open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            clean_rows.append({
                "ride_id": row["ride_id"],
                "request_timestamp": row["request_timestamp"],
                "city": row["city"],
                "h3_index": row["h3_index"],
                "cluster_name": row["cluster_name"],
                "captain_id": row["captain_id"],
                "ride_status": row["ride_status"],
                "predicted_eta_min": float(row["predicted_eta_min"]),
                "actual_pickup_min": float(row["actual_pickup_min"]),
                "eta_p_delta_min": float(row["eta_p_delta_min"]),
                "fare_inr": float(row["fare_inr"]),
                "unpaid_transit_min": float(row["unpaid_transit_min"]),
                "cancel_reason": row["cancel_reason"],
                "updated_at": now_iso,
            })

    if city_rows:
        _postgrest_request(supabase_url, service_key, "city_kpis", city_rows, on_conflict="city")
        print(f"  Upserted {len(city_rows)} rows into city_kpis")

    if cluster_rows:
        _postgrest_request(supabase_url, service_key, "cluster_kpis", cluster_rows, on_conflict="cluster_name")
        print(f"  Upserted {len(cluster_rows)} rows into cluster_kpis")

    batch_size = 500
    for i in range(0, len(clean_rows), batch_size):
        _postgrest_request(
            supabase_url,
            service_key,
            "ride_telemetry_clean",
            clean_rows[i : i + batch_size],
            on_conflict="ride_id",
        )
    print(f"  Upserted {len(clean_rows)} rows into ride_telemetry_clean")

    qa = summary.get("qa_stats", {})
    pipeline_run = [
        {
            "raw_rows": qa.get("raw_rows", len(clean_rows)),
            "duplicates_dropped": qa.get("duplicates_dropped", 0),
            "missing_ts_dropped": qa.get("missing_ts_dropped", 0),
            "invalid_eta_fixed": qa.get("invalid_eta_fixed", 0),
            "missing_fare_imputed": qa.get("missing_fare_imputed", 0),
            "clean_rows": len(clean_rows),
            "run_at": summary.get("generated_at", now_iso),
        }
    ]
    _postgrest_request(supabase_url, service_key, "pipeline_runs", pipeline_run)
    print("  Recorded run in pipeline_runs")
    print("=== Supabase Load Complete ===")


if __name__ == "__main__":
    load_to_supabase()
