import csv
import os
import random
from datetime import datetime, timedelta

random.seed(42)

os.makedirs("data", exist_ok=True)

CITIES = ["Bengaluru", "bengaluru ", "BLR", "Hyderabad", "hyderabad", "HYD", "Delhi NCR", "delhi_ncr", "DEL"]
HEXES = {
    "bengaluru": [("89618925a3fffff", "Koramangala"), ("89618925b7fffff", "Bellandur"), ("89618925c3fffff", "ITPL"), ("89618925d3fffff", "Indiranagar")],
    "hyderabad": [("8960a241a3fffff", "HITEC City"), ("8960a241b7fffff", "Gachibowli"), ("8960a241c3fffff", "Madhapur")],
    "delhi_ncr": [("893da112a3fffff", "CyberHub"), ("893da112b7fffff", "Connaught Place"), ("893da112c3fffff", "Noida Sec 62")],
}
STATUSES = ["completed", "Completed", "CANCELLED_CAPTAIN", "cancelled_rider", "unfulfilled", ""]
CANCEL_REASONS = ["unfavorable_dest", "low_fare", "high_eta", "dry_zone", "rider_changed_mind", "N/A", "", None]

def normalize_city(raw):
    r = raw.strip().lower()
    if r in ("bengaluru", "blr"): return "bengaluru"
    if r in ("hyderabad", "hyd"): return "hyderabad"
    return "delhi_ncr"

rows = []
base_time = datetime(2026, 12, 1, 6, 0, 0)

for i in range(1, 501):
    raw_city = random.choice(CITIES)
    norm_city = normalize_city(raw_city)
    hex_id, hex_name = random.choice(HEXES[norm_city])

    ts = base_time + timedelta(minutes=random.randint(0, 1440 * 3))
    # Inject inconsistent timestamp formats
    if random.random() < 0.12:
        ts_str = ts.strftime("%d/%m/%Y %H:%M")
    elif random.random() < 0.05:
        ts_str = ""  # missing timestamp
    else:
        ts_str = ts.strftime("%Y-%m-%d %H:%M:%S")

    status = random.choices(STATUSES, weights=[52, 10, 15, 13, 8, 2])[0]
    captain_id = f"CAP_{random.randint(1001, 1180)}" if status not in ("unfulfilled", "") and random.random() > 0.06 else ""

    pred_eta = round(random.uniform(2.0, 9.5), 1)
    # Inject negative/impossible actual ETA or missing
    if random.random() < 0.05:
        actual_eta = -round(random.uniform(1.0, 4.0), 1)
    elif random.random() < 0.06:
        actual_eta = ""
    else:
        actual_eta = round(pred_eta + random.uniform(-0.5, 4.5), 1)

    fare_val = round(random.uniform(35, 220), 2)
    # Inject messy currency strings or nulls
    if random.random() < 0.1:
        fare_str = f"₹{fare_val}"
    elif random.random() < 0.06:
        fare_str = f"Rs. {fare_val}"
    elif random.random() < 0.04:
        fare_str = "NULL"
    else:
        fare_str = str(fare_val)

    unpaid_transit_min = round(random.uniform(2.0, 22.0), 1) if captain_id else ""
    cancel_reason = random.choice(CANCEL_REASONS) if "cancel" in status.lower() else ""

    row = [
        f"RIDE_{10000 + i}",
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
        cancel_reason
    ]
    rows.append(row)

    # Inject ~4% duplicate rows
    if random.random() < 0.04:
        rows.append(row)

with open("data/raw_ride_telemetry.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.writer(f)
    writer.writerow([
        "ride_id", "request_timestamp", "city", "h3_index", "cluster_name",
        "captain_id", "ride_status", "predicted_eta_min", "actual_pickup_min",
        "fare_inr", "unpaid_transit_min", "cancel_reason"
    ])
    writer.writerows(rows)

print(f"Generated data/raw_ride_telemetry.csv with {len(rows)} rows.")
