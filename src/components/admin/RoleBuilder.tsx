"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Edit3,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  assignUserRolesAction,
  createOrUpdateRoleAction,
  deleteRoleAction,
  duplicateRoleAction,
  updateRolePermissionsAction,
  type PermissionGrant,
} from "@/actions/admin-roles";
import {
  RBAC_REGISTRY,
  type ActionKey,
  type ModuleDefinition,
  type ModuleKey,
} from "@/lib/rbac/registry";
import type { Role, UserStatus } from "@/lib/supabase/types";

export interface RoleWithDetails extends Role {
  userCount: number;
  permissionCount: number;
  grants: PermissionGrant[];
}

export interface UserWithRoles {
  id: string;
  email: string;
  full_name: string | null;
  status: UserStatus;
  is_super_admin: boolean;
  permissions_version: number;
  roleIds: string[];
}

interface RoleBuilderProps {
  initialRoles: RoleWithDetails[];
  initialUsers: UserWithRoles[];
}

const ALL_ACTIONS: ActionKey[] = [
  "view",
  "export",
  "dispatch",
  "simulate",
  "manage",
];

const ACTION_LABELS: Record<ActionKey, string> = {
  view: "View",
  export: "Export",
  dispatch: "Dispatch",
  simulate: "Simulate",
  manage: "Manage",
};

function grantKey(
  moduleKey: ModuleKey,
  pagePath: string | null,
  action: ActionKey
): string {
  return `${moduleKey}:${pagePath ?? "*"}:${action}`;
}

function serializeGrants(grants: PermissionGrant[]): string {
  return grants
    .map((g) => grantKey(g.moduleKey, g.pagePath, g.action))
    .sort()
    .join("|");
}

function slugifyKey(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  if (!base || !/^[a-z]/.test(base)) {
    return base ? `role_${base}` : "";
  }
  return base;
}

