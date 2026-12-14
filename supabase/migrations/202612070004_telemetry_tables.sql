-- Phase 7: Telemetry Data Layer, RLS Policies, and Analytics Views

-- 1. Raw Telemetry Table
create table if not exists public.ride_telemetry_raw (
  id bigint generated always as identity primary key,
  ride_id text not null,
  request_timestamp text,
  city text,
  h3_index text,
  cluster_name text,
  captain_id text,
  ride_status text,
  predicted_eta_min numeric,
  actual_pickup_min text,
  fare_inr text,
  unpaid_transit_min text,
  cancel_reason text,
  ingested_at timestamptz not null default now()
);

-- 2. Cleaned Telemetry Table
create table if not exists public.ride_telemetry_clean (
  ride_id text primary key,
  request_timestamp timestamptz not null,
  city text not null,
  h3_index text not null,
  cluster_name text not null,
  captain_id text not null default 'UNASSIGNED',
  ride_status text not null,
  predicted_eta_min numeric(6,2) not null,
  actual_pickup_min numeric(6,2) not null,
  eta_p_delta_min numeric(6,2) not null,
  fare_inr numeric(10,2) not null,
  unpaid_transit_min numeric(6,2) not null default 0,
  cancel_reason text not null default 'none',
  updated_at timestamptz not null default now()
);

create index if not exists idx_ride_telemetry_clean_city
  on public.ride_telemetry_clean (city);
create index if not exists idx_ride_telemetry_clean_cluster
  on public.ride_telemetry_clean (cluster_name);
create index if not exists idx_ride_telemetry_clean_ts
  on public.ride_telemetry_clean (request_timestamp desc);

-- 3. City KPIs Summary Table
create table if not exists public.city_kpis (
  city text primary key,
  total_rides integer not null,
  completed_rides integer not null,
  rcr_pct numeric(5,2) not null,
  avg_eta_p_delta_min numeric(6,2) not null,
  avg_completed_fare_inr numeric(10,2) not null,
  updated_at timestamptz not null default now()
);

-- 4. Cluster KPIs Summary Table
create table if not exists public.cluster_kpis (
  cluster_name text primary key,
  city text not null,
  total_rides integer not null,
  cancel_rate_pct numeric(5,2) not null,
  avg_eta_p_delta_min numeric(6,2) not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cluster_kpis_city
  on public.cluster_kpis (city);

-- 5. Pipeline Runs Audit Table
create table if not exists public.pipeline_runs (
  id uuid primary key default gen_random_uuid(),
  raw_rows integer not null default 0,
  duplicates_dropped integer not null default 0,
  missing_ts_dropped integer not null default 0,
  invalid_eta_fixed integer not null default 0,
  missing_fare_imputed integer not null default 0,
  clean_rows integer not null default 0,
  run_at timestamptz not null default now()
);

create index if not exists idx_pipeline_runs_run_at
  on public.pipeline_runs (run_at desc);

-- Enable RLS on all 5 tables
alter table public.ride_telemetry_raw enable row level security;
alter table public.ride_telemetry_clean enable row level security;
alter table public.city_kpis enable row level security;
alter table public.cluster_kpis enable row level security;
alter table public.pipeline_runs enable row level security;

-- Read Policies (RBAC via public.has_permission)
drop policy if exists "ride_telemetry_raw_select" on public.ride_telemetry_raw;
create policy "ride_telemetry_raw_select"
  on public.ride_telemetry_raw
  for select
  to authenticated
  using (public.has_permission(auth.uid(), 'pipeline', null, 'view'));

drop policy if exists "ride_telemetry_clean_select" on public.ride_telemetry_clean;
create policy "ride_telemetry_clean_select"
  on public.ride_telemetry_clean
  for select
  to authenticated
  using (
    public.has_permission(auth.uid(), 'executive', null, 'view')
    or public.has_permission(auth.uid(), 'spatial', null, 'view')
    or public.has_permission(auth.uid(), 'pipeline', null, 'view')
  );

drop policy if exists "city_kpis_select" on public.city_kpis;
create policy "city_kpis_select"
  on public.city_kpis
  for select
  to authenticated
  using (public.has_permission(auth.uid(), 'executive', null, 'view'));

drop policy if exists "cluster_kpis_select" on public.cluster_kpis;
create policy "cluster_kpis_select"
  on public.cluster_kpis
  for select
  to authenticated
  using (
    public.has_permission(auth.uid(), 'spatial', null, 'view')
    or public.has_permission(auth.uid(), 'executive', null, 'view')
  );

drop policy if exists "pipeline_runs_select" on public.pipeline_runs;
create policy "pipeline_runs_select"
  on public.pipeline_runs
  for select
  to authenticated
  using (
    public.has_permission(auth.uid(), 'pipeline', null, 'view')
    or public.has_permission(auth.uid(), 'executive', null, 'view')
  );

-- Write Policies: service_role bypasses RLS; authenticated writes restricted to super admin
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'ride_telemetry_raw',
    'ride_telemetry_clean',
    'city_kpis',
    'cluster_kpis',
    'pipeline_runs'
  ]
  loop
    execute format('drop policy if exists "%s_insert_super_admin" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_insert_super_admin" on public.%I for insert to authenticated with check (public.is_super_admin(auth.uid()))',
      tbl, tbl
    );

    execute format('drop policy if exists "%s_update_super_admin" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_update_super_admin" on public.%I for update to authenticated using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()))',
      tbl, tbl
    );

    execute format('drop policy if exists "%s_delete_super_admin" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_delete_super_admin" on public.%I for delete to authenticated using (public.is_super_admin(auth.uid()))',
      tbl, tbl
    );
  end loop;
end $$;

-- Analytics Views (mirroring pipeline/queries.sql CTEs)
create or replace view public.v_city_kpis
with (security_invoker = true) as
with city_metrics as (
  select
    city,
    count(*) as total_requests,
    sum(case when ride_status = 'completed' then 1 else 0 end) as completed_rides,
    round(avg(eta_p_delta_min)::numeric, 2) as avg_eta_p_delta_min,
    round(avg(case when ride_status = 'completed' then fare_inr end)::numeric, 2) as avg_completed_fare_inr
  from public.ride_telemetry_clean
  group by city
)
select
  city,
  total_requests,
  completed_rides,
  round((100.0 * completed_rides / nullif(total_requests, 0))::numeric, 2) as rcr_pct,
  avg_eta_p_delta_min,
  avg_completed_fare_inr
from city_metrics
order by rcr_pct desc;

create or replace view public.v_cluster_hotspots
with (security_invoker = true) as
with cluster_cancellations as (
  select
    city,
    cluster_name,
    count(*) as total_requests,
    sum(case when ride_status <> 'completed' then 1 else 0 end) as cancelled_rides,
    sum(case when ride_status = 'cancelled_rider' then 1 else 0 end) as rider_cancels,
    sum(case when ride_status = 'cancelled_captain' then 1 else 0 end) as captain_cancels,
    round(avg(eta_p_delta_min)::numeric, 2) as avg_eta_p_delta_min
  from public.ride_telemetry_clean
  group by city, cluster_name
)
select
  city,
  cluster_name,
  total_requests,
  cancelled_rides,
  round((100.0 * cancelled_rides / nullif(total_requests, 0))::numeric, 2) as cancel_rate_pct,
  rider_cancels,
  captain_cancels,
  avg_eta_p_delta_min
from cluster_cancellations
order by cancelled_rides desc;
