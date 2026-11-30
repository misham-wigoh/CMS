import type { Role } from "@/types";

export const PERMISSIONS = [
  "workspace.read",
  "workspace.update",
  "workspace.delete",
  "members.read",
  "members.invite",
  "members.update",
  "members.remove",
  "contentTypes.read",
  "contentTypes.create",
  "contentTypes.update",
  "contentTypes.delete",
  "entries.read",
  "entries.create",
  "entries.update",
  "entries.delete",
  "entries.publish",
  "entries.restore",
  "assets.read",
  "assets.upload",
  "assets.update",
  "assets.delete",
  "apiKeys.read",
  "apiKeys.create",
  "apiKeys.revoke",
  "environments.read",
  "environments.create",
  "environments.delete",
  "audit.read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const READ_ONLY: Permission[] = [
  "workspace.read",
  "members.read",
  "contentTypes.read",
  "entries.read",
  "assets.read",
  "environments.read",
];

const EDITOR: Permission[] = [
  ...READ_ONLY,
  "entries.create",
  "entries.update",
  "entries.delete",
  "entries.publish",
  "entries.restore",
  "assets.upload",
  "assets.update",
];

const ADMIN: Permission[] = [
  ...EDITOR,
  "workspace.update",
  "members.invite",
  "members.update",
  "members.remove",
  "contentTypes.create",
  "contentTypes.update",
  "contentTypes.delete",
  "assets.delete",
  "environments.create",
  "apiKeys.read",
  "audit.read",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [...PERMISSIONS],
  admin: ADMIN,
  editor: EDITOR,
  viewer: READ_ONLY,
};

export const ROLE_RANK: Record<Role, number> = {
  owner: 40,
  admin: 30,
  editor: 20,
  viewer: 10,
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function canManageRole(actorRole: Role, targetRole: Role): boolean {
  if (actorRole === "owner") return true;
  if (actorRole === "admin") return targetRole === "editor" || targetRole === "viewer";
  return false;
}

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: "Full access, billing, members and API keys.",
  admin: "Content models, entries, media, environments and members.",
  editor: "Create, edit and publish content. Upload media.",
  viewer: "Read-only access to content and media.",
};

/** Environments a member may enter. An empty list means every environment. */
export function canAccessEnvironment(memberEnvironmentIds: string[], environmentId: string): boolean {
  return memberEnvironmentIds.length === 0 || memberEnvironmentIds.includes(environmentId);
}
