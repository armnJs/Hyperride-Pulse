-- Phase 2: RBAC Data Model, Functions, RLS, and Seeded System Roles

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  name text not null,
  description text,
  is_system boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.modules (
  key text primary key,
  name text not null,
  sort_order integer not null default 0
);

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  module_key text not null references public.modules(key) on delete cascade,
  path text unique not null,
  name text not null
);

create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  module_key text not null references public.modules(key) on delete cascade,
  page_id uuid references public.pages(id) on delete cascade,
  action text not null,
  unique (module_key, page_id, action)
);

-- Allow unique module-wide permissions where page_id IS NULL
create unique index if not exists permissions_module_wide_unique
  on public.permissions (module_key, action)
  where page_id is null;

create table if not exists public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create table if not exists public.user_roles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  assigned_by uuid references public.profiles(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

-- Helper: Permission resolution rule
-- 1. Super admin active -> true
-- 2. Exact (module, page, action) -> true
-- 3. Module-wide (module, NULL, action) -> true
-- 4. Default -> false
create or replace function public.has_permission(
  uid uuid,
  p_module text,
  p_page text,
  p_action text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when uid is null then false
      when not exists (
        select 1 from public.profiles where id = uid and status = 'active'
      ) then false
      when public.is_super_admin(uid) then true
      else exists (
        select 1
        from public.user_roles ur
        join public.role_permissions rp on rp.role_id = ur.role_id
        join public.permissions perm on perm.id = rp.permission_id
        left join public.pages pg on pg.id = perm.page_id
        where ur.user_id = uid
          and perm.module_key = p_module
          and perm.action = p_action
          and (
            perm.page_id is null
            or (p_page is not null and pg.path = p_page)
          )
      )
    end;
$$;

-- Helper: Returns user's roles + compact permission list + permissions_version
create or replace function public.get_user_access(uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'is_super_admin', coalesce((select is_super_admin from public.profiles where id = uid), false),
    'status', coalesce((select status from public.profiles where id = uid), 'suspended'),
    'permissions_version', coalesce((select permissions_version from public.profiles where id = uid), 1),
    'roles', coalesce((
      select jsonb_agg(distinct r.key)
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = uid
    ), '[]'::jsonb),
    'permissions', coalesce((
      select jsonb_agg(distinct
        perm.module_key || ':' || coalesce(pg.path, '*') || ':' || perm.action
      )
      from public.user_roles ur
      join public.role_permissions rp on rp.role_id = ur.role_id
      join public.permissions perm on perm.id = rp.permission_id
      left join public.pages pg on pg.id = perm.page_id
      where ur.user_id = uid
    ), '[]'::jsonb)
  );
$$;

-- Enable RLS on all RBAC tables
alter table public.roles enable row level security;
alter table public.modules enable row level security;
alter table public.pages enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;

-- Read: authenticated users; Write: super admin only
do $$
declare
  tbl text;
begin
  foreach tbl in array array['roles', 'modules', 'pages', 'permissions', 'role_permissions', 'user_roles']
  loop
    execute format('drop policy if exists "%s_select_auth" on public.%I', tbl, tbl);
    execute format('create policy "%s_select_auth" on public.%I for select to authenticated using (true)', tbl, tbl);

    execute format('drop policy if exists "%s_write_super_admin" on public.%I', tbl, tbl);
    execute format('create policy "%s_write_super_admin" on public.%I for all to authenticated using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()))', tbl, tbl);
  end loop;
end $$;

-- Seed Modules
insert into public.modules (key, name, sort_order) values
  ('executive', 'Executive Control', 1),
  ('funnel', 'Funnel & Cancellations', 2),
  ('spatial', 'H3 Spatial Hex-Grid', 3),
  ('captain_economics', 'Captain Economics & Churn', 4),
  ('policy_sandbox', 'Policy Sandbox', 5),
  ('pipeline', 'Pipeline & Data Quality', 6),
  ('admin', 'Super Admin Panel', 7)
on conflict (key) do update set name = excluded.name, sort_order = excluded.sort_order;

-- Seed Pages
insert into public.pages (module_key, path, name) values
  ('executive', '/dashboard/executive', 'Executive Control'),
  ('funnel', '/dashboard/funnel', 'Funnel & Cancellations'),
  ('spatial', '/dashboard/spatial', 'H3 Spatial Hex-Grid'),
  ('captain_economics', '/dashboard/captain-economics', 'Captain Economics & Churn'),
  ('policy_sandbox', '/dashboard/policy-sandbox', 'Policy Sandbox'),
  ('pipeline', '/dashboard/pipeline', 'Pipeline & Data Quality'),
  ('admin', '/admin/users', 'User Management'),
  ('admin', '/admin/roles', 'Role Builder'),
  ('admin', '/admin/audit-log', 'Audit Log')
on conflict (path) do update set module_key = excluded.module_key, name = excluded.name;

-- Seed Module-Wide Permissions
insert into public.permissions (module_key, page_id, action) values
  ('executive', null, 'view'),
  ('executive', null, 'export'),
  ('funnel', null, 'view'),
  ('spatial', null, 'view'),
  ('spatial', null, 'dispatch'),
  ('captain_economics', null, 'view'),
  ('policy_sandbox', null, 'view'),
  ('policy_sandbox', null, 'simulate'),
  ('pipeline', null, 'view'),
  ('admin', null, 'manage')
on conflict do nothing;

-- Seed 3 System Roles
insert into public.roles (key, name, description, is_system) values
  ('data_analyst', 'Data Analyst (Admin)', 'Full analytics access across all dashboard modules, simulation, and export.', true),
  ('city_ops', 'City Ops', 'Operational visibility and H3 reposition dispatch; no policy sandbox or pipeline admin.', true),
  ('executive_readonly', 'Executive (Read-Only)', 'Executive, funnel, and captain economics visibility with PDF brief export.', true)
on conflict (key) do update set name = excluded.name, description = excluded.description, is_system = true;

-- Assign Permissions to System Roles
-- Data Analyst: all dashboard modules (everything except admin)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.module_key in ('executive', 'funnel', 'spatial', 'captain_economics', 'policy_sandbox', 'pipeline')
where r.key = 'data_analyst'
on conflict do nothing;

-- City Ops: executive(view), funnel(view), spatial(view, dispatch), captain_economics(view)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on (
  (p.module_key = 'executive' and p.action = 'view')
  or (p.module_key = 'funnel' and p.action = 'view')
  or (p.module_key = 'spatial' and p.action in ('view', 'dispatch'))
  or (p.module_key = 'captain_economics' and p.action = 'view')
)
where r.key = 'city_ops'
on conflict do nothing;

-- Executive (Read-Only): executive(view, export), funnel(view), captain_economics(view)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on (
  (p.module_key = 'executive' and p.action in ('view', 'export'))
  or (p.module_key = 'funnel' and p.action = 'view')
  or (p.module_key = 'captain_economics' and p.action = 'view')
)
where r.key = 'executive_readonly'
on conflict do nothing;
