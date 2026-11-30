"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, Code2, Wand2 } from "lucide-react";
import { FieldError, Input, Select, Textarea } from "@/components/ui/form";
import { Switch } from "@/components/ui/controls";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MediaFieldValue, MediaPicker } from "@/components/media-library/media-picker";
import {
  ReferenceFieldValue,
  ReferencePicker,
} from "@/components/dynamic-form/reference-picker";
import { FieldTypeIcon } from "@/components/content-builder/field-type-icon";
import type { Asset, ContentField, ContentType } from "@/types";
import { cn, slugify } from "@/lib/utils";

const RichTextEditor = dynamic(
  () =>
    import("@/components/rich-text-editor/rich-text-editor").then((mod) => mod.RichTextEditor),
  {
    ssr: false,
    loading: () => <div className="skeleton h-[260px] w-full rounded-[5px]" />,
  },
);

interface FieldRendererProps {
  field: ContentField;
  value: unknown;
  onChange: (value: unknown) => void;
  error?: string;
  disabled?: boolean;
  assets: Asset[];
  contentTypes: Array<Pick<ContentType, "id" | "name" | "apiId" | "fields">>;
  onRequestMediaRefresh?: () => void;
  slugSource?: () => string;
  onImageUpload?: (file: File) => Promise<{ src: string; alt?: string }>;
}

function FieldShell({
  field,
  error,
  children,
  hint,
}: {
  field: ContentField;
  error?: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-start justify-between gap-3">
        <div>
          <label
            htmlFor={`field-${field.id}`}
            className="flex items-center gap-1.5 text-[12.5px] font-medium tracking-[-0.01em] text-graphite"
          >
            {field.name}
            {field.required ? <span className="text-accent">*</span> : null}
            {field.unique ? (
              <span className="mono rounded-[2px] border border-gold/25 bg-gold-soft/50 px-1 py-0.5 text-[7.5px] uppercase tracking-[0.08em] text-gold">
                unique
              </span>
            ) : null}
          </label>
          {field.description ? (
            <p className="mt-0.5 text-[10.5px] leading-snug text-faint">{field.description}</p>
          ) : null}
        </div>
        <span className="mono flex shrink-0 items-center gap-1 pt-0.5 text-[7.5px] uppercase tracking-[0.08em] text-faint/80">
          <FieldTypeIcon type={field.type} className="size-2.5" />
          {field.type}
        </span>
      </div>
      {children}
      {hint}
      <FieldError>{error}</FieldError>
    </div>
  );
}

function JsonField({
  value,
  onChange,
  disabled,
  fieldId,
}: {
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
  fieldId: string;
}) {
  const [text, setText] = useState(() =>
    value === undefined || value === null ? "" : JSON.stringify(value, null, 2),
  );
  const [parseError, setParseError] = useState<string | null>(null);
  const lastExternal = useRef(value);

  useEffect(() => {
    if (JSON.stringify(value) === JSON.stringify(lastExternal.current)) return;
    lastExternal.current = value;
    setText(value === undefined || value === null ? "" : JSON.stringify(value, null, 2));
    setParseError(null);
  }, [value]);
  void fieldId;

  return (
    <div>
      <Textarea
        value={text}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          if (!next.trim()) {
            setParseError(null);
            onChange(undefined);
            return;
          }
          try {
            const parsed = JSON.parse(next);
            setParseError(null);
            lastExternal.current = parsed;
            onChange(parsed);
          } catch {
            setParseError("Invalid JSON — this will not be saved until it parses.");
          }
        }}
        spellCheck={false}
        placeholder={'{\n  "key": "value"\n}'}
        className="mono min-h-[130px] text-[11px] leading-relaxed"
      />
      {parseError ? <p className="mt-1 text-[10.5px] text-danger">{parseError}</p> : null}
    </div>
  );
}

