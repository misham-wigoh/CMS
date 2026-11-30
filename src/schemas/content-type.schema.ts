import { z } from "zod";
import { contentFieldsSchema } from "./field.schema";

export const apiIdSchema = z
  .string()
  .trim()
  .min(2, "API ID is required")
  .max(48, "API ID must be 48 characters or fewer")
  .regex(/^[a-z][a-z0-9-]*$/, "Use lowercase letters, numbers and hyphens; start with a letter");

export const contentTypeCreateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  apiId: apiIdSchema.optional(),
  description: z.string().trim().max(400).default(""),
  fields: contentFieldsSchema.default([]),
});

export const contentTypeUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).default(""),
  fields: contentFieldsSchema,
  status: z.enum(["active", "archived"]).optional(),
});

export type ContentTypeCreateInput = z.infer<typeof contentTypeCreateSchema>;
export type ContentTypeUpdateInput = z.infer<typeof contentTypeUpdateSchema>;
