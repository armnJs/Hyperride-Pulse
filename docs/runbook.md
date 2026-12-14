# HyperRide Pulse — Operations Runbook

Operational procedures for database migrations, Super Admin provisioning, emergency recovery, and Vercel deployment.

---

## 1. First Super Admin Promotion

New users signing up via `/login` automatically receive a row in `public.profiles` via the `on_auth_user_created` trigger (`public.handle_new_user()`).

1. Sign up the initial admin account through `/login` (or create the user in **Supabase Dashboard → Authentication → Users**).
2. Run the promotion SQL (matching `supabase/seed.sql`) in the **Supabase SQL Editor**:

```sql
update public.profiles
set is_super_admin = true,
    status = 'active'
where email = 'admin@hyperride.local';
```

3. Verify the promotion:

```sql
select id, email, status, is_super_admin, permissions_version
from public.profiles
where email = 'admin@hyperride.local';
```

---

## 2. Emergency Last-Admin Recovery

If the last active Super Admin is accidentally demoted, suspended, or locked out, recover access directly from the **Supabase SQL Editor** (which executes with database owner privileges and bypasses RLS):

```sql
-- 1. Inspect existing super admins
select id, email, status, is_super_admin, last_login_at
from public.profiles
where is_super_admin = true;

-- 2. Reactivate / promote a recovery account
update public.profiles
set is_super_admin = true,
    status = 'active',
    permissions_version = permissions_version + 1
where email = 'recovery-admin@hyperride.local';
```

> **Note:** If the user cannot authenticate at all, also check `auth.users` in the Supabase Dashboard (`Authentication → Users`) to ensure the email is confirmed and `banned_until` is cleared.

---

## 3. Supabase Migrations & Database Commands

Ensure the [Supabase CLI](https://supabase.com/docs/guides/cli) is installed and authenticated (`supabase login`).

| Task | Command | Notes |
| :--- | :--- | :--- |
| **Link remote project** | `supabase link --project-ref <project-ref>` | Connects local `supabase/` directory to your hosted Supabase project. |
| **Push migrations to remote** | `supabase db push` | Applies `supabase/migrations/202612070001_profiles_auth.sql` and `202612070002_rbac_model.sql`. |
| **Reset local database** | `supabase db reset` | Re-runs all migrations and executes `supabase/seed.sql`. |
| **Run RBAC SQL tests** | `psql "$DATABASE_URL" -f supabase/tests/rbac_test.sql` | Executes `has_permission()` assertions inside a rolled-back transaction. |

---

## 4. Vercel Environment Variables Checklist

Configure the following environment variables in **Vercel → Project Settings → Environment Variables** (matching `.env.example`):

| Variable | Environments | Exposure | Description |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview, Development | Client & Server | Supabase project URL (`https://<project-ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production, Preview, Development | Client & Server | Supabase `anon` public API key used by `@supabase/ssr`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Production, Preview, Development | **Server-only** | Supabase `service_role` key for privileged server actions. **Never** prefix with `NEXT_PUBLIC_`. |

### Pre-Release Verification

```bash
npm run lint
npm test
npm run build
```
