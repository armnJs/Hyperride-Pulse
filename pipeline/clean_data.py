import csv
import json
import re
from datetime import datetime
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent / "data"
RAW_PATH = DATA_DIR / "raw_ride_telemetry.csv"
CLEAN_PATH = DATA_DIR / "cleaned_ride_telemetry.csv"
QA_REPORT_PATH = DATA_DIR / "last_qa_report.json"

CITY_MAP = {
    "bengaluru": "bengaluru",
    "blr": "bengaluru",
    "hyderabad": "hyderabad",
    "hyd": "hyderabad",
    "delhi ncr": "delhi_ncr",
    "delhi_ncr": "delhi_ncr",
    "del": "delhi_ncr",
}

def parse_timestamp(ts_str):
    ts_str = (ts_str or "").strip()
    if not ts_str:
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%d/%m/%Y %H:%M"):
        try:
            return datetime.strptime(ts_str, fmt)
        except ValueError:
            continue
    return None

def clean_fare(val):
    s = (val or "").strip()
    if not s or s.upper() == "NULL":
        return None
    m = re.search(r"\d+(?:\.\d+)?", s)
    return round(float(m.group(0)), 2) if m else None

def clean_pipeline():
    seen_ids = set()
    stats = {
        "raw_rows": 0,
        "duplicates_dropped": 0,
        "missing_ts_dropped": 0,
        "invalid_eta_fixed": 0,
        "missing_fare_imputed": 0,
        "clean_rows": 0,
    }

    cleaned = []
    with open(RAW_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            stats["raw_rows"] += 1
            ride_id = row["ride_id"].strip()

            # 1. Deduplicate by ride_id
            if ride_id in seen_ids:
                stats["duplicates_dropped"] += 1
                continue
            seen_ids.add(ride_id)

            # 2. Parse & standardize timestamp
            dt = parse_timestamp(row["request_timestamp"])
            if dt is None:
                stats["missing_ts_dropped"] += 1
                continue

            # 3. Standardize city & status
            city = CITY_MAP.get(row["city"].strip().lower(), "unknown")
            status = (row["ride_status"] or "").strip().lower() or "unfulfilled"

            # 4. Clean ETA & compute P-Delta
            pred_eta = float(row["predicted_eta_min"])
            raw_actual = (row["actual_pickup_min"] or "").strip()
            if not raw_actual or float(raw_actual) < 0:
                actual_eta = pred_eta  # fallback/impute negative or missing ETA
                stats["invalid_eta_fixed"] += 1
            else:
                actual_eta = float(raw_actual)
            eta_p_delta = round(actual_eta - pred_eta, 2)

            # 5. Clean fare
            fare = clean_fare(row["fare_inr"])
            if fare is None:
                fare = 95.0  # median city fallback
                stats["missing_fare_imputed"] += 1

            cleaned.append({
                "ride_id": ride_id,
                "request_timestamp": dt.strftime("%Y-%m-%d %H:%M:%S"),
                "city": city,
                "h3_index": row["h3_index"].strip(),
                "cluster_name": row["cluster_name"].strip(),
                "captain_id": row["captain_id"].strip() or "UNASSIGNED",
                "ride_status": status,
                "predicted_eta_min": pred_eta,
                "actual_pickup_min": actual_eta,
                "eta_p_delta_min": eta_p_delta,
                "fare_inr": fare,
                "unpaid_transit_min": row["unpaid_transit_min"].strip() or "0",
                "cancel_reason": (row["cancel_reason"] or "").strip() or "none",
            })

    stats["clean_rows"] = len(cleaned)

    with open(CLEAN_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(cleaned[0].keys()))
        writer.writeheader()
        writer.writerows(cleaned)

    with open(QA_REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(stats, f, indent=2)

    print("=== Data Quality & Cleaning Report ===")
    for k, v in stats.items():
        print(f"  {k}: {v}")
    print(f"Saved cleaned dataset to {CLEAN_PATH}")
    print(f"Saved QA report to {QA_REPORT_PATH}")

if __name__ == "__main__":
    clean_pipeline()
