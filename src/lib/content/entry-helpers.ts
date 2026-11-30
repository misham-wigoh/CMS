import { AppError } from "@/lib/errors";
import type { ContentType, FieldValues, Role } from "@/types";
import {
  buildSearchKeywords,
  buildSearchText,
  extractSlug,
  validateEntryFields,
} from "@/schemas/entry.schema";
import { newId } from "@/lib/utils";
export {
  assertUniqueFieldValues,
  syncUniqueFieldValues,
  removeUniqueFieldValues,
} from "@/lib/content/unique";

export function validateFieldsOrThrow(
  contentType: ContentType,
  fields: FieldValues,
  options?: { role?: Role },
): FieldValues {
  const result = validateEntryFields(contentType, fields, options);
  if (!result.success) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Please fix the highlighted fields before saving",
      422,
      { fieldErrors: result.errors },
    );
  }
  return result.data;
}

export function entryMetadata(contentType: ContentType, fields: FieldValues) {
  return {
    slug: extractSlug(contentType, fields),
    searchText: buildSearchText(contentType, fields),
    searchKeywords: buildSearchKeywords(contentType, fields),
  };
}

export function newRevisionId(): string {
  return newId("rev");
}
