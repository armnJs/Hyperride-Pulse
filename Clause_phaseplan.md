# HyperRide Pulse — Phase Plan (Next.js + Supabase + Super Admin RBAC)

Upgrade of the static HyperRide Pulse dashboard into a **multi-user web app** with authentication and a **Super Admin panel** where an admin can:

- see the **user list** and each user's roles,
- **create custom roles**,
- define each role's access by **page, module and action**,
- **assign roles to users**, with access enforced from the moment they log in.

---

## 1. Tech Stack

| Layer | Choice | Why |
| :--- | :--- | :--- |
| Framework | **Next.js (App Router) + TypeScript** | Server components, middleware, server actions |
| Auth / DB | **Supabase** (Auth, Postgres, RLS, Edge/DB hooks) | Auth + row-level security in one place |
| UI | Tailwind CSS + shadcn/ui | Fast, consistent admin UI |
| Charts | Recharts (or Tremor) | Replaces the current vanilla JS charts |
| Data fetching | Server Components + TanStack Query for client islands | |
| Validation | Zod | Shared schemas for forms + server actions |
| Testing | Vitest (unit), Playwright (e2e), pgTAP or SQL tests (RLS) | |
| Hosting | Vercel + Supabase cloud | |
| PDF export | jsPDF (kept from current project) | |

---

## 2. Git Branching Strategy

```
main        ← production, only receives merges from develop (tagged releases)
develop     ← integration branch, always deployable to staging
phase-N/*   ← one branch per phase, cut from develop, merged back via PR
```

**Rules**

