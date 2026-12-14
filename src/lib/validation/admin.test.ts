import { describe, expect, it } from "vitest";
import {
  assignRolesSchema,
  deleteUserSchema,
  inviteUserSchema,
  toggleSuperAdminSchema,
  toggleUserStatusSchema,
  upsertRoleSchema,
} from "./admin";

const SAMPLE_UUID = "11111111-1111-4111-8111-111111111111";
const SAMPLE_UUID_2 = "22222222-2222-4222-8222-222222222222";

describe("admin validation schemas", () => {
  it("normalizes and validates inviteUserSchema", () => {
    const parsed = inviteUserSchema.parse({
      email: "  Admin@HyperRide.IO ",
      fullName: "  Priya Nair ",
    });
    expect(parsed).toEqual({
      email: "admin@hyperride.io",
      fullName: "Priya Nair",
      roleIds: [],
      isSuperAdmin: false,
    });
  });

  it("rejects invalid email in inviteUserSchema", () => {
    const res = inviteUserSchema.safeParse({
      email: "not-an-email",
      fullName: "Priya Nair",
    });
    expect(res.success).toBe(false);
  });

  it("validates toggleUserStatusSchema, toggleSuperAdminSchema, deleteUserSchema", () => {
    expect(
      toggleUserStatusSchema.parse({ userId: SAMPLE_UUID, status: "suspended" })
    ).toEqual({ userId: SAMPLE_UUID, status: "suspended" });

    expect(
      toggleSuperAdminSchema.parse({ userId: SAMPLE_UUID, isSuperAdmin: true })
    ).toEqual({ userId: SAMPLE_UUID, isSuperAdmin: true });

    expect(deleteUserSchema.parse({ userId: SAMPLE_UUID })).toEqual({
      userId: SAMPLE_UUID,
    });
  });

  it("validates upsertRoleSchema and assignRolesSchema", () => {
    const role = upsertRoleSchema.parse({
      key: "ops_lead",
      name: "Operations Lead",
      description: "Manages city ops",
      permissionIds: [SAMPLE_UUID],
    });
    expect(role.key).toBe("ops_lead");
    expect(role.permissionIds).toEqual([SAMPLE_UUID]);

    const invalidRole = upsertRoleSchema.safeParse({
      key: "Ops-Lead!",
      name: "Operations Lead",
    });
    expect(invalidRole.success).toBe(false);

    const assigned = assignRolesSchema.parse({
      userId: SAMPLE_UUID,
      roleIds: [SAMPLE_UUID, SAMPLE_UUID_2],
    });
    expect(assigned.roleIds).toHaveLength(2);
  });
});
