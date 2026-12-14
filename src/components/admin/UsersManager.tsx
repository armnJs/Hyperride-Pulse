"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Search,
  Shield,
  ShieldOff,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  deleteUserAction,
  inviteUserAction,
  toggleSuperAdminAction,
  toggleUserStatusAction,
} from "@/actions/admin-users";
import type { UserStatus } from "@/lib/supabase/types";

export interface AdminRoleSummary {
  id: string;
  key: string;
  name: string;
}

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string | null;
  status: UserStatus;
  is_super_admin: boolean;
  created_at: string;
  last_login_at: string | null;
  roles: AdminRoleSummary[];
}

interface UsersManagerProps {
  initialUsers: AdminUserRow[];
  availableRoles: AdminRoleSummary[];
  currentUserId: string;
}

function formatDate(value: string | null): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function UsersManager({
  initialUsers,
  availableRoles,
  currentUserId,
}: UsersManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | UserStatus>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Invite modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteIsSuperAdmin, setInviteIsSuperAdmin] = useState(false);
  const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([]);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);

  const stats = useMemo(() => {
    let active = 0;
    let suspended = 0;
    let superAdmins = 0;
    for (const user of initialUsers) {
      if (user.status === "active") active += 1;
      else suspended += 1;
      if (user.is_super_admin) superAdmins += 1;
    }
    return {
      total: initialUsers.length,
      active,
      suspended,
      superAdmins,
    };
  }, [initialUsers]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return initialUsers.filter((user) => {
      if (statusFilter !== "all" && user.status !== statusFilter) {
        return false;
      }

      if (roleFilter === "super_admin" && !user.is_super_admin) {
        return false;
      } else if (
        roleFilter !== "all" &&
        roleFilter !== "super_admin" &&
        !user.roles.some((r) => r.key === roleFilter)
      ) {
        return false;
      }

      if (!query) return true;
      const nameMatch = (user.full_name ?? "").toLowerCase().includes(query);
      const emailMatch = user.email.toLowerCase().includes(query);
      return nameMatch || emailMatch;
    });
  }, [initialUsers, search, statusFilter, roleFilter]);

  function resetInviteForm() {
    setInviteEmail("");
    setInviteName("");
    setInviteIsSuperAdmin(false);
    setInviteRoleIds([]);
    setInviteError(null);
  }

  function handleToggleInviteRole(roleId: string) {
    setInviteRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
    );
  }

  function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    setFeedback(null);

    startTransition(async () => {
      const res = await inviteUserAction({
        email: inviteEmail,
        fullName: inviteName,
        isSuperAdmin: inviteIsSuperAdmin,
        roleIds: inviteRoleIds,
      });

      if (!res.ok) {
        setInviteError(res.error ?? "Failed to invite user.");
        return;
      }

      setInviteOpen(false);
      resetInviteForm();
      setFeedback({ type: "success", text: `Invitation sent to ${inviteEmail.trim().toLowerCase()}.` });
      router.refresh();
    });
  }

  function handleToggleStatus(user: AdminUserRow) {
    const nextStatus: UserStatus = user.status === "active" ? "suspended" : "active";
    setFeedback(null);

    startTransition(async () => {
      const res = await toggleUserStatusAction({
        userId: user.id,
        status: nextStatus,
      });

      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Failed to update user status." });
        return;
      }

      setFeedback({
        type: "success",
        text: `${user.full_name || user.email} is now ${nextStatus}.`,
      });
      router.refresh();
    });
  }

  function handleToggleSuperAdmin(user: AdminUserRow) {
    const nextValue = !user.is_super_admin;
    setFeedback(null);

    startTransition(async () => {
      const res = await toggleSuperAdminAction({
        userId: user.id,
        isSuperAdmin: nextValue,
      });

      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "Failed to update super admin status.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: nextValue
          ? `Granted Super Admin privileges to ${user.full_name || user.email}.`
          : `Revoked Super Admin privileges from ${user.full_name || user.email}.`,
      });
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setFeedback(null);

    startTransition(async () => {
      const res = await deleteUserAction({ userId: target.id });
      setDeleteTarget(null);

      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "Failed to delete user." });
        return;
      }

      setFeedback({
        type: "success",
        text: `Deleted user ${target.full_name || target.email}.`,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#253047] bg-[#121826] p-4">
          <p className="text-xs font-medium text-[#8b9bb4]">Total Users</p>
          <p className="mt-1 text-2xl font-bold text-[#e6edf7]">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-[#253047] bg-[#121826] p-4">
          <p className="text-xs font-medium text-[#8b9bb4]">Active</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">{stats.active}</p>
        </div>
        <div className="rounded-xl border border-[#253047] bg-[#121826] p-4">
          <p className="text-xs font-medium text-[#8b9bb4]">Suspended</p>
          <p className="mt-1 text-2xl font-bold text-red-400">{stats.suspended}</p>
        </div>
        <div className="rounded-xl border border-[#253047] bg-[#121826] p-4">
          <p className="text-xs font-medium text-[#8b9bb4]">Super Admins</p>
          <p className="mt-1 text-2xl font-bold text-amber-400">{stats.superAdmins}</p>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/40 bg-red-500/10 text-red-300"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-3 rounded p-0.5 hover:bg-white/10"
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search, Filters & Invite CTA */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#253047] bg-[#121826] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9bb4]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              aria-label="Search users"
              className="w-full rounded-lg border border-[#253047] bg-[#0b0f17] py-2 pl-9 pr-3 text-sm text-[#e6edf7] placeholder-[#64748b] focus:border-amber-500 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | UserStatus)}
            aria-label="Filter by status"
            className="rounded-lg border border-[#253047] bg-[#0b0f17] px-3 py-2 text-sm text-[#e6edf7] focus:border-amber-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
            className="rounded-lg border border-[#253047] bg-[#0b0f17] px-3 py-2 text-sm text-[#e6edf7] focus:border-amber-500 focus:outline-none"
          >
            <option value="all">All Roles</option>
            <option value="super_admin">Super Admin</option>
            {availableRoles.map((role) => (
              <option key={role.id} value={role.key}>
                {role.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            resetInviteForm();
            setInviteOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-[#0b0f17] transition hover:bg-amber-400"
        >
          <UserPlus className="h-4 w-4" />
          <span>Invite User</span>
        </button>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-[#253047] bg-[#121826]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#253047] bg-[#0b0f17]/60 text-xs uppercase tracking-wider text-[#8b9bb4]">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Roles</th>
                <th className="px-4 py-3 font-semibold">Last Login</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#253047]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#8b9bb4]">
                    No users match the current filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isSelf = user.id === currentUserId;
                  return (
                    <tr key={user.id} className="transition hover:bg-[#192235]/50">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#e6edf7]">
                            {user.full_name || "Unnamed User"}
                          </span>
                          {isSelf && (
                            <span className="rounded bg-[#253047] px-1.5 py-0.5 text-[10px] font-semibold text-[#8b9bb4]">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#8b9bb4]">{user.email}</div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            user.status === "active"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                              : "border-red-500/30 bg-red-500/10 text-red-400"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              user.status === "active" ? "bg-emerald-400" : "bg-red-400"
                            }`}
                          />
                          {user.status === "active" ? "Active" : "Suspended"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {user.is_super_admin && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
                              <Shield className="h-3 w-3" />
                              Super Admin
                            </span>
                          )}
                          {user.roles.map((role) => (
                            <span
                              key={role.id}
                              className="rounded-md border border-[#253047] bg-[#0b0f17] px-2 py-0.5 text-xs text-[#cbd5e1]"
                            >
                              {role.name}
                            </span>
                          ))}
                          {!user.is_super_admin && user.roles.length === 0 && (
                            <span className="text-xs text-[#64748b]">No roles</span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-[#8b9bb4]">
                        {formatDate(user.last_login_at)}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isPending || (isSelf && user.status === "active")}
                            onClick={() => handleToggleStatus(user)}
                            title={
                              isSelf && user.status === "active"
                                ? "Cannot suspend your own account"
                                : user.status === "active"
                                  ? "Suspend user"
                                  : "Reactivate user"
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              user.status === "active"
                                ? "border-[#253047] bg-[#0b0f17] text-[#cbd5e1] hover:border-red-500/50 hover:text-red-300"
                                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                            }`}
                          >
                            {user.status === "active" ? (
                              <>
                                <Ban className="h-3.5 w-3.5" />
                                <span>Suspend</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Reactivate</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isPending || (isSelf && user.is_super_admin)}
                            onClick={() => handleToggleSuperAdmin(user)}
                            title={
                              isSelf && user.is_super_admin
                                ? "Cannot demote yourself"
                                : user.is_super_admin
                                  ? "Revoke Super Admin"
                                  : "Grant Super Admin"
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              user.is_super_admin
                                ? "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                                : "border-[#253047] bg-[#0b0f17] text-[#cbd5e1] hover:border-amber-500/50 hover:text-amber-300"
                            }`}
                          >
                            {user.is_super_admin ? (
                              <>
                                <ShieldOff className="h-3.5 w-3.5" />
                                <span>Demote</span>
                              </>
                            ) : (
                              <>
                                <Shield className="h-3.5 w-3.5" />
                                <span>Make Admin</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isPending || isSelf}
                            onClick={() => setDeleteTarget(user)}
                            title={isSelf ? "Cannot delete your own account" : "Delete user"}
                            aria-label={`Delete ${user.email}`}
                            className="inline-flex items-center rounded-lg border border-[#253047] bg-[#0b0f17] p-1.5 text-[#8b9bb4] transition hover:border-red-500/50 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite User Modal */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-user-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#253047] bg-[#121826] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="invite-user-title" className="text-base font-bold text-[#e6edf7]">
                Invite Workspace User
              </h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-lg p-1 text-[#8b9bb4] hover:bg-[#192235] hover:text-[#e6edf7]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="invite-full-name"
                  className="mb-1 block text-xs font-semibold text-[#8b9bb4]"
                >
                  Full Name
                </label>
                <input
                  id="invite-full-name"
                  type="text"
                  required
                  minLength={2}
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Priya Nair"
                  className="w-full rounded-lg border border-[#253047] bg-[#0b0f17] px-3 py-2 text-sm text-[#e6edf7] focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-email"
                  className="mb-1 block text-xs font-semibold text-[#8b9bb4]"
                >
                  Work Email
                </label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="priya@hyperride.io"
                  className="w-full rounded-lg border border-[#253047] bg-[#0b0f17] px-3 py-2 text-sm text-[#e6edf7] focus:border-amber-500 focus:outline-none"
                />
              </div>

              {availableRoles.length > 0 && (
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-[#8b9bb4]">
                    Assign Roles
                  </span>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-[#253047] bg-[#0b0f17] p-2.5">
                    {availableRoles.map((role) => (
                      <label
                        key={role.id}
                        className="flex cursor-pointer items-center gap-2 text-xs text-[#e6edf7]"
                      >
                        <input
                          type="checkbox"
                          checked={inviteRoleIds.includes(role.id)}
                          onChange={() => handleToggleInviteRole(role.id)}
                          className="h-3.5 w-3.5 rounded border-[#253047] bg-[#121826] text-amber-500 focus:ring-amber-500"
                        />
                        <span>{role.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#253047] bg-[#0b0f17] px-3 py-2.5 text-xs font-medium text-[#e6edf7]">
                <input
                  type="checkbox"
                  checked={inviteIsSuperAdmin}
                  onChange={(e) => setInviteIsSuperAdmin(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#253047] bg-[#121826] text-amber-500 focus:ring-amber-500"
                />
                <span>Grant Super Admin privileges</span>
              </label>

              {inviteError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {inviteError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="rounded-lg border border-[#253047] bg-[#0b0f17] px-4 py-2 text-xs font-semibold text-[#cbd5e1] hover:bg-[#192235]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-[#0b0f17] hover:bg-amber-400 disabled:opacity-50"
                >
                  {isPending ? "Sending..." : "Send Invite"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#253047] bg-[#121826] p-6 shadow-2xl">
            <h2 id="delete-user-title" className="text-base font-bold text-[#e6edf7]">
              Delete User
            </h2>
            <p className="mt-2 text-xs text-[#8b9bb4]">
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-[#e6edf7]">
                {deleteTarget.full_name || deleteTarget.email}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-[#253047] bg-[#0b0f17] px-4 py-2 text-xs font-semibold text-[#cbd5e1] hover:bg-[#192235]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {isPending ? "Deleting..." : "Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
