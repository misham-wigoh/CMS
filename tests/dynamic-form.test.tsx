// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DynamicForm } from "@/components/dynamic-form/dynamic-form";
import type { ContentType } from "@/types";

const contentType: ContentType = {
  id: "ct_test",
  name: "Article",
  apiId: "article",
  description: "",
  deprecatedFields: [],
  status: "active",
  version: 1,
  createdBy: "usr_1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  fields: [
    { id: "title", name: "Title", type: "shortText", required: true, unique: false },
    {
      id: "category",
      name: "Category",
      type: "singleSelect",
      required: false,
      unique: false,
      options: [
        { label: "Design", value: "design" },
        { label: "Engineering", value: "engineering" },
      ],
    },
    { id: "featured", name: "Featured", type: "boolean", required: false, unique: false },
  ],
};

describe("DynamicForm", () => {
  it("renders fields from the content model and emits changes", async () => {
    const user = userEvent.setup();
    const changes: Array<[string, unknown]> = [];
    render(
      <DynamicForm
        contentType={contentType}
        values={{ title: "", featured: false }}
        errors={{ title: "Title is required" }}
        onChange={(id, value) => changes.push([id, value])}
        assets={[]}
        contentTypes={[]}
      />,
    );

    expect(screen.getByText("Title")).toBeInTheDocument();
    expect(screen.getByText("Category")).toBeInTheDocument();
    expect(screen.getByText("Featured")).toBeInTheDocument();
    expect(screen.getByText("Title is required")).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText("Title"), "Hi");
    expect(changes).toEqual([
      ["title", "H"],
      ["title", "i"],
    ]);

    await user.selectOptions(screen.getByRole("combobox"), "design");
    expect(changes).toContainEqual(["category", "design"]);

    await user.click(screen.getByRole("switch"));
    expect(changes).toContainEqual(["featured", true]);
  });

  it("hides fields whose visibility condition does not match", () => {
    const conditional: ContentType = {
      ...contentType,
      fields: [
        {
          id: "status",
          name: "Status",
          type: "singleSelect",
          required: true,
          unique: false,
          options: [
            { label: "Draft", value: "draft" },
            { label: "Active", value: "active" },
          ],
        },
        {
          id: "notes",
          name: "Notes",
          type: "shortText",
          required: true,
          unique: false,
          conditions: { show: { "==": [{ var: "values.status" }, "active"] } },
        },
      ],
    };
    const { rerender } = render(
      <DynamicForm
        contentType={conditional}
        values={{ status: "draft" }}
        errors={{}}
        onChange={() => undefined}
        assets={[]}
        contentTypes={[]}
      />,
    );
    expect(screen.queryByText("Notes")).not.toBeInTheDocument();
    rerender(
      <DynamicForm
        contentType={conditional}
        values={{ status: "active" }}
        errors={{}}
        onChange={() => undefined}
        assets={[]}
        contentTypes={[]}
      />,
    );
    expect(screen.getByText("Notes")).toBeInTheDocument();
  });

  it("shows an empty state for a model without fields", () => {
    render(
      <DynamicForm
        contentType={{ ...contentType, fields: [] }}
        values={{}}
        errors={{}}
        onChange={() => undefined}
        assets={[]}
        contentTypes={[]}
      />,
    );
    expect(screen.getByText("This model has no fields")).toBeInTheDocument();
  });
});
