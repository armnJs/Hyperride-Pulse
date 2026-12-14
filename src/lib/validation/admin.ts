import { z } from "zod";

export const inviteUserSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name must be at most 120 characters."),
  roleIds: z.array(z.string().uuid("Invalid role ID.")).default([]),
  isSuperAdmin: z.boolean().default(false),
});

export const toggleUserStatusSchema = z.object({
  userId: z.string().uuid("Invalid user ID."),
  status: z.enum(["active", "suspended"]),
});

export const toggleSuperAdminSchema = z.object({
  userId: z.string().uuid("Invalid user ID."),
  isSuperAdmin: z.boolean(),
});

export const deleteUserSchema = z.object({
  userId: z.string().uuid("Invalid user ID."),
});

export const upsertRoleSchema = z.object({
  id: z.string().uuid("Invalid role ID.").optional(),
  key: z
    .string()
    .trim()
    .min(2, "Role key must be at least 2 characters.")
    .max(64, "Role key must be at most 64 characters.")
    .regex(/^[a-z0-9_]+$/, "Role key may only contain lowercase letters, numbers, and underscores."),
  name: z
    .string()
    .trim()
    .min(2, "Role name must be at least 2 characters.")
    .max(80, "Role name must be at most 80 characters."),
  description: z
    .string()
    .trim()
    .max(300, "Description must be at most 300 characters.")
    .optional()
    .nullable(),
  permissionIds: z.array(z.string().uuid("Invalid permission ID.")).default([]),
});

export const assignRolesSchema = z.object({
  userId: z.string().uuid("Invalid user ID."),
  roleIds: z.array(z.string().uuid("Invalid role ID.")),
});

export type InviteUserInput = z.input<typeof inviteUserSchema>;
export type ToggleUserStatusInput = z.infer<typeof toggleUserStatusSchema>;
export type ToggleSuperAdminInput = z.infer<typeof toggleSuperAdminSchema>;
export type DeleteUserInput = z.infer<typeof deleteUserSchema>;
export type UpsertRoleInput = z.input<typeof upsertRoleSchema>;
export type AssignRolesInput = z.infer<typeof assignRolesSchema>;
