import { createAdminClient } from "@/lib/supabase/admin";

export interface AuditLogInput {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

export interface AuditLogRecord {
  id: string;
  actor_id: string | null;
  actor_email?: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  created_at: string;
}

/**
 * Server-only helper to record an immutable audit log entry via the service role.
 * Gracefully no-ops in local dev when Supabase service-role credentials are not configured.
 */
export async function logAuditEvent({
  actorId,
  action,
  targetType,
  targetId = null,
  before = null,
  after = null,
}: AuditLogInput): Promise<void> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.from("audit_logs").insert({
      actor_id: actorId,
      action,
      target_type: targetType,
      target_id: targetId,
      before,
      after,
    });

    if (error) {
      console.warn("[audit] Failed to write audit log:", error.message);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.warn("[audit] Audit logging skipped:", message);
  }
}
