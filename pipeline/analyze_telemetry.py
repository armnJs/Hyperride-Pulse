import csv
import json
from collections import defaultdict
from datetime import datetime

CLEAN_PATH = "data/cleaned_ride_telemetry.csv"
SUMMARY_PATH = "data/telemetry_summary.json"


def get_time_slice(dt_str):
    hour = datetime.strptime(dt_str, "%Y-%m-%d %H:%M:%S").hour
    if 8 <= hour < 11:
        return "peak_am"
    if 11 <= hour < 16:
        return "midday"
    if 17 <= hour < 21:
        return "peak_pm"
    return "late_night"


def analyze():
    by_city = defaultdict(lambda: {"total": 0, "completed": 0, "eta_deltas": [], "fares": []})
    by_cluster = defaultdict(lambda: {"city": "", "total": 0, "completed": 0, "cancelled": 0, "eta_deltas": []})

    with open(CLEAN_PATH, "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            city = row["city"]
            status = row["ride_status"]
            cluster = row["cluster_name"]
            eta_delta = float(row["eta_p_delta_min"])
            fare = float(row["fare_inr"])

            by_city[city]["total"] += 1
            by_city[city]["eta_deltas"].append(eta_delta)
            if status == "completed":
                by_city[city]["completed"] += 1
                by_city[city]["fares"].append(fare)

            by_cluster[cluster]["city"] = city
            by_cluster[cluster]["total"] += 1
            by_cluster[cluster]["eta_deltas"].append(eta_delta)
            if status == "completed":
                by_cluster[cluster]["completed"] += 1
            elif "cancel" in status:
                by_cluster[cluster]["cancelled"] += 1

    summary = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "cities": {},
        "clusters": {},
    }

    for city, d in by_city.items():
        rcr = round((d["completed"] / d["total"]) * 100, 1) if d["total"] else 0.0
        avg_eta = round(sum(d["eta_deltas"]) / len(d["eta_deltas"]), 2) if d["eta_deltas"] else 0.0
        avg_fare = round(sum(d["fares"]) / len(d["fares"]), 2) if d["fares"] else 0.0
        summary["cities"][city] = {
            "total_rides": d["total"],
            "completed_rides": d["completed"],
            "rcr_pct": rcr,
            "avg_eta_p_delta_min": avg_eta,
            "avg_completed_fare_inr": avg_fare,
        }

    for cluster, d in by_cluster.items():
        cancel_rate = round((d["cancelled"] / d["total"]) * 100, 1) if d["total"] else 0.0
        avg_eta = round(sum(d["eta_deltas"]) / len(d["eta_deltas"]), 2) if d["eta_deltas"] else 0.0
        summary["clusters"][cluster] = {
            "city": d["city"],
            "total_rides": d["total"],
            "cancel_rate_pct": cancel_rate,
            "avg_eta_p_delta_min": avg_eta,
        }

    with open(SUMMARY_PATH, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print(f"=== Telemetry Analysis Complete -> {SUMMARY_PATH} ===")
    for city, m in summary["cities"].items():
        print(f"  {city}: {m['total_rides']} rides | RCR {m['rcr_pct']}% | Avg ETA P-Delta +{m['avg_eta_p_delta_min']}m | Avg Fare ₹{m['avg_completed_fare_inr']}")


if __name__ == "__main__":
    analyze()
