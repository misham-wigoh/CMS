import { createHash } from "node:crypto";
import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/guard";
import type { ContentType, FieldValues } from "@/types";
import { isFieldVisible } from "@/lib/content/conditions";
import { getDatabase, paths } from "@/lib/db";
import { getEntry } from "@/repositories/entry.repository";
import { nowIso } from "@/lib/utils";

/**
 * Unique values are indexed by a deterministic hash:
 *   hash(contentTypeId | fieldId | value)
 *
 * This avoids composite indexes on arbitrary nested field paths, which cannot
 * be pre-declared for a dynamic content model. Stale records are verified
 * against the owning entry before they can block a new value.
 */

interface UniqueValueRecord {
  id: string;
  contentTypeId: string;
  fieldId: string;
  entryId: string;
  createdAt: string;
}

function uniqueKey(contentTypeId: string, fieldId: string, value: unknown): string {
  return createHash("sha256")
    .update(`${contentTypeId}|${fieldId}|${String(value)}`)
    .digest("hex");
}

function uniqueFields(contentType: ContentType) {
  return contentType.fields.filter(
    (field) => field.unique && !["multiSelect", "boolean", "json", "richText", "media", "reference"].includes(field.type),
  );
}

export async function assertUniqueFieldValues(
  ctx: WorkspaceContext,
  contentType: ContentType,
  fields: FieldValues,
  excludeEntryId?: string,
): Promise<void> {
  const db = await getDatabase();
  for (const field of uniqueFields(contentType)) {
    if (!isFieldVisible(field, { values: fields, role: ctx.role })) continue;
    const value = fields[field.id];
    if (value === undefined || value === null || value === "") continue;

    const key = uniqueKey(contentType.id, field.id, value);
    const record = await db.get<UniqueValueRecord>(
      paths.uniqueValue(ctx.workspace.id, ctx.environmentId, key),
    );
    if (!record || record.entryId === excludeEntryId) continue;

    const owner = await getEntry(ctx.workspace.id, ctx.environmentId, record.entryId);
    if (owner && owner.fields[field.id] === value) {
      throw new AppError(
        "CONFLICT",
        `"${field.name}" must be unique. Another entry already uses this value.`,
        409,
        { fieldId: field.id },
      );
    }
    // The index record is stale (entry deleted, field removed or value changed).
  }
}

export async function syncUniqueFieldValues(
  ctx: WorkspaceContext,
  contentType: ContentType,
  fields: FieldValues,
  entryId: string,
  previousFields?: FieldValues,
): Promise<void> {
  const db = await getDatabase();
  const operations: Parameters<typeof db.batch>[0] = [];

  for (const field of uniqueFields(contentType)) {
    const nextValue = fields[field.id];
    const previousValue = previousFields?.[field.id];

    if (!isFieldVisible(field, { values: fields, role: ctx.role })) {
      for (const value of new Set([previousValue, nextValue])) {
        if (value === undefined || value === null || value === "") continue;
        operations.push({
          type: "delete",
          path: paths.uniqueValue(
            ctx.workspace.id,
            ctx.environmentId,
            uniqueKey(contentType.id, field.id, value),
          ),
        });
      }
      continue;
    }

    if (previousValue !== undefined && previousValue !== nextValue) {
      operations.push({
        type: "delete",
        path: paths.uniqueValue(
          ctx.workspace.id,
          ctx.environmentId,
          uniqueKey(contentType.id, field.id, previousValue),
        ),
      });
    }

    if (nextValue === undefined || nextValue === null || nextValue === "") continue;
    operations.push({
      type: "set",
      path: paths.uniqueValue(
        ctx.workspace.id,
        ctx.environmentId,
        uniqueKey(contentType.id, field.id, nextValue),
      ),
      data: {
        contentTypeId: contentType.id,
        fieldId: field.id,
        entryId,
        createdAt: nowIso(),
      },
    });
  }

  if (operations.length) await db.batch(operations);
}

export async function removeUniqueFieldValues(
  ctx: WorkspaceContext,
  contentType: ContentType,
  fields: FieldValues,
): Promise<void> {
  const db = await getDatabase();
  const operations: Parameters<typeof db.batch>[0] = [];
  for (const field of uniqueFields(contentType)) {
    if (!isFieldVisible(field, { values: fields, role: ctx.role })) continue;
    const value = fields[field.id];
    if (value === undefined || value === null || value === "") continue;
    operations.push({
      type: "delete",
      path: paths.uniqueValue(
        ctx.workspace.id,
        ctx.environmentId,
        uniqueKey(contentType.id, field.id, value),
      ),
    });
  }
  if (operations.length) await db.batch(operations);
}

/** Called when a model removes a field or turns off its unique flag. */
export async function cleanupUniqueIndexes(
  ctx: WorkspaceContext,
  contentType: ContentType,
): Promise<void> {
  const db = await getDatabase();
  const result = await db.list<UniqueValueRecord>(
    paths.uniqueValues(ctx.workspace.id, ctx.environmentId),
    {
      where: [{ field: "contentTypeId", op: "==", value: contentType.id }],
      limit: 500,
    },
  );
  const activeFields = new Set(contentType.fields.filter((field) => field.unique).map((field) => field.id));
  const stale = result.items.filter((record) => !activeFields.has(record.fieldId));
  if (!stale.length) return;
  await db.batch(
    stale.map((record) => ({
      type: "delete" as const,
      path: paths.uniqueValue(ctx.workspace.id, ctx.environmentId, record.id),
    })),
  );
}

export async function deleteUniqueIndexesForContentType(
  ctx: WorkspaceContext,
  contentTypeId: string,
): Promise<void> {
  const db = await getDatabase();
  const result = await db.list<UniqueValueRecord>(
    paths.uniqueValues(ctx.workspace.id, ctx.environmentId),
    {
      where: [{ field: "contentTypeId", op: "==", value: contentTypeId }],
      limit: 500,
    },
  );
  if (!result.items.length) return;
  await db.batch(
    result.items.map((record) => ({
      type: "delete" as const,
      path: paths.uniqueValue(ctx.workspace.id, ctx.environmentId, record.id),
    })),
  );
}
