import { AppError } from "@/lib/errors";
import { getDatabase, paths } from "@/lib/db";
import { newId, nowIso, slugify } from "@/lib/utils";
import { canManageRole } from "@/lib/permissions";
import type { WorkspaceContext } from "@/lib/auth/guard";
import type { Environment, Role, Workspace, WorkspaceMember } from "@/types";
import { listAssets } from "@/repositories/asset.repository";
import { deleteObject } from "@/lib/storage";
import {
  deleteEnvironmentRecord,
  deleteMember,
  deleteWorkspaceRecord,
  findWorkspace,
  findWorkspaceBySlug,
  getEnvironment,
  getMember,
  listEnvironments,
  listMembers,
  saveEnvironment,
  saveMember,
  updateWorkspace,
} from "@/repositories/workspace.repository";
import { findUserByEmail } from "@/repositories/user.repository";
import { saveContentType, listContentTypes } from "@/repositories/content-type.repository";
import { listEntries } from "@/repositories/entry.repository";
import { recordAudit } from "@/repositories/audit.repository";

const DEFAULT_ENVIRONMENTS: Array<Pick<Environment, "id" | "name" | "isDefault">> = [
  { id: "master", name: "Master", isDefault: true },
  { id: "development", name: "Development", isDefault: false },
  { id: "staging", name: "Staging", isDefault: false },
];

async function uniqueSlug(desired: string, excludeWorkspaceId?: string): Promise<string> {
  const base = slugify(desired) || "workspace";
  let candidate = base;
  for (let attempt = 1; attempt < 50; attempt += 1) {
    const existing = await findWorkspaceBySlug(candidate);
    if (!existing || existing.id === excludeWorkspaceId) return candidate;
    candidate = `${base}-${attempt + 1}`;
  }
  throw new AppError("CONFLICT", "Could not generate a unique workspace slug");
}

export async function createWorkspace(
  actor: { id: string; name: string; email: string },
  input: { name: string; slug?: string },
): Promise<Workspace> {
  const slug = await uniqueSlug(input.slug ?? input.name);
  const timestamp = nowIso();
  const workspace: Workspace = {
    id: newId("ws"),
    name: input.name.trim(),
    slug,
    ownerId: actor.id,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const ownerMember: WorkspaceMember = {
    id: actor.id,
    workspaceId: workspace.id,
    userId: actor.id,
    name: actor.name,
    email: actor.email,
    role: "owner",
    status: "active",
    environmentIds: [],
    joinedAt: timestamp,
  };

  const environments: Environment[] = DEFAULT_ENVIRONMENTS.map((env) => ({
    ...env,
    createdAt: timestamp,
  }));

  const db = await getDatabase();
  await db.batch([
    { type: "set", path: paths.workspace(workspace.id), data: { ...workspace } },
    { type: "set", path: paths.member(workspace.id, actor.id), data: { ...ownerMember } },
    ...environments.map((environment) => ({
      type: "set" as const,
      path: paths.environment(workspace.id, environment.id),
      data: { ...environment },
    })),
  ]);

  await recordAudit({
    workspaceId: workspace.id,
    actor,
    action: "workspace.created",
    resourceType: "workspace",
    resourceId: workspace.id,
    resourceName: workspace.name,
    metadata: { slug },
  });

  return workspace;
}

export async function updateWorkspaceSettings(
  ctx: WorkspaceContext,
  input: { name: string; slug: string },
): Promise<Workspace> {
  const existingSlug = await findWorkspaceBySlug(input.slug);
  if (existingSlug && existingSlug.id !== ctx.workspace.id) {
    throw new AppError("CONFLICT", "That workspace slug is already taken");
  }
  const timestamp = nowIso();
  await updateWorkspace(ctx.workspace.id, {
    name: input.name.trim(),
    slug: input.slug,
    updatedAt: timestamp,
  });
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "workspace.updated",
    resourceType: "workspace",
    resourceId: ctx.workspace.id,
    resourceName: input.name,
    metadata: { previousSlug: ctx.workspace.slug, slug: input.slug },
  });
  return { ...ctx.workspace, name: input.name.trim(), slug: input.slug, updatedAt: timestamp };
}

export async function deleteWorkspace(ctx: WorkspaceContext, confirmation: string): Promise<void> {
  if (ctx.role !== "owner") {
    throw new AppError("FORBIDDEN", "Only the workspace owner can delete a workspace");
  }
  if (confirmation.trim() !== ctx.workspace.slug) {
    throw new AppError("BAD_REQUEST", "Confirmation does not match the workspace slug");
  }

  // Remove stored files before deleting metadata.
  const assets = await listAssets(ctx.workspace.id, { limit: 100 });
  await Promise.allSettled(assets.items.map((asset) => deleteObject(asset.storagePath)));
  await deleteWorkspaceRecord(ctx.workspace.id);
}

export async function getWorkspaceContextData(workspaceId: string, userId: string) {
  const workspace = await findWorkspace(workspaceId);
  if (!workspace) return null;
  const member = await getMember(workspaceId, userId);
  if (!member || member.status !== "active") return null;
  return { workspace, member };
}

/* ── Members ───────────────────────────────────────────────────────────────── */

