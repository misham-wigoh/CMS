import type {
  Asset,
  AuditLog,
  ContentEntry,
  ContentRevision,
  ContentType,
  PublishedEntry,
  User,
  Workspace,
  WorkspaceMember,
  Environment,
  ApiKey,
} from "@/types";

export const paths = {
  users: "users",
  user: (userId: string) => `users/${userId}`,

  workspaces: "workspaces",
  workspace: (workspaceId: string) => `workspaces/${workspaceId}`,

  members: (workspaceId: string) => `workspaces/${workspaceId}/members`,
  member: (workspaceId: string, memberId: string) =>
    `workspaces/${workspaceId}/members/${memberId}`,

  environments: (workspaceId: string) => `workspaces/${workspaceId}/environments`,
  environment: (workspaceId: string, environmentId: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}`,

  contentTypes: (workspaceId: string, environmentId: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/contentTypes`,
  contentType: (workspaceId: string, environmentId: string, id: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/contentTypes/${id}`,

  entries: (workspaceId: string, environmentId: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/entries`,
  entry: (workspaceId: string, environmentId: string, id: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/entries/${id}`,

  revisions: (workspaceId: string, environmentId: string, entryId: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/entries/${entryId}/revisions`,
  revision: (workspaceId: string, environmentId: string, entryId: string, revisionId: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/entries/${entryId}/revisions/${revisionId}`,

  publishedEntries: (workspaceId: string, environmentId: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/publishedEntries`,
  publishedEntry: (workspaceId: string, environmentId: string, id: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/publishedEntries/${id}`,

  assets: (workspaceId: string) => `workspaces/${workspaceId}/assets`,
  asset: (workspaceId: string, id: string) => `workspaces/${workspaceId}/assets/${id}`,

  apiKeys: (workspaceId: string) => `workspaces/${workspaceId}/apiKeys`,
  apiKey: (workspaceId: string, id: string) => `workspaces/${workspaceId}/apiKeys/${id}`,

  auditLogs: (workspaceId: string) => `workspaces/${workspaceId}/auditLogs`,

  uniqueValues: (workspaceId: string, environmentId: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/uniqueValues`,
  uniqueValue: (workspaceId: string, environmentId: string, key: string) =>
    `workspaces/${workspaceId}/environments/${environmentId}/uniqueValues/${key}`,
} as const;

export type UserRecord = User & { passwordHash?: string };
export type EntryRecord = ContentEntry;
export type RevisionRecord = ContentRevision;
export type PublishedEntryRecord = PublishedEntry;
export type ContentTypeRecord = ContentType;
export type AssetRecord = Asset;
export type ApiKeyRecord = ApiKey;
export type AuditLogRecord = AuditLog;
export type WorkspaceRecord = Workspace;
export type MemberRecord = WorkspaceMember;
export type EnvironmentRecord = Environment;
