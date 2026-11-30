import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/guard";
import type { ContentField, ContentType, DeprecatedField } from "@/types";
import { newId, nowIso, slugify } from "@/lib/utils";
import {
  countContentTypes,
  deleteContentTypeRecord,
  findContentTypeByApiId,
  getContentType,
  listContentTypes,
  saveContentType,
} from "@/repositories/content-type.repository";
import { countEntries, countPublishedEntries } from "@/repositories/entry.repository";
import { recordAudit } from "@/repositories/audit.repository";
import {
  cleanupUniqueIndexes,
  deleteUniqueIndexesForContentType,
} from "@/lib/content/unique";
import type { ContentTypeCreateInput, ContentTypeUpdateInput } from "@/schemas/content-type.schema";

export async function getContentTypes(ctx: WorkspaceContext): Promise<ContentType[]> {
  return listContentTypes(ctx.workspace.id, ctx.environmentId, true);
}

export async function getContentTypesForEnvironment(
  workspaceId: string,
  environmentId: string,
): Promise<ContentType[]> {
  return listContentTypes(workspaceId, environmentId);
}

export async function getContentTypeById(
  ctx: WorkspaceContext,
  id: string,
): Promise<ContentType> {
  const contentType = await getContentType(ctx.workspace.id, ctx.environmentId, id);
  if (!contentType) throw new AppError("NOT_FOUND", "Content type not found");
  return contentType;
}

export async function createContentType(
  ctx: WorkspaceContext,
  input: ContentTypeCreateInput,
): Promise<ContentType> {
  const apiId = input.apiId ?? slugify(input.name);
  if (!apiId) throw new AppError("VALIDATION_ERROR", "API ID could not be generated");

  const existing = await findContentTypeByApiId(ctx.workspace.id, ctx.environmentId, apiId);
  if (existing) {
    throw new AppError("CONFLICT", `A content type with API ID "${apiId}" already exists`);
  }

  const timestamp = nowIso();
  const contentType: ContentType = {
    id: newId("ct"),
    name: input.name.trim(),
    apiId,
    description: input.description ?? "",
    fields: input.fields as ContentField[],
    deprecatedFields: [],
    status: "active",
    version: 1,
    createdBy: ctx.actor.id,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await saveContentType(ctx.workspace.id, ctx.environmentId, contentType);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "contentType.created",
    resourceType: "contentType",
    resourceId: contentType.id,
    resourceName: contentType.name,
    metadata: { apiId, fields: contentType.fields.length },
  });
  return contentType;
}

export async function updateContentType(
  ctx: WorkspaceContext,
  id: string,
  input: ContentTypeUpdateInput,
): Promise<ContentType> {
  const existing = await getContentTypeById(ctx, id);
  const nextFields = input.fields as ContentField[];
  const fieldsChanged = JSON.stringify(existing.fields) !== JSON.stringify(nextFields);

  // Removed fields are archived on the model rather than silently forgotten.
  const nextIds = new Set(nextFields.map((field) => field.id));
  const removed = existing.fields.filter((field) => !nextIds.has(field.id));
  const deprecated: DeprecatedField[] = [...(existing.deprecatedFields ?? [])];
  for (const field of removed) {
    if (!deprecated.some((item) => item.id === field.id)) {
      deprecated.push({ ...field, removedAt: nowIso() });
    }
  }

  const contentType: ContentType = {
    ...existing,
    name: input.name.trim(),
    description: input.description ?? "",
    fields: nextFields,
    deprecatedFields: deprecated,
    status: input.status ?? existing.status,
    version: fieldsChanged ? existing.version + 1 : existing.version,
    updatedAt: nowIso(),
  };

  await saveContentType(ctx.workspace.id, ctx.environmentId, contentType);
  await cleanupUniqueIndexes(ctx, contentType);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "contentType.updated",
    resourceType: "contentType",
    resourceId: contentType.id,
    resourceName: contentType.name,
    metadata: {
      version: contentType.version,
      fieldsChanged,
      removedFields: removed.map((field) => field.id),
    },
  });
  return contentType;
}

export async function deleteContentType(ctx: WorkspaceContext, id: string): Promise<void> {
  const contentType = await getContentTypeById(ctx, id);
  const [entries, published] = await Promise.all([
    countEntries(ctx.workspace.id, ctx.environmentId, [
      { field: "contentTypeId", op: "==", value: contentType.id },
    ]),
    countPublishedEntries(ctx.workspace.id, ctx.environmentId, [
      { field: "contentTypeId", op: "==", value: contentType.id },
    ]),
  ]);
  if (entries > 0 || published > 0) {
    throw new AppError(
      "CONFLICT",
      `This content type still contains ${entries} entr${entries === 1 ? "y" : "ies"}. Archive it instead, or delete its entries first.`,
    );
  }
  await deleteContentTypeRecord(ctx.workspace.id, ctx.environmentId, id);
  await deleteUniqueIndexesForContentType(ctx, contentType.id);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "contentType.deleted",
    resourceType: "contentType",
    resourceId: contentType.id,
    resourceName: contentType.name,
    metadata: { apiId: contentType.apiId, version: contentType.version },
  });
}

export async function countContentTypeModels(
  workspaceId: string,
  environmentId: string,
): Promise<number> {
  return countContentTypes(workspaceId, environmentId);
}
