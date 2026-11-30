import { getDatabase, paths } from "@/lib/db";
import type { ContentTypeRecord } from "@/lib/db/paths";
import type { ContentField } from "@/types";

/**
 * JSON Logic rules routinely contain nested arrays (e.g. the `in` operator),
 * which Firestore does not allow inside document arrays. Store each rule as a
 * JSON string and decode it at the repository boundary.
 */
function encodeField(field: ContentField): ContentField {
  if (!field.conditions) return field;
  const stored: Record<string, unknown> = {};
  if (field.conditions.show !== undefined) stored.show = JSON.stringify(field.conditions.show);
  if (field.conditions.disable !== undefined) stored.disable = JSON.stringify(field.conditions.disable);
  if (field.conditions.clearOnDisabled !== undefined) {
    stored.clearOnDisabled = field.conditions.clearOnDisabled;
  }
  return { ...field, conditions: stored as ContentField["conditions"] };
}

function decodeField(field: ContentField): ContentField {
  if (!field.conditions) return field;
  const parse = (value: unknown) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      return undefined;
    }
  };
  const show = parse(field.conditions.show);
  const disable = parse(field.conditions.disable);
  return {
    ...field,
    conditions: {
      ...(show !== undefined ? { show } : {}),
      ...(disable !== undefined ? { disable } : {}),
      ...(field.conditions.clearOnDisabled !== undefined
        ? { clearOnDisabled: field.conditions.clearOnDisabled }
        : {}),
    },
  };
}

function encodeContentType(contentType: ContentTypeRecord): ContentTypeRecord {
  return {
    ...contentType,
    fields: contentType.fields.map(encodeField),
    deprecatedFields: (contentType.deprecatedFields ?? []).map((field) => encodeField(field) as typeof field),
  };
}

function decodeContentType(contentType: ContentTypeRecord): ContentTypeRecord {
  return {
    ...contentType,
    fields: contentType.fields.map(decodeField),
    deprecatedFields: (contentType.deprecatedFields ?? []).map((field) => decodeField(field) as typeof field),
  };
}

export async function listContentTypes(
  workspaceId: string,
  environmentId: string,
  includeArchived = false,
): Promise<ContentTypeRecord[]> {
  const db = await getDatabase();
  const result = await db.list<ContentTypeRecord>(paths.contentTypes(workspaceId, environmentId), {
    where: includeArchived ? [] : [{ field: "status", op: "==", value: "active" }],
    orderBy: [{ field: "updatedAt", direction: "desc" }],
    limit: 100,
  });
  return result.items.map(decodeContentType);
}

export async function getContentType(
  workspaceId: string,
  environmentId: string,
  id: string,
): Promise<ContentTypeRecord | null> {
  const db = await getDatabase();
  const contentType = await db.get<ContentTypeRecord>(paths.contentType(workspaceId, environmentId, id));
  return contentType ? decodeContentType(contentType) : null;
}

export async function findContentTypeByApiId(
  workspaceId: string,
  environmentId: string,
  apiId: string,
): Promise<ContentTypeRecord | null> {
  const db = await getDatabase();
  const result = await db.list<ContentTypeRecord>(paths.contentTypes(workspaceId, environmentId), {
    where: [{ field: "apiId", op: "==", value: apiId }],
    limit: 1,
  });
  return result.items[0] ? decodeContentType(result.items[0]) : null;
}

export async function saveContentType(
  workspaceId: string,
  environmentId: string,
  contentType: ContentTypeRecord,
): Promise<void> {
  const db = await getDatabase();
  await db.set<ContentTypeRecord>(
    paths.contentType(workspaceId, environmentId, contentType.id),
    encodeContentType(contentType),
  );
}

export async function deleteContentTypeRecord(
  workspaceId: string,
  environmentId: string,
  id: string,
): Promise<void> {
  const db = await getDatabase();
  await db.delete(paths.contentType(workspaceId, environmentId, id));
}

export async function countContentTypes(
  workspaceId: string,
  environmentId: string,
): Promise<number> {
  const db = await getDatabase();
  return db.count(paths.contentTypes(workspaceId, environmentId));
}
