import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/guard";
import type { ContentEntry, ContentType, EntryStatus, FieldValues } from "@/types";
import { decodeCursor, encodeCursor, newId, nowIso } from "@/lib/utils";
import {
  countEntries,
  getEntry,
  listEntries,
  saveEntry,
  saveRevision,
  deleteEntryRecord,
  deletePublishedEntry,
} from "@/repositories/entry.repository";
import { getContentType } from "@/repositories/content-type.repository";
import { recordAudit } from "@/repositories/audit.repository";
import {
  assertUniqueFieldValues,
  entryMetadata,
  newRevisionId,
  validateFieldsOrThrow,
} from "@/lib/content/entry-helpers";
import {
  removeUniqueFieldValues,
  syncUniqueFieldValues,
} from "@/lib/content/unique";
import { defaultFieldValues } from "@/schemas/entry.schema";
import { getEntryTitle } from "@/lib/content/display";
import { pruneConditionalFields } from "@/lib/content/conditions";

async function requireContentType(ctx: WorkspaceContext, id: string): Promise<ContentType> {
  const contentType = await getContentType(ctx.workspace.id, ctx.environmentId, id);
  if (!contentType) throw new AppError("NOT_FOUND", "Content type not found");
  return contentType;
}

async function requireEntry(ctx: WorkspaceContext, id: string): Promise<ContentEntry> {
  const entry = await getEntry(ctx.workspace.id, ctx.environmentId, id);
  if (!entry) throw new AppError("NOT_FOUND", "Entry not found");
  return entry;
}

export interface EntryListInput {
  contentTypeId?: string;
  status?: EntryStatus;
  q?: string;
  sort?: "updatedAt" | "createdAt" | "publishedAt";
  direction?: "asc" | "desc";
  limit?: number;
  cursor?: string;
}

export async function listEntriesForContext(
  ctx: WorkspaceContext,
  input: EntryListInput,
): Promise<{ items: ContentEntry[]; nextCursor: string | null; total: number; cursor: string | null }> {
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);
  const where: Parameters<typeof listEntries>[2]["where"] = [];

  if (input.contentTypeId) {
    where.push({ field: "contentTypeId", op: "==", value: input.contentTypeId });
  }
  if (input.status) {
    where.push({ field: "status", op: "==", value: input.status });
  }

  const cursor = input.cursor ? decodeCursor(input.cursor) : null;
  const q = input.q?.trim().toLowerCase();
  const queryTokens = q ? q.split(/\s+/).filter(Boolean) : [];

  if (queryTokens.length) {
    // Firestore array-contains gives an indexed, prefix-capable search seed;
    // remaining tokens are filtered in memory for multi-word queries.
    where.push({ field: "searchKeywords", op: "array-contains", value: queryTokens[0] });
  }

  const page = await listEntries(ctx.workspace.id, ctx.environmentId, {
    where,
    orderBy: [{ field: input.sort ?? "updatedAt", direction: input.direction ?? "desc" }],
    limit,
    cursor,
  });

  let items = page.items;
  if (queryTokens.length > 1) {
    items = items.filter((entry) =>
      queryTokens.every((token) => entry.searchText.includes(token)),
    );
  }

  const total = await countEntries(ctx.workspace.id, ctx.environmentId, where);

  return {
    items,
    nextCursor: page.nextCursor ? encodeCursor(page.nextCursor) : null,
    total,
    cursor: input.cursor ?? null,
  };
}

export async function getEntryForContext(
  ctx: WorkspaceContext,
  id: string,
): Promise<{ entry: ContentEntry; contentType: ContentType }> {
  const entry = await requireEntry(ctx, id);
  const contentType = await requireContentType(ctx, entry.contentTypeId);
  return { entry, contentType };
}

