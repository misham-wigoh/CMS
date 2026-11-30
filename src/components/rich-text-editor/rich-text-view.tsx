"use client";

import { createElement, Fragment, type ReactNode } from "react";

interface Mark {
  type: string;
  attrs?: Record<string, unknown>;
}

interface Node {
  type?: string;
  text?: string;
  marks?: Mark[];
  attrs?: Record<string, unknown>;
  content?: Node[];
}

function safeHref(value: unknown): string {
  if (typeof value !== "string") return "#";
  return /^(https?:|mailto:|\/)/i.test(value) ? value : "#";
}

function applyMarks(text: ReactNode, marks: Mark[] = []): ReactNode {
  return marks.reduce<ReactNode>((node, mark) => {
    switch (mark.type) {
      case "bold":
        return <strong>{node}</strong>;
      case "italic":
        return <em>{node}</em>;
      case "strike":
        return <s>{node}</s>;
      case "code":
        return <code>{node}</code>;
      case "link":
        return (
          <a href={safeHref(mark.attrs?.href)} target="_blank" rel="noopener noreferrer nofollow">
            {node}
          </a>
        );
      default:
        return node;
    }
  }, text);
}

function renderNode(node: Node, key: string): ReactNode {
  switch (node.type) {
    case "doc":
      return <Fragment key={key}>{(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}</Fragment>;
    case "paragraph":
      return <p key={key}>{(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}</p>;
    case "heading": {
      const level = Number(node.attrs?.level ?? 2);
      const tag = `h${level === 3 ? 3 : 2}`;
      return createElement(
        tag,
        { key },
        (node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`)),
      );
    }
    case "text":
      return <Fragment key={key}>{applyMarks(node.text ?? "", node.marks)}</Fragment>;
    case "hardBreak":
      return <br key={key} />;
    case "bulletList":
      return <ul key={key}>{(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}</ul>;
    case "orderedList":
      return <ol key={key}>{(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}</ol>;
    case "listItem":
      return <li key={key}>{(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}</li>;
    case "blockquote":
      return (
        <blockquote key={key}>
          {(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}
        </blockquote>
      );
    case "codeBlock":
      return (
        <pre key={key}>
          <code>{(node.content ?? []).map((child) => child.text ?? "").join("")}</code>
        </pre>
      );
    case "horizontalRule":
      return <hr key={key} />;
    case "table":
      return (
        <div key={key} className="tableWrapper">
          <table>
            <tbody>{(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}</tbody>
          </table>
        </div>
      );
    case "tableRow":
      return <tr key={key}>{(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}</tr>;
    case "tableHeader":
      return (
        <th key={key} colSpan={Number(node.attrs?.colspan ?? 1)} rowSpan={Number(node.attrs?.rowspan ?? 1)}>
          {(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}
        </th>
      );
    case "tableCell":
      return (
        <td key={key} colSpan={Number(node.attrs?.colspan ?? 1)} rowSpan={Number(node.attrs?.rowspan ?? 1)}>
          {(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}
        </td>
      );
    case "taskList":
      return (
        <ul key={key} data-type="taskList">
          {(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}
        </ul>
      );
    case "taskItem": {
      const checked = Boolean(node.attrs?.checked);
      return (
        <li key={key} data-checked={checked ? "true" : "false"}>
          <label>
            <input type="checkbox" checked={checked} readOnly tabIndex={-1} />
            <span>
              {(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}
            </span>
          </label>
        </li>
      );
    }
    case "image":
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={key}
          src={safeHref(node.attrs?.src)}
          alt={typeof node.attrs?.alt === "string" ? node.attrs.alt : ""}
          loading="lazy"
        />
      );
    default:
      return <Fragment key={key}>{(node.content ?? []).map((child, i) => renderNode(child, `${key}-${i}`))}</Fragment>;
  }
}

export function RichTextView({ value }: { value: unknown }) {
  if (!value || typeof value !== "object") {
    return <p className="text-[12px] text-faint">No content yet.</p>;
  }
  return <div className="prose-editor">{renderNode(value as Node, "root")}</div>;
}
