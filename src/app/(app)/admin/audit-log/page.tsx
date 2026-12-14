import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AuditLogRecord } from "@/lib/audit";
import { AuditLogClient } from "./AuditLogClient";

interface RawAuditLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  created_at: string;
}

export default async function AuditLogPage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return <AuditLogClient initialLogs={[]} isConfigured={false} />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin/audit-log");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_super_admin, status")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_super_admin || profile.status !== "active") {
    redirect("/403");
  }

  const { data: rows } = await supabase
    .from("audit_logs")
    .select("id, actor_id, action, target_type, target_id, before, after, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  const rawLogs = (rows ?? []) as RawAuditLogRow[];
  const actorIds = Array.from(
    new Set(rawLogs.map((row) => row.actor_id).filter((id): id is string => Boolean(id)))
  );

  const emailByActorId = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await supabase
      .from("profiles")
      .select("id, email")
      .in("id", actorIds);

    for (const actor of actors ?? []) {
      if (actor.id && actor.email) {
        emailByActorId.set(actor.id, actor.email);
      }
    }
  }

  const initialLogs: AuditLogRecord[] = rawLogs.map((row) => ({
    ...row,
    actor_email: row.actor_id ? (emailByActorId.get(row.actor_id) ?? null) : null,
  }));

  return <AuditLogClient initialLogs={initialLogs} isConfigured={true} />;
}
