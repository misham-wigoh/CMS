import { z } from "zod";
import type { ContentField, ContentType, FieldValues, Role } from "@/types";
import { isFieldDisabled, isFieldVisible, pruneConditionalFields } from "@/lib/content/conditions";
import { isRichTextEmpty, richTextToPlainText } from "@/lib/utils";

const RICH_TEXT_EMPTY = { type: "doc", content: [{ type: "paragraph" }] };

function textSchema(field: ContentField): z.ZodString {
  let schema = z.string().trim();
  const min = field.validations?.minLength ?? 0;
  if (min > 0) schema = schema.min(min, `Must be at least ${min} characters`);
  if (field.validations?.maxLength) {
    schema = schema.max(field.validations.maxLength, `Must be at most ${field.validations.maxLength} characters`);
  }
  if (field.validations?.pattern) {
    try {
      const pattern = new RegExp(field.validations.pattern);
      schema = schema.regex(pattern, "Does not match the required format");
    } catch {
      // Invalid patterns are rejected when the model is saved.
    }
  }
  return schema;
}

function requiredMessage(field: ContentField): string {
  return `${field.name} is required`;
}

/** Build a Zod validator for a single field definition. */
export function fieldValueSchema(field: ContentField): z.ZodType {
  const optional = !field.required;

  switch (field.type) {
    case "shortText":
    case "longText": {
      const base = textSchema(field);
      if (!optional) return base.min(1, requiredMessage(field));
      return z.preprocess((value) => (value === "" ? undefined : value), base.optional());
    }
    case "slug": {
      const base = z
        .string()
        .trim()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");
      return z
        .union([base, z.literal("")])
        .optional()
        .refine((value) => optional || (typeof value === "string" && value.length > 0), {
          message: requiredMessage(field),
        });
    }
    case "richText": {
      return z
        .unknown()
        .optional()
        .refine((value) => optional || !isRichTextEmpty(value), {
          message: requiredMessage(field),
        });
    }
    case "number": {
      const base = z
        .number({ message: "Enter a number" })
        .finite("Enter a valid number")
        .refine(
          (value) => field.validations?.min === undefined || value >= field.validations.min,
          { message: `Must be at least ${field.validations?.min}` },
        )
        .refine(
          (value) => field.validations?.max === undefined || value <= field.validations.max,
          { message: `Must be at most ${field.validations?.max}` },
        );
      return z
        .unknown()
        .optional()
        .superRefine((value, ctx) => {
          if (value === undefined || value === null || value === "") {
            if (field.required) {
              ctx.addIssue({ code: "custom", message: requiredMessage(field) });
            }
            return;
          }
          const result = base.safeParse(typeof value === "string" ? Number(value) : value);
          if (!result.success) {
            for (const issue of result.error.issues) {
              ctx.addIssue({ code: "custom", message: issue.message });
            }
          }
        })
        .transform((value) => {
          if (value === undefined || value === null || value === "") return undefined;
          return typeof value === "string" ? Number(value) : value;
        });
    }
    case "boolean": {
      return z.boolean().default(false);
    }
    case "date": {
      return z
        .union([
          z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, "Use a valid date"),
          z.literal(""),
        ])
        .optional()
        .refine((value) => optional || (typeof value === "string" && value.length > 0), {
          message: requiredMessage(field),
        });
    }
    case "media": {
      return z
        .union([z.string().min(1), z.null()])
        .optional()
        .refine((value) => optional || (typeof value === "string" && value.length > 0), {
          message: requiredMessage(field),
        });
    }
    case "singleSelect": {
      const values = (field.options ?? []).map((option) => option.value);
      const base = values.length
        ? z.enum(values as [string, ...string[]], { message: "Choose a valid option" })
        : z.string();
      return z
        .union([base, z.literal("")])
        .optional()
        .refine((value) => optional || (typeof value === "string" && value.length > 0), {
          message: requiredMessage(field),
        });
    }
    case "multiSelect": {
      const values = (field.options ?? []).map((option) => option.value);
      const item = values.length
        ? z.enum(values as [string, ...string[]], { message: "Choose valid options" })
        : z.string();
      let base = z.array(item);
      if (field.required) base = base.min(1, "Choose at least one option");
      if (field.validations?.minItems) {
        base = base.min(field.validations.minItems, `Choose at least ${field.validations.minItems}`);
      }
      if (field.validations?.maxItems) {
        base = base.max(field.validations.maxItems, `Choose at most ${field.validations.maxItems}`);
      }
      return z.array(z.unknown()).optional().superRefine((value, ctx) => {
        if (value === undefined) {
          if (field.required) ctx.addIssue({ code: "custom", message: requiredMessage(field) });
          return;
        }
        const result = base.safeParse(value);
        if (!result.success) {
          for (const issue of result.error.issues) {
            ctx.addIssue({ code: "custom", message: issue.message });
          }
        }
      });
    }
    case "reference": {
      const multiple = field.reference?.multiple ?? false;
      return z
        .unknown()
        .optional()
        .superRefine((value, ctx) => {
          const empty =
            value === undefined ||
            value === null ||
            value === "" ||
            (Array.isArray(value) && value.length === 0);
          if (empty) {
            if (field.required) ctx.addIssue({ code: "custom", message: requiredMessage(field) });
            return;
          }
          if (multiple && !Array.isArray(value)) {
            ctx.addIssue({ code: "custom", message: "Choose one or more entries" });
          }
          if (!multiple && Array.isArray(value)) {
            ctx.addIssue({ code: "custom", message: "Choose a single entry" });
          }
        });
    }
    case "json": {
      return z
        .unknown()
        .optional()
        .refine(
          (value) =>
            optional ||
            (value !== undefined &&
              value !== null &&
              !(typeof value === "string" && value.trim() === "")),
          { message: requiredMessage(field) },
        );
    }
    default: {
      return z.unknown().optional();
    }
  }
}

