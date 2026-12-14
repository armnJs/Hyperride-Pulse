"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/rbac/guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  deleteUserSchema,
  inviteUserSchema,
  toggleSuperAdminSchema,
  toggleUserStatusSchema,
  type DeleteUserInput,
  type InviteUserInput,
  type ToggleSuperAdminInput,
  type ToggleUserStatusInput,
} from "@/lib/validation/admin";

export interface AdminActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface TargetProfile {
  id: string;
  status: string;
  is_super_admin: boolean;
  permissions_version: number;
}

async function getTargetProfile(
  admin: ReturnType<typeof createAdminClient>,
  userId: string
): Promise<{ profile: TargetProfile | null; error?: string }> {
  const { data, error } = await admin
    .from("profiles")
    .select("id, status, is_super_admin, permissions_version")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    return { profile: null, error: error.message };
  }
  if (!data) {
    return { profile: null, error: "User profile not found." };
  }
  return { profile: data as TargetProfile };
}

async function ensureNotLastActiveSuperAdmin(
  admin: ReturnType<typeof createAdminClient>,
  target: TargetProfile,
  errorMessage: string
): Promise<string | null> {
  if (!target.is_super_admin || target.status !== "active") {
    return null;
  }

  const { count, error } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("is_super_admin", true)
    .eq("status", "active");

  if (error) {
    return error.message;
  }

  if ((count ?? 0) <= 1) {
    return errorMessage;
  }

  return null;
}

export async function inviteUserAction(
  input: InviteUserInput
): Promise<AdminActionResult<{ userId: string }>> {
  const actor = await requireSuperAdmin();

  const parsed = inviteUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid invite payload." };
  }

  const { email, fullName, roleIds, isSuperAdmin } = parsed.data;
  const admin = createAdminClient();

  const { data: inviteData, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
  });

  if (inviteError || !inviteData.user) {
    return { ok: false, error: inviteError?.message ?? "Failed to send user invitation." };
  }

  const invitedUserId = inviteData.user.id;

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: invitedUserId,
      email,
      full_name: fullName,
      status: "active",
      is_super_admin: isSuperAdmin,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    return { ok: false, error: profileError.message };
  }

  if (roleIds.length > 0) {
    const roleRows = roleIds.map((roleId) => ({
      user_id: invitedUserId,
      role_id: roleId,
      assigned_by: actor.userId,
    }));

    const { error: roleError } = await admin
      .from("user_roles")
      .upsert(roleRows, { onConflict: "user_id,role_id" });

    if (roleError) {
      return { ok: false, error: roleError.message };
    }
  }

  revalidatePath("/admin/users");
  return { ok: true, data: { userId: invitedUserId } };
}

export async function toggleUserStatusAction(
  input: ToggleUserStatusInput
): Promise<AdminActionResult> {
  const actor = await requireSuperAdmin();

  const parsed = toggleUserStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid status payload." };
  }

  const { userId, status } = parsed.data;

  if (userId === actor.userId && status === "suspended") {
    return { ok: false, error: "You cannot suspend your own account." };
  }

  const admin = createAdminClient();
  const { profile, error: fetchError } = await getTargetProfile(admin, userId);
  if (!profile) {
    return { ok: false, error: fetchError ?? "User not found." };
  }

  if (status === "suspended") {
    const guardError = await ensureNotLastActiveSuperAdmin(
      admin,
      profile,
      "Cannot suspend the last active super admin."
    );
    if (guardError) {
      return { ok: false, error: guardError };
    }
  }

  const { error: updateError } = await admin
    .from("profiles")
    .update({
      status,
      permissions_version: profile.permissions_version + 1,
    })
    .eq("id", userId);

  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function toggleSuperAdminAction(
  input: ToggleSuperAdminInput
): Promise<AdminActionResult> {
  const actor = await requireSuperAdmin();

  const parsed = toggleSuperAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid super admin payload." };
  }

  const { userId, isSuperAdmin } = parsed.data;

  if (userId === actor.userId && !isSuperAdmin) {
    return { ok: false, error: "You cannot remove your own super admin privileges." };
  }

  const admin = createAdminClient();
  const { profile, error: fetchError } = await getTargetProfile(admin, userId);
  if (!profile) {
    return { ok: false, error: fetchError ?? "User not found." };
  }

  if (!isSuperAdmin) {
    const guardError = await ensureNotLastActiveSuperAdmin(
      admin,
      profile,
      "Cannot demote the last active super admin."
    );
    if (guardError) {
      return { ok: false, error: guardError };
    }
  }

  const { error: updateError } = await admin
    .from("profiles")
    .update({
      is_super_admin: isSuperAdmin,
      permissions_version: profile.permissions_version + 1,
    })
    .eq("id", userId);

  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function deleteUserAction(input: DeleteUserInput): Promise<AdminActionResult> {
  const actor = await requireSuperAdmin();

  const parsed = deleteUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid delete payload." };
  }

  const { userId } = parsed.data;

  if (userId === actor.userId) {
    return { ok: false, error: "You cannot delete your own account." };
  }

  const admin = createAdminClient();
  const { profile, error: fetchError } = await getTargetProfile(admin, userId);
  if (!profile) {
    return { ok: false, error: fetchError ?? "User not found." };
  }

  const guardError = await ensureNotLastActiveSuperAdmin(
    admin,
    profile,
    "Cannot delete the last active super admin."
  );
  if (guardError) {
    return { ok: false, error: guardError };
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    return { ok: false, error: deleteError.message };
  }

  revalidatePath("/admin/users");
  return { ok: true };
}
