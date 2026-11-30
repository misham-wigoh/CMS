import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/guard";
import type { ContentEntry, ContentRevision, ContentType, PublishedEntry } from "@/types";
import { getEntryTitle } from "@/lib/content/display";
import { buildSearchKeywords } from "@/schemas/entry.schema";
import { pruneConditionalFields } from "@/lib/content/conditions";
import { newId, nowIso } from "@/lib/utils";
import { getDatabase, paths } from "@/lib/db";
import {
  getEntry,
  getPublishedEntry,
  getRevision,
  listRevisions,
  saveRevision,
} from "@/repositories/entry.repository";
import { getContentType } from "@/repositories/content-type.repository";
import { recordAudit } from "@/repositories/audit.repository";
import {
  assertUniqueFieldValues,
  entryMetadata,
  newRevisionId,
  validateFieldsOrThrow,
} from "@/lib/content/entry-helpers";
import { syncUniqueFieldValues } from "@/lib/content/unique";

async function loadEntryAndType(
  ctx: WorkspaceContext,
  entryId: string,
): Promise<{ entry: ContentEntry; contentType: ContentType }> {
  const entry = await getEntry(ctx.workspace.id, ctx.environmentId, entryId);
  if (!entry) throw new AppError("NOT_FOUND", "Entry not found");
  const contentType = await getContentType(ctx.workspace.id, ctx.environmentId, entry.contentTypeId);
  if (!contentType) throw new AppError("NOT_FOUND", "Content type not found");
  return { entry, contentType };
}

export async function publishEntry(
  ctx: WorkspaceContext,
  entryId: string,
): Promise<{ entry: ContentEntry; published: PublishedEntry }> {
  const { entry, contentType } = await loadEntryAndType(ctx, entryId);

  // Never publish invalid content: required fields are re-validated here even
  // if the draft was saved under an older version of the content model.
  const validated = validateFieldsOrThrow(contentType, entry.fields, { role: ctx.role });
  await assertUniqueFieldValues(ctx, contentType, validated, entry.id);
  const publishFields = pruneConditionalFields(
    contentType,
    { ...entry.fields, ...validated },
    ctx.role,
  );

  const timestamp = nowIso();
  const version = entry.draftVersion;
  const published: PublishedEntry = {
    id: entry.id,
    contentTypeId: contentType.id,
    contentTypeApiId: contentType.apiId,
    slug: entry.slug,
    fields: structuredClone(publishFields),
    searchKeywords: buildSearchKeywords(contentType, publishFields),
    version,
    publishedAt: timestamp,
    updatedAt: timestamp,
    publishedBy: ctx.actor.id,
  };

  const nextEntry: ContentEntry = {
    ...entry,
    fields: { ...entry.fields, ...publishFields },
    ...entryMetadata(contentType, publishFields),
    status: "published",
    publishedVersion: version,
    publishedAt: timestamp,
  };

  const revision: ContentRevision = {
    id: newRevisionId(),
    entryId: entry.id,
    version,
    fields: structuredClone(publishFields),
    status: "published",
    note: `Published v${version}`,
    createdBy: ctx.actor.id,
    createdByName: ctx.actor.name,
    createdAt: timestamp,
  };

  const db = await getDatabase();
  await db.batch([
    { type: "set", path: paths.publishedEntry(ctx.workspace.id, ctx.environmentId, entry.id), data: { ...published } },
    { type: "set", path: paths.entry(ctx.workspace.id, ctx.environmentId, entry.id), data: { ...nextEntry } },
    { type: "set", path: paths.revision(ctx.workspace.id, ctx.environmentId, entry.id, revision.id), data: { ...revision } },
  ]);

  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "entry.published",
    resourceType: "entry",
    resourceId: entry.id,
    resourceName: getEntryTitle(entry, contentType),
    metadata: { version, contentType: contentType.apiId },
  });

  return { entry: nextEntry, published };
}

