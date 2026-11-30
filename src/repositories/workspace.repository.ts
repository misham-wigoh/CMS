import { getDatabase, paths } from "@/lib/db";
import type {
  MemberRecord,
  WorkspaceRecord,
  EnvironmentRecord,
} from "@/lib/db/paths";

export async function findWorkspace(workspaceId: string): Promise<WorkspaceRecord | null> {
  const db = await getDatabase();
  return db.get<WorkspaceRecord>(paths.workspace(workspaceId));
}

export async function findWorkspaceBySlug(slug: string): Promise<WorkspaceRecord | null> {
  const db = await getDatabase();
  const result = await db.list<WorkspaceRecord>(paths.workspaces, {
    where: [{ field: "slug", op: "==", value: slug }],
    limit: 1,
  });
  return result.items[0] ?? null;
}

export async function saveWorkspace(workspace: WorkspaceRecord): Promise<void> {
  const db = await getDatabase();
  await db.set<WorkspaceRecord>(paths.workspace(workspace.id), workspace);
}

export async function updateWorkspace(
  workspaceId: string,
  patch: Partial<WorkspaceRecord>,
): Promise<void> {
  const db = await getDatabase();
  await db.update(paths.workspace(workspaceId), patch);
}

export async function deleteWorkspaceRecord(workspaceId: string): Promise<void> {
  const db = await getDatabase();
  await db.deleteTree(paths.workspace(workspaceId));
}

export async function listMembers(workspaceId: string): Promise<MemberRecord[]> {
  const db = await getDatabase();
  const result = await db.list<MemberRecord>(paths.members(workspaceId), {
    orderBy: [{ field: "joinedAt", direction: "asc" }],
    limit: 100,
  });
  return result.items;
}

export async function getMember(
  workspaceId: string,
  memberId: string,
): Promise<MemberRecord | null> {
  const db = await getDatabase();
  return db.get<MemberRecord>(paths.member(workspaceId, memberId));
}

export async function saveMember(workspaceId: string, member: MemberRecord): Promise<void> {
  const db = await getDatabase();
  await db.set<MemberRecord>(paths.member(workspaceId, member.id), member);
}

export async function deleteMember(workspaceId: string, memberId: string): Promise<void> {
  const db = await getDatabase();
  await db.delete(paths.member(workspaceId, memberId));
}

export async function listWorkspacesForUser(userId: string): Promise<WorkspaceRecord[]> {
  const db = await getDatabase();
  const memberships = await db.collectionGroup<MemberRecord>("members", {
    where: [
      { field: "userId", op: "==", value: userId },
      { field: "status", op: "==", value: "active" },
    ],
    limit: 100,
  });
  if (!memberships.items.length) return [];
  const workspaces = await Promise.all(
    memberships.items.map((membership) => findWorkspace(membership.workspaceId)),
  );
  return workspaces
    .filter((workspace): workspace is WorkspaceRecord => Boolean(workspace))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function findPendingInvites(email: string): Promise<MemberRecord[]> {
  const db = await getDatabase();
  const result = await db.collectionGroup<MemberRecord>("members", {
    where: [
      { field: "email", op: "==", value: email.trim().toLowerCase() },
      { field: "status", op: "==", value: "invited" },
    ],
    limit: 50,
  });
  return result.items;
}

export async function listEnvironments(workspaceId: string): Promise<EnvironmentRecord[]> {
  const db = await getDatabase();
  const result = await db.list<EnvironmentRecord>(paths.environments(workspaceId), {
    orderBy: [{ field: "createdAt", direction: "asc" }],
    limit: 20,
  });
  return result.items.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

export async function getEnvironment(
  workspaceId: string,
  environmentId: string,
): Promise<EnvironmentRecord | null> {
  const db = await getDatabase();
  return db.get<EnvironmentRecord>(paths.environment(workspaceId, environmentId));
}

export async function saveEnvironment(
  workspaceId: string,
  environment: EnvironmentRecord,
): Promise<void> {
  const db = await getDatabase();
  await db.set<EnvironmentRecord>(paths.environment(workspaceId, environment.id), environment);
}

export async function deleteEnvironmentRecord(
  workspaceId: string,
  environmentId: string,
): Promise<void> {
  const db = await getDatabase();
  await db.deleteTree(paths.environment(workspaceId, environmentId));
}

export async function countWorkspaceSlug(slug: string): Promise<number> {
  const db = await getDatabase();
  return db.count(paths.workspaces, [{ field: "slug", op: "==", value: slug }]);
}
