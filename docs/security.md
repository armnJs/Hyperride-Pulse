# Security Hardening Checklist

This checklist documents the security controls for **HyperRide Pulse** across input validation, privilege management, Supabase isolation, Row-Level Security (RLS), and session/permission invalidation.

## 1. Zod Request Validation
- Validate all API route payloads, query parameters, and server action inputs with strict `zod` schemas before touching database or auth state.
- Reject unknown fields where appropriate, enforce UUID/enum formats (`status`, `module_key`, `action`), and return `400 Bad Request` with sanitized validation errors.
- Never trust client-supplied `actor_id`, `is_super_admin`, or role keys without server-side verification.

## 2. Last-Super-Admin Guard
- Before demoting (`is_super_admin = false`) or suspending (`status = 'suspended'`) a super admin account, verify that at least one other **active** super admin remains in `public.profiles`.
- Enforce this check server-side inside admin mutation handlers (and/or a Postgres trigger/RPC) to prevent accidental lockout of the entire Admin Panel.
- Prevent an admin from revoking their own super-admin status in the same request without an explicit secondary super admin present.

## 3. Service-Role Isolation
- `SUPABASE_SERVICE_ROLE_KEY` must remain server-only (never prefixed with `NEXT_PUBLIC_`).
- `createAdminClient()` in `src/lib/supabase/admin.ts` is strictly for trusted server contexts (Route Handlers, Server Actions, and `src/lib/audit.ts`) and must **never** be imported in `"use client"` components.
- Always pair `createAdminClient()` calls with an explicit caller authorization check (`is_super_admin` or `has_permission`) using the user's SSR session (`createClient()`) first.

## 4. Row-Level Security (RLS) Policies
- **Enable RLS on all `public` tables** (`profiles`, `roles`, `modules`, `pages`, `permissions`, `role_permissions`, `user_roles`, `audit_logs`).
- Use `SECURITY DEFINER` helper functions (`public.is_super_admin(uid)`, `public.has_permission(uid, module, page, action)`) with `SET search_path = public` to avoid RLS recursion.
- **`audit_logs` immutability**: Only `public.is_super_admin(auth.uid())` may `SELECT`; no `INSERT`, `UPDATE`, or `DELETE` policies are granted to `authenticated` or `anon` roles—inserts happen exclusively via `service_role`.
- **`profiles` protection**: Regular users cannot self-update `status`, `is_super_admin`, or `permissions_version`.

## 5. JWT & `permissions_version` Invalidation
- `public.profiles.permissions_version` (integer, default `1`) increments whenever a user's roles, role permissions, or account status change.
- Compare the session/JWT `permissions_version` against the live value returned by `get_user_access(uid)` on protected server requests and middleware checks.
- On version mismatch or `status === 'suspended'`, immediately re-fetch access claims or force re-authentication / `403` redirect so revoked permissions take effect without waiting for JWT expiry.
