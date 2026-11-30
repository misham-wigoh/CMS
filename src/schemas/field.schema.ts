import { z } from "zod";
import { FIELD_TYPES, type ContentField, type FieldType } from "@/types";
import { validateJsonLogicRule } from "@/lib/content/conditions";

export const fieldIdSchema = z
  .string()
  .min(1, "Field ID is required")
  .max(48, "Field ID must be 48 characters or fewer")
  .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "Use letters, numbers and underscores; start with a letter")
  .refine(
    (value) => !["id", "createdAt", "updatedAt", "status"].includes(value),
    "This field ID is reserved",
  );

export const fieldTypeSchema = z.enum(FIELD_TYPES);

export const selectOptionSchema = z.object({
  label: z.string().trim().min(1, "Option label is required").max(80),
  value: z
    .string()
    .trim()
    .min(1, "Option value is required")
    .max(80)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, "Option values must be URL-safe"),
});

export const fieldValidationsSchema = z
  .object({
    minLength: z.number().int().min(0).max(100_000).optional(),
    maxLength: z.number().int().min(1).max(100_000).optional(),
    pattern: z.string().max(300).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    minItems: z.number().int().min(0).max(100).optional(),
    maxItems: z.number().int().min(1).max(100).optional(),
  })
  .refine(
    (value) =>
      value.minLength === undefined ||
      value.maxLength === undefined ||
      value.minLength <= value.maxLength,
    { message: "Minimum length cannot exceed maximum length", path: ["minLength"] },
  )
  .refine(
    (value) => value.min === undefined || value.max === undefined || value.min <= value.max,
    { message: "Minimum cannot exceed maximum", path: ["min"] },
  )
  .refine(
    (value) =>
      value.minItems === undefined ||
      value.maxItems === undefined ||
      value.minItems <= value.maxItems,
    { message: "Minimum items cannot exceed maximum items", path: ["minItems"] },
  )
  .refine(
    (value) => {
      if (!value.pattern) return true;
      try {
        new RegExp(value.pattern);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Pattern must be a valid regular expression", path: ["pattern"] },
  );

export const jsonLogicRuleSchema = z.unknown().superRefine((value, ctx) => {
  if (value === undefined) return;
  const error = validateJsonLogicRule(value);
  if (error) ctx.addIssue({ code: "custom", message: error });
  if (JSON.stringify(value).length > 8_000) {
    ctx.addIssue({ code: "custom", message: "Condition rule is too large" });
  }
});

export const fieldConditionsSchema = z.object({
  show: jsonLogicRuleSchema.optional(),
  disable: jsonLogicRuleSchema.optional(),
  clearOnDisabled: z.boolean().optional(),
});

export const contentFieldSchema = z
  .object({
    id: fieldIdSchema,
    name: z.string().trim().min(1, "Field name is required").max(80),
    type: fieldTypeSchema,
    required: z.boolean().default(false),
    unique: z.boolean().default(false),
    description: z.string().trim().max(400).optional(),
    defaultValue: z.unknown().optional(),
    options: z.array(selectOptionSchema).max(100).optional(),
    reference: z
      .object({
        contentTypeIds: z.array(z.string().min(1)).max(20),
        multiple: z.boolean().default(false),
      })
      .optional(),
    media: z
      .object({
        accept: z.enum(["image", "any"]).default("image"),
      })
      .optional(),
    validations: fieldValidationsSchema.optional(),
    conditions: fieldConditionsSchema.optional(),
  })
  .superRefine((field, ctx) => {
    if ((field.type === "singleSelect" || field.type === "multiSelect") && !field.options?.length) {
      ctx.addIssue({
        code: "custom",
        message: "Add at least one option",
        path: ["options"],
      });
    }
    if (field.type === "reference" && !field.reference?.contentTypeIds.length) {
      ctx.addIssue({
        code: "custom",
        message: "Choose at least one content type to reference",
        path: ["reference", "contentTypeIds"],
      });
    }
    if (field.options) {
      const values = field.options.map((option) => option.value);
      if (new Set(values).size !== values.length) {
        ctx.addIssue({ code: "custom", message: "Option values must be unique", path: ["options"] });
      }
    }
    if (field.unique && ["richText", "json", "media", "reference", "boolean", "multiSelect"].includes(field.type)) {
      ctx.addIssue({
        code: "custom",
        message: "Uniqueness is not available for this field type",
        path: ["unique"],
      });
    }
    if (field.type === "slug" && field.required === false) {
      // Allowed: a slug may be optional, but when supplied it must be URL-safe.
    }
  });

export type FieldInput = z.input<typeof contentFieldSchema>;
export type FieldParsed = z.output<typeof contentFieldSchema>;

export const contentFieldsSchema = z
  .array(contentFieldSchema)
  .max(80, "A content type can have at most 80 fields")
  .superRefine((fields, ctx) => {
    const ids = fields.map((field) => field.id);
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    if (duplicates.length) {
      ctx.addIssue({
        code: "custom",
        message: `Duplicate field ID: ${[...new Set(duplicates)].join(", ")}`,
      });
    }
  });

export function emptyField(type: FieldType, index = 0): ContentField {
  return {
    id: `field_${index + 1}`,
    name: `Field ${index + 1}`,
    type,
    required: false,
    unique: false,
    ...(type === "singleSelect" || type === "multiSelect"
      ? { options: [{ label: "Option one", value: "option-one" }] }
      : {}),
    ...(type === "media" ? { media: { accept: "image" as const } } : {}),
    ...(type === "reference" ? { reference: { contentTypeIds: [], multiple: false } } : {}),
  };
}

export function isChoiceField(field: ContentField): boolean {
  return field.type === "singleSelect" || field.type === "multiSelect";
}

export function supportsUnique(field: ContentField): boolean {
  return !["richText", "json", "media", "reference", "boolean", "multiSelect"].includes(field.type);
}

export function supportsPlaceholder(field: ContentField): boolean {
  return ["shortText", "longText", "slug", "json"].includes(field.type);
}
