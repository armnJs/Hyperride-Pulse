import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  RoleBuilder,
  type RoleWithDetails,
  type UserWithRoles,
} from "@/components/admin/RoleBuilder";
import type { PermissionGrant } from "@/actions/admin-roles";
import type { ActionKey, ModuleKey } from "@/lib/rbac/registry";
import type { Profile, Role } from "@/lib/supabase/types";

export default async function AdminRolesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const admin = createAdminClient();

  const { data: currentProfile } = await admin
    .from("profiles")
    .select("id, is_super_admin, status")
    .eq("id", user.id)
    .single();

  if (
    !currentProfile ||
    !currentProfile.is_super_admin ||
    currentProfile.status !== "active"
  ) {
    redirect("/403");
  }

  const [
    { data: rolesData, error: rolesError },
    { data: pagesData, error: pagesError },
    { data: permissionsData, error: permsError },
    { data: rolePermsData, error: rolePermsError },
    { data: userRolesData, error: userRolesError },
    { data: profilesData, error: profilesError },
  ] = await Promise.all([
    admin
      .from("roles")
      .select("*")
      .order("is_system", { ascending: false })
      .order("created_at", { ascending: true }),
    admin.from("pages").select("id, module_key, path, name"),
    admin.from("permissions").select("id, module_key, page_id, action"),
    admin.from("role_permissions").select("role_id, permission_id"),
    admin.from("user_roles").select("user_id, role_id"),
    admin
      .from("profiles")
      .select(
        "id, email, full_name, status, is_super_admin, permissions_version"
      )
      .order("created_at", { ascending: true }),
  ]);

  if (
    rolesError ||
    pagesError ||
    permsError ||
    rolePermsError ||
    userRolesError ||
    profilesError
  ) {
    const firstErr =
      rolesError ??
      pagesError ??
      permsError ??
      rolePermsError ??
      userRolesError ??
      profilesError;
    throw new Error(firstErr?.message ?? "Failed to load RBAC configuration.");
  }

  const pagePathById = new Map<string, string>();
  for (const pg of pagesData ?? []) {
    pagePathById.set(pg.id, pg.path);
  }

  const grantByPermId = new Map<string, PermissionGrant>();
  for (const perm of permissionsData ?? []) {
    grantByPermId.set(perm.id, {
      moduleKey: perm.module_key as ModuleKey,
      pagePath: perm.page_id ? (pagePathById.get(perm.page_id) ?? null) : null,
      action: perm.action as ActionKey,
    });
  }

  const grantsByRoleId = new Map<string, PermissionGrant[]>();
  for (const rp of rolePermsData ?? []) {
    const grant = grantByPermId.get(rp.permission_id);
    if (!grant) continue;
    const list = grantsByRoleId.get(rp.role_id) ?? [];
    list.push(grant);
    grantsByRoleId.set(rp.role_id, list);
  }

  const userCountByRoleId = new Map<string, number>();
  const roleIdsByUserId = new Map<string, string[]>();
  for (const ur of userRolesData ?? []) {
    userCountByRoleId.set(
      ur.role_id,
      (userCountByRoleId.get(ur.role_id) ?? 0) + 1
    );
    const list = roleIdsByUserId.get(ur.user_id) ?? [];
    list.push(ur.role_id);
    roleIdsByUserId.set(ur.user_id, list);
  }

  const rolesWithDetails: RoleWithDetails[] = ((rolesData ?? []) as Role[]).map(
    (role) => {
      const grants = grantsByRoleId.get(role.id) ?? [];
      return {
        ...role,
        userCount: userCountByRoleId.get(role.id) ?? 0,
        permissionCount: grants.length,
        grants,
      };
    }
  );

  const usersWithRoles: UserWithRoles[] = (
    (profilesData ?? []) as Pick<
      Profile,
      | "id"
      | "email"
      | "full_name"
      | "status"
      | "is_super_admin"
      | "permissions_version"
    >[]
  ).map((p) => ({
    ...p,
    roleIds: roleIdsByUserId.get(p.id) ?? [],
  }));

  return (
    <RoleBuilder
      initialRoles={rolesWithDetails}
      initialUsers={usersWithRoles}
    />
  );
}
