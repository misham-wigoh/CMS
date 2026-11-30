import type { ContentEntry, ContentType, FieldValues } from "@/types";

/** Human-readable title for an entry, derived from its content model. */
export function getEntryTitle(
  entry: Pick<ContentEntry, "fields" | "slug" | "id">,
  contentType?: Pick<ContentType, "fields"> | null,
): string {
  const fields = entry.fields ?? ({} as FieldValues);
  const preferredIds = ["title", "name", "label", "headline", "heading"];
  for (const id of preferredIds) {
    const value = fields[id];
    if (typeof value === "string" && value.trim()) return value;
  }
  if (contentType) {
    for (const field of contentType.fields) {
      if (!["shortText", "slug"].includes(field.type)) continue;
      const value = fields[field.id];
      if (typeof value === "string" && value.trim()) return value;
    }
    for (const field of contentType.fields) {
      if (field.type !== "longText") continue;
      const value = fields[field.id];
      if (typeof value === "string" && value.trim()) return value.slice(0, 80);
    }
  }
  if (entry.slug) return entry.slug;
  return entry.id;
}

export function getEntryExcerpt(
  entry: Pick<ContentEntry, "fields">,
  contentType?: Pick<ContentType, "fields"> | null,
): string {
  const fields = entry.fields ?? {};
  const ids = contentType
    ? contentType.fields.filter((field) => ["longText", "shortText"].includes(field.type)).map((field) => field.id)
    : ["description", "excerpt", "summary", "body"];
  for (const id of ids) {
    const value = fields[id];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export function getFieldValue(fields: FieldValues, id: string): unknown {
  return fields[id];
}

export function firstTextValue(fields: FieldValues): string {
  for (const key of ["title", "name", "label", "headline", "slug"]) {
    const value = fields[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  for (const value of Object.values(fields)) {
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

export function contentTypeLabel(type: Pick<ContentType, "name">): string {
  return type.name;
}
