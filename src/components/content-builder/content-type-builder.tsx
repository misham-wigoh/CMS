"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  GripVertical,
  Info,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, FieldError, FieldLabel, Input, Select, Textarea } from "@/components/ui/form";
import { Switch, Checkbox } from "@/components/ui/controls";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/feedback";
import { useApi } from "@/components/dashboard/workspace-provider";
import { FieldTypeIcon } from "@/components/content-builder/field-type-icon";
import { ConditionEditor } from "@/components/content-builder/condition-editor";
import { cn, getErrorMessage, slugify } from "@/lib/utils";
import { FIELD_TYPES, FIELD_TYPE_META, type ContentField, type ContentType, type FieldType } from "@/types";
import {
  contentFieldsSchema,
  emptyField,
  supportsUnique,
} from "@/schemas/field.schema";
import { contentTypeCreateSchema, contentTypeUpdateSchema } from "@/schemas/content-type.schema";

interface FieldDraft {
  key: string;
  field: ContentField;
  originalId?: string;
  autoId: boolean;
}

function toDraft(field: ContentField, key?: string, original = true): FieldDraft {
  return {
    key: key ?? field.id,
    field: structuredClone(field),
    originalId: original ? field.id : undefined,
    autoId: false,
  };
}

function suggestionsFor(type: FieldType) {
  switch (type) {
    case "shortText":
      return { name: "Title", id: "title" };
    case "longText":
      return { name: "Excerpt", id: "excerpt" };
    case "richText":
      return { name: "Body", id: "body" };
    case "number":
      return { name: "Price", id: "price" };
    case "boolean":
      return { name: "Featured", id: "featured" };
    case "date":
      return { name: "Published date", id: "published_date" };
    case "media":
      return { name: "Cover image", id: "cover_image" };
    case "singleSelect":
      return { name: "Status", id: "status" };
    case "multiSelect":
      return { name: "Tags", id: "tags" };
    case "reference":
      return { name: "Author", id: "author" };
    case "json":
      return { name: "Metadata", id: "metadata" };
    case "slug":
      return { name: "Slug", id: "slug" };
    default:
      return { name: "Field", id: "field" };
  }
}

