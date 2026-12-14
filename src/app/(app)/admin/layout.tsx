import React from "react";
import { ShieldCheck } from "lucide-react";
import { requireSuperAdmin } from "@/lib/rbac/guard";
import { AdminSubNav } from "@/components/admin/AdminSubNav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#e6edf7]">Super Admin Panel</h1>
            <p className="text-xs text-[#8b9bb4]">
              Manage workspace users, RBAC roles, and administrative audit trails.
            </p>
          </div>
        </div>
      </div>

      <AdminSubNav />

      <div>{children}</div>
    </div>
  );
}