export async function unpublishEntry(
  ctx: WorkspaceContext,
  entryId: string,
): Promise<ContentEntry> {
  const { entry, contentType } = await loadEntryAndType(ctx, entryId);
  const live = await getPublishedEntry(ctx.workspace.id, ctx.environmentId, entryId);
  if (!live && entry.status !== "published") {
    throw new AppError("CONFLICT", "This entry is not published");
  }

  const timestamp = nowIso();
  const nextEntry: ContentEntry = {
    ...entry,
    status: "draft",
    publishedVersion: null,
    publishedAt: null,
    updatedAt: timestamp,
    updatedBy: ctx.actor.id,
    updatedByName: ctx.actor.name,
  };

  const db = await getDatabase();
  await db.batch([
    { type: "delete", path: paths.publishedEntry(ctx.workspace.id, ctx.environmentId, entryId) },
    { type: "set", path: paths.entry(ctx.workspace.id, ctx.environmentId, entryId), data: { ...nextEntry } },
  ]);

  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "entry.unpublished",
    resourceType: "entry",
    resourceId: entry.id,
    resourceName: getEntryTitle(entry, contentType),
    metadata: { version: live?.version ?? null, contentType: contentType.apiId },
  });
  return nextEntry;
}

export async function getRevisionsForEntry(
  ctx: WorkspaceContext,
  entryId: string,
): Promise<ContentRevision[]> {
  const entry = await getEntry(ctx.workspace.id, ctx.environmentId, entryId);
  if (!entry) throw new AppError("NOT_FOUND", "Entry not found");
  return listRevisions(ctx.workspace.id, ctx.environmentId, entryId);
}

export async function restoreRevision(
  ctx: WorkspaceContext,
  entryId: string,
  revisionId: string,
): Promise<ContentEntry> {
  const { entry, contentType } = await loadEntryAndType(ctx, entryId);
  const revision = await getRevision(ctx.workspace.id, ctx.environmentId, entryId, revisionId);
  if (!revision) throw new AppError("NOT_FOUND", "Revision not found");

  const timestamp = nowIso();
  const version = entry.draftVersion + 1;
  const restoredFields = pruneConditionalFields(
    contentType,
    structuredClone(revision.fields),
    ctx.role,
  );
  const nextEntry: ContentEntry = {
    ...entry,
    fields: restoredFields,
    ...entryMetadata(contentType, restoredFields),
    draftVersion: version,
    updatedAt: timestamp,
    updatedBy: ctx.actor.id,
    updatedByName: ctx.actor.name,
  };

  await getDatabase().then((db) =>
    db.set(paths.entry(ctx.workspace.id, ctx.environmentId, entryId), { ...nextEntry }),
  );
  await syncUniqueFieldValues(ctx, contentType, restoredFields, entryId, entry.fields);
  await saveRevision(ctx.workspace.id, ctx.environmentId, entryId, {
    id: newRevisionId(),
    entryId,
    version,
    fields: structuredClone(restoredFields),
    status: nextEntry.status,
    note: `Restored from v${revision.version}`,
    createdBy: ctx.actor.id,
    createdByName: ctx.actor.name,
    createdAt: timestamp,
  });
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "entry.revision_restored",
    resourceType: "entry",
    resourceId: entryId,
    resourceName: getEntryTitle(nextEntry, contentType),
    metadata: { fromVersion: revision.version, toVersion: version },
  });
  return nextEntry;
}

export async function getPublishedSnapshot(
  ctx: WorkspaceContext,
  entryId: string,
): Promise<PublishedEntry | null> {
  return getPublishedEntry(ctx.workspace.id, ctx.environmentId, entryId);
}

export function previewPayload(entry: ContentEntry, contentType: ContentType) {
  return {
    id: entry.id,
    contentType: contentType.apiId,
    status: entry.status,
    version: entry.draftVersion,
    fields: entry.fields,
    updatedAt: entry.updatedAt,
    isLive: entry.status === "published",
    hasUnpublishedChanges:
      entry.status === "published" && entry.publishedVersion !== entry.draftVersion,
  };
}

export function emptyRevisionId(): string {
  return newId("rev");
}
