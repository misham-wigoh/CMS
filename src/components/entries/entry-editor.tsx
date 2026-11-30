"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Clock3,
  Copy,
  Eye,
  History,
  MoreHorizontal,
  Redo2,
  Save,
  Send,
  Trash2,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/feedback";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useApi, useWorkspace } from "@/components/dashboard/workspace-provider";
import { DynamicForm } from "@/components/dynamic-form/dynamic-form";
import { EntryPreview } from "@/components/dynamic-form/entry-preview";
import { useAssetList } from "@/components/media-library/asset-thumb";
import { useUndoableState } from "@/hooks/use-undoable-state";
import { useFormDraft } from "@/hooks/use-form-draft";
import { hasPermission } from "@/lib/permissions";
import { defaultFieldValues } from "@/schemas/entry.schema";
import { getEntryTitle } from "@/lib/content/display";
import { pruneConditionalFields } from "@/lib/content/conditions";
import { uploadAssetFile } from "@/lib/media/upload";
import {
  formatDate,
  formatDateTime,
  getErrorMessage,
  relativeTime,
  slugify,
} from "@/lib/utils";
import type {
  ContentEntry,
  ContentRevision,
  ContentType,
  FieldValues,
} from "@/types";

export function EntryEditor({
  contentType,
  contentTypes,
  entry: initialEntry,
  revisions: initialRevisions,
}: {
  contentType: ContentType;
  contentTypes: Array<Pick<ContentType, "id" | "name" | "apiId" | "fields">>;
  entry: ContentEntry | null;
  revisions: ContentRevision[];
}) {
  const router = useRouter();
  const api = useApi();
  const { workspace, environment, role, actor } = useWorkspace();
  const base = `/w/${workspace.slug}`;

  const [saved, setSaved] = useState<ContentEntry | null>(initialEntry);
  const {
    present: values,
    set: setValues,
    undo,
    redo,
    reset: resetValues,
    canUndo,
    canRedo,
  } = useUndoableState<FieldValues>(
    initialEntry?.fields ?? defaultFieldValues(contentType),
  );
  const [revisions, setRevisions] = useState<ContentRevision[]>(initialRevisions);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(initialEntry?.slug));
  const [previewOpen, setPreviewOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unpublishOpen, setUnpublishOpen] = useState(false);
  const [restoreId, setRestoreId] = useState<string | null>(null);

  const { data: assets = [], refetch: refetchAssets } = useAssetList();

  const handleEditorImageUpload = useCallback(
    async (file: File) => {
      const { asset } = await uploadAssetFile(file, {
        workspaceId: workspace.id,
        environmentId: environment.id,
        altText: file.name.replace(/\.[^.]+$/, ""),
      });
      void refetchAssets();
      return { src: asset.downloadURL, alt: asset.altText };
    },
    [environment.id, refetchAssets, workspace.id],
  );

  const canUpdate = hasPermission(role, "entries.update");
  const canPublish = hasPermission(role, "entries.publish");
  const canDelete = hasPermission(role, "entries.delete");
  const canCreate = hasPermission(role, "entries.create");

  const slugField = contentType.fields.find((field) => field.type === "slug");
  const titleField =
    contentType.fields.find((field) => field.id === "title") ??
    contentType.fields.find((field) => field.type === "shortText");

  const baseline = saved?.fields ?? defaultFieldValues(contentType);
  const dirty = JSON.stringify(values) !== JSON.stringify(baseline);

  const draftKey = `ledger:draft:${actor.id}:${workspace.id}:${environment.id}:${contentType.id}:${saved?.id ?? "new"}`;
  const {
    pendingDraft,
    restore: restoreDraft,
    discard: discardDraft,
    clear: clearDraft,
  } = useFormDraft({
    storageKey: draftKey,
    userId: actor.id,
    values,
    baseline,
    enabled: canUpdate && !saving && !publishing,
    baseDraftVersion: saved?.draftVersion ?? null,
    baseUpdatedAt: saved?.updatedAt ?? null,
  });
  const liveTitle = getEntryTitle(
    { fields: values, slug: (values[slugField?.id ?? "slug"] as string) ?? null, id: saved?.id ?? "new" },
    contentType,
  );
  const hasUnpublishedChanges =
    saved?.status === "published" && saved.publishedVersion !== saved.draftVersion;

  const handleFieldChange = useCallback(
    (fieldId: string, value: unknown) => {
      setValues(
        (current) => {
          const next = { ...current, [fieldId]: value };
          if (
            slugField &&
            !slugTouched &&
            titleField &&
            fieldId === titleField.id &&
            typeof value === "string"
          ) {
            next[slugField.id] = slugify(value);
          }
          return pruneConditionalFields(contentType, next, role);
        },
        { coalesceKey: fieldId },
      );
      if (slugField && fieldId === slugField.id) setSlugTouched(true);
      setErrors((current) => {
        if (!current[fieldId]) return current;
        const next = { ...current };
        delete next[fieldId];
        return next;
      });
    },
    [contentType, role, setValues, slugField, slugTouched, titleField],
  );

  async function refreshRevisions(entryId: string) {
    try {
      const response = await api<ContentRevision[]>(`/api/v1/entries/${entryId}/revisions`);
      setRevisions(response.data);
    } catch {
      // Non-critical; the current list remains visible.
    }
  }

  const saveDraft = useCallback(
    async (options?: { silent?: boolean }): Promise<ContentEntry | null> => {
      if (!canUpdate && saved) {
        toast.error("Your role cannot edit entries");
        return null;
      }
      setSaving(true);
      setErrors({});
      try {
        let result: ContentEntry;
        if (saved) {
          const response = await api<ContentEntry>(`/api/v1/entries/${saved.id}`, {
            method: "PATCH",
            json: { fields: values },
          });
          result = response.data;
        } else {
          const response = await api<ContentEntry>("/api/v1/entries", {
            method: "POST",
            json: { contentTypeId: contentType.id, fields: values },
          });
          result = response.data;
        }
        setSaved(result);
        resetValues(result.fields);
        clearDraft();
        if (!options?.silent) toast.success(`Draft saved as v${result.draftVersion}`);
        void refreshRevisions(result.id);
        if (!saved) {
          router.replace(`${base}/entries/${contentType.apiId}/${result.id}`);
          router.refresh();
        } else {
          router.refresh();
        }
        return result;
      } catch (error) {
        const fieldErrors = (error as { fieldErrors?: Record<string, string> }).fieldErrors;
        if (fieldErrors) setErrors(fieldErrors);
        toast.error(getErrorMessage(error));
        return null;
      } finally {
        setSaving(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api, base, contentType.id, contentType.apiId, router, saved, values, canUpdate],
  );

  async function publish() {
    if (!canPublish) {
      toast.error("Your role cannot publish entries");
      return;
    }
    setPublishing(true);
    try {
      let target = saved;
      if (!target || dirty) {
        target = await saveDraft({ silent: true });
      }
      if (!target) return;
      const response = await api<{ entry: ContentEntry }>(
        `/api/v1/entries/${target.id}/publish`,
        { method: "POST" },
      );
      setSaved(response.data.entry);
      resetValues(response.data.entry.fields);
      clearDraft();
      setErrors({});
      toast.success(`Published v${response.data.entry.publishedVersion}`);
      void refreshRevisions(target.id);
      router.refresh();
    } catch (error) {
      const fieldErrors = (error as { fieldErrors?: Record<string, string> }).fieldErrors;
      if (fieldErrors) {
        setErrors(fieldErrors);
        toast.error("Required fields need attention before publishing");
      } else {
        toast.error(getErrorMessage(error));
      }
    } finally {
      setPublishing(false);
    }
  }

  async function unpublish() {
    if (!saved) return;
    try {
      const response = await api<ContentEntry>(`/api/v1/entries/${saved.id}/unpublish`, {
        method: "POST",
      });
      setSaved(response.data);
      toast.success("Entry unpublished — drafts remain intact");
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function duplicate() {
    if (!saved) return;
    try {
      const response = await api<ContentEntry>(`/api/v1/entries/${saved.id}/duplicate`, {
        method: "POST",
      });
      toast.success("Entry duplicated");
      router.push(`${base}/entries/${contentType.apiId}/${response.data.id}`);
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function remove() {
    if (!saved) return;
    await api(`/api/v1/entries/${saved.id}`, { method: "DELETE" });
    clearDraft();
    toast.success("Entry deleted");
    router.push(`${base}/entries?type=${contentType.apiId}`);
    router.refresh();
  }

  async function restore() {
    if (!saved || !restoreId) return;
    try {
      const response = await api<ContentEntry>(
        `/api/v1/entries/${saved.id}/revisions/${restoreId}/restore`,
        { method: "POST" },
      );
      setSaved(response.data);
      resetValues(response.data.fields);
      setRestoreId(null);
      toast.success("Revision restored into the draft");
      void refreshRevisions(saved.id);
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (canUpdate && dirty) void saveDraft();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dirty, canUpdate, saveDraft]);

  useEffect(() => {
    function onUndoKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z") return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [contenteditable=""]',
        )
      ) {
        return;
      }
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    }
    window.addEventListener("keydown", onUndoKey);
    return () => window.removeEventListener("keydown", onUndoKey);
  }, [redo, undo]);

  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!dirty) return;
      event.preventDefault();
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  const readonly = !canUpdate;

  return (
    <div className="enter space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Entries", href: `${base}/entries` },
          { label: contentType.name, href: `${base}/entries?type=${contentType.apiId}` },
          { label: saved ? liveTitle : "New entry" },
        ]}
        eyebrow={`${contentType.name} · ${saved ? `draft v${saved.draftVersion}` : "new entry"}`}
        title={
          saved ? (
            liveTitle
          ) : (
            <>
              New <em className="italic">{contentType.name.toLowerCase()}</em>
            </>
          )
        }
        description={contentType.description}
        actions={
          <>
            <Button asChild variant="ghost" size="md" className="hidden sm:inline-flex">
              <Link href={`${base}/entries?type=${contentType.apiId}`}>
                <ArrowLeft />
                Entries
              </Link>
            </Button>
            {canUpdate ? (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Undo last change"
                  title="Undo last change (⌘Z)"
                  onClick={undo}
                  disabled={!canUndo}
                >
                  <Undo2 />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Redo last change"
                  title="Redo last change (⌘⇧Z)"
                  onClick={redo}
                  disabled={!canRedo}
                >
                  <Redo2 />
                </Button>
              </>
            ) : null}
            <Button
              variant="outline"
              size="md"
              onClick={() => (saved ? setPreviewOpen(true) : toast.error("Save the draft first"))}
            >
              <Eye />
              Preview
            </Button>
            {canUpdate ? (
              <Button variant="outline" size="md" onClick={() => void saveDraft()} disabled={saving || (saved ? !dirty : false)}>
                {saving ? <Spinner /> : <Save />}
                Save draft
              </Button>
            ) : null}
            {canPublish ? (
              <Button size="md" onClick={() => void publish()} disabled={publishing || saving}>
                {publishing ? <Spinner /> : <Send />}
                {saved?.status === "published"
                  ? hasUnpublishedChanges
                    ? "Publish changes"
                    : "Republish"
                  : "Publish"}
              </Button>
            ) : null}
            {saved ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="More actions">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {canCreate ? (
                    <DropdownMenuItem onSelect={() => void duplicate()}>
                      <Copy />
                      Duplicate entry
                    </DropdownMenuItem>
                  ) : null}
                  {saved.status === "published" ? (
                    <DropdownMenuItem onSelect={() => setUnpublishOpen(true)}>
                      <Undo2 />
                      Unpublish
                    </DropdownMenuItem>
                  ) : null}
                  {canDelete ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-danger data-[highlighted]:bg-danger/8 data-[highlighted]:text-danger"
                        onSelect={() => setDeleteOpen(true)}
                      >
                        <Trash2 />
                        Delete entry
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </>
        }
        meta={
          <>
            <span className="flex items-center gap-2">
              {saved ? <StatusBadge status={saved.status} /> : <Badge variant="warning">Draft</Badge>}
              {hasUnpublishedChanges ? (
                <Badge variant="warning">Unpublished changes</Badge>
              ) : null}
            </span>
            {saved ? (
              <>
                <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
                  {saved.id}
                </span>
                <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
                  updated {relativeTime(saved.updatedAt)}
                </span>
              </>
            ) : (
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
                Nothing saved yet
              </span>
            )}
            {dirty ? (
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-accent">
                Unsaved changes
              </span>
            ) : null}
            {readonly ? (
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-gold">
                Read only
              </span>
            ) : null}
          </>
        }
      />

      {pendingDraft ? (
        <div className="flex flex-col gap-2 rounded-[5px] border border-gold/25 bg-gold-soft/30 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11.5px] font-medium text-gold">
              Unsaved local draft from {relativeTime(pendingDraft.savedAt)}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
              {pendingDraft.baseDraftVersion !== saved?.draftVersion
                ? "The server entry changed after this draft was saved. Restore only if you want to overwrite your current values."
                : "Restore the field values you entered before leaving this page."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button variant="ghost" size="sm" onClick={discardDraft}>
              Discard
            </Button>
            <Button
              size="sm"
              onClick={() => {
                const restored = restoreDraft();
                if (restored) {
                  resetValues(restored);
                  toast.success("Local draft restored");
                }
              }}
            >
              Restore draft
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_310px]">
        <div className="border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <p className="eyebrow text-faint">Fields</p>
            <span className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              Generated from {contentType.apiId} · v{contentType.version}
            </span>
          </div>
          <div className="p-4 sm:p-5">
            <DynamicForm
              contentType={contentType}
              values={values}
              errors={errors}
              onChange={handleFieldChange}
              disabled={readonly}
              assets={assets}
              contentTypes={contentTypes}
              onRequestMediaRefresh={() => void refetchAssets()}
              role={role}
              onImageUpload={handleEditorImageUpload}
            />
          </div>
          <div className="flex items-center justify-between border-t border-line bg-paper/50 px-4 py-2.5">
            <span className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              {Object.keys(errors).length
                ? `${Object.keys(errors).length} field error(s)`
                : "⌘S to save"}
            </span>
            {canUpdate ? (
              <Button variant="ghost" size="sm" onClick={() => void saveDraft()} disabled={saving || (saved ? !dirty : false)}>
                {saving ? <Spinner /> : <Save />}
                Save draft
              </Button>
            ) : null}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[74px]">
          <div className="border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
              <p className="eyebrow text-faint">Publishing</p>
              {saved ? <StatusBadge status={saved.status} /> : <Badge variant="warning">Draft</Badge>}
            </div>
            <div className="space-y-3 p-3.5">
              {saved?.status === "published" ? (
                <div className="rounded-[4px] border border-moss/20 bg-moss-soft/40 px-2.5 py-2">
                  <p className="flex items-center gap-1.5 text-[10.5px] font-medium text-moss">
                    <span className="size-1.5 rounded-full bg-moss" />
                    Live in {workspace.name}
                  </p>
                  <p className="mono mt-0.5 text-[8.5px] text-moss/70">
                    published {formatDate(saved.publishedAt)} · v{saved.publishedVersion}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] leading-relaxed text-muted">
                  Drafts stay private. Publishing writes an immutable snapshot that the delivery API
                  can serve.
                </p>
              )}

              {hasUnpublishedChanges ? (
                <p className="rounded-[4px] border border-gold/25 bg-gold-soft/30 px-2.5 py-2 text-[10.5px] leading-relaxed text-gold">
                  This draft is ahead of the live snapshot. Publish to update the delivery API.
                </p>
              ) : null}

              {canPublish ? (
                <Button className="w-full" onClick={() => void publish()} disabled={publishing || saving}>
                  {publishing ? <Spinner /> : <Send />}
                  {saved?.status === "published" ? "Publish changes" : "Publish entry"}
                </Button>
              ) : null}
              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => (saved ? setPreviewOpen(true) : toast.error("Save the draft first"))}
                >
                  <Eye />
                  Preview
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!saved}
                  onClick={() => {
                    setHistoryOpen(true);
                    if (saved) void refreshRevisions(saved.id);
                  }}
                >
                  <History />
                  History
                </Button>
              </div>
            </div>
          </div>

          <div className="border border-line bg-surface">
            <div className="border-b border-line px-3.5 py-2.5">
              <p className="eyebrow text-faint">Details</p>
            </div>
            <div className="divide-y divide-line/70 px-3.5">
              {[
                ["Content type", contentType.apiId],
                ["Draft version", saved ? `v${saved.draftVersion}` : "—"],
                ["Published", saved?.publishedVersion ? `v${saved.publishedVersion}` : "—"],
                ["Created by", saved?.createdByName ?? "—"],
                ["Updated by", saved?.updatedByName ?? "—"],
                ["Created", saved ? formatDate(saved.createdAt) : "—"],
                ["Updated", saved ? formatDateTime(saved.updatedAt) : "—"],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-[10.5px] text-muted">{label}</span>
                  <span className="mono max-w-[160px] truncate text-[9.5px] text-graphite" title={String(value)}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
              <p className="eyebrow text-faint">Recent revisions</p>
              <button
                onClick={() => {
                  setHistoryOpen(true);
                  if (saved) void refreshRevisions(saved.id);
                }}
                className="mono text-[8px] uppercase tracking-[0.1em] text-accent hover:underline"
              >
                All
              </button>
            </div>
            <div className="p-3">
              {revisions.length === 0 ? (
                <p className="py-3 text-center text-[10.5px] text-faint">No revisions yet.</p>
              ) : (
                revisions.slice(0, 3).map((revision) => (
                  <div key={revision.id} className="flex items-center gap-2 border-b border-line/60 py-2 last:border-0">
                    <Clock3 className="size-3 text-faint" />
                    <div className="min-w-0 flex-1">
                      <p className="mono text-[9px] text-graphite">v{revision.version} · {revision.note}</p>
                      <p className="mono text-[8px] text-faint">{relativeTime(revision.createdAt)} · {revision.createdByName}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-[920px] p-0">
          <DialogHeader
            eyebrow="Preview"
            title={liveTitle}
            description="A private rendering of the current draft. This is not served by the delivery API."
          />
          <DialogBody className="bg-paper p-0">
            <EntryPreview
              contentType={contentType}
              fields={values}
              assets={assets}
              status={saved?.status ?? "draft"}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-[620px]">
          <DialogHeader
            eyebrow="Revision history"
            title="Every save, kept."
            description="Restoring a revision creates a new draft version; the published snapshot stays live until you publish again."
          />
          <DialogBody className="max-h-[480px] space-y-1.5 overflow-y-auto">
            {revisions.length === 0 ? (
              <p className="py-8 text-center text-[12px] text-muted">No revisions yet.</p>
            ) : (
              revisions.map((revision) => (
                <div
                  key={revision.id}
                  className="flex items-start gap-3 rounded-[5px] border border-line bg-paper/40 px-3 py-2.5"
                >
                  <span className="mono flex size-8 shrink-0 items-center justify-center rounded-[4px] border border-line bg-surface text-[9px] text-graphite">
                    v{revision.version}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-medium text-ink">{revision.note ?? "Draft saved"}</p>
                    <p className="mono mt-0.5 text-[8.5px] text-faint">
                      {formatDateTime(revision.createdAt)} · {revision.createdByName} · {revision.status}
                    </p>
                  </div>
                  {saved ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRestoreId(revision.id)}
                    >
                      Restore
                    </Button>
                  ) : null}
                </div>
              ))
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setHistoryOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(restoreId)}
        onOpenChange={(open) => {
          if (!open) setRestoreId(null);
        }}
        title="Restore this revision?"
        description="Its field values replace the current draft. The live published snapshot is unchanged until you publish."
        confirmLabel="Restore draft"
        onConfirm={restore}
      />

      <ConfirmDialog
        open={unpublishOpen}
        onOpenChange={setUnpublishOpen}
        title="Unpublish this entry?"
        description="The published snapshot is removed, so the delivery API stops serving it. Your draft remains available."
        confirmLabel="Unpublish"
        destructive
        onConfirm={unpublish}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this entry?"
        description="The entry, its revisions and any published snapshot will be permanently removed."
        confirmLabel="Delete entry"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
