import { describe, expect, it } from "vitest";
import { slugify, relativeTime, richTextToPlainText, formatBytes, initials } from "@/lib/utils";

describe("slugify", () => {
  it("normalises accents, apostrophes and separators", () => {
    expect(slugify("Crème Brûlée & Co.'s")).toBe("creme-brulee-co-s");
    expect(slugify("  Hello   World  ")).toBe("hello-world");
    expect(slugify("a--b__c")).toBe("a-b-c");
  });

  it("caps the slug length", () => {
    expect(slugify("a".repeat(120)).length).toBe(80);
  });
});

describe("relativeTime", () => {
  it("returns readable units", () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 3_600_000).toISOString();
    expect(relativeTime(twoHoursAgo)).toBe("2 hours ago");
    const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000).toISOString();
    expect(relativeTime(threeDaysAgo)).toBe("3 days ago");
  });

  it("handles empty and invalid timestamps", () => {
    expect(relativeTime(null)).toBe("—");
    expect(relativeTime("not-a-date")).toBe("—");
  });
});

describe("rich text helpers", () => {
  it("extracts plain text from a Tiptap document", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Hello" }] },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "World" }] },
      ],
    };
    expect(richTextToPlainText(doc)).toContain("Hello");
    expect(richTextToPlainText(doc)).toContain("World");
  });
});

describe("misc formatting", () => {
  it("formats bytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
  });

  it("derives initials", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("Mira")).toBe("M");
  });
});