1. Every phase gets its **own branch** cut from the latest `develop`.
2. Work in small commits using Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`).
3. Open a PR `phase-N/* → develop`. Merge only when the phase's **Definition of Done** is met.
4. After merge, tag: `git tag phase-N-done && git push --tags`.
5. Do not start the next phase branch until the previous one is merged.

**Standard phase workflow (repeat for each phase)**

```bash
git checkout develop && git pull origin develop
git checkout -b phase-N/<name>
# ...work, commit often...
git push -u origin phase-N/<name>
# open PR → develop, review, squash-merge
git checkout develop && git pull origin develop
git tag phase-N-done && git push origin phase-N-done
```

**Branch list**

| Phase | Branch |
| :--- | :--- |
| 0 | `phase-0/project-setup` |
| 1 | `phase-1/supabase-auth-schema` |
| 2 | `phase-2/rbac-data-model` |
| 3 | `phase-3/dashboard-migration` |
| 4 | `phase-4/admin-user-management` |
| 5 | `phase-5/role-builder` |
| 6 | `phase-6/access-enforcement` |
| 7 | `phase-7/data-layer-supabase` |
| 8 | `phase-8/audit-security-testing` |
| 9 | `phase-9/deploy-release` |

One-time setup before Phase 0:

```bash
git init && git checkout -b main
git commit --allow-empty -m "chore: initial commit"
git checkout -b develop && git push -u origin main develop
```

---

## 3. Access Model (design decided up front)

### 3.1 Concepts

| Concept | Meaning | HyperRide example |
| :--- | :--- | :--- |
| **Module** | A functional area of the app | `executive`, `funnel`, `spatial`, `captain_economics`, `policy_sandbox`, `pipeline`, `admin` |
| **Page** | A route inside a module | `/dashboard/funnel`, `/admin/users` |
| **Action** | Something a user can do on a page/module | `view`, `create`, `update`, `delete`, `export`, `dispatch`, `simulate`, `manage` |
| **Permission** | `(module, page?, action)` triple | `spatial + view`, `spatial + dispatch`, `executive + export` |
| **Role** | Named bundle of permissions (system or custom) | `Data Analyst`, `City Ops`, `Executive`, or any custom role |
| **User** | Can hold one or more roles | |
| **Super Admin** | Flag on profile; bypasses permission checks, manages everything | |

### 3.2 Resolution rule

A user may do `(module, page, action)` if **any** of their roles has a permission that matches:

1. exact `(module, page, action)`, **or**
2. module-wide `(module, NULL, action)`, **or**
3. the user `is_super_admin = true`.

Default is **deny**.

### 3.3 Seeded system roles (mapped from the existing RBAC switcher)

| Role | Access |
| :--- | :--- |
| **Data Analyst (Admin)** | All dashboard modules, `view` + `export` + `simulate`, Pipeline tab |
| **City Ops** | `executive`, `funnel`, `spatial` (`view` + `dispatch`), `captain_economics` (`view`) |
| **Executive (Read-Only)** | `view` on `executive`, `funnel`, `captain_economics`; `export` brief |

System roles cannot be deleted; their permissions can be edited only by a super admin.

### 3.4 Safety guards

- At least **one super admin** must always exist (block removing/demoting the last one).
- A super admin cannot demote or delete **themselves**.
- Super admin flag is set only in the database or by another super admin via a server action. It is never read from client-supplied data.
- The Supabase **service-role key** is used only in server code, never exposed to the browser.

---

## 4. Database Design (Supabase / Postgres)

```
auth.users (Supabase managed)
profiles          id (fk auth.users), email, full_name, status ('active'|'suspended'),
                  is_super_admin bool, permissions_version int, created_at, last_login_at
roles             id, key (unique), name, description, is_system bool, created_by, created_at
modules           key (pk), name, sort_order
pages             id, module_key (fk), path (unique), name
permissions       id, module_key (fk), page_id (nullable fk), action, unique(module_key, page_id, action)
role_permissions  role_id (fk), permission_id (fk), pk(role_id, permission_id)
user_roles        user_id (fk), role_id (fk), assigned_by, assigned_at, pk(user_id, role_id)
audit_logs        id, actor_id, action, target_type, target_id, before jsonb, after jsonb, created_at
```

Helper SQL functions (security definer):

- `is_super_admin(uid)`
- `has_permission(uid, module, page, action)`
- `get_user_access(uid)` → returns roles + permission list (used by the login hook)

---

## 5. Target Folder Structure

```
/src
  /app
    /(auth)/login, /(auth)/forgot-password
    /(app)/dashboard/{executive,funnel,spatial,captain-economics,policy-sandbox,pipeline}
    /(app)/admin/{users,roles,audit-log}
    /403, /api/...
  /components      ui/, charts/, admin/, layout/
  /lib
    /supabase      client.ts, server.ts, admin.ts, middleware.ts
    /rbac          permissions.ts, guard.ts, registry.ts, hooks.ts
    /validation    zod schemas
  /actions         admin-users.ts, admin-roles.ts
  middleware.ts
/supabase
  /migrations      SQL migrations (versioned)
  /seed.sql
  /tests           RLS tests
/pipeline          existing Python scripts (kept)
/docs
```

---

## 6. Phases

### Phase 0 — Project Setup
**Branch:** `phase-0/project-setup`

**Tasks**
- Create Next.js (App Router, TypeScript, ESLint) project; add Tailwind + shadcn/ui.
- Add Prettier, Husky + lint-staged, commitlint (Conventional Commits).
- Create Supabase project (dev), install `@supabase/supabase-js` and `@supabase/ssr`.
- Set up `.env.local` / `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
- Install Supabase CLI, `supabase init`, link the project.
- Add GitHub Actions: lint + typecheck + build on PR.
- Move existing Python pipeline into `/pipeline`; keep it runnable.

**Definition of Done**
- [ ] `npm run dev` shows a base layout
- [ ] CI is green on a PR
- [ ] `.env.example` committed, real secrets git-ignored

---

### Phase 1 — Supabase Auth & Base Schema
**Branch:** `phase-1/supabase-auth-schema`

**Tasks**
- Migration: `profiles` table + trigger to auto-create a profile on `auth.users` insert.
- Enable email/password auth (optionally Google OAuth later).
- Build `/login`, `/forgot-password`, logout; session handling with `@supabase/ssr`.
- `middleware.ts`: redirect unauthenticated users to `/login`; refresh session.
- Seed the **first super admin** via SQL (documented, one-time).
- Enable RLS on `profiles` (user can read own row; super admin can read all).

**Definition of Done**
- [ ] User can sign up/in/out; protected routes redirect when logged out
- [ ] Profile row auto-created for new users
- [ ] First super admin exists and is flagged in the DB

---

### Phase 2 — RBAC Data Model
**Branch:** `phase-2/rbac-data-model`

**Tasks**
- Migrations for `roles`, `modules`, `pages`, `permissions`, `role_permissions`, `user_roles`.
- Seed: modules, pages, actions → full **permission catalog**, plus the 3 system roles from section 3.3.
- SQL functions: `is_super_admin`, `has_permission`, `get_user_access`.
- RLS on all RBAC tables (read: authenticated; write: super admin only).
- TypeScript types generated with `supabase gen types typescript`.
- Create `/lib/rbac/registry.ts`: one source of truth listing modules → pages → actions (used by the UI role builder and guards).

**Definition of Done**
- [ ] Catalog + system roles seeded by `supabase db reset`
- [ ] SQL tests prove `has_permission` follows the resolution rule (exact, module-wide, super admin, default deny)
- [ ] Generated types committed

---

### Phase 3 — Dashboard Migration to Next.js
**Branch:** `phase-3/dashboard-migration`

**Tasks**
- Build the app shell: sidebar (modules/pages), top bar, user menu.
- Port the 6 tabs to routes: Executive Control, Funnel & Cancellations, H3 Spatial Hex-Grid, Captain Economics & Churn, Policy Sandbox, Pipeline & Data Quality.
- Replace vanilla charts with Recharts components; load `telemetry_summary.json` as a temporary data source (moved to Supabase in Phase 7).
- Port Reposition Incentive Dispatch, Policy Sandbox sliders, Export PDF Brief as isolated components, each tagged with the action it needs (`dispatch`, `simulate`, `export`).
- Remove the old client-side role switcher (replaced by real RBAC in Phase 6).

**Definition of Done**
- [ ] All 6 tabs render with parity to the current dashboard
- [ ] Each page and action is registered in `registry.ts` with its required permission
- [ ] Responsive on laptop and tablet widths

---

### Phase 4 — Admin Panel: User Management
**Branch:** `phase-4/admin-user-management`

**Tasks**
- `/admin/users`: table with name, email, status, roles, last login, created date; search, filter by role/status, pagination, sorting.
- User detail drawer/page: profile info, assigned roles, recent audit entries.
- Actions (server actions, super admin only): invite user by email, suspend/reactivate, resend invite, delete user, toggle super admin.
- Enforce safety guards from 3.4 (last super admin, self-demotion).
- Admin layout with its own nav (`Users`, `Roles`, `Audit Log`).
- Server-side guard: non-super-admins hitting `/admin/*` get **403**.

**Definition of Done**
- [ ] Super admin can invite, list, search, suspend, and delete users
- [ ] Suspended users are blocked at login
- [ ] Non-super-admin gets 403 on all admin routes and actions

---

### Phase 5 — Role Builder (Custom Roles + Assignment)
**Branch:** `phase-5/role-builder`

**Tasks**
- `/admin/roles`: list roles (system badge, user count, permission count).
- Create / edit / duplicate / delete custom roles (system roles: edit permissions only, no delete).
- **Permission matrix UI:** rows = modules and pages, columns = actions; checkboxes with "select all for module" and "select all for action" shortcuts.
- Block deleting a role that is still assigned (or require reassignment first).
- Assign roles to users: from the user detail view (multi-select) and from the role page (add/remove members).
- On any role or assignment change, bump `permissions_version` for affected users.

**Definition of Done**
- [ ] Super admin can create a custom role (e.g. "Regional Manager") with specific pages/modules/actions
- [ ] Role can be assigned to and removed from users
- [ ] Changes persist and the matrix reloads exactly as saved

---

### Phase 6 — Access Enforcement on Login
**Branch:** `phase-6/access-enforcement`

**Tasks**
- **Custom Access Token Hook** (Supabase): on login/token refresh, inject `roles`, `permissions` (compact list) and `permissions_version` into the JWT; block suspended users.
- `middleware.ts`: read JWT claims, map the route to its required permission via `registry.ts`, redirect to `/403` when denied.
- Server-side guard helper `requirePermission(module, page, action)` used in every server component, route handler and server action.
- Client helpers: `usePermissions()` and `<Can module page action>` to hide/disable buttons and menu items. These improve UX only; the real checks happen on the server.
- Sidebar built from the user's permissions, so users see only what they can access.
- Postgres **RLS** on data tables using `has_permission(auth.uid(), ...)` so the database is protected even if app code is bypassed.
- Handle role changes while a user is signed in: compare `permissions_version`; force a session refresh when stale. Keep access-token lifetime short.

**Definition of Done**
- [ ] A user with a custom role sees only the pages/modules/actions granted
- [ ] Direct URL access to a forbidden page returns 403
- [ ] Calling a forbidden server action returns an error, not data
- [ ] Changing a user's role takes effect within the token refresh window (or immediately via forced refresh)
- [ ] The 3 original roles behave like the old switcher

---

### Phase 7 — Data Layer on Supabase
**Branch:** `phase-7/data-layer-supabase`

**Tasks**
- Tables: `ride_telemetry_raw`, `ride_telemetry_clean`, `city_kpis`, `cluster_kpis`, `pipeline_runs` (counts for the 518 → 480 funnel).
- Update Python pipeline to load results into Supabase (service role, run server-side or via CI) instead of only writing JSON/SQLite.
- Create SQL views/RPCs for each dashboard tab (move the 3 CTE queries into Postgres).
- Replace JSON loading in the app with server-side queries.
- RLS on data tables tied to module `view` permissions; add city-level scoping for City Ops if required (e.g. `user_cities` table).
- Caching strategy: Next.js revalidation for heavy aggregates.

**Definition of Done**
- [ ] Dashboard reads entirely from Supabase
- [ ] `python run_pipeline.py --load-db` populates tables idempotently
- [ ] Pipeline & Data Quality tab reads `pipeline_runs`

---

### Phase 8 — Audit, Security Hardening & Testing
**Branch:** `phase-8/audit-security-testing`

**Tasks**
- **Audit log:** record user created/suspended/deleted, role created/edited/deleted, permission changes, role assignments, super-admin toggles, logins (before/after JSON). Add the `/admin/audit-log` viewer with filters and CSV export.
- Security: input validation (Zod) on every action, rate limiting on login/invite, security headers/CSP, confirm no service-role key in client bundles, review all RLS policies.
- Tests:
  - Unit: permission resolution, registry integrity
  - SQL/RLS tests: each role can and cannot read what it should
  - E2E (Playwright): login, create role, assign role, verify restricted user cannot reach a page or action, suspended user blocked
- Error/empty/loading states and accessibility pass on admin screens.

**Definition of Done**
- [ ] Every admin mutation appears in the audit log
- [ ] E2E suite green in CI
- [ ] Security checklist completed and signed off in `/docs/security.md`

---

### Phase 9 — Deployment & Release
**Branch:** `phase-9/deploy-release`

**Tasks**
- Separate Supabase projects: dev / staging / prod; migrations applied via CI (`supabase db push`).
- Deploy to Vercel with env vars per environment; preview deployments per PR.
- Configure auth redirect URLs, email templates (invite, reset), and SMTP.
- Docs: README (architecture, setup, screenshots/GIF), `/docs/rbac.md` (how to add a module/page/action), `/docs/runbook.md` (first super admin, backup, rollback).
- Add a **Key Findings** section and a demo account guide for recruiters (read-only demo role).
- Merge `develop → main`, tag `v1.0.0`.

**Definition of Done**
- [ ] Production URL live with working login and admin panel
- [ ] README has screenshots, live link, and architecture diagram
- [ ] `v1.0.0` tag created on `main`

---

## 7. How to Add a New Module/Page/Action Later

1. Add it to `/lib/rbac/registry.ts`.
2. Add a migration that inserts the new `modules` / `pages` / `permissions` rows.
3. Wrap the route with `requirePermission(...)` and the UI with `<Can ...>`.
4. It automatically appears in the Role Builder matrix, with no UI change needed.

---

## 8. Risks & Mitigations

| Risk | Mitigation |
| :--- | :--- |
| Stale permissions in JWT after a role change | `permissions_version` check + forced refresh + short token lifetime |
| Locking out all admins | Last-super-admin guard + documented SQL recovery in runbook |
| UI-only access checks bypassed | Server guards on every route/action + RLS in the database |
| Permission matrix grows unwieldy | Single registry as source of truth; module-wide permissions as a shortcut |
| Scope creep | Stick to the phase order; later ideas go to a backlog (SSO, per-city scoping, approval workflows) |

---

## 9. Phase Checklist

- [ ] Phase 0 — Project Setup
- [ ] Phase 1 — Supabase Auth & Base Schema
- [ ] Phase 2 — RBAC Data Model
- [ ] Phase 3 — Dashboard Migration
- [ ] Phase 4 — Admin: User Management
- [ ] Phase 5 — Role Builder & Assignment
- [ ] Phase 6 — Access Enforcement on Login
- [ ] Phase 7 — Data Layer on Supabase
- [ ] Phase 8 — Audit, Security & Testing
- [ ] Phase 9 — Deployment & Release
