import React, { createElement, Fragment, type ReactNode } from "react";
import type { ProseMirrorNode } from "@/lib/types";

/**
 * Validates external and internal link URLs to prevent javascript: and data: injection attacks.
 *
 * @param value Raw link target from marks
 * @returns Safe URL string or '#' fallback
 */
function sanitizeHref(value: unknown): string {
  if (typeof value !== "string") return "#";
  return /^(https?:|mailto:|\/)/i.test(value.trim()) ? value.trim() : "#";
}

/**
 * Applies inline formatting marks (bold, italic, strike, code, link) to a text node.
 *
 * @param text Content node to style
 * @param marks Array of mark definitions
 * @returns React node with wrapped tags
 */
function applyMarks(
  text: ReactNode,
  marks: Array<{ type: string; attrs?: Record<string, unknown> }> = [],
): ReactNode {
  return marks.reduce<ReactNode>((node, mark) => {
    switch (mark.type) {
      case "bold":
        return <strong className="font-semibold text-gray-900">{node}</strong>;
      case "italic":
        return <em className="italic">{node}</em>;
      case "strike":
        return <s className="line-through">{node}</s>;
      case "code":
        return (
          <code className="px-1.5 py-0.5 rounded bg-gray-100 font-mono text-sm text-pink-600">
            {node}
          </code>
        );
      case "link":
        return (
          <a
            href={sanitizeHref(mark.attrs?.href)}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-blue-600 hover:text-blue-800 underline underline-offset-2"
          >
            {node}
          </a>
        );
      default:
        return node;
    }
  }, text);
}

/**
 * Recursive node renderer mapping ProseMirror JSON AST to semantic HTML elements.
 *
 * @param node ProseMirror node
 * @param key React key for rendering stability
 */
function renderNode(node: ProseMirrorNode, key: string): ReactNode {
  switch (node.type) {
    case "doc":
      return (
        <Fragment key={key}>
          {(node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`))}
        </Fragment>
      );
    case "paragraph":
      return (
        <p key={key} className="mb-5 leading-relaxed text-gray-700 text-lg">
          {(node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`))}
        </p>
      );
    case "heading": {
      const level = Math.min(Math.max(Number(node.attrs?.level ?? 2), 1), 6);
      const tag = `h${level}`;
      const headingStyles: Record<number, string> = {
        1: "text-3xl sm:text-4xl font-bold text-gray-900 mt-10 mb-5 tracking-tight",
        2: "text-2xl sm:text-3xl font-bold text-gray-900 mt-8 mb-4 tracking-tight",
        3: "text-xl sm:text-2xl font-semibold text-gray-900 mt-6 mb-3",
        4: "text-lg sm:text-xl font-semibold text-gray-900 mt-5 mb-2",
        5: "text-base font-semibold text-gray-900 mt-4 mb-2",
        6: "text-sm font-semibold text-gray-900 mt-4 mb-2 uppercase tracking-wider",
      };
      return createElement(
        tag,
        { key, className: headingStyles[level] },
        (node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`)),
      );
    }
    case "text":
      return <Fragment key={key}>{applyMarks(node.text ?? "", node.marks)}</Fragment>;
    case "hardBreak":
      return <br key={key} />;
    case "bulletList":
      return (
        <ul key={key} className="list-disc pl-6 mb-6 space-y-2 text-gray-700">
          {(node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`))}
        </ul>
      );
    case "orderedList":
      return (
        <ol key={key} className="list-decimal pl-6 mb-6 space-y-2 text-gray-700">
          {(node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`))}
        </ol>
      );
    case "listItem":
      return (
        <li key={key} className="leading-relaxed">
          {(node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`))}
        </li>
      );
    case "blockquote":
      return (
        <blockquote
          key={key}
          className="border-l-4 border-blue-500 pl-4 py-1 my-6 italic text-gray-600 bg-blue-50/40 rounded-r"
        >
          {(node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`))}
        </blockquote>
      );
    case "codeBlock":
      return (
        <pre
          key={key}
          className="p-4 rounded-lg bg-gray-900 text-gray-100 font-mono text-sm overflow-x-auto my-6"
        >
          <code>{(node.content ?? []).map((child) => child.text ?? "").join("")}</code>
        </pre>
      );
    case "horizontalRule":
      return <hr key={key} className="my-8 border-gray-200" />;
    case "image": {
      const src = typeof node.attrs?.src === "string" ? node.attrs.src : "";
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "Article illustration";
      if (!src) return null;
      return (
        <figure key={key} className="my-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className="w-full rounded-xl shadow-sm border border-gray-200" />
          {alt && <figcaption className="mt-2 text-center text-sm text-gray-500">{alt}</figcaption>}
        </figure>
      );
    }
    default:
      return null;
  }
}

/**
 * RichTextView Component
 *
 * Renders structured ProseMirror JSON documents generated by the Tiptap editor
 * into semantic, accessible HTML without dangerous string evaluation.
 */
export function RichTextView({ doc }: { doc?: ProseMirrorNode | null }) {
  if (!doc || !doc.type) {
    return <p className="text-gray-400 italic">No content available.</p>;
  }

  return <div className="rich-text-content">{renderNode(doc, "root")}</div>;
}
