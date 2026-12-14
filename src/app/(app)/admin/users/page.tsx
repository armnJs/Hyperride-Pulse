import { requireSuperAdmin } from "@/lib/rbac/guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  UsersManager,
  type AdminRoleSummary,
  type AdminUserRow,
} from "@/components/admin/UsersManager";
import type { UserStatus } from "@/lib/supabase/types";

export default async function AdminUsersPage() {
  const session = await requireSuperAdmin();
  const admin = createAdminClient();

  const [profilesRes, rolesRes, userRolesRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, full_name, status, is_super_admin, created_at, last_login_at")
      .order("created_at", { ascending: false }),
    admin.from("roles").select("id, key, name").order("name", { ascending: true }),
    admin.from("user_roles").select("user_id, role_id"),
  ]);

  const loadError =
    profilesRes.error?.message ?? rolesRes.error?.message ?? userRolesRes.error?.message ?? null;

  if (loadError) {
    return (
      <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
        Failed to load admin users: {loadError}
      </div>
    );
  }

  const availableRoles: AdminRoleSummary[] = (rolesRes.data ?? []).map((r) => ({
    id: String(r.id),
    key: String(r.key),
    name: String(r.name),
  }));

  const roleById = new Map<string, AdminRoleSummary>(availableRoles.map((r) => [r.id, r]));

  const rolesByUserId = new Map<string, AdminRoleSummary[]>();
  for (const row of userRolesRes.data ?? []) {
    const userId = String(row.user_id);
    const role = roleById.get(String(row.role_id));
    if (!role) continue;
    const existing = rolesByUserId.get(userId) ?? [];
    existing.push(role);
    rolesByUserId.set(userId, existing);
  }

  const users: AdminUserRow[] = (profilesRes.data ?? []).map((p) => {
    const status: UserStatus = p.status === "suspended" ? "suspended" : "active";
    return {
      id: String(p.id),
      email: String(p.email),
      full_name: p.full_name ? String(p.full_name) : null,
      status,
      is_super_admin: Boolean(p.is_super_admin),
      created_at: String(p.created_at),
      last_login_at: p.last_login_at ? String(p.last_login_at) : null,
      roles: rolesByUserId.get(String(p.id)) ?? [],
    };
  });

  return (
    <UsersManager
      initialUsers={users}
      availableRoles={availableRoles}
      currentUserId={session.userId}
    />
  );
}
