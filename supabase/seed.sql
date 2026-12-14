-- One-time seed: Promote the first Super Admin after they sign up in Supabase Auth.
-- Replace 'admin@hyperride.local' with your actual super admin email before running.

update public.profiles
set is_super_admin = true,
    status = 'active'
where email = 'admin@hyperride.local';
