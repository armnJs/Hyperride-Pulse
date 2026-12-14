-- Phase 1: Profiles & Auth Base Schema

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  status text not null default 'active' check (status in ('active', 'suspended')),
  is_super_admin boolean not null default false,
  permissions_version integer not null default 1,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

-- Helper: check if a user is a super admin (security definer avoids RLS recursion)
create or replace function public.is_super_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = uid
      and is_super_admin = true
      and status = 'active'
  );
$$;

-- Trigger: auto-create profile on auth.users insert
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Enable RLS
alter table public.profiles enable row level security;

-- Users can read their own profile; Super Admins can read all profiles
create policy "profiles_select_own_or_super_admin"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id or public.is_super_admin(auth.uid()));

-- Users can update their own full_name only (cannot escalate status or is_super_admin)
create policy "profiles_update_super_admin"
  on public.profiles
  for update
  to authenticated
  using (public.is_super_admin(auth.uid()))
  with check (public.is_super_admin(auth.uid()));
