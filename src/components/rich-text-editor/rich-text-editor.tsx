"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { TaskItem } from "@tiptap/extension-task-item";
import { TaskList } from "@tiptap/extension-task-list";
import {
  Bold,
  Code,
  Columns3,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Rows3,
  Table2,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { cn, getErrorMessage } from "@/lib/utils";

interface SlashItem {
  label: string;
  hint: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  run: (editor: Editor) => void;
}

function ToolbarButton({
  active,
  onClick,
  label,
  children,
  disabled,
}: {
  active?: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "flex size-7 items-center justify-center rounded-[3px] transition-colors disabled:opacity-30 [&_svg]:size-3.5",
        active ? "bg-ink text-cream" : "text-muted hover:bg-paper-deep hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Start writing…",
  disabled,
  onImageUpload,
}: {
  value: unknown;
  onChange: (value: unknown) => void;
  placeholder?: string;
  disabled?: boolean;
  onImageUpload?: (file: File) => Promise<{ src: string; alt?: string }>;
}) {
  const editorRef = useRef<Editor | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const imageInputId = useId();
  const [slash, setSlash] = useState<{
    open: boolean;
    query: string;
    from: number;
    top: number;
    left: number;
    active: number;
  }>({ open: false, query: "", from: 0, top: 0, left: 0, active: 0 });
  const slashRef = useRef(slash);
  const executeSlashRef = useRef<(item: SlashItem) => void>(() => undefined);

  const commands: SlashItem[] = [
    {
      label: "Text",
      hint: "Plain paragraph",
      keywords: "paragraph text",
      icon: Type,
      run: (instance) => instance.chain().focus().setParagraph().run(),
    },
    {
      label: "Heading 2",
      hint: "Section heading",
      keywords: "heading h2 title",
      icon: Heading2,
      run: (instance) => instance.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "Heading 3",
      hint: "Subsection heading",
      keywords: "heading h3 subtitle",
      icon: Heading3,
      run: (instance) => instance.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: "Bullet list",
      hint: "Unordered list",
      keywords: "bullets unordered list",
      icon: List,
      run: (instance) => instance.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Numbered list",
      hint: "Ordered list",
      keywords: "numbers ordered list",
      icon: ListOrdered,
      run: (instance) => instance.chain().focus().toggleOrderedList().run(),
    },
    {
      label: "Task list",
      hint: "Checklist with checkboxes",
      keywords: "todo checklist task",
      icon: ListChecks,
      run: (instance) => instance.chain().focus().toggleTaskList().run(),
    },
    {
      label: "Quote",
      hint: "Pull quote or citation",
      keywords: "blockquote quote citation",
      icon: Quote,
      run: (instance) => instance.chain().focus().toggleBlockquote().run(),
    },
    {
      label: "Table",
      hint: "3 × 3 table with a header",
      keywords: "table grid columns rows",
      icon: Table2,
      run: (instance) =>
        instance.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    },
    {
      label: "Image",
      hint: "Upload an image from the media library",
      keywords: "image photo upload",
      icon: ImageIcon,
      run: () => {
        document.getElementById(imageInputId)?.click();
      },
    },
    {
      label: "Divider",
      hint: "Horizontal rule",
      keywords: "divider rule separator",
      icon: Minus,
      run: (instance) => instance.chain().focus().setHorizontalRule().run(),
    },
  ];

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        link: false,
        heading: { levels: [2, 3] },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      Placeholder.configure({ placeholder }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: (value as object) ?? { type: "doc", content: [{ type: "paragraph" }] },
    editorProps: {
      attributes: {
        class: "prose-editor focus:outline-none px-4 py-4",
      },
      handleKeyDown: (_view, event) => {
        const current = slashRef.current;
        if (!current.open) return false;
        const filtered = filterCommands(commands, current.query);
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setSlash((state) => ({
            ...state,
            active: Math.min(state.active + 1, Math.max(filtered.length - 1, 0)),
          }));
          return true;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setSlash((state) => ({ ...state, active: Math.max(state.active - 1, 0) }));
          return true;
        }
        if (event.key === "Enter" && filtered.length) {
          event.preventDefault();
          executeSlashRef.current(filtered[current.active] ?? filtered[0]);
          return true;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          setSlash((state) => ({ ...state, open: false }));
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange(instance.getJSON());
      updateSlashMenu(instance);
    },
    onSelectionUpdate: ({ editor: instance }) => {
      updateSlashMenu(instance);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    slashRef.current = slash;
  }, [slash]);

  useEffect(() => {
    if (!editor) return;
    const current = JSON.stringify(editor.getJSON());
    const incoming = JSON.stringify(value ?? {});
    if (current !== incoming && value) {
      editor.commands.setContent(value as never, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    const close = () => setSlash((state) => ({ ...state, open: false }));
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, []);

  const updateSlashMenu = (instance: Editor) => {
    const { selection } = instance.state;
    const { $from } = selection;
    if (!selection.empty || !$from.parent.isTextblock) {
      setSlash((state) => (state.open ? { ...state, open: false } : state));
      return;
    }
    const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
    if (!textBefore.startsWith("/") || textBefore.includes("\n") || textBefore.includes(" ")) {
      setSlash((state) => (state.open ? { ...state, open: false } : state));
      return;
    }
    const coords = instance.view.coordsAtPos(selection.from);
    setSlash((state) => ({
      open: true,
      query: textBefore.slice(1),
      from: $from.pos - textBefore.length,
      top: Math.max(8, Math.min(coords.bottom + 4, window.innerHeight - 320)),
      left: Math.max(8, Math.min(coords.left, window.innerWidth - 280)),
      active: Math.min(state.active, Math.max(filterCommands(commands, textBefore.slice(1)).length - 1, 0)),
    }));
  };

  const executeSlash = useCallback(
    (item: SlashItem) => {
      if (!editor) return;
      const current = slashRef.current;
      const to = editor.state.selection.from;
      editor.chain().focus().deleteRange({ from: current.from, to }).run();
      setSlash((state) => ({ ...state, open: false, query: "" }));
      item.run(editor);
    },
    [editor],
  );

  useEffect(() => {
    executeSlashRef.current = executeSlash;
  }, [executeSlash]);

  if (!editor) {
    return <div className="skeleton h-[260px] w-full rounded-[4px]" />;
  }

  async function handleImageFile(file: File) {
    if (!onImageUpload) return;
    setImageUploading(true);
    try {
      const uploaded = await onImageUpload(file);
      editor?.chain().focus().setImage({
        src: uploaded.src,
        alt: uploaded.alt ?? file.name.replace(/\.[^.]+$/, ""),
      }).run();
    } catch (error) {
      window.alert(getErrorMessage(error));
    } finally {
      setImageUploading(false);
    }
  }

  function setLink() {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL", previous ?? "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^(https?:|mailto:|\/)/i.test(url)) {
      window.alert("Use an http(s), mailto or relative URL.");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  function addImage() {
    if (!editor) return;
    if (onImageUpload) {
      document.getElementById(imageInputId)?.click();
      return;
    }
    const url = window.prompt("Image URL");
    if (!url) return;
    if (!/^(https?:|\/)/i.test(url)) {
      window.alert("Use an http(s) or relative image URL.");
      return;
    }
    editor.chain().focus().setImage({ src: url }).run();
  }

  const filteredCommands = filterCommands(commands, slash.query);

  return (
    <div className="relative overflow-hidden rounded-[5px] border border-line-strong bg-surface focus-within:border-ink/40 focus-within:ring-2 focus-within:ring-accent/15">
      <input
        id={imageInputId}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleImageFile(file);
          event.currentTarget.value = "";
        }}
      />
      <div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-paper-deep/30 px-2 py-1.5">
        <ToolbarButton label="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold />
        </ToolbarButton>
        <ToolbarButton label="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic />
        </ToolbarButton>
        <ToolbarButton label="Strikethrough" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
          <span className="line-through text-[12px]">S</span>
        </ToolbarButton>
        <ToolbarButton label="Inline code" active={editor.isActive("code")} onClick={() => editor.chain().focus().toggleCode().run()}>
          <Code />
        </ToolbarButton>
        <span className="mx-1 h-4 w-px bg-line" />
        <ToolbarButton label="Heading 2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          <Heading2 />
        </ToolbarButton>
        <ToolbarButton label="Heading 3" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          <Heading3 />
        </ToolbarButton>
        <span className="mx-1 h-4 w-px bg-line" />
        <ToolbarButton label="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <List />
        </ToolbarButton>
        <ToolbarButton label="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered />
        </ToolbarButton>
        <ToolbarButton label="Task list" active={editor.isActive("taskList")} onClick={() => editor.chain().focus().toggleTaskList().run()}>
          <ListChecks />
        </ToolbarButton>
        <ToolbarButton label="Blockquote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          <Quote />
        </ToolbarButton>
        <span className="mx-1 h-4 w-px bg-line" />
        <ToolbarButton label="Insert table" active={editor.isActive("table")} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
          <Table2 />
        </ToolbarButton>
        {editor.isActive("table") ? (
          <>
            <ToolbarButton label="Add row below" onClick={() => editor.chain().focus().addRowAfter().run()}>
              <Rows3 />
            </ToolbarButton>
            <ToolbarButton label="Add column right" onClick={() => editor.chain().focus().addColumnAfter().run()}>
              <Columns3 />
            </ToolbarButton>
            <ToolbarButton label="Delete table" onClick={() => editor.chain().focus().deleteTable().run()}>
              <Trash2 />
            </ToolbarButton>
          </>
        ) : null}
        <span className="mx-1 h-4 w-px bg-line" />
        <ToolbarButton label="Link" active={editor.isActive("link")} onClick={setLink}>
          <LinkIcon />
        </ToolbarButton>
        <ToolbarButton label={imageUploading ? "Uploading image" : "Upload image"} onClick={addImage}>
          <ImageIcon className={imageUploading ? "animate-pulse" : undefined} />
        </ToolbarButton>
        <span className="ml-auto" />
        <ToolbarButton label="Undo" onClick={() => editor.chain().focus().undo().run()}>
          <Undo2 />
        </ToolbarButton>
        <ToolbarButton label="Redo" onClick={() => editor.chain().focus().redo().run()}>
          <Redo2 />
        </ToolbarButton>
      </div>
      <EditorContent editor={editor} />
      <div className="flex items-center justify-between border-t border-line bg-paper/50 px-3 py-1.5">
        <span className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
          Type / for blocks · structured JSON
        </span>
        <span className="mono text-[8.5px] text-faint">{editor.getText().length} chars</span>
      </div>

      {slash.open ? (
        <div
          className="fixed z-50 w-[270px] overflow-hidden rounded-[6px] border border-line-strong bg-surface p-1 shadow-[0_18px_50px_-18px_rgba(22,21,15,0.4)]"
          style={{ top: slash.top, left: slash.left }}
        >
          {filteredCommands.length ? (
            filteredCommands.map((item, index) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => executeSlash(item)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left",
                    index === slash.active ? "bg-paper-deep" : "hover:bg-paper-deep/60",
                  )}
                >
                  <Icon className="size-3.5 shrink-0 text-muted" />
                  <span className="min-w-0">
                    <span className="block text-[11.5px] font-medium text-ink">{item.label}</span>
                    <span className="block text-[9.5px] text-muted">{item.hint}</span>
                  </span>
                </button>
              );
            })
          ) : (
            <p className="px-2 py-3 text-[11px] text-muted">No matching blocks.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function filterCommands(commands: SlashItem[], query: string): SlashItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return commands;
  return commands.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.keywords.toLowerCase().includes(q),
  );
}
