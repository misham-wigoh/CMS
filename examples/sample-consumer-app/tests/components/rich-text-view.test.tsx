import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RichTextView } from "../../src/components/rich-text-view";
import type { ProseMirrorNode } from "../../src/lib/types";

/**
 * Unit tests verifying ProseMirror JSON document rendering.
 */
describe("RichTextView Component Rendering", () => {
  it("TC-RTV-01: renders fallback message when doc is undefined or empty", () => {
    const html = renderToStaticMarkup(<RichTextView doc={undefined} />);
    expect(html).toContain("No content available.");
  });

  it("TC-RTV-02: renders paragraph node with proper text", () => {
    const doc: ProseMirrorNode = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Welcome to Ledger CMS consumer application." }],
        },
      ],
    };

    const html = renderToStaticMarkup(<RichTextView doc={doc} />);
    expect(html).toContain("<p class=\"mb-5 leading-relaxed text-gray-700 text-lg\">Welcome to Ledger CMS consumer application.</p>");
  });

  it("TC-RTV-03: renders semantic headings matching level attribute", () => {
    const doc: ProseMirrorNode = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Architecture Overview" }],
        },
      ],
    };

    const html = renderToStaticMarkup(<RichTextView doc={doc} />);
    expect(html).toContain("<h2");
    expect(html).toContain("Architecture Overview</h2>");
  });

  it("TC-RTV-04: applies bold and italic inline marks", () => {
    const doc: ProseMirrorNode = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Bold text",
              marks: [{ type: "bold" }],
            },
            {
              type: "text",
              text: " and italic text",
              marks: [{ type: "italic" }],
            },
          ],
        },
      ],
    };

    const html = renderToStaticMarkup(<RichTextView doc={doc} />);
    expect(html).toContain("<strong class=\"font-semibold text-gray-900\">Bold text</strong>");
    expect(html).toContain("<em class=\"italic\"> and italic text</em>");
  });

  it("TC-RTV-05: sanitizes unsafe javascript: links to #", () => {
    const doc: ProseMirrorNode = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Unsafe Link",
              marks: [
                {
                  type: "link",
                  attrs: { href: "javascript:alert('xss')" },
                },
              ],
            },
            {
              type: "text",
              text: "Safe Link",
              marks: [
                {
                  type: "link",
                  attrs: { href: "https://example.com" },
                },
              ],
            },
          ],
        },
      ],
    };

    const html = renderToStaticMarkup(<RichTextView doc={doc} />);
    expect(html).toContain('href="#"');
    expect(html).toContain('href="https://example.com"');
  });

  it("TC-RTV-06: renders bullet lists and list items", () => {
    const doc: ProseMirrorNode = {
      type: "doc",
      content: [
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "First bullet item" }],
                },
              ],
            },
          ],
        },
      ],
    };

    const html = renderToStaticMarkup(<RichTextView doc={doc} />);
    expect(html).toContain("<ul");
    expect(html).toContain("<li");
    expect(html).toContain("First bullet item");
  });
});
