import { describe, expect, it } from "vitest";
import {
  buildEntrySchema,
  buildSearchKeywords,
  defaultFieldValues,
  extractSlug,
  validateEntryFields,
} from "@/schemas/entry.schema";
import type { ContentField, ContentType, FieldType } from "@/types";

function field(
  id: string,
  name: string,
  type: FieldType,
  extra: Partial<ContentField> = {},
): ContentField {
  return { id, name, type, required: false, unique: false, ...extra };
}

function contentType(fields: ContentField[]): ContentType {
  return {
    id: "ct_test",
    name: "Test",
    apiId: "test",
    description: "",
    fields,
    deprecatedFields: [],
    status: "active",
    version: 1,
    createdBy: "usr_1",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe("dynamic content validation", () => {
  const model = contentType([
    field("title", "Title", "shortText", { required: true, validations: { minLength: 3 } }),
    field("slug", "Slug", "slug", { required: true, unique: true }),
    field("price", "Price", "number", { validations: { min: 1, max: 100 } }),
    field("tags", "Tags", "multiSelect", {
      options: [
        { label: "One", value: "one" },
        { label: "Two", value: "two" },
      ],
    }),
    field("body", "Body", "richText", { required: true }),
    field("active", "Active", "boolean"),
  ]);

  it("accepts valid fields", () => {
    const result = validateEntryFields(model, {
      title: "Hello",
      slug: "hello",
      price: 20,
      tags: ["one"],
      body: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Body" }] }],
      },
      active: true,
    });
    expect(result.success).toBe(true);
    expect(result.data.price).toBe(20);
  });

  it("reports required fields", () => {
    const result = validateEntryFields(model, { title: "", slug: "", body: {} });
    expect(result.success).toBe(false);
    expect(result.errors.title).toBeTruthy();
    expect(result.errors.slug).toBeTruthy();
    expect(result.errors.body).toBeTruthy();
  });

  it("enforces length and numeric ranges", () => {
    const tooShort = validateEntryFields(model, {
      title: "Hi",
      slug: "hi",
      price: 0,
      body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x" }] }] },
    });
    expect(tooShort.success).toBe(false);
    expect(tooShort.errors.title).toMatch(/at least 3/);
    expect(tooShort.errors.price).toMatch(/at least 1/);
  });

  it("rejects unknown select options", () => {
    const result = validateEntryFields(model, {
      title: "Hello",
      slug: "hello",
      tags: ["three"],
      body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x" }] }] },
    });
    expect(result.success).toBe(false);
    expect(result.errors.tags).toBeTruthy();
  });

  it("builds a Zod schema from the model", () => {
    const schema = buildEntrySchema(model);
    expect(schema.safeParse({ title: "Hello", slug: "hello", body: {} }).success).toBe(false);
  });
});

describe("defaults, slugs and search", () => {
  it("creates sensible defaults", () => {
    const defaults = defaultFieldValues(
      contentType([
        field("active", "Active", "boolean"),
        field("tags", "Tags", "multiSelect", { options: [] }),
        field("body", "Body", "richText"),
        field("title", "Title", "shortText", { defaultValue: "Untitled" }),
      ]),
    );
    expect(defaults.active).toBe(false);
    expect(defaults.tags).toEqual([]);
    expect(defaults.body).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
    expect(defaults.title).toBe("Untitled");
  });

  it("extracts a slug from the model", () => {
    const model = contentType([field("slug", "Slug", "slug")]);
    expect(extractSlug(model, { slug: "hello-world" })).toBe("hello-world");
    expect(extractSlug(model, { slug: "" })).toBeNull();
  });

  it("builds prefix keywords for search", () => {
    const model = contentType([
      field("title", "Title", "shortText"),
      field("tags", "Tags", "multiSelect", { options: [] }),
      field("body", "Body", "richText"),
    ]);
    const keywords = buildSearchKeywords(model, {
      title: "The Grid is a Promise",
      tags: ["design"],
      body: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Columns" }] }],
      },
    });
    expect(keywords).toContain("grid");
    expect(keywords).toContain("gri");
    expect(keywords).toContain("promise");
    expect(keywords).toContain("columns");
  });
});
