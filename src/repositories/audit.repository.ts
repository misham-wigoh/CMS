import { getDatabase, paths } from "@/lib/db";
import type { AuditLogRecord, MemberRecord } from "@/lib/db/paths";
import type { AuditLog, User } from "@/types";
import { newId, nowIso } from "@/lib/utils";

export interface AuditInput {
  workspaceId: string;
  actor: Pick<User, "id" | "name">;
  action: string;
  resourceType: string;
  resourceId: string;
  resourceName: string;
  metadata?: Record<string, unknown>;
}

export async function recordAudit(input: AuditInput): Promise<AuditLog> {
  const db = await getDatabase();
  const log: AuditLogRecord = {
    id: newId("log"),
    userId: input.actor.id,
    userName: input.actor.name,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    resourceName: input.resourceName,
    timestamp: nowIso(),
    metadata: input.metadata ?? {},
  };
  await db.set<AuditLogRecord>(`${paths.auditLogs(input.workspaceId)}/${log.id}`, log);
  return log;
}

export async function listAuditLogs(
  workspaceId: string,
  options?: { limit?: number; cursor?: string | null },
): Promise<{ items: AuditLog[]; nextCursor: string | null }> {
  const db = await getDatabase();
  const result = await db.list<AuditLogRecord>(paths.auditLogs(workspaceId), {
    orderBy: [{ field: "timestamp", direction: "desc" }],
    limit: options?.limit ?? 30,
    cursor: options?.cursor ?? null,
  });
  return result;
}

export async function listInvites(
  workspaceId: string,
  members: MemberRecord[],
): Promise<MemberRecord[]> {
  return members.filter((member) => member.status === "invited");
}
