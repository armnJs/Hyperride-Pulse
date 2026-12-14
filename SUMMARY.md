# HyperRide Pulse — Marketplace Diagnostics & Intelligence

An end-to-end **BI & Operations Analytics** project for two-wheeler hyperlocal mobility (e.g., Rapido), covering raw messy telemetry ingestion, automated cleaning & QA, SQLite/SQL analytics, and an interactive 6-tab executive dashboard.

---

## 1. Project Structure

| File | Purpose |
| :--- | :--- |
| [index.html](index.html), [styles.css](styles.css), [app.js](app.js) | Interactive 6-tab BI dashboard with dynamic City & Time-Slice charts |
| [pipeline_tab.js](pipeline_tab.js) | Tab 6: Pipeline & Data Quality funnel (`518 Raw → 480 Clean`) |
| [export_brief.js](export_brief.js) | 1-click **Export PDF Brief** (`hyperride_executive_brief.pdf` via jsPDF) |
| [rbac.js](rbac.js) | Role switcher: **Data Analyst (Admin)**, **City Ops**, **Executive (Read-Only)** |
| [generate_messy_data.py](generate_messy_data.py) | Generates realistic messy telemetry (`data/raw_ride_telemetry.csv`, 518 rows) |
| [clean_data.py](clean_data.py) | Deduplicates, standardizes timestamps/cities, fixes ETAs & fares (`data/cleaned_ride_telemetry.csv`, 480 rows) |
| [analyze_telemetry.py](analyze_telemetry.py) | Aggregates city & cluster KPIs into `data/telemetry_summary.json` |
| [run_pipeline.py](run_pipeline.py) | 1-command orchestrator running all 3 pipeline stages (~0.27s) |
| [queries.sql](queries.sql), [sql_analytics.py](sql_analytics.py) | Loads cleaned data into SQLite (`data/hyperride.db`) and runs 3 CTE-based SQL queries |

---

## 2. Automated Data Pipeline (`run_pipeline.py`)

1. **Raw Ingestion:** `518` raw rows with duplicate `ride_id`s, mixed timestamp formats, inconsistent city names (`BLR`, `Bengaluru`, `bengaluru `), negative/missing ETAs, and dirty currency strings (`₹145.20`, `Rs. 75.45`, `NULL`).
2. **Cleaning & QA:**
   - **18** duplicate rows dropped
   - **20** missing-timestamp rows dropped
   - **45** invalid/negative ETAs repaired + `eta_p_delta_min` engineered
   - **14** missing fares imputed
   - **480** clean, analysis-ready rows saved
3. **Telemetry & Analysis:** Outputs `data/telemetry_summary.json`, which `app.js` loads automatically on startup (with a silent fallback when opened via `file://`).

---

## 3. Dashboard Modules (6 Tabs)

1. **Executive Control:** North Star & Guardrail KPIs (RCR, ETA P-Delta, Net Earnings/hr, 30-Day Churn), hourly supply-demand chart, live alerts, and **Guardrail Recommendations & Action Plan**.
2. **Funnel & Cancellations:** `Search → Completed` funnel, Captain vs. Rider cancellation attribution, and ETA-sensitivity curve (~6.5 min tipping point).
3. **H3 Spatial Hex-Grid:** Micro-cluster supply/demand ratios with 1-click **Reposition Incentive Dispatch**.
4. **Captain Economics & Churn:** Hourly net take-home waterfall (fuel & deadhead mileage) and Day 7/30/90 cohort retention.
5. **Policy Sandbox (Switchback Simulator):** Live sliders for Surge Multiplier, Milestone Bonus, and Dispatch Radius.
6. **Pipeline & Data Quality:** Visualizes the `518 → 480` QA funnel.

---

## 4. How to Run

```powershell
# 1. Run the automated 3-stage data pipeline
python run_pipeline.py

# 2. Run SQLite & SQL analytics queries
python sql_analytics.py

# 3. Open index.html in any browser (or via a local server for live JSON fetch)
```