export function RoleBuilder({ initialRoles, initialUsers }: RoleBuilderProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [roles, setRoles] = useState<RoleWithDetails[]>(initialRoles);
  const [users, setUsers] = useState<UserWithRoles[]>(initialUsers);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    initialRoles[0]?.id ?? ""
  );

  // Sync draft grants when selectedRole changes
  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null,
    [roles, selectedRoleId]
  );

  const [draftGrantsByRole, setDraftGrantsByRole] = useState<
    Record<string, PermissionGrant[]>
  >({});

  const activeGrants: PermissionGrant[] = useMemo(() => {
    if (!selectedRole) return [];
    return draftGrantsByRole[selectedRole.id] ?? selectedRole.grants;
  }, [selectedRole, draftGrantsByRole]);

  const activeGrantSet = useMemo(
    () =>
      new Set(
        activeGrants.map((g) => grantKey(g.moduleKey, g.pagePath, g.action))
      ),
    [activeGrants]
  );

  const hasUnsavedPermissions = useMemo(() => {
    if (!selectedRole) return false;
    return (
      serializeGrants(activeGrants) !== serializeGrants(selectedRole.grants)
    );
  }, [selectedRole, activeGrants]);

  // Feedback banner
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Create/Edit Role Modal state
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleWithDetails | null>(null);
  const [roleNameInput, setRoleNameInput] = useState("");
  const [roleKeyInput, setRoleKeyInput] = useState("");
  const [roleKeyTouched, setRoleKeyTouched] = useState(false);
  const [roleDescInput, setRoleDescInput] = useState("");

  // Delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // User role assignment state
  const [userSearch, setUserSearch] = useState("");
  const [draftUserRoles, setDraftUserRoles] = useState<
    Record<string, string[]>
  >({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  const sortedModules = useMemo(
    () => [...RBAC_REGISTRY].sort((a, b) => a.sortOrder - b.sortOrder),
    []
  );

  function setRoleDraftGrants(roleId: string, nextGrants: PermissionGrant[]) {
    setDraftGrantsByRole((prev) => ({
      ...prev,
      [roleId]: nextGrants,
    }));
  }

  function toggleSingleGrant(
    moduleKey: ModuleKey,
    pagePath: string | null,
    action: ActionKey
  ) {
    if (!selectedRole) return;
    const targetKey = grantKey(moduleKey, pagePath, action);
    const exists = activeGrantSet.has(targetKey);
    const next = exists
      ? activeGrants.filter(
          (g) => grantKey(g.moduleKey, g.pagePath, g.action) !== targetKey
        )
      : [...activeGrants, { moduleKey, pagePath, action }];
    setRoleDraftGrants(selectedRole.id, next);
  }

  function toggleModuleAll(mod: ModuleDefinition) {
    if (!selectedRole) return;
    const allModuleWideSelected = mod.actions.every((action) =>
      activeGrantSet.has(grantKey(mod.key, null, action))
    );

    // Strip existing grants in this module
    const remaining = activeGrants.filter((g) => g.moduleKey !== mod.key);

    if (allModuleWideSelected) {
      setRoleDraftGrants(selectedRole.id, remaining);
    } else {
      const added: PermissionGrant[] = mod.actions.map((action) => ({
        moduleKey: mod.key,
        pagePath: null,
        action,
      }));
      setRoleDraftGrants(selectedRole.id, [...remaining, ...added]);
    }
  }

  function isModuleAllSelected(mod: ModuleDefinition): boolean {
    return mod.actions.every((action) =>
      activeGrantSet.has(grantKey(mod.key, null, action))
    );
  }

  function toggleActionAll(action: ActionKey) {
    if (!selectedRole) return;
    const supportingModules = sortedModules.filter((m) =>
      m.actions.includes(action)
    );
    if (supportingModules.length === 0) return;

    const allSelected = supportingModules.every((m) =>
      activeGrantSet.has(grantKey(m.key, null, action))
    );

    const remaining = activeGrants.filter((g) => g.action !== action);

    if (allSelected) {
      setRoleDraftGrants(selectedRole.id, remaining);
    } else {
      const added: PermissionGrant[] = supportingModules.map((m) => ({
        moduleKey: m.key,
        pagePath: null,
        action,
      }));
      setRoleDraftGrants(selectedRole.id, [...remaining, ...added]);
    }
  }

  function isActionAllSelected(action: ActionKey): boolean {
    const supportingModules = sortedModules.filter((m) =>
      m.actions.includes(action)
    );
    return (
      supportingModules.length > 0 &&
      supportingModules.every((m) =>
        activeGrantSet.has(grantKey(m.key, null, action))
      )
    );
  }

  function openCreateModal() {
    setEditingRole(null);
    setRoleNameInput("");
    setRoleKeyInput("");
    setRoleKeyTouched(false);
    setRoleDescInput("");
    setRoleModalOpen(true);
  }

  function openEditModal(role: RoleWithDetails) {
    setEditingRole(role);
    setRoleNameInput(role.name);
    setRoleKeyInput(role.key);
    setRoleKeyTouched(true);
    setRoleDescInput(role.description ?? "");
    setRoleModalOpen(true);
  }

  function handleRoleModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await createOrUpdateRoleAction({
        id: editingRole?.id,
        key: editingRole?.is_system ? undefined : roleKeyInput || undefined,
        name: roleNameInput,
        description: roleDescInput || null,
      });

      if (!res.ok) {
        setFeedback({ type: "error", message: res.error });
        return;
      }

      if (editingRole) {
        setRoles((prev) =>
          prev.map((r) =>
            r.id === res.data.id ? { ...r, ...res.data } : r
          )
        );
        setFeedback({
          type: "success",
          message: `Updated role "${res.data.name}".`,
        });
      } else {
        const createdWithDetails: RoleWithDetails = {
          ...res.data,
          userCount: 0,
          permissionCount: 0,
          grants: [],
        };
        setRoles((prev) => [...prev, createdWithDetails]);
        setSelectedRoleId(createdWithDetails.id);
        setFeedback({
          type: "success",
          message: `Created custom role "${res.data.name}".`,
        });
      }

      setRoleModalOpen(false);
      router.refresh();
    });
  }

  function handleDuplicateRole(role: RoleWithDetails) {
    setFeedback(null);
    startTransition(async () => {
      const res = await duplicateRoleAction({ sourceRoleId: role.id });
      if (!res.ok) {
        setFeedback({ type: "error", message: res.error });
        return;
      }

      const duplicatedWithDetails: RoleWithDetails = {
        ...res.data,
        userCount: 0,
        permissionCount: role.grants.length,
        grants: [...role.grants],
      };
      setRoles((prev) => [...prev, duplicatedWithDetails]);
      setSelectedRoleId(duplicatedWithDetails.id);
      setFeedback({
        type: "success",
        message: `Duplicated "${role.name}" as "${res.data.name}".`,
      });
      router.refresh();
    });
  }

  function handleDeleteRole(role: RoleWithDetails) {
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteRoleAction(role.id);
      if (!res.ok) {
        setFeedback({ type: "error", message: res.error });
        setConfirmDeleteId(null);
        return;
      }

      const remaining = roles.filter((r) => r.id !== role.id);
      setRoles(remaining);
      if (selectedRoleId === role.id) {
        setSelectedRoleId(remaining[0]?.id ?? "");
      }
      setConfirmDeleteId(null);
      setFeedback({
        type: "success",
        message: `Deleted role "${role.name}".`,
      });
      router.refresh();
    });
  }

  function handleSavePermissions() {
    if (!selectedRole) return;
    setFeedback(null);
    const roleId = selectedRole.id;
    const grantsToSave = activeGrants;

    startTransition(async () => {
      const res = await updateRolePermissionsAction({
        roleId,
        grants: grantsToSave,
      });

      if (!res.ok) {
        setFeedback({ type: "error", message: res.error });
        return;
      }

      setRoles((prev) =>
        prev.map((r) =>
          r.id === roleId
            ? {
                ...r,
                grants: grantsToSave,
                permissionCount: res.data.permissionCount,
              }
            : r
        )
      );
      setDraftGrantsByRole((prev) => {
        const next = { ...prev };
        delete next[roleId];
        return next;
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.roleIds.includes(roleId)
            ? { ...u, permissions_version: u.permissions_version + 1 }
            : u
        )
      );
      setFeedback({
        type: "success",
        message: `Saved ${res.data.permissionCount} permission(s) for "${selectedRole.name}".`,
      });
      router.refresh();
    });
  }

  function handleResetPermissions() {
    if (!selectedRole) return;
    setDraftGrantsByRole((prev) => {
      const next = { ...prev };
      delete next[selectedRole.id];
      return next;
    });
  }

  function toggleUserRoleDraft(user: UserWithRoles, roleId: string) {
    const current = draftUserRoles[user.id] ?? user.roleIds;
    const exists = current.includes(roleId);
    const next = exists
      ? current.filter((id) => id !== roleId)
      : [...current, roleId];
    setDraftUserRoles((prev) => ({ ...prev, [user.id]: next }));
  }

  function handleSaveUserRoles(user: UserWithRoles) {
    const targetRoleIds = draftUserRoles[user.id] ?? user.roleIds;
    setFeedback(null);
    setSavingUserId(user.id);

    startTransition(async () => {
      const res = await assignUserRolesAction({
        userId: user.id,
        roleIds: targetRoleIds,
      });
      setSavingUserId(null);

      if (!res.ok) {
        setFeedback({ type: "error", message: res.error });
        return;
      }

      const savedRoleIds = res.data.roleIds;
      const updatedUsers = users.map((u) =>
        u.id === user.id
          ? {
              ...u,
              roleIds: savedRoleIds,
              permissions_version: u.permissions_version + 1,
            }
          : u
      );
      setUsers(updatedUsers);

      // Recompute userCount per role
      setRoles((prev) =>
        prev.map((r) => ({
          ...r,
          userCount: updatedUsers.filter((u) => u.roleIds.includes(r.id)).length,
        }))
      );

      setDraftUserRoles((prev) => {
        const next = { ...prev };
        delete next[user.id];
        return next;
      });

      setFeedback({
        type: "success",
        message: `Updated roles for ${user.email} (permissions v${
          user.permissions_version + 1
        }).`,
      });
      router.refresh();
    });
  }

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.full_name ?? "").toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
            <Shield className="h-4 w-4" />
            <span>RBAC Administration</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#e6edf7]">
            Role Builder &amp; Assignment
          </h1>
          <p className="mt-1 text-sm text-[#8b9bb4]">
            Configure custom roles, module/page permission matrices, and user
            role assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#0b0f17] shadow-sm shadow-amber-500/20 hover:bg-amber-400 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Custom Role</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="rounded-lg p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Split: Roles List + Permission Matrix */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Role List */}
        <section className="xl:col-span-4 rounded-2xl border border-[#253047] bg-[#121826] p-4 flex flex-col">
          <div className="flex items-center justify-between px-1 pb-3 border-b border-[#253047]">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-[#e6edf7]">
                Roles ({roles.length})
              </h2>
            </div>
            <span className="text-[11px] text-[#64748b]">
              Select to configure
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {roles.map((role) => {
              const isSelected = selectedRole?.id === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    setSelectedRoleId(role.id);
                    setConfirmDeleteId(null);
                  }}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? "border-amber-500/50 bg-amber-500/10"
                      : "border-[#253047] bg-[#192235]/60 hover:border-[#384766] hover:bg-[#192235]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[#e6edf7] truncate">
                          {role.name}
                        </span>
                        {role.is_system ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300">
                            <Lock className="h-2.5 w-2.5" />
                            System
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                            Custom
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#64748b]">
                        {role.key}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-3 text-xs text-[#8b9bb4]">
                    <span>
                      <strong className="text-[#e6edf7]">
                        {role.userCount}
                      </strong>{" "}
                      {role.userCount === 1 ? "user" : "users"}
                    </span>
                    <span className="text-[#384766]">•</span>
                    <span>
                      <strong className="text-[#e6edf7]">
                        {role.permissionCount}
                      </strong>{" "}
                      {role.permissionCount === 1
                        ? "permission"
                        : "permissions"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Selected Role Details & Permission Matrix */}
        <section className="xl:col-span-8 rounded-2xl border border-[#253047] bg-[#121826] p-5">
          {selectedRole ? (
            <div className="space-y-5">
              {/* Role Header */}
              <div className="flex flex-col gap-4 border-b border-[#253047] pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg font-bold text-[#e6edf7]">
                      {selectedRole.name}
                    </h2>
                    {selectedRole.is_system ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                        <Lock className="h-3 w-3" />
                        System Role
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        Custom Role
                      </span>
                    )}
                    <span className="font-mono text-xs text-[#64748b]">
                      {selectedRole.key}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#8b9bb4]">
                    {selectedRole.description || "No description provided."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedRole)}
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#253047] bg-[#192235] px-3 py-1.5 text-xs font-medium text-[#e6edf7] hover:border-amber-500/50 disabled:opacity-50 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateRole(selectedRole)}
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#253047] bg-[#192235] px-3 py-1.5 text-xs font-medium text-[#e6edf7] hover:border-amber-500/50 disabled:opacity-50 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Duplicate</span>
                  </button>

                  {confirmDeleteId === selectedRole.id ? (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-2 py-1">
                      <span className="text-xs text-red-300">Confirm?</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteRole(selectedRole)}
                        disabled={isPending}
                        className="rounded bg-red-500 px-2 py-0.5 text-xs font-semibold text-white hover:bg-red-400 cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-1.5 py-0.5 text-xs text-[#8b9bb4] hover:text-[#e6edf7] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedRole.id)}
                      disabled={
                        isPending ||
                        selectedRole.is_system ||
                        selectedRole.userCount > 0
                      }
                      title={
                        selectedRole.is_system
                          ? "System roles cannot be deleted"
                          : selectedRole.userCount > 0
                            ? "Unassign all users before deleting this role"
                            : "Delete custom role"
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#253047] bg-[#192235] px-3 py-1.5 text-xs font-medium text-red-300 hover:border-red-500/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Matrix Controls */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#e6edf7]">
                    Permission Matrix
                  </h3>
                  <p className="text-xs text-[#8b9bb4]">
                    Toggle module-wide (<code className="text-amber-300">*</code>)
                    or page-specific grants. Module-wide grants automatically
                    cover all pages in that module.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {hasUnsavedPermissions && (
                    <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300">
                      Unsaved changes
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleResetPermissions}
                    disabled={!hasUnsavedPermissions || isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#253047] bg-[#192235] px-3 py-1.5 text-xs font-medium text-[#8b9bb4] hover:text-[#e6edf7] disabled:opacity-40 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePermissions}
                    disabled={!hasUnsavedPermissions || isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-[#0b0f17] hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Permissions</span>
                  </button>
                </div>
              </div>

              {/* Matrix Table */}
              <div className="overflow-x-auto rounded-xl border border-[#253047]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#253047] bg-[#192235]/80">
                      <th className="py-3 px-4 font-semibold text-[#8b9bb4] min-w-[240px]">
                        Module / Page
                      </th>
                      {ALL_ACTIONS.map((action) => {
                        const allChecked = isActionAllSelected(action);
                        return (
                          <th
                            key={action}
                            className="py-2.5 px-3 text-center font-semibold text-[#e6edf7] min-w-[88px]"
                          >
                            <div className="flex flex-col items-center gap-1">
                              <span>{ACTION_LABELS[action]}</span>
                              <button
                                type="button"
                                onClick={() => toggleActionAll(action)}
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                                  allChecked
                                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                    : "bg-[#121826] text-[#8b9bb4] border border-[#253047] hover:text-[#e6edf7]"
                                }`}
                              >
                                {allChecked ? "Clear All" : "Select All"}
                              </button>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#253047]">
                    {sortedModules.map((mod) => {
                      const moduleAllSelected = isModuleAllSelected(mod);
                      return (
                        <React.Fragment key={mod.key}>
                          {/* Module-wide row */}
                          <tr className="bg-[#161e30]/70 hover:bg-[#192235]">
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="font-semibold text-[#e6edf7]">
                                    {mod.name}
                                  </div>
                                  <div className="text-[11px] font-mono text-[#64748b]">
                                    {mod.key}:*
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => toggleModuleAll(mod)}
                                  className={`shrink-0 rounded px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                                    moduleAllSelected
                                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                      : "bg-[#121826] text-[#8b9bb4] border border-[#253047] hover:text-[#e6edf7]"
                                  }`}
                                >
                                  {moduleAllSelected
                                    ? "Clear Module"
                                    : "Select All"}
                                </button>
                              </div>
                            </td>
                            {ALL_ACTIONS.map((action) => {
                              const supported = mod.actions.includes(action);
                              if (!supported) {
                                return (
                                  <td
                                    key={action}
                                    className="py-3 px-3 text-center text-[#384766]"
                                  >
                                    —
                                  </td>
                                );
                              }
                              const checked = activeGrantSet.has(
                                grantKey(mod.key, null, action)
                              );
                              return (
                                <td
                                  key={action}
                                  className="py-3 px-3 text-center"
                                >
                                  <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={checked}
                                    aria-label={`${mod.name} module-wide ${action}`}
                                    onClick={() =>
                                      toggleSingleGrant(mod.key, null, action)
                                    }
                                    className={`inline-flex h-5 w-5 items-center justify-center rounded border transition-colors cursor-pointer ${
                                      checked
                                        ? "border-amber-500 bg-amber-500 text-[#0b0f17]"
                                        : "border-[#384766] bg-[#0b0f17] hover:border-amber-500/60"
                                    }`}
                                  >
                                    {checked && (
                                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                                    )}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>

                          {/* Page-level rows */}
                          {mod.pages.map((pg) => (
                            <tr
                              key={pg.path}
                              className="bg-[#121826] hover:bg-[#192235]/50"
                            >
                              <td className="py-2.5 pl-8 pr-4">
                                <div className="text-[#cbd5e1] font-medium">
                                  {pg.name}
                                </div>
                                <div className="text-[11px] font-mono text-[#64748b]">
                                  {pg.path}
                                </div>
                              </td>
                              {ALL_ACTIONS.map((action) => {
                                const supported = mod.actions.includes(action);
                                if (!supported) {
                                  return (
                                    <td
                                      key={action}
                                      className="py-2.5 px-3 text-center text-[#384766]"
                                    >
                                      —
                                    </td>
                                  );
                                }
                                const inherited = activeGrantSet.has(
                                  grantKey(mod.key, null, action)
                                );
                                const explicit = activeGrantSet.has(
                                  grantKey(mod.key, pg.path, action)
                                );
                                const checked = explicit || inherited;
                                return (
                                  <td
                                    key={action}
                                    className="py-2.5 px-3 text-center"
                                  >
                                    <button
                                      type="button"
                                      role="checkbox"
                                      aria-checked={checked}
                                      aria-label={`${pg.name} ${action}`}
                                      title={
                                        inherited && !explicit
                                          ? "Inherited from module-wide grant"
                                          : undefined
                                      }
                                      onClick={() =>
                                        toggleSingleGrant(
                                          mod.key,
                                          pg.path,
                                          action
                                        )
                                      }
                                      className={`inline-flex h-5 w-5 items-center justify-center rounded border transition-colors cursor-pointer ${
                                        explicit
                                          ? "border-amber-500 bg-amber-500 text-[#0b0f17]"
                                          : inherited
                                            ? "border-amber-500/40 bg-amber-500/20 text-amber-300"
                                            : "border-[#384766] bg-[#0b0f17] hover:border-amber-500/60"
                                      }`}
                                    >
                                      {checked && (
                                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                                      )}
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-[#8b9bb4]">
              No roles found. Create a custom role to get started.
            </div>
          )}
        </section>
      </div>

      {/* Assign Roles to Users Panel */}
      <section className="rounded-2xl border border-[#253047] bg-[#121826] p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#253047] pb-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-[#e6edf7]">
                Assign Roles to Users
              </h2>
              <p className="text-xs text-[#8b9bb4]">
                Saving user roles increments{" "}
                <code className="text-amber-300">permissions_version</code> so
                active sessions pick up changes immediately.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Filter users by name or email..."
              className="w-full rounded-xl border border-[#253047] bg-[#0b0f17] py-2 pl-9 pr-3 text-sm text-[#e6edf7] placeholder:text-[#64748b] focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="divide-y divide-[#253047]">
          {filteredUsers.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#8b9bb4]">
              No users match your search.
            </div>
          ) : (
            filteredUsers.map((user) => {
              const currentRoleIds = draftUserRoles[user.id] ?? user.roleIds;
              const isDirty =
                [...currentRoleIds].sort().join(",") !==
                [...user.roleIds].sort().join(",");
              const isSavingThis = savingUserId === user.id && isPending;

              return (
                <div
                  key={user.id}
                  className="py-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[#e6edf7]">
                        {user.full_name || user.email}
                      </span>
                      {user.is_super_admin && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-purple-300">
                          <ShieldAlert className="h-3 w-3" />
                          Super Admin
                        </span>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          user.status === "active"
                            ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                            : "border border-red-500/30 bg-red-500/10 text-red-300"
                        }`}
                      >
                        {user.status}
                      </span>
                      <span className="rounded bg-[#192235] px-1.5 py-0.5 font-mono text-[10px] text-[#8b9bb4]">
                        v{user.permissions_version}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#64748b]">
                      {user.email}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {roles.map((role) => {
                      const assigned = currentRoleIds.includes(role.id);
                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => toggleUserRoleDraft(user, role.id)}
                          disabled={isPending}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            assigned
                              ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                              : "border-[#253047] bg-[#192235]/60 text-[#8b9bb4] hover:border-[#384766] hover:text-[#e6edf7]"
                          }`}
                        >
                          <span
                            className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded border ${
                              assigned
                                ? "border-amber-500 bg-amber-500 text-[#0b0f17]"
                                : "border-[#475569]"
                            }`}
                          >
                            {assigned && (
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            )}
                          </span>
                          <span>{role.name}</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleSaveUserRoles(user)}
                      disabled={!isDirty || isPending}
                      className="ml-1 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0b0f17] hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{isSavingThis ? "Saving..." : "Save Roles"}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Create / Edit Role Modal */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#253047] bg-[#121826] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#253047] pb-3">
              <h3 className="text-base font-bold text-[#e6edf7]">
                {editingRole ? "Edit Role" : "Create Custom Role"}
              </h3>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="rounded-lg p-1 text-[#8b9bb4] hover:bg-[#192235] hover:text-[#e6edf7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRoleModalSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#8b9bb4] mb-1.5">
                  Role Name
                </label>
                <input
                  type="text"
                  required
                  value={roleNameInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRoleNameInput(val);
                    if (!editingRole && !roleKeyTouched) {
                      setRoleKeyInput(slugifyKey(val));
                    }
                  }}
                  placeholder="e.g. Regional Ops Lead"
                  className="w-full rounded-xl border border-[#253047] bg-[#0b0f17] px-3 py-2 text-sm text-[#e6edf7] placeholder:text-[#64748b] focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#8b9bb4] mb-1.5">
                  Role Key
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingRole?.is_system)}
                  value={roleKeyInput}
                  onChange={(e) => {
                    setRoleKeyTouched(true);
                    setRoleKeyInput(e.target.value.toLowerCase());
                  }}
                  placeholder="e.g. regional_ops_lead"
                  className="w-full rounded-xl border border-[#253047] bg-[#0b0f17] px-3 py-2 font-mono text-sm text-[#e6edf7] placeholder:text-[#64748b] focus:border-amber-500 focus:outline-none disabled:opacity-50"
                />
                {editingRole?.is_system && (
                  <p className="mt-1 text-[11px] text-[#64748b]">
                    System role keys are immutable.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#8b9bb4] mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={roleDescInput}
                  onChange={(e) => setRoleDescInput(e.target.value)}
                  placeholder="Optional summary of what this role can access..."
                  className="w-full rounded-xl border border-[#253047] bg-[#0b0f17] px-3 py-2 text-sm text-[#e6edf7] placeholder:text-[#64748b] focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="rounded-xl border border-[#253047] bg-[#192235] px-4 py-2 text-xs font-semibold text-[#8b9bb4] hover:text-[#e6edf7] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0b0f17] hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                >
                  {isPending
                    ? "Saving..."
                    : editingRole
                      ? "Save Changes"
                      : "Create Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
