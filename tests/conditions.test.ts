import { describe, expect, it } from "vitest";
import type { ContentField, ContentType, FieldType } from "@/types";
import {
  evaluateCondition,
  isFieldDisabled,
  isFieldVisible,
  pruneConditionalFields,
} from "@/lib/content/conditions";
import { validateEntryFields } from "@/schemas/entry.schema";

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
    id: "ct_conditions",
    name: "Conditions",
    apiId: "conditions",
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

const conditionalModel = contentType([
  field("status", "Status", "singleSelect", {
    required: true,
    options: [
      { label: "Draft", value: "draft" },
      { label: "Active", value: "active" },
    ],
  }),
  field("message", "Message", "shortText", {
    required: true,
    conditions: { show: { "==": [{ var: "values.status" }, "active"] } },
  }),
  field("secret", "Secret", "shortText", {
    conditions: {
      show: { "==": [{ var: "values.status" }, "active"] },
      clearOnDisabled: true,
    },
  }),
  field("admin_note", "Admin note", "shortText", {
    required: true,
    conditions: {
      show: { in: [{ var: "role" }, ["owner", "admin"]] },
    },
  }),
]);

describe("conditional field evaluation", () => {
  it("evaluates values and roles", () => {
    const message = conditionalModel.fields[1];
    expect(isFieldVisible(message, { values: { status: "active" }, role: "editor" })).toBe(true);
    expect(isFieldVisible(message, { values: { status: "draft" }, role: "editor" })).toBe(false);
    expect(
      isFieldVisible(conditionalModel.fields[3], { values: {}, role: "owner" }),
    ).toBe(true);
    expect(
      isFieldVisible(conditionalModel.fields[3], { values: {}, role: "viewer" }),
    ).toBe(false);
  });

  it("treats a disable rule as disabled when true", () => {
    const disabled = field("locked", "Locked", "shortText", {
      conditions: { disable: { "==": [{ var: "role" }, "viewer"] } },
    });
    expect(isFieldDisabled(disabled, { values: {}, role: "viewer" })).toBe(true);
    expect(isFieldDisabled(disabled, { values: {}, role: "owner" })).toBe(false);
    expect(isFieldDisabled(field("plain", "Plain", "shortText"), { values: {} })).toBe(false);
  });

  it("supports a safe subset of JSON Logic", () => {
    expect(
      evaluateCondition({ "!": [{ empty: [{ var: "values.title" }] }] }, { values: { title: "x" } }),
    ).toBe(true);
    // Malformed rules fail open so a bad rule cannot lock an editor out.
    expect(evaluateCondition({ __proto__: [] } as never, { values: {} })).toBe(true);
  });
});

describe("conditional validation", () => {
  it("skips required fields that are hidden", () => {
    const result = validateEntryFields(
      conditionalModel,
      { status: "draft" },
      { role: "viewer" },
    );
    expect(result.success).toBe(true);
  });

  it("requires visible fields", () => {
    const result = validateEntryFields(
      conditionalModel,
      { status: "active" },
      { role: "viewer" },
    );
    expect(result.success).toBe(false);
    expect(result.errors.message).toBeTruthy();
  });

  it("clears fields marked clearOnDisabled", () => {
    const pruned = pruneConditionalFields(
      conditionalModel,
      { status: "draft", message: "hidden", secret: "remove-me" },
      "viewer",
    );
    expect(pruned.secret).toBeUndefined();
    expect(pruned.message).toBe("hidden");
  });

  it("does not require a role-gated field for a viewer", () => {
    const viewer = validateEntryFields(
      conditionalModel,
      { status: "draft", secret: "keep" },
      { role: "viewer" },
    );
    expect(viewer.success).toBe(true);
    const owner = validateEntryFields(
      conditionalModel,
      { status: "draft" },
      { role: "owner" },
    );
    expect(owner.success).toBe(false);
    expect(owner.errors.admin_note).toBeTruthy();
  });
});