export function FieldRenderer({
  field,
  value,
  onChange,
  error,
  disabled,
  assets,
  contentTypes,
  onRequestMediaRefresh,
  slugSource,
  onImageUpload,
}: FieldRendererProps) {
  const [mediaOpen, setMediaOpen] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const id = `field-${field.id}`;

  const selectedAsset = assets.find((asset) => asset.id === value) ?? null;
  const referenceIds = Array.isArray(value)
    ? (value.filter((item) => typeof item === "string") as string[])
    : typeof value === "string" && value
      ? [value]
      : [];

  const input = (() => {
    switch (field.type) {
      case "shortText":
        return (
          <Input
            id={id}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => onChange(event.target.value)}
            placeholder={field.name}
            disabled={disabled}
            maxLength={field.validations?.maxLength}
          />
        );

      case "longText":
        return (
          <Textarea
            id={id}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => onChange(event.target.value)}
            placeholder={field.name}
            disabled={disabled}
            className="min-h-[120px]"
          />
        );

      case "slug":
        return (
          <div className="flex gap-1.5">
            <Input
              id={id}
              value={typeof value === "string" ? value : ""}
              onChange={(event) => onChange(slugify(event.target.value))}
              placeholder="url-safe-slug"
              disabled={disabled}
              className="mono text-[12px]"
            />
            <Button
              type="button"
              variant="outline"
              size="md"
              title="Generate from the first text field"
              onClick={() => {
                const generated = slugify(slugSource?.() ?? "");
                if (generated) onChange(generated);
              }}
            >
              <Wand2 />
            </Button>
          </div>
        );

      case "richText":
        return (
          <RichTextEditor
            value={value ?? { type: "doc", content: [{ type: "paragraph" }] }}
            onChange={onChange}
            disabled={disabled}
            placeholder={`Write ${field.name.toLowerCase()}…`}
            onImageUpload={onImageUpload}
          />
        );

      case "number":
        return (
          <Input
            id={id}
            type="number"
            value={typeof value === "number" ? value : typeof value === "string" ? value : ""}
            onChange={(event) =>
              onChange(event.target.value === "" ? undefined : Number(event.target.value))
            }
            disabled={disabled}
            min={field.validations?.min}
            max={field.validations?.max}
            step="any"
          />
        );

      case "boolean":
        return (
          <div
            className={cn(
              "flex w-full items-center justify-between rounded-[5px] border border-line bg-paper/40 px-3 py-2.5",
              disabled && "opacity-60",
            )}
          >
            <span className="text-[11.5px] text-graphite">
              {value ? "Yes" : "No"}
              <span className="mono ml-2 text-[8.5px] uppercase tracking-[0.08em] text-faint">
                {value ? "true" : "false"}
              </span>
            </span>
            <Switch
              checked={Boolean(value)}
              disabled={disabled}
              onCheckedChange={(checked) => onChange(checked)}
            />
          </div>
        );

      case "date":
        return (
          <div className="relative">
            <Input
              id={id}
              type="date"
              value={typeof value === "string" ? value.slice(0, 10) : ""}
              onChange={(event) => onChange(event.target.value)}
              disabled={disabled}
              className="pl-8"
            />
            <CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
          </div>
        );

      case "media":
        return (
          <>
            <MediaFieldValue
              asset={selectedAsset}
              accept={field.media?.accept ?? "image"}
              onBrowse={() => setMediaOpen(true)}
              onRemove={() => onChange(undefined)}
            />
            <MediaPicker
              open={mediaOpen}
              onOpenChange={setMediaOpen}
              accept={field.media?.accept ?? "image"}
              selectedId={typeof value === "string" ? value : null}
              onSelect={(asset) => {
                onChange(asset.id);
                setMediaOpen(false);
                onRequestMediaRefresh?.();
              }}
            />
          </>
        );

      case "singleSelect":
        return (
          <Select
            id={id}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => onChange(event.target.value || undefined)}
            disabled={disabled}
            placeholder={`Choose ${field.name.toLowerCase()}…`}
            options={(field.options ?? []).map((option) => ({
              value: option.value,
              label: option.label,
            }))}
          />
        );

      case "multiSelect": {
        const selected = Array.isArray(value) ? value : [];
        return (
          <div className="flex flex-wrap gap-1.5">
            {(field.options ?? []).map((option) => {
              const active = selected.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange(
                      active
                        ? selected.filter((item) => item !== option.value)
                        : [...selected, option.value],
                    )
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-1.5 text-[10.5px] transition-colors",
                    active
                      ? "border-ink bg-ink text-cream"
                      : "border-line-strong bg-surface text-graphite hover:border-ink/30",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-3 items-center justify-center rounded-[2px] border",
                      active ? "border-cream/40 bg-cream/15" : "border-line-strong",
                    )}
                  >
                    {active ? <Check className="size-2" strokeWidth={3} /> : null}
                  </span>
                  {option.label}
                </button>
              );
            })}
            {(field.options ?? []).length === 0 ? (
              <p className="text-[10.5px] text-faint">No options configured.</p>
            ) : null}
          </div>
        );
      }

      case "reference":
        return (
          <>
            <ReferenceFieldValue
              ids={referenceIds}
              contentTypes={contentTypes}
              onBrowse={() => setReferenceOpen(true)}
              onRemove={(removeId) => {
                if (field.reference?.multiple) {
                  onChange(referenceIds.filter((item) => item !== removeId));
                } else {
                  onChange(undefined);
                }
              }}
            />
            <ReferencePicker
              open={referenceOpen}
              onOpenChange={setReferenceOpen}
              value={field.reference?.multiple ? referenceIds : referenceIds[0] ?? ""}
              multiple={field.reference?.multiple ?? false}
              contentTypeIds={field.reference?.contentTypeIds ?? []}
              contentTypes={contentTypes}
              onSelect={(next) => onChange(next || undefined)}
            />
          </>
        );

      case "json":
        return <JsonField value={value} onChange={onChange} disabled={disabled} fieldId={field.id} />;

      default:
        return null;
    }
  })();

  if (field.type === "richText") {
    return (
      <FieldShell field={field} error={error}>
        {input}
      </FieldShell>
    );
  }

  return (
    <FieldShell
      field={field}
      error={error}
      hint={
        field.validations?.maxLength ? (
          <p className="mt-1 text-right mono text-[8.5px] text-faint">
            {String(typeof value === "string" ? value.length : 0)} / {field.validations.maxLength}
          </p>
        ) : null
      }
    >
      {input}
    </FieldShell>
  );
}

export function fieldSpan(field: ContentField): string {
  switch (field.type) {
    case "richText":
    case "longText":
    case "media":
    case "reference":
    case "json":
      return "sm:col-span-2";
    default:
      return "";
  }
}

export function FieldTypePill({ field }: { field: ContentField }) {
  return (
    <Badge variant="outline" size="sm">
      <Code2 className="size-2.5" />
      {field.type}
    </Badge>
  );
}
