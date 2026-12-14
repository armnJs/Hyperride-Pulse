"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { RBAC_REGISTRY, type ActionKey, type ModuleKey } from "@/lib/rbac/registry";
import type { Role } from "@/lib/supabase/types";

export interface PermissionGrant {
  moduleKey: ModuleKey;
  pagePath: string | null;
  action: ActionKey;
}

export type ActionResult<T = undefined> = T extends undefined
  ? { ok: true } | { ok: false; error: string }
  : { ok: true; data: T } | { ok: false; error: string };

const ROLE_KEY_REGEX = /^[a-z][a-z0-9_-]{1,48}$/;

const createOrUpdateRoleSchema = z.object({
  id: z.string().uuid().optional(),
  key: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      ROLE_KEY_REGEX,
      "Role key must be 2–49 chars, start with a lowercase letter, and use only a-z, 0-9, _ or -."
    )
    .optional(),
  name: z
    .string()
    .trim()
    .min(2, "Role name must be at least 2 characters.")
    .max(80, "Role name must be at most 80 characters."),
  description: z
    .string()
    .trim()
    .max(300, "Description must be at most 300 characters.")
    .nullable()
    .optional(),
});

const grantSchema = z.object({
  moduleKey: z.string(),
  pagePath: z.string().nullable(),
  action: z.string(),
});

async function ensureSuperAdmin(): Promise<{
  admin: ReturnType<typeof createAdminClient>;
  actorId: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Unauthorized: authentication required.");
  }

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, is_super_admin, status")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    !profile.is_super_admin ||
    profile.status !== "active"
  ) {
    throw new Error("Forbidden: active Super Admin privileges required.");
  }

  return { admin, actorId: user.id };
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function slugifyRoleKey(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  if (!base || !/^[a-z]/.test(base)) {
    return `role_${base || "custom"}`;
  }
  return base.length >= 2 ? base : `${base}_role`;
}

function validateGrantAgainstRegistry(grant: {
  moduleKey: string;
  pagePath: string | null;
  action: string;
}): PermissionGrant | null {
  const mod = RBAC_REGISTRY.find((m) => m.key === grant.moduleKey);
  if (!mod) return null;

  if (!mod.actions.includes(grant.action as ActionKey)) {
    return null;
  }

  if (grant.pagePath !== null) {
    const pageExists = mod.pages.some((p) => p.path === grant.pagePath);
    if (!pageExists) return null;
  }

  return {
    moduleKey: mod.key,
    pagePath: grant.pagePath,
    action: grant.action as ActionKey,
  };
}

async function bumpUsersPermissionsVersion(
  admin: ReturnType<typeof createAdminClient>,
  userIds: string[]
): Promise<void> {
  const uniqueIds = Array.from(new Set(userIds));
  if (uniqueIds.length === 0) return;

  const { data: profiles, error: fetchError } = await admin
    .from("profiles")
    .select("id, permissions_version")
    .in("id", uniqueIds);

  if (fetchError) {
    throw new Error(`Failed to fetch user versions: ${fetchError.message}`);
  }

  for (const profile of profiles ?? []) {
    const nextVersion = (profile.permissions_version ?? 1) + 1;
    const { error: updateError } = await admin
      .from("profiles")
      .update({ permissions_version: nextVersion })
      .eq("id", profile.id);

    if (updateError) {
      throw new Error(
        `Failed to bump permissions_version for user ${profile.id}: ${updateError.message}`
      );
    }
  }
}

