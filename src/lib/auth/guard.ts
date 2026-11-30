import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getSessionUser } from "@/lib/auth/session";
import {
  findWorkspace,
  findWorkspaceBySlug,
  getMember,
  listEnvironments,
  listWorkspacesForUser,
} from "@/repositories/workspace.repository";
import { canAccessEnvironment, hasPermission, type Permission } from "@/lib/permissions";
import type { Environment, Role, User, Workspace, WorkspaceMember } from "@/types";
import { AppError } from "@/lib/errors";

export const WORKSPACE_COOKIE = "ledger_workspace";
export const ENVIRONMENT_COOKIE = "ledger_env";

export interface WorkspaceContext {
  actor: User;
  workspace: Workspace;
  member: WorkspaceMember;
  role: Role;
  environmentId: string;
  environment: Environment;
}

export interface PageWorkspaceContext extends WorkspaceContext {
  environments: Environment[];
  workspaces: Workspace[];
}

export async function requireActor(): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Sign in to continue");
  return user;
}

/** Resolve workspace/environment from request headers and enforce the full authorization chain. */
export async function requireWorkspaceContext(
  request: Request,
  permission: Permission,
): Promise<WorkspaceContext> {
  const actor = await requireActor();
  const workspaceId = request.headers.get("x-workspace-id");
  const requestedEnvironment = request.headers.get("x-environment-id");

  if (!workspaceId) {
    throw new AppError("BAD_REQUEST", "The x-workspace-id header is required");
  }

  const workspace = await findWorkspace(workspaceId);
  if (!workspace) throw new AppError("NOT_FOUND", "Workspace not found");

  const member = await getMember(workspaceId, actor.id);
  if (!member || member.status !== "active") {
    // Return 404 rather than 403 for non-members to avoid workspace enumeration.
    throw new AppError("NOT_FOUND", "Workspace not found");
  }
  if (!hasPermission(member.role, permission)) {
    throw new AppError("FORBIDDEN", "Your role does not allow this action");
  }

  const environments = await listEnvironments(workspaceId);
  if (!environments.length) throw new AppError("NOT_FOUND", "No environments configured");

  const environment =
    environments.find((env) => env.id === requestedEnvironment) ??
    environments.find((env) => env.isDefault) ??
    environments[0];

  if (!canAccessEnvironment(member.environmentIds ?? [], environment.id)) {
    throw new AppError("FORBIDDEN", "You do not have access to this environment");
  }

  return {
    actor,
    workspace,
    member,
    role: member.role,
    environmentId: environment.id,
    environment,
  };
}

/** Page-level context resolved from the workspace slug in the URL. */
export const getPageWorkspaceContext = cache(
  async (slug: string): Promise<PageWorkspaceContext> => {
    const user = await getSessionUser();
    if (!user) redirect(`/login?next=${encodeURIComponent(`/w/${slug}/overview`)}`);

    const workspace = await findWorkspaceBySlug(slug);
    if (!workspace) notFound();

    const member = await getMember(workspace.id, user.id);
    if (!member || member.status !== "active") notFound();

    const [environments, workspaces] = await Promise.all([
      listEnvironments(workspace.id),
      listWorkspacesForUser(user.id),
    ]);
    if (!environments.length) notFound();

    const requested = (await cookies()).get(ENVIRONMENT_COOKIE)?.value;
    const accessible = environments.filter((env) =>
      canAccessEnvironment(member.environmentIds ?? [], env.id),
    );
    if (!accessible.length) {
      throw new AppError("FORBIDDEN", "You do not have access to any environment");
    }
    const environment =
      accessible.find((env) => env.id === requested) ??
      accessible.find((env) => env.isDefault) ??
      accessible[0];

    return {
      actor: {
        id: user.id,
        name: user.name,
        email: user.email,
        photoURL: user.photoURL,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      workspace,
      member,
      role: member.role,
      environmentId: environment.id,
      environment,
      environments: accessible,
      workspaces,
    };
  },
);

export async function getActiveWorkspaceForUser(
  userId: string,
): Promise<{ workspace: Workspace; member: WorkspaceMember } | null> {
  const workspaces = await listWorkspacesForUser(userId);
  if (!workspaces.length) return null;
  const cookieWorkspace = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  const workspace =
    workspaces.find((item) => item.id === cookieWorkspace) ?? workspaces[0];
  const member = await getMember(workspace.id, userId);
  return member ? { workspace, member } : null;
}