export function ContentTypeBuilder({
  workspaceSlug,
  mode,
  contentType,
  contentTypes,
}: {
  workspaceSlug: string;
  mode: "create" | "edit";
  contentType?: ContentType;
  contentTypes: Array<{ id: string; name: string; apiId: string }>;
}) {
  const router = useRouter();
  const api = useApi();
  const base = `/w/${workspaceSlug}`;

  const [name, setName] = useState(contentType?.name ?? "");
  const [apiId, setApiId] = useState(contentType?.apiId ?? "");
  const [apiIdTouched, setApiIdTouched] = useState(Boolean(contentType));
  const [description, setDescription] = useState(contentType?.description ?? "");
  const [status, setStatus] = useState<"active" | "archived">(contentType?.status ?? "active");
  const [fields, setFields] = useState<FieldDraft[]>(
    (contentType?.fields ?? []).map((field) => toDraft(field)),
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(
    contentType?.fields[0] ? toDraft(contentType.fields[0]).key : null,
  );
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleteOpen, setDeleteOpen] = useState(false);

  const selected = fields.find((item) => item.key === selectedKey) ?? null;
  const dirty = useMemo(() => {
    if (!contentType) return true;
    return (
      name !== contentType.name ||
      description !== contentType.description ||
      status !== contentType.status ||
      JSON.stringify(fields.map((item) => item.field)) !== JSON.stringify(contentType.fields)
    );
  }, [contentType, name, description, status, fields]);

  const removedExisting = useMemo(() => {
    if (!contentType) return [];
    const ids = new Set(fields.map((item) => item.originalId).filter(Boolean));
    return contentType.fields.filter((field) => !ids.has(field.id));
  }, [contentType, fields]);

  function updateSelected(patch: Partial<ContentField>) {
    if (!selected) return;
    setFields((current) =>
      current.map((item) =>
        item.key === selected.key ? { ...item, field: { ...item.field, ...patch } } : item,
      ),
    );
  }

  function addField(type: FieldType) {
    const suggestion = suggestionsFor(type);
    const usedIds = new Set(fields.map((item) => item.field.id));
    let candidate = suggestion.id;
    let index = 2;
    while (usedIds.has(candidate)) {
      candidate = `${suggestion.id}_${index}`;
      index += 1;
    }
    const field: ContentField = {
      ...emptyField(type, fields.length),
      id: candidate,
      name: suggestion.name,
    };
    const draft: FieldDraft = {
      key: crypto.randomUUID(),
      field,
      autoId: false,
    };
    setFields((current) => [...current, draft]);
    setSelectedKey(draft.key);
    setErrors({});
  }

  function addBlankField(type: FieldType) {
    const field = emptyField(type, fields.length);
    const used = new Set(fields.map((item) => item.field.id));
    let index = fields.length + 1;
    while (used.has(field.id)) {
      field.id = `field_${index}`;
      index += 1;
    }
    const draft: FieldDraft = { key: crypto.randomUUID(), field, autoId: true };
    setFields((current) => [...current, draft]);
    setSelectedKey(draft.key);
  }

  function removeField(key: string) {
    setFields((current) => current.filter((item) => item.key !== key));
    if (selectedKey === key) setSelectedKey(null);
  }

  function moveField(key: string, direction: -1 | 1) {
    setFields((current) => {
      const index = current.findIndex((item) => item.key === key);
      if (index < 0) return current;
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function validateLocally(): boolean {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = "Name is required";
    if (!apiId.trim()) nextErrors.apiId = "API ID is required";
    else if (!/^[a-z][a-z0-9-]*$/.test(apiId)) {
      nextErrors.apiId = "Use lowercase letters, numbers and hyphens";
    }
    const parsed = contentFieldsSchema.safeParse(fields.map((item) => item.field));
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const fieldIndex = Number(issue.path[1]);
        const key = fields[fieldIndex]?.key;
        nextErrors[key ? `${key}.${String(issue.path[2] ?? "form")}` : "fields"] = issue.message;
        if (key) nextErrors[key] = nextErrors[key] ?? issue.message;
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function save() {
    if (!validateLocally()) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    setSaving(true);
    try {
      const payloadFields = fields.map((item) => item.field);
      if (mode === "create") {
        const input = contentTypeCreateSchema.parse({
          name,
          apiId,
          description,
          fields: payloadFields,
        });
        const response = await api<ContentType>("/api/v1/content-types", {
          method: "POST",
          json: input,
        });
        toast.success(`“${name}” created`);
        router.push(`${base}/content-types/${response.data.id}`);
        router.refresh();
      } else {
        const input = contentTypeUpdateSchema.parse({
          name,
          description,
          fields: payloadFields,
          status,
        });
        const response = await api<ContentType>(`/api/v1/content-types/${contentType!.id}`, {
          method: "PATCH",
          json: input,
        });
        toast.success(`Model saved as v${response.data.version}`);
        router.refresh();
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
      const details = (error as { details?: { fieldErrors?: Record<string, string> } }).details;
      if (details?.fieldErrors) setErrors(details.fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  async function removeContentType() {
    await api(`/api/v1/content-types/${contentType!.id}`, { method: "DELETE" });
    toast.success("Content type deleted");
    router.push(`${base}/content-types`);
    router.refresh();
  }

  const fieldError = (key: string) => errors[key];

  return (
    <div className="enter space-y-6">
      <PageHeader
        eyebrow={mode === "create" ? "New content type" : `Edit model · v${contentType?.version}`}
        title={
          mode === "create" ? (
            <>Shape a new <em className="italic">content type.</em></>
          ) : (
            <>{contentType?.name}</>
          )
        }
        breadcrumbs={[
          { label: "Content types", href: `${base}/content-types` },
          { label: mode === "create" ? "New" : contentType?.apiId ?? "" },
        ]}
        description="Fields define the form, validation and delivery shape. Changes are versioned; existing entry values are preserved."
        actions={
          <>
            {mode === "edit" ? (
              <Button
                variant="outline"
                size="md"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 />
                Delete
              </Button>
            ) : null}
            <Button size="md" onClick={() => void save()} disabled={saving || (mode === "edit" && !dirty)}>
              {saving ? <Spinner /> : <Save />}
              {mode === "create" ? "Create type" : dirty ? "Save changes" : "Saved"}
            </Button>
          </>
        }
        meta={
          <>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {fields.length} fields
            </span>
            {contentType?.deprecatedFields?.length ? (
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-gold">
                {contentType.deprecatedFields.length} archived fields
              </span>
            ) : null}
            {mode === "edit" && dirty ? (
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-accent">
                Unsaved changes
              </span>
            ) : null}
            {errors.fields || errors.name || errors.apiId ? (
              <span className="text-[10px] text-danger">{errors.fields ?? errors.name ?? errors.apiId}</span>
            ) : null}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_350px]">
        <div className="space-y-5">
          <section className="border border-line bg-surface">
            <div className="border-b border-line px-4 py-2.5">
              <p className="eyebrow text-faint">Identity</p>
            </div>
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="ct-name" required error={errors.name}>
                <Input
                  id="ct-name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    if (!apiIdTouched) setApiId(slugify(event.target.value));
                  }}
                  placeholder="Blog post"
                  autoFocus={mode === "create"}
                />
              </Field>
              <Field
                label="API ID"
                htmlFor="ct-api-id"
                required
                error={errors.apiId}
                description={mode === "create" ? "Used in URLs and the delivery API." : "Immutable after creation."}
              >
                <Input
                  id="ct-api-id"
                  value={apiId}
                  disabled={mode === "edit"}
                  onChange={(event) => {
                    setApiIdTouched(true);
                    setApiId(slugify(event.target.value));
                  }}
                  placeholder="blog-post"
                  className="mono text-[12px]"
                />
              </Field>
              <Field
                label="Description"
                htmlFor="ct-description"
                className="sm:col-span-2"
                error={errors.description}
              >
                <Textarea
                  id="ct-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What is this content type for? A sentence for your team."
                  className="min-h-[64px]"
                />
              </Field>
              {mode === "edit" ? (
                <div className="sm:col-span-2 flex items-center justify-between border-t border-line pt-3">
                  <div>
                    <p className="text-[12px] font-medium text-ink">Archived model</p>
                    <p className="text-[11px] text-muted">
                      Archived types stay readable but cannot receive new entries.
                    </p>
                  </div>
                  <Switch
                    checked={status === "archived"}
                    onCheckedChange={(checked) => setStatus(checked ? "archived" : "active")}
                  />
                </div>
              ) : null}
            </div>
          </section>

          <section className="border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <div>
                <p className="eyebrow text-faint">Fields</p>
                <p className="mt-0.5 text-[10.5px] text-muted">Drag order is form order. Select a field to configure it.</p>
              </div>
              <AddFieldMenu onAdd={addField} onAddBlank={addBlankField} />
            </div>

            {fields.length === 0 ? (
              <div className="dot-grid flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="flex size-9 items-center justify-center rounded-[6px] border border-line bg-surface text-muted">
                  <Plus className="size-4" />
                </div>
                <p className="display mt-3 text-[23px] text-ink">No fields yet</p>
                <p className="mt-1 max-w-[300px] text-[11.5px] leading-relaxed text-muted">
                  Add a title, a slug and a rich text body. You can reorder or refine everything later.
                </p>
                <div className="mt-4">
                  <AddFieldMenu onAdd={addField} onAddBlank={addBlankField} />
                </div>
              </div>
            ) : (
              <div className="divide-y divide-line/80">
                {fields.map((item, index) => {
                  const meta = FIELD_TYPE_META[item.field.type];
                  const isSelected = selectedKey === item.key;
                  return (
                    <div
                      key={item.key}
                      className={cn(
                        "group relative flex items-center gap-3 px-3 py-2.5 transition-colors",
                        isSelected ? "bg-accent/[0.035]" : "hover:bg-paper-deep/30",
                      )}
                    >
                      {isSelected ? (
                        <span className="absolute inset-y-0 left-0 w-[2px] bg-accent" />
                      ) : null}
                      <span className="flex w-7 shrink-0 items-center gap-1 text-faint">
                        <GripVertical className="size-3" />
                        <span className="mono text-[8.5px]">{String(index + 1).padStart(2, "0")}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedKey(item.key)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-[4px] border border-line bg-surface text-muted">
                          <FieldTypeIcon type={item.field.type} className="size-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[12px] font-medium text-ink">
                              {item.field.name || "Untitled field"}
                            </span>
                            {item.field.required ? (
                              <span className="size-1 rounded-full bg-accent" title="Required" />
                            ) : null}
                            {item.field.unique ? (
                              <span className="mono text-[7.5px] uppercase tracking-[0.1em] text-gold">unique</span>
                            ) : null}
                          </span>
                          <span className="mono block truncate text-[9px] text-faint">
                            {item.field.id} · {meta.label}
                          </span>
                        </span>
                      </button>
                      <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={() => moveField(item.key, -1)}
                          disabled={index === 0}
                          className="flex size-6 items-center justify-center rounded-[3px] text-muted hover:bg-paper-deep disabled:opacity-30"
                          aria-label="Move field up"
                        >
                          <ArrowUp className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(item.key, 1)}
                          disabled={index === fields.length - 1}
                          className="flex size-6 items-center justify-center rounded-[3px] text-muted hover:bg-paper-deep disabled:opacity-30"
                          aria-label="Move field down"
                        >
                          <ArrowDown className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeField(item.key)}
                          className="flex size-6 items-center justify-center rounded-[3px] text-muted hover:bg-danger/10 hover:text-danger"
                          aria-label="Remove field"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {removedExisting.length ? (
            <div className="flex items-start gap-2.5 rounded-[5px] border border-gold/25 bg-gold-soft/40 px-3.5 py-3">
              <Info className="mt-0.5 size-3.5 shrink-0 text-gold" />
              <div>
                <p className="text-[11.5px] font-medium text-gold">Archiving {removedExisting.length} field(s)</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                  {removedExisting.map((field) => field.name).join(", ")} will be removed from forms.
                  Stored values in existing entries are kept and remain available through the API.
                </p>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[74px]">
          {selected ? (
            <FieldSettings
              draft={selected}
              allFields={fields}
              contentTypes={contentTypes}
              currentContentTypeId={contentType?.id}
              errors={errors}
              update={(patch) => updateSelected(patch)}
              updateDraft={(patch) =>
                setFields((current) =>
                  current.map((item) =>
                    item.key === selected.key ? { ...item, ...patch } : item,
                  ),
                )
              }
              onRemove={() => removeField(selected.key)}
              errorFor={(key) => fieldError(`${selected.key}.${key}`) ?? fieldError(selected.key)}
            />
          ) : (
            <div className="border border-line bg-surface p-4">
              <p className="eyebrow text-faint">Field settings</p>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                Select a field to configure its ID, validation rules, defaults and relationships.
              </p>
              <div className="mt-4 space-y-2 border-t border-line pt-3">
                {FIELD_TYPES.map((type) => (
                  <div key={type} className="flex items-center gap-2">
                    <FieldTypeIcon type={type} className="size-3 text-faint" />
                    <span className="text-[10.5px] text-muted">{FIELD_TYPE_META[type].label}</span>
                    <span className="mono ml-auto text-[8px] text-faint">{FIELD_TYPE_META[type].group}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border border-line bg-surface p-4">
            <p className="eyebrow text-faint">Model versioning</p>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Saving field changes bumps the model version. Entries are never rewritten; removed
              fields are archived and their values remain in each entry document.
            </p>
            {contentType ? (
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">Current</span>
                <Badge variant="outline">v{contentType.version}</Badge>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this content type?"
        description="This is only permitted when the model has no entries. To keep entries, archive the model instead."
        confirmLabel="Delete content type"
        destructive
        onConfirm={removeContentType}
      />
    </div>
  );
}

function AddFieldMenu({
  onAdd,
  onAddBlank,
}: {
  onAdd: (type: FieldType) => void;
  onAddBlank: (type: FieldType) => void;
}) {
  const [open, setOpen] = useState(false);
  const groups: Array<{ label: string; types: FieldType[] }> = [
    { label: "Text", types: ["shortText", "longText", "richText", "slug"] },
    { label: "Data", types: ["number", "boolean", "date", "json"] },
    { label: "Media & relations", types: ["media", "reference"] },
    { label: "Choice", types: ["singleSelect", "multiSelect"] },
  ];

  return (
    <div className="relative">
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen((value) => !value)}>
        <Plus />
        Add field
        <ChevronDown className="size-3" />
      </Button>
      {open ? (
        <>
          <button
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full z-50 mt-1.5 w-[280px] rounded-[6px] border border-line-strong bg-surface p-1.5 shadow-[0_18px_50px_-18px_rgba(22,21,15,0.4)]">
            {groups.map((group) => (
              <div key={group.label} className="mb-1">
                <p className="mono px-2 py-1 text-[8px] uppercase tracking-[0.14em] text-faint">
                  {group.label}
                </p>
                {group.types.map((type) => {
                  const meta = FIELD_TYPE_META[type];
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        onAdd(type);
                        setOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 rounded-[4px] px-2 py-1.5 text-left transition-colors hover:bg-paper-deep"
                    >
                      <FieldTypeIcon type={type} className="mt-0.5 size-3.5 text-muted" />
                      <span>
                        <span className="block text-[11.5px] font-medium text-ink">{meta.label}</span>
                        <span className="block text-[10px] text-muted">{meta.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
            <div className="border-t border-line pt-1">
              <button
                type="button"
                onClick={() => {
                  onAddBlank("shortText");
                  setOpen(false);
                }}
                className="w-full rounded-[4px] px-2 py-1.5 text-left text-[10.5px] text-faint hover:bg-paper-deep hover:text-ink"
              >
                Add an empty field instead
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function FieldSettings({
  draft,
  allFields,
  contentTypes,
  currentContentTypeId,
  errors,
  update,
  updateDraft,
  onRemove,
  errorFor,
}: {
  draft: FieldDraft;
  allFields: FieldDraft[];
  contentTypes: Array<{ id: string; name: string; apiId: string }>;
  currentContentTypeId?: string;
  errors: Record<string, string>;
  update: (patch: Partial<ContentField>) => void;
  updateDraft: (patch: Partial<FieldDraft>) => void;
  onRemove: () => void;
  errorFor: (key: string) => string | undefined;
}) {
  const field = draft.field;
  const meta = FIELD_TYPE_META[field.type];
  const isText = field.type === "shortText" || field.type === "longText";
  const validations = field.validations ?? {};

  function patchValidations(patch: Partial<NonNullable<ContentField["validations"]>>) {
    update({ validations: { ...validations, ...patch } });
  }

  return (
    <div className="border border-line bg-surface">
      <div className="flex items-start justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-[4px] border border-line bg-paper-deep/40 text-muted">
            <FieldTypeIcon type={field.type} className="size-3.5" />
          </span>
          <div>
            <p className="text-[12px] font-medium text-ink">{meta.label}</p>
            <p className="mono text-[8.5px] text-faint">
              {draft.originalId ? "existing field" : "new field"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="flex size-6 items-center justify-center rounded-[3px] text-muted hover:bg-danger/10 hover:text-danger"
          aria-label="Remove field"
        >
          <Trash2 className="size-3" />
        </button>
      </div>

      <div className="space-y-3.5 p-4">
        <Field label="Field name" htmlFor="field-name" required error={errorFor("name")}>
          <Input
            id="field-name"
            value={field.name}
            onChange={(event) => {
              const nextName = event.target.value;
              const patch: Partial<ContentField> = { name: nextName };
              if (draft.autoId) {
                patch.id = slugify(nextName).replace(/-/g, "_") || "field";
              }
              update(patch);
            }}
            placeholder="Title"
          />
        </Field>

        <Field
          label="Field ID"
          htmlFor="field-id"
          required
          error={errorFor("id")}
          description={draft.originalId ? "Immutable — changing it would orphan stored values." : "Letters, numbers and underscores."}
        >
          <Input
            id="field-id"
            value={field.id}
            disabled={Boolean(draft.originalId)}
            onChange={(event) => {
              updateDraft({ autoId: false });
              update({ id: event.target.value.replace(/[^a-zA-Z0-9_]/g, "") });
            }}
            className="mono text-[12px]"
          />
        </Field>

        <Field label="Field type" htmlFor="field-type" error={errorFor("type")}>
          <Select
            id="field-type"
            value={field.type}
            disabled={Boolean(draft.originalId)}
            options={FIELD_TYPES.map((type) => ({
              value: type,
              label: FIELD_TYPE_META[type].label,
            }))}
            onChange={(event) => {
              const type = event.target.value as FieldType;
              update({
                type,
                ...(type === "singleSelect" || type === "multiSelect"
                  ? { options: field.options ?? [{ label: "Option one", value: "option-one" }] }
                  : {}),
                ...(type === "reference"
                  ? { reference: field.reference ?? { contentTypeIds: [], multiple: false } }
                  : {}),
                ...(type === "media" ? { media: field.media ?? { accept: "image" } } : {}),
              });
            }}
          />
        </Field>

        <div className="flex items-center justify-between border-y border-line py-2.5">
          <div>
            <FieldLabel>Required</FieldLabel>
            <p className="text-[10px] text-muted">Entries cannot be saved or published empty.</p>
          </div>
          <Switch checked={field.required} onCheckedChange={(checked) => update({ required: checked })} />
        </div>

        <div className="flex items-center justify-between border-b border-line pb-2.5">
          <div>
            <FieldLabel>Unique</FieldLabel>
            <p className="text-[10px] text-muted">
              {supportsUnique(field)
                ? "No other entry may share this value."
                : "Not available for this field type."}
            </p>
          </div>
          <Switch
            checked={field.unique}
            disabled={!supportsUnique(field)}
            onCheckedChange={(checked) => update({ unique: checked })}
          />
        </div>

        <Field label="Help text" htmlFor="field-description" error={errorFor("description")}>
          <Textarea
            id="field-description"
            value={field.description ?? ""}
            onChange={(event) => update({ description: event.target.value })}
            placeholder="Shown under the input to guide editors."
            className="min-h-[58px]"
          />
        </Field>

        <div className="space-y-2.5 border-t border-line pt-3">
          <div className="flex items-center justify-between">
            <div>
              <FieldLabel>Conditional visibility</FieldLabel>
              <p className="text-[10px] text-muted">Only show this field when a rule matches.</p>
            </div>
            <Switch
              checked={Boolean(field.conditions?.show)}
              onCheckedChange={(checked) => {
                const otherField = allFields.find((item) => item.field.id !== field.id)?.field;
                update({
                  conditions: {
                    ...field.conditions,
                    show: checked
                      ? otherField
                        ? { "!": [{ empty: [{ var: `values.${otherField.id}` }] }] }
                        : true
                      : undefined,
                  },
                });
              }}
            />
          </div>
          {field.conditions?.show ? (
            <ConditionEditor
              key={`show-${field.id}`}
              label="Show when"
              value={field.conditions.show}
              onChange={(rule) => update({ conditions: { ...field.conditions, show: rule } })}
              fields={allFields.map((item) => item.field)}
              currentFieldId={field.id}
              error={errors[`${draft.key}.conditions`]}
            />
          ) : null}
          <div className="flex items-center justify-between border-t border-line pt-2.5">
            <div>
              <FieldLabel>Disable with rule</FieldLabel>
              <p className="text-[10px] text-muted">Keep the value but make it read-only.</p>
            </div>
            <Switch
              checked={Boolean(field.conditions?.disable)}
              onCheckedChange={(checked) => {
                const otherField = allFields.find((item) => item.field.id !== field.id)?.field;
                update({
                  conditions: {
                    ...field.conditions,
                    disable: checked
                      ? otherField
                        ? { "==": [{ var: `values.${otherField.id}` }, "__never__"] }
                        : { "==": [1, 2] }
                      : undefined,
                  },
                });
              }}
            />
          </div>
          {field.conditions?.disable ? (
            <ConditionEditor
              key={`disable-${field.id}`}
              label="Disable when"
              value={field.conditions.disable}
              onChange={(rule) => update({ conditions: { ...field.conditions, disable: rule } })}
              fields={allFields.map((item) => item.field)}
              currentFieldId={field.id}
            />
          ) : null}
          <div className="flex items-center justify-between border-t border-line pt-2.5">
            <div>
              <FieldLabel>Clear when hidden</FieldLabel>
              <p className="text-[10px] text-muted">Delete the stored value when hidden. Off keeps history.</p>
            </div>
            <Switch
              checked={Boolean(field.conditions?.clearOnDisabled)}
              onCheckedChange={(checked) =>
                update({ conditions: { ...field.conditions, clearOnDisabled: checked } })
              }
            />
          </div>
          <p className="text-[9.5px] leading-relaxed text-faint">
            Use <span className="mono">values.field_id</span> or <span className="mono">role</span> in JSON.
          </p>
        </div>

        <DefaultValueEditor field={field} update={update} />

        {(field.type === "singleSelect" || field.type === "multiSelect") ? (
          <div className="space-y-2 border-t border-line pt-3">
            <FieldLabel>Options</FieldLabel>
            {errors[`${draft.key}.options`] ? (
              <FieldError>{errors[`${draft.key}.options`]}</FieldError>
            ) : null}
            <div className="space-y-1.5">
              {(field.options ?? []).map((option, index) => (
                <div key={index} className="flex items-center gap-1.5">
                  <Input
                    value={option.label}
                    onChange={(event) => {
                      const options = [...(field.options ?? [])];
                      options[index] = { ...options[index], label: event.target.value };
                      update({ options });
                    }}
                    placeholder="Label"
                    className="h-7 text-[11px]"
                  />
                  <Input
                    value={option.value}
                    onChange={(event) => {
                      const options = [...(field.options ?? [])];
                      options[index] = {
                        ...options[index],
                        value: event.target.value.replace(/[^a-zA-Z0-9_-]/g, ""),
                      };
                      update({ options });
                    }}
                    placeholder="value"
                    className="mono h-7 w-[86px] text-[10px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      update({ options: (field.options ?? []).filter((_, i) => i !== index) })
                    }
                    className="flex size-6 shrink-0 items-center justify-center rounded-[3px] text-muted hover:bg-danger/10 hover:text-danger"
                    aria-label="Remove option"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                update({
                  options: [
                    ...(field.options ?? []),
                    { label: `Option ${(field.options?.length ?? 0) + 1}`, value: `option-${(field.options?.length ?? 0) + 1}` },
                  ],
                })
              }
            >
              <Plus />
              Add option
            </Button>
          </div>
        ) : null}

        {field.type === "reference" ? (
          <div className="space-y-2 border-t border-line pt-3">
            <FieldLabel required>Referenced content types</FieldLabel>
            {errors[`${draft.key}.reference`] ? (
              <FieldError>{errors[`${draft.key}.reference`]}</FieldError>
            ) : null}
            <div className="space-y-1.5">
              {contentTypes
                .filter((type) => type.id !== currentContentTypeId)
                .map((type) => {
                  const selected = field.reference?.contentTypeIds.includes(type.id) ?? false;
                  return (
                    <label
                      key={type.id}
                      className="flex cursor-pointer items-center gap-2 rounded-[4px] border border-line bg-paper/40 px-2 py-1.5"
                    >
                      <Checkbox
                        checked={selected}
                        onCheckedChange={(checked) => {
                          const current = field.reference?.contentTypeIds ?? [];
                          update({
                            reference: {
                              contentTypeIds: checked
                                ? [...current, type.id]
                                : current.filter((id) => id !== type.id),
                              multiple: field.reference?.multiple ?? false,
                            },
                          });
                        }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] text-ink">{type.name}</span>
                        <span className="mono block text-[8.5px] text-faint">{type.apiId}</span>
                      </span>
                    </label>
                  );
                })}
              {contentTypes.filter((type) => type.id !== currentContentTypeId).length === 0 ? (
                <p className="text-[10.5px] text-faint">Create another content type to reference it.</p>
              ) : null}
            </div>
            <label className="flex items-center justify-between border-t border-line pt-2.5">
              <span className="text-[11px] text-graphite">Allow multiple entries</span>
              <Switch
                checked={field.reference?.multiple ?? false}
                onCheckedChange={(checked) =>
                  update({
                    reference: {
                      contentTypeIds: field.reference?.contentTypeIds ?? [],
                      multiple: checked,
                    },
                  })
                }
              />
            </label>
          </div>
        ) : null}

        {field.type === "media" ? (
          <Field label="Accepts" htmlFor="field-media">
            <Select
              id="field-media"
              value={field.media?.accept ?? "image"}
              options={[
                { value: "image", label: "Images only" },
                { value: "any", label: "Images and documents" },
              ]}
              onChange={(event) =>
                update({ media: { accept: event.target.value as "image" | "any" } })
              }
            />
          </Field>
        ) : null}

        {(isText || field.type === "number" || field.type === "multiSelect") ? (
          <div className="space-y-2 border-t border-line pt-3">
            <FieldLabel>Validation rules</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              {isText ? (
                <>
                  <Field label="Min length" htmlFor="min-length">
                    <Input
                      id="min-length"
                      type="number"
                      min={0}
                      value={validations.minLength ?? ""}
                      onChange={(event) =>
                        patchValidations({
                          minLength: event.target.value ? Number(event.target.value) : undefined,
                        })
                      }
                      className="h-7 text-[11px]"
                    />
                  </Field>
                  <Field label="Max length" htmlFor="max-length">
                    <Input
                      id="max-length"
                      type="number"
                      min={1}
                      value={validations.maxLength ?? ""}
                      onChange={(event) =>
                        patchValidations({
                          maxLength: event.target.value ? Number(event.target.value) : undefined,
                        })
                      }
                      className="h-7 text-[11px]"
                    />
                  </Field>
                </>
              ) : null}
              {field.type === "number" ? (
                <>
                  <Field label="Minimum" htmlFor="min-number">
                    <Input
                      id="min-number"
                      type="number"
                      value={validations.min ?? ""}
                      onChange={(event) =>
                        patchValidations({
                          min: event.target.value ? Number(event.target.value) : undefined,
                        })
                      }
                      className="h-7 text-[11px]"
                    />
                  </Field>
                  <Field label="Maximum" htmlFor="max-number">
                    <Input
                      id="max-number"
                      type="number"
                      value={validations.max ?? ""}
                      onChange={(event) =>
                        patchValidations({
                          max: event.target.value ? Number(event.target.value) : undefined,
                        })
                      }
                      className="h-7 text-[11px]"
                    />
                  </Field>
                </>
              ) : null}
              {field.type === "multiSelect" ? (
                <>
                  <Field label="Min items" htmlFor="min-items">
                    <Input
                      id="min-items"
                      type="number"
                      min={0}
                      value={validations.minItems ?? ""}
                      onChange={(event) =>
                        patchValidations({
                          minItems: event.target.value ? Number(event.target.value) : undefined,
                        })
                      }
                      className="h-7 text-[11px]"
                    />
                  </Field>
                  <Field label="Max items" htmlFor="max-items">
                    <Input
                      id="max-items"
                      type="number"
                      min={1}
                      value={validations.maxItems ?? ""}
                      onChange={(event) =>
                        patchValidations({
                          maxItems: event.target.value ? Number(event.target.value) : undefined,
                        })
                      }
                      className="h-7 text-[11px]"
                    />
                  </Field>
                </>
              ) : null}
            </div>
            {isText ? (
              <Field
                label="Pattern"
                htmlFor="pattern"
                hint="regex"
                error={errors[`${draft.key}.validations`]}
              >
                <Input
                  id="pattern"
                  value={validations.pattern ?? ""}
                  onChange={(event) => patchValidations({ pattern: event.target.value || undefined })}
                  placeholder="^[A-Z].*$"
                  className="mono h-7 text-[10.5px]"
                />
              </Field>
            ) : null}
          </div>
        ) : null}

        <div className="border-t border-line pt-3">
          <p className="mono mb-2 text-[8px] uppercase tracking-[0.14em] text-faint">Field summary</p>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">{meta.label}</Badge>
            {field.required ? <Badge variant="accent">Required</Badge> : null}
            {field.unique ? <Badge variant="warning">Unique</Badge> : null}
            {field.type === "reference" ? (
              <Badge variant="outline">
                {field.reference?.multiple ? "Multiple refs" : "Single ref"}
              </Badge>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}


function DefaultValueEditor({
  field,
  update,
}: {
  field: ContentField;
  update: (patch: Partial<ContentField>) => void;
}) {
  const supported = [
    "shortText",
    "longText",
    "slug",
    "number",
    "boolean",
    "date",
    "singleSelect",
  ].includes(field.type);
  if (!supported) return null;

  const value = field.defaultValue;
  return (
    <div className="space-y-1.5 border-t border-line pt-3">
      <FieldLabel hint="optional">Default value</FieldLabel>
      {field.type === "boolean" ? (
        <label className="flex items-center justify-between">
          <span className="text-[10.5px] text-muted">Default to true</span>
          <Switch
            checked={Boolean(value)}
            onCheckedChange={(checked) => update({ defaultValue: checked })}
          />
        </label>
      ) : field.type === "singleSelect" ? (
        <Select
          value={typeof value === "string" ? value : ""}
          onChange={(event) => update({ defaultValue: event.target.value || undefined })}
          options={[
            { value: "", label: "No default" },
            ...(field.options ?? []).map((option) => ({ value: option.value, label: option.label })),
          ]}
        />
      ) : (
        <Input
          type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
          value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
          onChange={(event) => {
            const raw = event.target.value;
            update({
              defaultValue:
                raw === ""
                  ? undefined
                  : field.type === "number"
                    ? Number(raw)
                    : raw,
            });
          }}
          placeholder="Pre-filled when creating an entry"
        />
      )}
      <p className="text-[9.5px] leading-relaxed text-faint">
        Applied only when a new entry is created and the field is empty.
      </p>
    </div>
  );
}
