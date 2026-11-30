/**
 * Converts the structured page JSON produced by the initial About-page seed
 * into Tiptap/ProseMirror documents, so the content can be edited as rich text.
 * Safe to call with a value that is already a rich-text document.
 */

type RichNode = Record<string, unknown>;

const text = (value: string): RichNode => ({ type: "text", text: String(value) });
const p = (value: string): RichNode => ({
  type: "paragraph",
  content: value ? [text(value)] : [],
});
const heading = (value: string, level: 2 | 3 = 3): RichNode => ({
  type: "heading",
  attrs: { level },
  content: [text(value)],
});
const bullets = (items: string[]): RichNode => ({
  type: "bulletList",
  content: items.filter(Boolean).map((item) => ({
    type: "listItem",
    content: [p(String(item))],
  })),
});
const quote = (value: string): RichNode => ({
  type: "blockquote",
  content: [p(value)],
});
const doc = (...content: RichNode[]): RichNode => ({ type: "doc", content });

function isRichDocument(value: unknown): value is RichNode {
  return Boolean(value && typeof value === "object" && (value as { type?: string }).type === "doc");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function jsonToRichText(fieldId: string, value: unknown): RichNode {
  if (isRichDocument(value)) return value;
  if (value === undefined || value === null) return doc(p(""));

  switch (fieldId) {
    case "hero_actions": {
      const actions = Array.isArray(value) ? value : [];
      return doc(
        p("Page actions"),
        bullets(
          actions.map((action) =>
            isRecord(action)
              ? `${String(action.label ?? "Action")} → ${String(action.href ?? "#")} (${String(action.style ?? "default")})`
              : String(action),
          ),
        ),
      );
    }

    case "quote": {
      if (!isRecord(value)) return doc(p(String(value)));
      return doc(
        quote(String(value.text ?? "")),
        p(`— ${String(value.author ?? "")}${value.role ? `, ${String(value.role)}` : ""}`),
      );
    }

    case "conditions": {
      const items = Array.isArray(value) ? value : [];
      return doc(
        ...items.flatMap((item) =>
          isRecord(item)
            ? [heading(String(item.name ?? "Condition")), p(String(item.description ?? ""))]
            : [p(String(item))],
        ),
      );
    }

    case "treatments": {
      const items = Array.isArray(value) ? value : [];
      return doc(
        ...items.flatMap((item) => {
          if (!isRecord(item)) return [p(String(item))];
          const points = Array.isArray(item.points) ? item.points.map(String) : [];
          return [
            heading(String(item.title ?? "Treatment")),
            p(String(item.description ?? "")),
            ...(points.length ? [bullets(points)] : []),
          ];
        }),
      );
    }

    case "treatment_options": {
      const items = Array.isArray(value) ? value : [];
      return doc(
        ...items.flatMap((item) =>
          isRecord(item)
            ? [
                heading(`${String(item.name ?? "Option")} — ${String(item.category ?? "")}`),
                p(String(item.description ?? "")),
              ]
            : [p(String(item))],
        ),
      );
    }

    case "prevention": {
      if (!isRecord(value)) return doc(p(String(value)));
      const habits = Array.isArray(value.habits) ? value.habits.map(String) : [];
      const earlySigns = Array.isArray(value.earlySigns) ? value.earlySigns : [];
      return doc(
        p(String(value.intro ?? "")),
        heading("Prevent with healthy habits", 2),
        bullets(habits),
        heading("Know the early signs", 2),
        p(String(value.earlySignsIntro ?? "")),
        ...earlySigns.flatMap((sign) => {
          if (!isRecord(sign)) return [p(String(sign))];
          const signs = Array.isArray(sign.signs) ? sign.signs.map(String) : [];
          return [heading(String(sign.title ?? "Early signs")), bullets(signs)];
        }),
      );
    }

    case "warning_signs": {
      const items = Array.isArray(value) ? value : [value];
      return doc(p("Consult a specialist if you notice:"), bullets(items.map(String)));
    }

    case "facilities": {
      const items = Array.isArray(value) ? value : [];
      return doc(
        ...items.flatMap((item) =>
          isRecord(item)
            ? [heading(String(item.name ?? "Facility")), p(String(item.description ?? ""))]
            : [p(String(item))],
        ),
      );
    }

    case "doctors": {
      const items = Array.isArray(value) ? value : [];
      return doc(
        ...items.flatMap((item) =>
          isRecord(item)
            ? [
                heading(String(item.name ?? "Doctor")),
                p(
                  [item.designation, item.specialty]
                    .filter(Boolean)
                    .map(String)
                    .join(" · "),
                ),
              ]
            : [p(String(item))],
        ),
      );
    }

    case "team": {
      if (!isRecord(value)) return doc(p(String(value)));
      return doc(
        heading(String(value.heading ?? "Our team")),
        p(String(value.description ?? "")),
      );
    }

    case "contact": {
      if (!isRecord(value)) return doc(p(String(value)));
      return doc(
        heading(String(value.heading ?? "Contact")),
        p(String(value.address ?? "")),
        p(`Phone: ${String(value.phone ?? "")}`),
        p(`Email: ${String(value.email ?? "")}`),
        p(`Hours: ${String(value.hours ?? "")}`),
        p(String(value.note ?? "")),
      );
    }

    case "seo": {
      if (!isRecord(value)) return doc(p(String(value)));
      return doc(
        p(`SEO title: ${String(value.title ?? "")}`),
        p(`SEO description: ${String(value.description ?? "")}`),
      );
    }

    default: {
      if (typeof value === "string") return doc(p(value));
      return doc(p(JSON.stringify(value, null, 2)));
    }
  }
}
