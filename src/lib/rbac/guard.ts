import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canPerform } from "@/lib/rbac/permissions";
import type { ActionKey, ModuleKey } from "@/lib/rbac/registry";
import type { UserAccess, UserStatus } from "@/lib/supabase/types";

export interface ServerAccess {
  userId: string;
  email: string | null;
  access: UserAccess;
}

function normalizeUserAccess(raw: unknown): UserAccess {
  const record = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const status: UserStatus = record.status === "suspended" ? "suspended" : "active";

  return {
    is_super_admin: Boolean(record.is_super_admin),
    status,
    permissions_version:
      typeof record.permissions_version === "number" ? record.permissions_version : 1,
    roles: Array.isArray(record.roles)
      ? record.roles.filter((r): r is string => typeof r === "string")
      : [],
    permissions: Array.isArray(record.permissions)
      ? record.permissions.filter((p): p is string => typeof p === "string")
      : [],
  };
}

/**
 * Fetches the authenticated user's RBAC access payload on the server.
 * Returns null if no authenticated user session exists.
 */
export async function getServerAccess(): Promise<ServerAccess | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc("get_user_access", {
    uid: user.id,
  });

  if (!rpcError && rpcData) {
    return {
      userId: user.id,
      email: user.email ?? null,
      access: normalizeUserAccess(rpcData),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("status, is_super_admin, permissions_version")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    access: normalizeUserAccess({
      is_super_admin: profile.is_super_admin,
      status: profile.status,
      permissions_version: profile.permissions_version,
      roles: [],
      permissions: [],
    }),
  };
}

/**
 * Ensures the current request is from an active Super Admin.
 * Redirects to /login if unauthenticated, or /403 if not an active Super Admin.
 */
export async function requireSuperAdmin(): Promise<ServerAccess> {
  const session = await getServerAccess();
  if (!session) {
    redirect("/login");
  }

  if (session.access.status !== "active" || !session.access.is_super_admin) {
    redirect("/403");
  }

  return session;
}

/**
 * Ensures the current user has permission to perform `action` on `module` / `page`.
 * Redirects to /login if unauthenticated, or /403 if denied.
 */
export async function requirePermission(
  module: ModuleKey | string,
  page: string | null,
  action: ActionKey | string
): Promise<ServerAccess> {
  const session = await getServerAccess();
  if (!session) {
    redirect("/login");
  }

  if (!canPerform(session.access, module, page, action)) {
    redirect("/403");
  }

  return session;
}
