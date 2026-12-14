# HyperRide Pulse — Marketplace Diagnostics & Intelligence

An end-to-end **BI & Operations Analytics** platform for two-wheeler hyperlocal mobility across **Bengaluru**, **Hyderabad**, and **Delhi NCR**. Combines an automated Python telemetry & QA pipeline with a **Next.js App Router** executive dashboard secured by **Supabase Auth, Postgres RLS, and module/page/action RBAC**.

---

## Key Findings from Telemetry Analysis

- **Ride Completion Rate (RCR) Spread**: Across `480` cleaned rides in `pipeline/data/telemetry_summary.json`, **Bengaluru** leads at **64.8% RCR** (`107/165` rides, ₹129.11 avg fare), followed by **Hyderabad** at **60.4%** (`93/154`, ₹122.92) and **Delhi NCR** at **59.6%** (`96/161`, ₹120.17).
- **6.5-Minute ETA Tipping Point**: Funnel diagnostics show rider and captain cancellations accelerate sharply once pickup ETA crosses **~6.5 minutes**, making ETA prediction delta (`eta_p_delta_min`) the primary lever for protecting RCR.
- **518 → 480 Automated QA Pipeline**: `pipeline/run_pipeline.py` ingests `518` raw messy telemetry records (`raw_ride_telemetry.csv`), drops `18` duplicate `ride_id` rows and `20` missing-timestamp rows, repairs `45` invalid/negative ETAs, imputes `14` missing fares, and produces `480` clean records (`cleaned_ride_telemetry.csv`), SQLite analytics (`hyperride.db`), and `telemetry_summary.json`.

---

## Architecture

```mermaid
flowchart LR
  subgraph Pipeline["Python Data Pipeline (/pipeline)"]
    A["generate_messy_data.py<br/>518 Raw Rows"] --> B["clean_data.py<br/>QA & Imputation -> 480 Clean Rows"]
    B --> C["analyze_telemetry.py<br/>telemetry_summary.json"]
    B --> D["sql_analytics.py<br/>hyperride.db (SQLite)"]
  end

  subgraph Supabase["Supabase Backend (/supabase)"]
    E["Supabase Auth<br/>Email/Password & Sessions"] --> F["Postgres Profiles<br/>handle_new_user() Trigger"]
    F --> G["RBAC & RLS<br/>has_permission() / get_user_access()"]
  end

  subgraph WebApp["Next.js App Router (/src)"]
    H["Middleware<br/>Session Refresh & /login Gate"] --> I["AppShell & DashboardContext<br/>6 BI Modules + PDF Export"]
    I --> J["RBAC Registry & Guards<br/>registry.ts & canPerform()"]
  end

  C --> I
  G --> H
  G --> J
```

---

## Dashboard Modules

1. **Executive Control** (`/dashboard/executive`): North Star & Guardrail KPIs (RCR, ETA P-Delta, Net Earnings/hr, 30-Day Churn), hourly supply-demand trends, and 1-click **Export PDF Brief** (`jsPDF`).
2. **Funnel & Cancellations** (`/dashboard/funnel`): `Search → Completed` conversion funnel, Captain vs. Rider cancellation attribution, and the **6.5 min ETA sensitivity curve**.
3. **H3 Spatial Hex-Grid** (`/dashboard/spatial`): Micro-cluster supply/demand ratios with 1-click **Reposition Incentive Dispatch**.
4. **Captain Economics & Churn** (`/dashboard/captain-economics`): Hourly net take-home waterfall (fuel & deadhead mileage) and Day 7/30/90 cohort retention.
5. **Policy Sandbox** (`/dashboard/policy-sandbox`): Switchback simulator with live sliders for Surge Multiplier, Milestone Bonus, and Dispatch Radius.
6. **Pipeline & Data Quality** (`/dashboard/pipeline`): Visualizes the `518 → 480` automated QA funnel.

---

## Local Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

> **Note:** Apply the SQL migrations in `supabase/migrations/` using `supabase db push` (see [docs/runbook.md](docs/runbook.md)).

### 3. Run the Python Data Pipeline

```bash
cd pipeline
python run_pipeline.py
```

*(Optionally run `python sql_analytics.py` inside `pipeline/` to populate `data/hyperride.db` and execute CTE queries.)*

### 4. Start the Next.js Dev Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — unauthenticated requests redirect to `/login`.

---

## Demo Account & RBAC Role Guide (For Reviewers)

HyperRide Pulse enforces **module → page → action** RBAC (detailed in [docs/rbac.md](docs/rbac.md)). After signing up at `/login`, assign a role in Supabase or promote your account to **Super Admin**:

```sql
update public.profiles
set is_super_admin = true, status = 'active'
where email = 'your-email@example.com';
```

| Role (`public.roles.key`) | Intended Persona | Access Scope |
| :--- | :--- | :--- |
| **Super Admin** (`is_super_admin = true`) | Platform Owner | Full access to all 6 dashboard modules, all actions, and `/admin/*` (User Management, Role Builder, Audit Log). |
| `data_analyst` (**Data Analyst (Admin)**) | Analytics / BI Lead | All 6 dashboard modules including `export`, `dispatch`, `simulate`, and Pipeline QA; no `/admin/*` access. |
| `city_ops` (**City Ops**) | City Operations Manager | `executive` (`view`), `funnel` (`view`), `spatial` (`view` + `dispatch`), `captain_economics` (`view`). |
| `executive_readonly` (**Executive (Read-Only)**) | Leadership / Stakeholder | `executive` (`view` + `export`), `funnel` (`view`), `captain_economics` (`view`). |

---

## Documentation

- [docs/rbac.md](docs/rbac.md) — RBAC architecture, permission resolution rule, and 4-step extension checklist.
- [docs/runbook.md](docs/runbook.md) — Super Admin promotion, last-admin recovery SQL, Supabase CLI commands, and Vercel env var checklist.
