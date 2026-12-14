-- Phase 8: Audit Logs Table & RLS Policy

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_at_idx
  on public.audit_logs (created_at desc);

create index if not exists audit_logs_action_idx
  on public.audit_logs (action);

create index if not exists audit_logs_target_type_idx
  on public.audit_logs (target_type);

create index if not exists audit_logs_actor_id_idx
  on public.audit_logs (actor_id);

-- Enable RLS: only active super admins can read; writes are restricted to service_role
alter table public.audit_logs enable row level security;

drop policy if exists "audit_logs_select_super_admin" on public.audit_logs;
create policy "audit_logs_select_super_admin"
  on public.audit_logs
  for select
  to authenticated
  using (public.is_super_admin(auth.uid()));