export function buildEntrySchema(
  contentType: ContentType,
  options?: { values?: FieldValues; role?: Role },
) {
  const shape: Record<string, z.ZodType> = {};
  const context = {
    values: options?.values ?? {},
    role: options?.role,
  };
  for (const field of contentType.fields) {
    const conditional =
      !isFieldVisible(field, context) || isFieldDisabled(field, context);
    shape[field.id] = conditional ? z.unknown().optional() : fieldValueSchema(field);
  }
  return z.object(shape);
}

export interface EntryValidationResult {
  success: boolean;
  data: FieldValues;
  errors: Record<string, string>;
}

/**
 * Validate a field bag against a content model. Unrecognised keys are preserved
 * by the caller so removing a field never destroys stored content.
 */
export function validateEntryFields(
  contentType: ContentType,
  values: FieldValues,
  options?: { role?: Role },
): EntryValidationResult {
  const result = buildEntrySchema(contentType, {
    values,
    role: options?.role,
  }).safeParse(values);
  if (result.success) {
    return {
      success: true,
      data: pruneConditionalFields(
        contentType,
        normalizeValues(contentType, result.data as FieldValues),
        options?.role,
      ),
      errors: {},
    };
  }
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "_form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return { success: false, data: values, errors };
}

function normalizeValues(contentType: ContentType, values: FieldValues): FieldValues {
  const next: FieldValues = { ...values };
  for (const field of contentType.fields) {
    if (field.type === "richText" && next[field.id] === undefined) {
      next[field.id] = RICH_TEXT_EMPTY;
    }
    if (field.type === "multiSelect" && !Array.isArray(next[field.id])) {
      next[field.id] = [];
    }
    if (field.type === "boolean") {
      next[field.id] = Boolean(next[field.id]);
    }
    if (next[field.id] === "") next[field.id] = undefined;
  }
  return next;
}

export function defaultFieldValues(contentType: ContentType): FieldValues {
  const values: FieldValues = {};
  for (const field of contentType.fields) {
    if (field.defaultValue !== undefined && field.defaultValue !== null) {
      values[field.id] = field.defaultValue;
    } else if (field.type === "richText") {
      values[field.id] = RICH_TEXT_EMPTY;
    } else if (field.type === "boolean") {
      values[field.id] = false;
    } else if (field.type === "multiSelect") {
      values[field.id] = [];
    }
  }
  return values;
}

/** Extract the value used for the delivery API's slug route. */
export function extractSlug(contentType: ContentType, fields: FieldValues): string | null {
  const explicit = contentType.fields.find((field) => field.type === "slug");
  const candidate = explicit ? fields[explicit.id] : fields.slug;
  return typeof candidate === "string" && candidate.length > 0 ? candidate : null;
}

/** Token + prefix index for Firestore array-contains search. */
export function buildSearchKeywords(contentType: ContentType, fields: FieldValues): string[] {
  const parts: string[] = [];
  for (const field of contentType.fields) {
    const value = fields[field.id];
    if (field.type === "richText") {
      parts.push(richTextToPlainText(value));
    } else if (typeof value === "string") {
      if (["shortText", "longText", "slug"].includes(field.type)) parts.push(value);
    } else if (Array.isArray(value)) {
      parts.push(value.filter((item) => typeof item === "string").join(" "));
    }
  }
  const tokens = parts
    .join(" ")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);
  const keywords = new Set<string>();
  for (const token of tokens) {
    keywords.add(token);
    for (let length = 2; length < token.length && length <= 14; length += 1) {
      keywords.add(token.slice(0, length));
    }
    if (keywords.size > 500) break;
  }
  return [...keywords].slice(0, 500);
}

export function buildSearchText(contentType: ContentType, fields: FieldValues): string {
  const parts: string[] = [];
  for (const field of contentType.fields) {
    if (!["shortText", "longText", "slug", "singleSelect", "multiSelect", "date"].includes(field.type)) {
      continue;
    }
    const value = fields[field.id];
    if (typeof value === "string") parts.push(value);
    if (Array.isArray(value)) parts.push(value.filter((item) => typeof item === "string").join(" "));
  }
  return parts.join(" ").toLowerCase().slice(0, 2000);
}

export const entryCreateSchema = z.object({
  contentTypeId: z.string().min(1),
  fields: z.record(z.string(), z.unknown()).default({}),
});

export const entryUpdateSchema = z.object({
  fields: z.record(z.string(), z.unknown()),
});

export const revisionRestoreSchema = z.object({
  revisionId: z.string().min(1),
});

export const entriesQuerySchema = z.object({
  contentTypeId: z.string().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(["updatedAt", "createdAt", "publishedAt"]).default("updatedAt"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
});
