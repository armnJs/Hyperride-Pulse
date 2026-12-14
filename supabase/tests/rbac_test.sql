-- Phase 2 SQL verification tests for has_permission()
-- Run inside a transaction on local Supabase Postgres (rolls back cleanly).

begin;

do $$
declare
  v_super_id uuid := gen_random_uuid();
  v_city_ops_id uuid := gen_random_uuid();
  v_suspended_id uuid := gen_random_uuid();
  v_city_ops_role uuid;
begin
  -- Insert test users into auth.users (triggers profile creation)
  insert into auth.users (id, email) values
    (v_super_id, 'test_super@hyperride.local'),
    (v_city_ops_id, 'test_ops@hyperride.local'),
    (v_suspended_id, 'test_susp@hyperride.local');

  update public.profiles set is_super_admin = true where id = v_super_id;
  update public.profiles set status = 'suspended' where id = v_suspended_id;

  select id into v_city_ops_role from public.roles where key = 'city_ops';
  insert into public.user_roles (user_id, role_id) values
    (v_city_ops_id, v_city_ops_role),
    (v_suspended_id, v_city_ops_role);

  -- 1. Super admin bypasses checks
  assert public.has_permission(v_super_id, 'admin', '/admin/users', 'manage') = true, 'Super admin should manage admin';
  assert public.has_permission(v_super_id, 'policy_sandbox', '/dashboard/policy-sandbox', 'simulate') = true, 'Super admin should simulate';

  -- 2. City Ops: module-wide view & dispatch allowed; simulate & admin denied
  assert public.has_permission(v_city_ops_id, 'spatial', '/dashboard/spatial', 'view') = true, 'City Ops should view spatial';
  assert public.has_permission(v_city_ops_id, 'spatial', '/dashboard/spatial', 'dispatch') = true, 'City Ops should dispatch spatial';
  assert public.has_permission(v_city_ops_id, 'policy_sandbox', '/dashboard/policy-sandbox', 'simulate') = false, 'City Ops must NOT simulate';
  assert public.has_permission(v_city_ops_id, 'admin', '/admin/users', 'manage') = false, 'City Ops must NOT manage admin';

  -- 3. Suspended user denied even with role assigned
  assert public.has_permission(v_suspended_id, 'spatial', '/dashboard/spatial', 'view') = false, 'Suspended user must be denied';

  -- 4. Null uid denied
  assert public.has_permission(null, 'executive', '/dashboard/executive', 'view') = false, 'Null uid must be denied';
end $$;

rollback;
