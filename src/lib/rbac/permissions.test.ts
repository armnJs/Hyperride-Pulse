import { describe, expect, it } from "vitest";
import { canPerform } from "./permissions";
import { findRouteRequirement, RBAC_REGISTRY } from "./registry";
import type { UserAccess } from "@/lib/supabase/types";

describe("canPerform permission resolution", () => {
  it("denies null or suspended users", () => {
    const suspended: UserAccess = {
      is_super_admin: true,
      status: "suspended",
      permissions_version: 1,
      roles: ["data_analyst"],
      permissions: ["executive:*:view"],
    };
    expect(canPerform(null, "executive", "/dashboard/executive", "view")).toBe(false);
    expect(canPerform(suspended, "executive", "/dashboard/executive", "view")).toBe(false);
  });

  it("allows active super admin everywhere", () => {
    const admin: UserAccess = {
      is_super_admin: true,
      status: "active",
      permissions_version: 1,
      roles: [],
      permissions: [],
    };
    expect(canPerform(admin, "admin", "/admin/users", "manage")).toBe(true);
    expect(canPerform(admin, "policy_sandbox", "/dashboard/policy-sandbox", "simulate")).toBe(true);
  });

  it("matches exact page or module-wide wildcard", () => {
    const cityOps: UserAccess = {
      is_super_admin: false,
      status: "active",
      permissions_version: 1,
      roles: ["city_ops"],
      permissions: ["spatial:*:view", "spatial:*:dispatch", "executive:/dashboard/executive:view"],
    };
    expect(canPerform(cityOps, "spatial", "/dashboard/spatial", "view")).toBe(true);
    expect(canPerform(cityOps, "spatial", "/dashboard/spatial", "dispatch")).toBe(true);
    expect(canPerform(cityOps, "executive", "/dashboard/executive", "view")).toBe(true);
    expect(canPerform(cityOps, "executive", "/dashboard/executive", "export")).toBe(false);
    expect(canPerform(cityOps, "policy_sandbox", "/dashboard/policy-sandbox", "simulate")).toBe(false);
  });
});

describe("RBAC_REGISTRY integrity", () => {
  it("maps every route to a module and required action", () => {
    expect(RBAC_REGISTRY.length).toBe(7);
    expect(findRouteRequirement("/dashboard/spatial")).toEqual({
      module: "spatial",
      page: "/dashboard/spatial",
      action: "view",
    });
    expect(findRouteRequirement("/admin/roles")).toEqual({
      module: "admin",
      page: "/admin/roles",
      action: "manage",
    });
  });
});
