import type { UserAccess } from "@/lib/supabase/types";
import type { ActionKey, ModuleKey } from "@/lib/rbac/registry";

/**
 * Mirrors Postgres has_permission(uid, module, page, action):
 * 1. Suspended users are always denied.
 * 2. Active super admins bypass permission checks.
 * 3. Exact match "module:page:action" OR module-wide "module:*:action".
 * 4. Default deny.
 */
export function canPerform(
  access: UserAccess | null | undefined,
  module: ModuleKey | string,
  page: string | null,
  action: ActionKey | string
): boolean {
  if (!access || access.status !== "active") {
    return false;
  }

  if (access.is_super_admin) {
    return true;
  }

  const perms = new Set(access.permissions);
  if (perms.has(`${module}:*:${action}`)) {
    return true;
  }

  if (page && perms.has(`${module}:${page}:${action}`)) {
    return true;
  }

  return false;
}
