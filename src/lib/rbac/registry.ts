export type ModuleKey =
  | "executive"
  | "funnel"
  | "spatial"
  | "captain_economics"
  | "policy_sandbox"
  | "pipeline"
  | "admin";

export type ActionKey = "view" | "export" | "dispatch" | "simulate" | "manage";

export interface PageDefinition {
  path: string;
  name: string;
  requiredAction: ActionKey;
}

export interface ModuleDefinition {
  key: ModuleKey;
  name: string;
  sortOrder: number;
  actions: ActionKey[];
  pages: PageDefinition[];
}

/**
 * Single source of truth for modules -> pages -> actions.
 * Used by sidebar navigation, route guards, and the Role Builder matrix.
 */
export const RBAC_REGISTRY: ModuleDefinition[] = [
  {
    key: "executive",
    name: "Executive Control",
    sortOrder: 1,
    actions: ["view", "export"],
    pages: [{ path: "/dashboard/executive", name: "Executive Control", requiredAction: "view" }],
  },
  {
    key: "funnel",
    name: "Funnel & Cancellations",
    sortOrder: 2,
    actions: ["view"],
    pages: [{ path: "/dashboard/funnel", name: "Funnel & Cancellations", requiredAction: "view" }],
  },
  {
    key: "spatial",
    name: "H3 Spatial Hex-Grid",
    sortOrder: 3,
    actions: ["view", "dispatch"],
    pages: [{ path: "/dashboard/spatial", name: "H3 Spatial Hex-Grid", requiredAction: "view" }],
  },
  {
    key: "captain_economics",
    name: "Captain Economics & Churn",
    sortOrder: 4,
    actions: ["view"],
    pages: [
      {
        path: "/dashboard/captain-economics",
        name: "Captain Economics & Churn",
        requiredAction: "view",
      },
    ],
  },
  {
    key: "policy_sandbox",
    name: "Policy Sandbox",
    sortOrder: 5,
    actions: ["view", "simulate"],
    pages: [{ path: "/dashboard/policy-sandbox", name: "Policy Sandbox", requiredAction: "view" }],
  },
  {
    key: "pipeline",
    name: "Pipeline & Data Quality",
    sortOrder: 6,
    actions: ["view"],
    pages: [{ path: "/dashboard/pipeline", name: "Pipeline & Data Quality", requiredAction: "view" }],
  },
  {
    key: "admin",
    name: "Super Admin Panel",
    sortOrder: 7,
    actions: ["manage"],
    pages: [
      { path: "/admin/users", name: "User Management", requiredAction: "manage" },
      { path: "/admin/roles", name: "Role Builder", requiredAction: "manage" },
      { path: "/admin/audit-log", name: "Audit Log", requiredAction: "manage" },
    ],
  },
];

export function findRouteRequirement(
  pathname: string
): { module: ModuleKey; page: string; action: ActionKey } | null {
  for (const mod of RBAC_REGISTRY) {
    for (const pg of mod.pages) {
      if (pathname === pg.path || pathname.startsWith(`${pg.path}/`)) {
        return { module: mod.key, page: pg.path, action: pg.requiredAction };
      }
    }
  }
  return null;
}
