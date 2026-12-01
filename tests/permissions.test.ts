import { describe, expect, it } from "vitest";
import {
  canAccessEnvironment,
  canManageRole,
  hasPermission,
  ROLE_PERMISSIONS,
} from "@/lib/permissions";

describe("role permission matrix", () => {
  it("gives owners every permission", () => {
    expect(hasPermission("owner", "workspace.delete")).toBe(true);
    expect(hasPermission("owner", "workspace.update")).toBe(true);
    expect(hasPermission("owner", "entries.publish")).toBe(true);
  });

  it("restricts editors to content operations", () => {
    expect(hasPermission("editor", "entries.create")).toBe(true);
    expect(hasPermission("editor", "entries.publish")).toBe(true);
    expect(hasPermission("editor", "assets.upload")).toBe(true);
    expect(hasPermission("editor", "contentTypes.create")).toBe(false);
    expect(hasPermission("editor", "members.invite")).toBe(false);
    expect(hasPermission("editor", "members.invite")).toBe(false);
  });

  it("makes viewers read-only", () => {
    for (const permission of ROLE_PERMISSIONS.viewer) {
      expect(permission.endsWith(".read") || permission === "entries.read").toBe(true);
    }
    expect(hasPermission("viewer", "entries.update")).toBe(false);
    expect(hasPermission("viewer", "assets.read")).toBe(true);
  });
});

describe("role management", () => {
  it("only owners can manage admins", () => {
    expect(canManageRole("owner", "admin")).toBe(true);
    expect(canManageRole("admin", "admin")).toBe(false);
    expect(canManageRole("admin", "editor")).toBe(true);
    expect(canManageRole("editor", "viewer")).toBe(false);
  });
});

describe("environment access", () => {
  it("treats an empty scope as all environments", () => {
    expect(canAccessEnvironment([], "master")).toBe(true);
    expect(canAccessEnvironment(["staging"], "staging")).toBe(true);
    expect(canAccessEnvironment(["staging"], "master")).toBe(false);
  });
});
