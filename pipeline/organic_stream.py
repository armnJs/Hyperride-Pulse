import argparse
import csv
import random
import re
from datetime import datetime, timedelta
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parent
DATA_DIR = PIPELINE_DIR / "data"
RAW_PATH = DATA_DIR / "raw_ride_telemetry.csv"

HEADERS = [
    "ride_id",
    "request_timestamp",
    "city",
    "h3_index",
    "cluster_name",
    "captain_id",
    "ride_status",
    "predicted_eta_min",
    "actual_pickup_min",
    "fare_inr",
    "unpaid_transit_min",
    "cancel_reason",
]

CITY_DISTRIBUTION = [
    ("bengaluru", 0.45),
    ("hyderabad", 0.30),
    ("delhi_ncr", 0.25),
]

CITY_ALIASES = {
    "bengaluru": ["Bengaluru", "bengaluru ", "BLR"],
    "hyderabad": ["Hyderabad", "hyderabad", "HYD"],
    "delhi_ncr": ["Delhi NCR", "delhi_ncr", "DEL"],
}

HEXES = {
    "bengaluru": [
        ("89618925a3fffff", "Koramangala"),
        ("89618925b7fffff", "Bellandur"),
        ("89618925c3fffff", "ITPL"),
        ("89618925d3fffff", "Indiranagar"),
    ],
    "hyderabad": [
        ("8960a241a3fffff", "HITEC City"),
        ("8960a241b7fffff", "Gachibowli"),
        ("8960a241c3fffff", "Madhapur"),
    ],
    "delhi_ncr": [
        ("893da112a3fffff", "CyberHub"),
        ("893da112b7fffff", "Connaught Place"),
        ("893da112c3fffff", "Noida Sec 62"),
    ],
}

STATUSES = ["completed", "Completed", "CANCELLED_CAPTAIN", "cancelled_rider", "unfulfilled", ""]
CANCEL_REASONS = ["unfavorable_dest", "low_fare", "high_eta", "dry_zone", "rider_changed_mind", "N/A", "", None]


def parse_timestamp(ts_str: str):
    ts_str = (ts_str or "").strip()
    if not ts_str:
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%d/%m/%Y %H:%M"):
        try:
            return datetime.strptime(ts_str, fmt)
        except ValueError:
            continue
    return None


