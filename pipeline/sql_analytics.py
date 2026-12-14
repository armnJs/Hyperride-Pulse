import csv
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "data" / "cleaned_ride_telemetry.csv"
DB_PATH = BASE_DIR / "data" / "hyperride.db"
SQL_PATH = BASE_DIR / "queries.sql"


def load_csv_to_sqlite(conn: sqlite3.Connection, csv_path: Path) -> None:
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    conn.execute("DROP TABLE IF EXISTS ride_telemetry")
    conn.execute(
        """
        CREATE TABLE ride_telemetry (
            ride_id TEXT PRIMARY KEY,
            request_timestamp TEXT,
            city TEXT,
            h3_index TEXT,
            cluster_name TEXT,
            captain_id TEXT,
            ride_status TEXT,
            predicted_eta_min REAL,
            actual_pickup_min REAL,
            eta_p_delta_min REAL,
            fare_inr REAL,
            unpaid_transit_min REAL,
            cancel_reason TEXT
        )
        """
    )

    insert_sql = """
        INSERT INTO ride_telemetry (
            ride_id, request_timestamp, city, h3_index, cluster_name,
            captain_id, ride_status, predicted_eta_min, actual_pickup_min,
            eta_p_delta_min, fare_inr, unpaid_transit_min, cancel_reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """
    records = [
        (
            r["ride_id"],
            r["request_timestamp"],
            r["city"],
            r["h3_index"],
            r["cluster_name"],
            r["captain_id"],
            r["ride_status"],
            float(r["predicted_eta_min"]),
            float(r["actual_pickup_min"]),
            float(r["eta_p_delta_min"]),
            float(r["fare_inr"]),
            float(r["unpaid_transit_min"]),
            r["cancel_reason"],
        )
        for r in rows
    ]
    conn.executemany(insert_sql, records)
    conn.commit()


def print_table(headers: list[str], rows: list[tuple]) -> None:
    widths = [
        max(len(str(h)), *(len(str(row[i])) for row in rows)) if rows else len(str(h))
        for i, h in enumerate(headers)
    ]
    header_line = " | ".join(str(h).ljust(widths[i]) for i, h in enumerate(headers))
    sep_line = "-+-".join("-" * widths[i] for i in range(len(headers)))
    print(header_line)
    print(sep_line)
    for row in rows:
        print(" | ".join(str(val).ljust(widths[i]) for i, val in enumerate(row)))


def main() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        load_csv_to_sqlite(conn, CSV_PATH)
        sql_text = SQL_PATH.read_text(encoding="utf-8")
        queries = [q.strip() for q in sql_text.split(";") if q.strip()]

        for idx, query in enumerate(queries, start=1):
            first_line = query.splitlines()[0].lstrip("- ").strip()
            print(f"\n=== Query {idx}: {first_line} ===")
            cursor = conn.execute(query)
            headers = [desc[0] for desc in cursor.description]
            rows = cursor.fetchall()
            print_table(headers, rows)


if __name__ == "__main__":
    main()
