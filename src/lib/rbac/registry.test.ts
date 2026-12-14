import { describe, expect, it } from "vitest";
import {
  RBAC_REGISTRY,
  findRouteRequirement,
  type ActionKey,
  type ModuleKey,
} from "./registry";

const VALID_MODULE_KEYS: ReadonlySet<ModuleKey> = new Set([
  "executive",
  "funnel",
  "spatial",
  "captain_economics",
  "policy_sandbox",
  "pipeline",
  "admin",
]);

const VALID_ACTIONS: ReadonlySet<ActionKey> = new Set([
  "view",
  "export",
  "dispatch",
  "simulate",
  "manage",
]);

describe("RBAC_REGISTRY structure and invariants", () => {
  it("contains only valid module keys with unique keys and sort orders", () => {
    const seenKeys = new Set<ModuleKey>();
    const seenOrders = new Set<number>();

    for (const mod of RBAC_REGISTRY) {
      expect(VALID_MODULE_KEYS.has(mod.key)).toBe(true);
      expect(seenKeys.has(mod.key)).toBe(false);
      expect(seenOrders.has(mod.sortOrder)).toBe(false);
      seenKeys.add(mod.key);
      seenOrders.add(mod.sortOrder);

      expect(mod.actions.length).toBeGreaterThan(0);
      for (const action of mod.actions) {
        expect(VALID_ACTIONS.has(action)).toBe(true);
      }
    }
  });

  it("ensures every page has a valid module key, unique path, and valid action", () => {
    const seenPaths = new Set<string>();

    for (const mod of RBAC_REGISTRY) {
      expect(VALID_MODULE_KEYS.has(mod.key)).toBe(true);
      expect(mod.pages.length).toBeGreaterThan(0);

      for (const page of mod.pages) {
        expect(page.path.startsWith("/")).toBe(true);
        expect(seenPaths.has(page.path)).toBe(false);
        seenPaths.add(page.path);

        expect(VALID_ACTIONS.has(page.requiredAction)).toBe(true);
        expect(mod.actions).toContain(page.requiredAction);
      }
    }
  });

  it("resolves every registered page path via findRouteRequirement", () => {
    for (const mod of RBAC_REGISTRY) {
      for (const page of mod.pages) {
        expect(findRouteRequirement(page.path)).toEqual({
          module: mod.key,
          page: page.path,
          action: page.requiredAction,
        });
        expect(findRouteRequirement(`${page.path}/details`)).toEqual({
          module: mod.key,
          page: page.path,
          action: page.requiredAction,
        });
      }
    }

    expect(findRouteRequirement("/unknown/route")).toBeNull();
  });
});