export async function createEntryForContext(
  ctx: WorkspaceContext,
  input: { contentTypeId: string; fields: FieldValues },
): Promise<ContentEntry> {
  const contentType = await requireContentType(ctx, input.contentTypeId);
  if (contentType.status !== "active") {
    throw new AppError("CONFLICT", "This content type is archived");
  }

  const candidate: FieldValues = {
    ...defaultFieldValues(contentType),
    ...input.fields,
  };
  const values = validateFieldsOrThrow(contentType, candidate, { role: ctx.role });
  await assertUniqueFieldValues(ctx, contentType, values);

  const timestamp = nowIso();
  const entry: ContentEntry = {
    id: newId("ent"),
    contentTypeId: contentType.id,
    contentTypeApiId: contentType.apiId,
    fields: values,
    ...entryMetadata(contentType, values),
    status: "draft",
    draftVersion: 1,
    publishedVersion: null,
    createdBy: ctx.actor.id,
    createdByName: ctx.actor.name,
    updatedBy: ctx.actor.id,
    updatedByName: ctx.actor.name,
    createdAt: timestamp,
    updatedAt: timestamp,
    publishedAt: null,
    scheduledAt: null,
  };

  await saveEntry(ctx.workspace.id, ctx.environmentId, entry);
  await syncUniqueFieldValues(ctx, contentType, values, entry.id);
  await saveRevision(ctx.workspace.id, ctx.environmentId, entry.id, {
    id: newRevisionId(),
    entryId: entry.id,
    version: 1,
    fields: structuredClone(values),
    status: "draft",
    note: "Created",
    createdBy: ctx.actor.id,
    createdByName: ctx.actor.name,
    createdAt: timestamp,
  });
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "entry.created",
    resourceType: "entry",
    resourceId: entry.id,
    resourceName: getEntryTitle(entry, contentType),
    metadata: { contentType: contentType.apiId, version: 1 },
  });
  return entry;
}

export async function updateEntryForContext(
  ctx: WorkspaceContext,
  id: string,
  input: { fields: FieldValues },
): Promise<ContentEntry> {
  const entry = await requireEntry(ctx, id);
  const contentType = await requireContentType(ctx, entry.contentTypeId);

  // Partial updates merge into the stored draft. Unknown keys already in the
  // document (fields removed from the model) are preserved.
  const candidate = { ...entry.fields, ...input.fields };
  const values = validateFieldsOrThrow(contentType, candidate, { role: ctx.role });
  await assertUniqueFieldValues(ctx, contentType, values, entry.id);

  const merged = pruneConditionalFields(
    contentType,
    { ...entry.fields, ...values },
    ctx.role,
  );

  const timestamp = nowIso();
  const version = entry.draftVersion + 1;
  const next: ContentEntry = {
    ...entry,
    fields: merged,
    ...entryMetadata(contentType, merged),
    draftVersion: version,
    updatedBy: ctx.actor.id,
    updatedByName: ctx.actor.name,
    updatedAt: timestamp,
  };

  await saveEntry(ctx.workspace.id, ctx.environmentId, next);
  await syncUniqueFieldValues(ctx, contentType, next.fields, entry.id, entry.fields);
  await saveRevision(ctx.workspace.id, ctx.environmentId, entry.id, {
    id: newRevisionId(),
    entryId: entry.id,
    version,
    fields: structuredClone(next.fields),
    status: next.status,
    note: "Draft saved",
    createdBy: ctx.actor.id,
    createdByName: ctx.actor.name,
    createdAt: timestamp,
  });
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "entry.updated",
    resourceType: "entry",
    resourceId: entry.id,
    resourceName: getEntryTitle(next, contentType),
    metadata: { contentType: contentType.apiId, version },
  });
  return next;
}

export async function deleteEntryForContext(ctx: WorkspaceContext, id: string): Promise<void> {
  const entry = await requireEntry(ctx, id);
  const contentType = await requireContentType(ctx, entry.contentTypeId);
  await removeUniqueFieldValues(ctx, contentType, entry.fields);
  await deleteEntryRecord(ctx.workspace.id, ctx.environmentId, id);
  await deletePublishedEntry(ctx.workspace.id, ctx.environmentId, id);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "entry.deleted",
    resourceType: "entry",
    resourceId: entry.id,
    resourceName: getEntryTitle(entry, contentType),
    metadata: { version: entry.draftVersion },
  });
}

export async function duplicateEntryForContext(
  ctx: WorkspaceContext,
  id: string,
): Promise<ContentEntry> {
  const entry = await requireEntry(ctx, id);
  const contentType = await requireContentType(ctx, entry.contentTypeId);
  const fields = structuredClone(entry.fields) as FieldValues;

  for (const field of contentType.fields) {
    if (!field.unique) continue;
    const value = fields[field.id];
    if (typeof value !== "string") continue;
    if (field.type === "slug") {
      fields[field.id] = `${value}-copy`;
    } else if (field.type === "shortText") {
      fields[field.id] = `${value} (copy)`;
    }
  }

  const copy = await createEntryForContext(ctx, {
    contentTypeId: contentType.id,
    fields,
  });
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "entry.duplicated",
    resourceType: "entry",
    resourceId: copy.id,
    resourceName: getEntryTitle(copy, contentType),
    metadata: { sourceEntryId: entry.id },
  });
  return copy;
}

export async function countEntriesForContext(
  ctx: WorkspaceContext,
  where?: Parameters<typeof countEntries>[2],
): Promise<number> {
  return countEntries(ctx.workspace.id, ctx.environmentId, where ?? []);
}