export async function createOrUpdateRoleAction(input: {
  id?: string;
  key?: string;
  name: string;
  description?: string | null;
}): Promise<ActionResult<Role>> {
  try {
    const { admin, actorId } = await ensureSuperAdmin();
    const parsed = createOrUpdateRoleSchema.safeParse(input);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid role payload.",
      };
    }

    const { id, key, name, description } = parsed.data;
    const normalizedDescription = description ? description : null;

    if (id) {
      const { data: existing, error: findError } = await admin
        .from("roles")
        .select("*")
        .eq("id", id)
        .single();

      if (findError || !existing) {
        return { ok: false, error: "Role not found." };
      }

      if (existing.is_system && key && key !== existing.key) {
        return {
          ok: false,
          error: "System role keys cannot be modified.",
        };
      }

      const updatePayload: Partial<Role> = {
        name,
        description: normalizedDescription,
      };
      if (!existing.is_system && key) {
        updatePayload.key = key;
      }

      const { data: updated, error: updateError } = await admin
        .from("roles")
        .update(updatePayload)
        .eq("id", id)
        .select("*")
        .single();

      if (updateError || !updated) {
        return {
          ok: false,
          error: updateError?.message ?? "Failed to update role.",
        };
      }

      revalidatePath("/admin/roles");
      return { ok: true, data: updated as Role };
    }

    const resolvedKey = key ?? slugifyRoleKey(name);
    if (!ROLE_KEY_REGEX.test(resolvedKey)) {
      return {
        ok: false,
        error:
          "Generated role key is invalid. Please specify a valid lowercase key.",
      };
    }

    const { data: duplicate } = await admin
      .from("roles")
      .select("id")
      .eq("key", resolvedKey)
      .maybeSingle();

    if (duplicate) {
      return {
        ok: false,
        error: `A role with key "${resolvedKey}" already exists.`,
      };
    }

    const { data: created, error: createError } = await admin
      .from("roles")
      .insert({
        key: resolvedKey,
        name,
        description: normalizedDescription,
        is_system: false,
        created_by: actorId,
      })
      .select("*")
      .single();

    if (createError || !created) {
      return {
        ok: false,
        error: createError?.message ?? "Failed to create role.",
      };
    }

    revalidatePath("/admin/roles");
    return { ok: true, data: created as Role };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, "Failed to save role.") };
  }
}

export async function duplicateRoleAction(input: {
  sourceRoleId: string;
  newName?: string;
  newKey?: string;
}): Promise<ActionResult<Role>> {
  try {
    const { admin, actorId } = await ensureSuperAdmin();

    const idCheck = z.string().uuid().safeParse(input.sourceRoleId);
    if (!idCheck.success) {
      return { ok: false, error: "Invalid source role ID." };
    }

    const { data: sourceRole, error: sourceError } = await admin
      .from("roles")
      .select("*")
      .eq("id", input.sourceRoleId)
      .single();

    if (sourceError || !sourceRole) {
      return { ok: false, error: "Source role not found." };
    }

    const targetName = input.newName?.trim() || `${sourceRole.name} (Copy)`;
    let candidateKey = input.newKey?.trim().toLowerCase() || `${sourceRole.key}_copy`;

    if (!ROLE_KEY_REGEX.test(candidateKey)) {
      candidateKey = slugifyRoleKey(targetName);
    }

    // Ensure unique key by appending numeric suffix if needed
    const { data: existingKeys } = await admin
      .from("roles")
      .select("key")
      .like("key", `${candidateKey}%`);

    const usedKeys = new Set((existingKeys ?? []).map((r) => r.key));
    let finalKey = candidateKey;
    let suffix = 2;
    while (usedKeys.has(finalKey)) {
      finalKey = `${candidateKey.slice(0, 42)}_${suffix}`;
      suffix += 1;
    }

    const { data: duplicated, error: createError } = await admin
      .from("roles")
      .insert({
        key: finalKey,
        name: targetName,
        description: sourceRole.description,
        is_system: false,
        created_by: actorId,
      })
      .select("*")
      .single();

    if (createError || !duplicated) {
      return {
        ok: false,
        error: createError?.message ?? "Failed to duplicate role.",
      };
    }

    const { data: sourcePerms, error: permsError } = await admin
      .from("role_permissions")
      .select("permission_id")
      .eq("role_id", sourceRole.id);

    if (permsError) {
      return { ok: false, error: permsError.message };
    }

    if (sourcePerms && sourcePerms.length > 0) {
      const rows = sourcePerms.map((p) => ({
        role_id: duplicated.id,
        permission_id: p.permission_id,
      }));
      const { error: insertPermsError } = await admin
        .from("role_permissions")
        .insert(rows);

      if (insertPermsError) {
        return { ok: false, error: insertPermsError.message };
      }
    }

    revalidatePath("/admin/roles");
    return { ok: true, data: duplicated as Role };
  } catch (err) {
    return {
      ok: false,
      error: getErrorMessage(err, "Failed to duplicate role."),
    };
  }
}