def get_stream_anchor(raw_path: Path) -> tuple[int, datetime]:
    """Read existing CSV to find the next ride_id number and latest timestamp."""
    default_start_id = 10501
    default_start_ts = datetime(2026, 12, 4, 6, 0, 0)

    if not raw_path.exists() or raw_path.stat().st_size == 0:
        return default_start_id, default_start_ts

    max_num = 0
    latest_ts = None

    with open(raw_path, "r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            ride_id = (row.get("ride_id") or "").strip()
            m = re.search(r"(\d+)$", ride_id)
            if m:
                max_num = max(max_num, int(m.group(1)))

            dt = parse_timestamp(row.get("request_timestamp", ""))
            if dt is not None and (latest_ts is None or dt > latest_ts):
                latest_ts = dt

    next_id = max_num + 1 if max_num > 0 else default_start_id
    anchor_ts = latest_ts if latest_ts is not None else default_start_ts
    return next_id, anchor_ts


def demand_multiplier(hour: int) -> float:
    """Return time-of-day demand weight for ride frequency and surge."""
    if 8 <= hour < 11:
        return 1.65  # morning peak
    if 17 <= hour < 21:
        return 1.90  # evening peak
    if 11 <= hour < 17:
        return 1.10  # midday steady
    if 6 <= hour < 8:
        return 0.85  # early morning ramp
    return 0.50  # late night / off-peak


def generate_organic_batch(batch_size: int) -> tuple[list[list], int, int, datetime, datetime]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    start_id, current_ts = get_stream_anchor(RAW_PATH)
    first_ts = None

    cities = [c for c, _ in CITY_DISTRIBUTION]
    city_weights = [w for _, w in CITY_DISTRIBUTION]

    rows = []
    # Occasional batch-wide surge event (e.g. rain / peak congestion)
    surge_active = random.random() < 0.25

    for idx in range(batch_size):
        ride_num = start_id + idx
        ride_id = f"RIDE_{ride_num}"

        # Advance timestamp weighted by time-of-day demand
        mult = demand_multiplier(current_ts.hour)
        step_seconds = int(random.uniform(45, 240) / mult)
        current_ts = current_ts + timedelta(seconds=max(20, step_seconds))
        if first_ts is None:
            first_ts = current_ts

        # Messy timestamp formatting (~4% missing, ~8% dd/mm/yyyy)
        r_ts = random.random()
        if r_ts < 0.04:
            ts_str = ""
        elif r_ts < 0.12:
            ts_str = current_ts.strftime("%d/%m/%Y %H:%M")
        else:
            ts_str = current_ts.strftime("%Y-%m-%d %H:%M:%S")

        norm_city = random.choices(cities, weights=city_weights, k=1)[0]
        raw_city = random.choice(CITY_ALIASES[norm_city])
        hex_id, hex_name = random.choice(HEXES[norm_city])

        # Peak or surge drift
        is_peak = mult >= 1.5
        eta_drift = random.uniform(1.0, 4.0) if (is_peak or surge_active or random.random() < 0.15) else 0.0
        surge_factor = random.uniform(1.15, 1.45) if (surge_active or (is_peak and random.random() < 0.4)) else 1.0

        # Slightly higher cancellation rate when ETA drift is present
        if eta_drift > 2.2:
            status_weights = [46, 10, 19, 14, 9, 2]
        else:
            status_weights = [54, 10, 14, 12, 8, 2]
        status = random.choices(STATUSES, weights=status_weights, k=1)[0]

        captain_id = (
            f"CAP_{random.randint(1001, 1180)}"
            if status not in ("unfulfilled", "") and random.random() > 0.05
            else ""
        )

        pred_eta = round(random.uniform(2.2, 8.8) + eta_drift * 0.4, 1)

        # ~4% messy ETA anomalies (negative or missing)
        r_eta = random.random()
        if r_eta < 0.02:
            actual_eta = -round(random.uniform(0.5, 3.5), 1)
        elif r_eta < 0.045:
            actual_eta = ""
        else:
            actual_eta = round(pred_eta + random.uniform(-0.4, 3.8) + eta_drift * 0.6, 1)

        fare_val = round(random.uniform(40, 215) * surge_factor, 2)
        # ~3-5% NULL fares + occasional messy currency prefixes
        r_fare = random.random()
        if r_fare < 0.035:
            fare_str = "NULL"
        elif r_fare < 0.10:
            fare_str = f"₹{fare_val}"
        elif r_fare < 0.15:
            fare_str = f"Rs. {fare_val}"
        else:
            fare_str = str(fare_val)

        unpaid_transit_min = round(random.uniform(2.0, 20.0), 1) if captain_id else ""
        cancel_reason = random.choice(CANCEL_REASONS) if "cancel" in status.lower() else ""

        row = [
            ride_id,
            ts_str,
            raw_city,
            hex_id,
            hex_name,
            captain_id,
            status,
            pred_eta,
            actual_eta,
            fare_str,
            unpaid_transit_min,
            cancel_reason,
        ]
        rows.append(row)

        # ~3.5% duplicate logging anomaly
        if random.random() < 0.035:
            rows.append(row)

    end_id = start_id + batch_size - 1
    return rows, start_id, end_id, first_ts or current_ts, current_ts


def append_batch(batch_size: int):
    rows, start_id, end_id, first_ts, last_ts = generate_organic_batch(batch_size)
    needs_header = not RAW_PATH.exists() or RAW_PATH.stat().st_size == 0

    with open(RAW_PATH, "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        if needs_header:
            writer.writerow(HEADERS)
        writer.writerows(rows)

    print(
        f"Appended {len(rows)} rows (RIDE_{start_id}..RIDE_{end_id}, "
        f"{first_ts.strftime('%Y-%m-%d %H:%M')} -> {last_ts.strftime('%Y-%m-%d %H:%M')}) "
        f"to {RAW_PATH}"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Append an organic telemetry batch to raw_ride_telemetry.csv.")
    parser.add_argument(
        "--batch-size",
        type=int,
        default=None,
        help="Number of unique rides to generate (default: random 35-55).",
    )
    args = parser.parse_args()
    size = args.batch_size if args.batch_size is not None else random.randint(35, 55)
    append_batch(size)