export async function inviteMember(
  ctx: WorkspaceContext,
  input: { email: string; role: Role; environmentIds?: string[] },
): Promise<{ member: WorkspaceMember; isNewUser: boolean }> {
  if (!canManageRole(ctx.role, input.role)) {
    throw new AppError("FORBIDDEN", "You cannot assign that role");
  }
  const email = input.email.trim().toLowerCase();
  const members = await listMembers(ctx.workspace.id);
  if (members.some((member) => member.email.toLowerCase() === email)) {
    throw new AppError("CONFLICT", "This person is already a member or has a pending invitation");
  }

  if (input.environmentIds?.length) {
    const environments = await listEnvironments(ctx.workspace.id);
    const valid = new Set(environments.map((environment) => environment.id));
    if (input.environmentIds.some((id) => !valid.has(id))) {
      throw new AppError("VALIDATION_ERROR", "Choose valid environments");
    }
  }

  const user = await findUserByEmail(email);
  const timestamp = nowIso();
  const member: WorkspaceMember = {
    id: user?.id ?? newId("invite"),
    workspaceId: ctx.workspace.id,
    userId: user?.id ?? null,
    name: user?.name ?? email.split("@")[0],
    email,
    role: input.role,
    status: user ? "active" : "invited",
    environmentIds: input.environmentIds ?? [],
    invitedBy: ctx.actor.id,
    joinedAt: timestamp,
  };
  await saveMember(ctx.workspace.id, member);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: user ? "member.added" : "member.invited",
    resourceType: "member",
    resourceId: member.id,
    resourceName: member.email,
    metadata: { role: member.role, status: member.status },
  });
  return { member, isNewUser: !user };
}

export async function changeMemberRole(
  ctx: WorkspaceContext,
  memberId: string,
  role: Role,
): Promise<WorkspaceMember> {
  const member = await getMember(ctx.workspace.id, memberId);
  if (!member) throw new AppError("NOT_FOUND", "Member not found");
  if (member.role === "owner" || member.userId === ctx.workspace.ownerId) {
    throw new AppError("FORBIDDEN", "The workspace owner's role cannot be changed");
  }
  if (role === "owner") {
    throw new AppError("FORBIDDEN", "Ownership transfer is not supported yet");
  }
  if (!canManageRole(ctx.role, member.role) || !canManageRole(ctx.role, role)) {
    throw new AppError("FORBIDDEN", "You cannot change this member's role");
  }
  if (member.userId === ctx.actor.id) {
    throw new AppError("BAD_REQUEST", "You cannot change your own role");
  }
  await saveMember(ctx.workspace.id, { ...member, role });
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "member.role_changed",
    resourceType: "member",
    resourceId: member.id,
    resourceName: member.email,
    metadata: { from: member.role, to: role },
  });
  return { ...member, role };
}

export async function removeMember(ctx: WorkspaceContext, memberId: string): Promise<void> {
  const member = await getMember(ctx.workspace.id, memberId);
  if (!member) throw new AppError("NOT_FOUND", "Member not found");
  if (member.role === "owner" || member.userId === ctx.workspace.ownerId) {
    throw new AppError("FORBIDDEN", "The workspace owner cannot be removed");
  }
  if (member.userId === ctx.actor.id) {
    throw new AppError("BAD_REQUEST", "You cannot remove yourself");
  }
  if (!canManageRole(ctx.role, member.role)) {
    throw new AppError("FORBIDDEN", "You cannot remove this member");
  }
  await deleteMember(ctx.workspace.id, member.id);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "member.removed",
    resourceType: "member",
    resourceId: member.id,
    resourceName: member.email,
    metadata: { role: member.role },
  });
}

export async function getMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  return listMembers(workspaceId);
}

export async function refreshPendingInvites(workspaceId: string): Promise<WorkspaceMember[]> {
  const members = await listMembers(workspaceId);
  return members.filter((member) => member.status === "invited");
}

/* ── Environments ──────────────────────────────────────────────────────────── */

export async function getEnvironmentsForWorkspace(workspaceId: string): Promise<Environment[]> {
  return listEnvironments(workspaceId);
}

export async function createEnvironment(
  ctx: WorkspaceContext,
  input: { name: string; cloneFrom?: string },
): Promise<Environment> {
  const id = slugify(input.name);
  if (!id) throw new AppError("VALIDATION_ERROR", "Environment name is invalid");
  const existing = await getEnvironment(ctx.workspace.id, id);
  if (existing) throw new AppError("CONFLICT", "An environment with that name already exists");

  const environment: Environment = {
    id,
    name: input.name.trim(),
    isDefault: false,
    createdAt: nowIso(),
  };
  await saveEnvironment(ctx.workspace.id, environment);

  if (input.cloneFrom) {
    const source = await getEnvironment(ctx.workspace.id, input.cloneFrom);
    if (!source) throw new AppError("NOT_FOUND", "Source environment not found");
    const contentTypes = await listContentTypes(ctx.workspace.id, source.id, true);
    for (const contentType of contentTypes) {
      await saveContentType(ctx.workspace.id, environment.id, {
        ...contentType,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        createdBy: ctx.actor.id,
      });
    }
  }

  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "environment.created",
    resourceType: "environment",
    resourceId: environment.id,
    resourceName: environment.name,
    metadata: { cloneFrom: input.cloneFrom ?? null },
  });
  return environment;
}

export async function deleteEnvironment(ctx: WorkspaceContext, environmentId: string): Promise<void> {
  const environments = await listEnvironments(ctx.workspace.id);
  const environment = environments.find((env) => env.id === environmentId);
  if (!environment) throw new AppError("NOT_FOUND", "Environment not found");
  if (environment.isDefault) {
    throw new AppError("FORBIDDEN", "The default environment cannot be deleted");
  }
  if (environments.length <= 1) {
    throw new AppError("FORBIDDEN", "At least one environment is required");
  }
  await deleteEnvironmentRecord(ctx.workspace.id, environmentId);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "environment.deleted",
    resourceType: "environment",
    resourceId: environmentId,
    resourceName: environment.name,
  });
}

/** Empty environment check used by the delete UI. */
export async function environmentIsEmpty(
  workspaceId: string,
  environmentId: string,
): Promise<boolean> {
  const entries = await listEntries(workspaceId, environmentId, { limit: 1 });
  return entries.items.length === 0;
}