export async function deleteRoleAction(
  roleId: string
): Promise<ActionResult> {
  try {
    const { admin } = await ensureSuperAdmin();

    const idCheck = z.string().uuid().safeParse(roleId);
    if (!idCheck.success) {
      return { ok: false, error: "Invalid role ID." };
    }

    const { data: role, error: roleError } = await admin
      .from("roles")
      .select("id, name, is_system")
      .eq("id", roleId)
      .single();

    if (roleError || !role) {
      return { ok: false, error: "Role not found." };
    }

    if (role.is_system) {
      return {
        ok: false,
        error: `System role "${role.name}" cannot be deleted.`,
      };
    }

    const { count, error: countError } = await admin
      .from("user_roles")
      .select("user_id", { count: "exact", head: true })
      .eq("role_id", roleId);

    if (countError) {
      return { ok: false, error: countError.message };
    }

    if (count && count > 0) {
      return {
        ok: false,
        error: `Cannot delete "${role.name}" while it is assigned to ${count} user${
          count === 1 ? "" : "s"
        }.`,
      };
    }

    const { error: deleteError } = await admin
      .from("roles")
      .delete()
      .eq("id", roleId);

    if (deleteError) {
      return { ok: false, error: deleteError.message };
    }

    revalidatePath("/admin/roles");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, "Failed to delete role.") };
  }
}

export async function updateRolePermissionsAction(input: {
  roleId: string;
  grants: PermissionGrant[];
}): Promise<ActionResult<{ permissionCount: number }>> {
  try {
    const { admin } = await ensureSuperAdmin();

    const idCheck = z.string().uuid().safeParse(input.roleId);
    if (!idCheck.success) {
      return { ok: false, error: "Invalid role ID." };
    }

    const parsedGrants = z.array(grantSchema).safeParse(input.grants);
    if (!parsedGrants.success) {
      return { ok: false, error: "Invalid permissions payload." };
    }

    const { data: role, error: roleError } = await admin
      .from("roles")
      .select("id")
      .eq("id", input.roleId)
      .single();

    if (roleError || !role) {
      return { ok: false, error: "Role not found." };
    }

    // Validate & deduplicate grants against RBAC_REGISTRY
    const dedupedMap = new Map<string, PermissionGrant>();
    for (const rawGrant of parsedGrants.data) {
      const valid = validateGrantAgainstRegistry(rawGrant);
      if (!valid) {
        return {
          ok: false,
          error: `Invalid permission grant: ${rawGrant.moduleKey}:${rawGrant.pagePath ?? "*"}:${rawGrant.action}`,
        };
      }
      const key = `${valid.moduleKey}:${valid.pagePath ?? "*"}:${valid.action}`;
      dedupedMap.set(key, valid);
    }
    const validGrants = Array.from(dedupedMap.values());

    // Fetch pages and existing permissions
    const [{ data: dbPages, error: pagesError }, { data: dbPerms, error: permsError }] =
      await Promise.all([
        admin.from("pages").select("id, module_key, path"),
        admin.from("permissions").select("id, module_key, page_id, action"),
      ]);

    if (pagesError) {
      return { ok: false, error: pagesError.message };
    }
    if (permsError) {
      return { ok: false, error: permsError.message };
    }

    const pageIdByPath = new Map<string, string>();
    for (const pg of dbPages ?? []) {
      pageIdByPath.set(pg.path, pg.id);
    }

    const permIdByTuple = new Map<string, string>();
    for (const perm of dbPerms ?? []) {
      permIdByTuple.set(
        `${perm.module_key}:${perm.page_id ?? "NULL"}:${perm.action}`,
        perm.id
      );
    }

    const targetPermissionIds: string[] = [];

    for (const grant of validGrants) {
      let pageId: string | null = null;
      if (grant.pagePath !== null) {
        pageId = pageIdByPath.get(grant.pagePath) ?? null;
        if (!pageId) {
          // Ensure page exists in public.pages if registry has it
          const modDef = RBAC_REGISTRY.find((m) => m.key === grant.moduleKey);
          const pageDef = modDef?.pages.find((p) => p.path === grant.pagePath);
          const { data: insertedPage, error: insertPageError } = await admin
            .from("pages")
            .upsert(
              {
                module_key: grant.moduleKey,
                path: grant.pagePath,
                name: pageDef?.name ?? grant.pagePath,
              },
              { onConflict: "path" }
            )
            .select("id, path")
            .single();

          if (insertPageError || !insertedPage) {
            return {
              ok: false,
              error:
                insertPageError?.message ??
                `Failed to resolve page ${grant.pagePath}.`,
            };
          }
          pageId = insertedPage.id;
          pageIdByPath.set(insertedPage.path, insertedPage.id);
        }
      }

      const tupleKey = `${grant.moduleKey}:${pageId ?? "NULL"}:${grant.action}`;
      let permissionId = permIdByTuple.get(tupleKey);

      if (!permissionId) {
        const { data: insertedPerm, error: insertPermError } = await admin
          .from("permissions")
          .insert({
            module_key: grant.moduleKey,
            page_id: pageId,
            action: grant.action,
          })
          .select("id")
          .single();

        if (insertPermError || !insertedPerm) {
          // Handle potential race condition by re-querying
          const query = admin
            .from("permissions")
            .select("id")
            .eq("module_key", grant.moduleKey)
            .eq("action", grant.action);

          const { data: refetched } =
            pageId === null
              ? await query.is("page_id", null).maybeSingle()
              : await query.eq("page_id", pageId).maybeSingle();

          if (!refetched) {
            return {
              ok: false,
              error:
                insertPermError?.message ?? "Failed to create permission row.",
            };
          }
          permissionId = String(refetched.id);
        } else {
          permissionId = String(insertedPerm.id);
        }

        permIdByTuple.set(tupleKey, permissionId);
      }

      if (!permissionId) {
        return { ok: false, error: "Failed to resolve permission ID." };
      }

      targetPermissionIds.push(permissionId);
    }

    // Replace role_permissions for this role
    const { error: deleteError } = await admin
      .from("role_permissions")
      .delete()
      .eq("role_id", input.roleId);

    if (deleteError) {
      return { ok: false, error: deleteError.message };
    }

    if (targetPermissionIds.length > 0) {
      const rows = targetPermissionIds.map((permissionId) => ({
        role_id: input.roleId,
        permission_id: permissionId,
      }));
      const { error: insertError } = await admin
        .from("role_permissions")
        .insert(rows);

      if (insertError) {
        return { ok: false, error: insertError.message };
      }
    }

    // Bump permissions_version on all users assigned to this role
    const { data: affectedUsers, error: affectedError } = await admin
      .from("user_roles")
      .select("user_id")
      .eq("role_id", input.roleId);

    if (affectedError) {
      return { ok: false, error: affectedError.message };
    }

    await bumpUsersPermissionsVersion(
      admin,
      (affectedUsers ?? []).map((u) => u.user_id)
    );

    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
    return { ok: true, data: { permissionCount: targetPermissionIds.length } };
  } catch (err) {
    return {
      ok: false,
      error: getErrorMessage(err, "Failed to update role permissions."),
    };
  }
}

