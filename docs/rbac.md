# HyperRide Pulse — RBAC Model & Extension Guide

HyperRide Pulse uses a **module → page → action** Role-Based Access Control (RBAC) model backed by Supabase Postgres (`public.roles`, `public.modules`, `public.pages`, `public.permissions`, `public.role_permissions`, `public.user_roles`) and mirrored in TypeScript (`src/lib/rbac/registry.ts`, `src/lib/rbac/permissions.ts`).

---

## 1. Core Concepts

| Concept | Database Table / Column | Description |
| :--- | :--- | :--- |
| **Module** | `public.modules` (`key`) | Top-level functional area (`executive`, `funnel`, `spatial`, `captain_economics`, `policy_sandbox`, `pipeline`, `admin`). |
| **Page** | `public.pages` (`path`, `module_key`) | Next.js App Router route belonging to a module (e.g., `/dashboard/spatial`, `/admin/users`). |
| **Action** | `public.permissions` (`action`) | Operation permitted on a module or page: `view`, `export`, `dispatch`, `simulate`, `manage`. |
| **Permission** | `public.permissions` (`module_key`, `page_id`, `action`) | Grants an `action` either **module-wide** (`page_id IS NULL`, formatted as `module:*:action`) or **page-specific** (`module:path:action`). |
| **Role** | `public.roles` (`key`, `is_system`) | Named bundle of permissions assigned to users via `public.user_roles`. |
| **Super Admin** | `public.profiles.is_super_admin` | Profile flag for platform administrators; bypasses permission checks when `status = 'active'`. |

---

## 2. Permission Resolution Rule

Both Postgres (`public.has_permission(uid, p_module, p_page, p_action)`) and TypeScript (`canPerform(access, module, page, action)`) evaluate access in the following order:

1. **Suspended / Unauthenticated Deny**: If `uid` is `NULL` or `profiles.status !== 'active'`, return **`false`**.
2. **Super Admin Bypass**: If `profiles.is_super_admin = true` (and `status = 'active'`), return **`true`**.
3. **Module-Wide Match**: If any assigned role holds `module:*:action` (`page_id IS NULL`), return **`true`**.
4. **Exact Page Match**: If `page` is provided and any assigned role holds `module:page:action`, return **`true`**.
5. **Default Deny**: Otherwise, return **`false`**.

---

## 3. Seeded System Roles

Three system roles (`is_system = true`) are seeded in `supabase/migrations/202612070002_rbac_model.sql`. System roles cannot be deleted; their permissions can only be modified by an active Super Admin.

| Role Key | Display Name | Granted Modules & Actions |
| :--- | :--- | :--- |
| `data_analyst` | **Data Analyst (Admin)** | `executive` (`view`, `export`), `funnel` (`view`), `spatial` (`view`, `dispatch`), `captain_economics` (`view`), `policy_sandbox` (`view`, `simulate`), `pipeline` (`view`). No `admin` access. |
| `city_ops` | **City Ops** | `executive` (`view`), `funnel` (`view`), `spatial` (`view`, `dispatch`), `captain_economics` (`view`). |
| `executive_readonly` | **Executive (Read-Only)** | `executive` (`view`, `export`), `funnel` (`view`), `captain_economics` (`view`). |

---

## 4. 4-Step Checklist: Adding a New Module, Page, or Action

1. **Create a Supabase Migration (`supabase/migrations/`)**
   - Insert the new module into `public.modules`, route(s) into `public.pages`, and permission(s) into `public.permissions`.
   - Optionally assign the new permissions to existing system roles in `public.role_permissions`.
2. **Update the TypeScript Registry (`src/lib/rbac/registry.ts`)**
   - Extend `ModuleKey` or `ActionKey` if introducing a new key.
   - Add the module/page/action definition to `RBAC_REGISTRY` so `findRouteRequirement()`, sidebar navigation, and the Role Builder stay in sync.
3. **Wire the Route & UI Guards (`src/app/(app)/...`, `src/components/layout/AppShell.tsx`)**
   - Create the Next.js page under `src/app/(app)/` and add navigation links in `AppShell.tsx` if applicable.
   - Gate sensitive actions using `canPerform(access, module, page, action)` on the client and enforce `has_permission()` / server checks on mutations and data queries.
4. **Add Tests & Verify**
   - Add SQL assertions in `supabase/tests/rbac_test.sql` covering `has_permission()` for allowed, denied, and suspended cases.
   - Add unit tests in `src/lib/rbac/permissions.test.ts` and run `npm test` + `npm run build`.