export async function assignUserRolesAction(input: {
  userId: string;
  roleIds: string[];
}): Promise<ActionResult<{ roleIds: string[] }>> {
  try {
    const { admin, actorId } = await ensureSuperAdmin();

    const userCheck = z.string().uuid().safeParse(input.userId);
    if (!userCheck.success) {
      return { ok: false, error: "Invalid user ID." };
    }

    const rolesCheck = z.array(z.string().uuid()).safeParse(input.roleIds);
    if (!rolesCheck.success) {
      return { ok: false, error: "Invalid role IDs." };
    }

    const uniqueRoleIds = Array.from(new Set(rolesCheck.data));

    const { data: targetUser, error: userError } = await admin
      .from("profiles")
      .select("id")
      .eq("id", input.userId)
      .single();

    if (userError || !targetUser) {
      return { ok: false, error: "User not found." };
    }

    if (uniqueRoleIds.length > 0) {
      const { data: validRoles, error: validRolesError } = await admin
        .from("roles")
        .select("id")
        .in("id", uniqueRoleIds);

      if (validRolesError) {
        return { ok: false, error: validRolesError.message };
      }

      if ((validRoles ?? []).length !== uniqueRoleIds.length) {
        return {
          ok: false,
          error: "One or more selected roles no longer exist.",
        };
      }
    }

    const { error: deleteError } = await admin
      .from("user_roles")
      .delete()
      .eq("user_id", input.userId);

    if (deleteError) {
      return { ok: false, error: deleteError.message };
    }

    if (uniqueRoleIds.length > 0) {
      const rows = uniqueRoleIds.map((roleId) => ({
        user_id: input.userId,
        role_id: roleId,
        assigned_by: actorId,
      }));
      const { error: insertError } = await admin
        .from("user_roles")
        .insert(rows);

      if (insertError) {
        return { ok: false, error: insertError.message };
      }
    }

    await bumpUsersPermissionsVersion(admin, [input.userId]);

    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
    return { ok: true, data: { roleIds: uniqueRoleIds } };
  } catch (err) {
    return {
      ok: false,
      error: getErrorMessage(err, "Failed to assign roles to user."),
    };
  }
}
