"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Copy,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/form";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { useApi, useWorkspace } from "@/components/dashboard/workspace-provider";
import { UploadButton } from "@/components/media-library/upload-button";
import { uploadAssetFile, UploadError } from "@/lib/media/upload";
import { AssetMetaLine, AssetThumb } from "@/components/media-library/asset-thumb";
import { cn, formatBytes, formatDate, getErrorMessage } from "@/lib/utils";
import type { Asset } from "@/types";

export function MediaLibrary({
  canUpload,
  canDelete,
  canUpdate,
}: {
  canUpload: boolean;
  canDelete: boolean;
  canUpdate: boolean;
}) {
  const api = useApi();
  const { workspace, environment } = useWorkspace();
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [altText, setAltText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q), 300);
    return () => window.clearTimeout(timer);
  }, [q]);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["media-library", debouncedQ],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: "60" });
      if (debouncedQ) params.set("q", debouncedQ);
      const response = await api<Asset[]>(`/api/v1/assets?${params.toString()}`);
      return { assets: response.data, meta: (response.meta ?? {}) as { total?: number } };
    },
  });

  const assets = data?.assets ?? [];
  const selected = assets.find((asset) => asset.id === selectedId) ?? null;
  const total = data?.meta.total ?? assets.length;

  async function uploadFiles(files: FileList | null) {
    if (!files?.length || !canUpload) return;
    setUploading(true);
    let optimizedBytes = 0;
    try {
      for (const file of Array.from(files)) {
        setUploadProgress(0);
        const { compression } = await uploadAssetFile(file, {
          workspaceId: workspace.id,
          environmentId: environment.id,
          altText: file.name.replace(/\.[^.]+$/, ""),
          onProgress: setUploadProgress,
        });
        optimizedBytes += compression.originalSize - compression.compressedSize;
      }
      const note = optimizedBytes > 0 ? ` · saved ${formatBytes(optimizedBytes)}` : "";
      toast.success(
        `${files.length === 1 ? "Asset" : `${files.length} assets`} uploaded${note}`,
      );
      await refetch();
    } catch (error) {
      if (error instanceof UploadError && error.message === "Upload cancelled") {
        toast.message("Upload cancelled");
      } else {
        toast.error(getErrorMessage(error));
      }
    } finally {
      setUploading(false);
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function saveAlt() {
    if (!selected) return;
    try {
      const response = await api<Asset>(`/api/v1/assets/${selected.id}`, {
        method: "PATCH",
        json: { altText },
      });
      toast.success("Alt text updated");
      setSelectedId(response.data.id);
      await refetch();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function remove() {
    if (!selected) return;
    await api(`/api/v1/assets/${selected.id}`, { method: "DELETE" });
    toast.success("Asset deleted");
    setSelectedId(null);
    await refetch();
  }

  return (
    <div className="enter space-y-6">
      <PageHeader
        eyebrow="Media library"
        title="Assets"
        description="Images and documents scoped to this workspace. Entry fields reference assets by ID, so replacements stay connected."
        actions={
          canUpload ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif,application/pdf,text/plain,text/csv,application/json,.doc,.docx,.xls,.xlsx"
                onChange={(event) => void uploadFiles(event.target.files)}
              />
              <Button variant="outline" size="md" onClick={() => void refetch()} disabled={isFetching}>
                <RefreshCw />
                Refresh
              </Button>
              <UploadButton size="md" label="Upload asset" onUploaded={() => void refetch()} />
            </>
          ) : null
        }
        meta={
          <>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {isLoading ? "Loading…" : `${total} assets`}
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              Max 10 MB · server validated
            </span>
          </>
        }
      />

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
        <Input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search by file name, alt text or type…"
          className="h-9 pl-8 sm:w-[320px]"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-44" />
          ))}
        </div>
      ) : assets.length === 0 ? (
        <div
          ref={dropRef}
          onDragOver={(event) => {
            event.preventDefault();
            if (canUpload) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void uploadFiles(event.dataTransfer.files);
          }}
        >
          <EmptyState
            icon={ImageIcon}
            title={q ? "No assets match" : "The library is empty"}
            description={
              q
                ? "Try a different search term."
                : canUpload
                  ? "Drop files here, or upload an image, PDF or document to reference in entries."
                  : "No media has been uploaded to this workspace yet."
            }
            action={
              canUpload ? (
                <UploadButton label="Choose files" onUploaded={() => void refetch()} />
              ) : null
            }
            className={cn(dragging && "border-accent bg-accent/[0.04]")}
          />
        </div>
      ) : (
        <div
          ref={dropRef}
          onDragOver={(event) => {
            event.preventDefault();
            if (canUpload) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void uploadFiles(event.dataTransfer.files);
          }}
          className={cn(
            "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4",
            dragging && "rounded-[6px] ring-2 ring-accent/30",
          )}
        >
          {assets.map((asset) => (
            <div
              key={asset.id}
              className="group overflow-hidden rounded-[6px] border border-line bg-surface text-left transition-colors hover:border-line-strong"
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedId(asset.id);
                  setAltText(asset.altText);
                }}
                className="block w-full text-left"
              >
                <AssetThumb asset={asset} className="aspect-[4/3] w-full" />
                <div className="px-2.5 py-2">
                  <p className="truncate text-[11px] font-medium text-ink">{asset.fileName}</p>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <AssetMetaLine asset={asset} />
                    <span className="mono text-[8px] text-faint">{formatBytes(asset.fileSize)}</span>
                  </div>
                </div>
              </button>
              <div className="flex items-center justify-between border-t border-line px-1.5 py-1">
                <button
                  onClick={() => {
                    void navigator.clipboard.writeText(
                      asset.downloadURL.startsWith("http")
                        ? asset.downloadURL
                        : `${window.location.origin}${asset.downloadURL}`,
                    );
                    toast.success("URL copied");
                  }}
                  className="mono rounded-[3px] px-1.5 py-1 text-[8px] uppercase tracking-[0.08em] text-faint hover:bg-paper-deep hover:text-ink"
                >
                  Copy URL
                </button>
                <span className="mono text-[8px] text-faint">{formatDate(asset.createdAt)}</span>
              </div>
            </div>
          ))}
          {canUpload ? (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="dot-grid flex min-h-[180px] flex-col items-center justify-center rounded-[6px] border border-dashed border-line-strong bg-surface/40 text-muted transition-colors hover:border-ink/30 hover:text-ink"
            >
              {uploading ? (
                <RefreshCw className="size-5 animate-spin" />
              ) : (
                <UploadCloud className="size-5" />
              )}
              <span className="mt-2 text-[11px] font-medium">
                {uploading
                  ? uploadProgress !== null
                    ? `Uploading ${uploadProgress}%`
                    : "Optimising…"
                  : "Drop or upload"}
              </span>
              <span className="mono mt-0.5 text-[8px] uppercase tracking-[0.1em] text-faint">
                png · jpg · webp · pdf
              </span>
            </button>
          ) : null}
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-w-[760px] p-0">
          {selected ? (
            <>
              <DialogHeader
                eyebrow="Asset details"
                title={selected.fileName}
                description={`${selected.mimeType} · ${formatBytes(selected.fileSize)} · uploaded ${formatDate(selected.createdAt)}`}
              />
              <DialogBody className="grid gap-5 sm:grid-cols-[1.2fr_1fr]">
                <div className="flex items-center justify-center rounded-[5px] border border-line bg-paper p-3">
                  {selected.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selected.downloadURL}
                      alt={selected.altText}
                      className="max-h-[360px] w-full rounded-[3px] object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-10 text-muted">
                      <FileText className="size-8" />
                      <span className="text-[11px]">{selected.fileName}</span>
                    </div>
                  )}
                </div>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="eyebrow text-faint">Asset ID</p>
                    <p className="mono break-all text-[9.5px] text-graphite">{selected.id}</p>
                  </div>
                  <Field label="Alt text" htmlFor="asset-alt" description="Describe the asset for accessibility and SEO.">
                    <Input
                      id="asset-alt"
                      value={altText}
                      onChange={(event) => setAltText(event.target.value)}
                      disabled={!canUpdate}
                    />
                  </Field>
                  {canUpdate ? (
                    <Button size="sm" variant="outline" onClick={() => void saveAlt()}>
                      Save alt text
                    </Button>
                  ) : null}
                  <div className="space-y-1 border-t border-line pt-3">
                    <p className="eyebrow text-faint">Public URL</p>
                    <div className="flex items-center gap-1.5">
                      <code className="mono flex-1 truncate rounded-[3px] border border-line bg-paper px-2 py-1.5 text-[9px] text-graphite">
                        {selected.downloadURL}
                      </code>
                      <CopyButton
                        value={
                          selected.downloadURL.startsWith("http")
                            ? selected.downloadURL
                            : `${typeof window !== "undefined" ? window.location.origin : ""}${selected.downloadURL}`
                        }
                        label=""
                        variant="outline"
                        size="icon-sm"
                      />
                    </div>
                  </div>
                  {selected.width && selected.height ? (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {selected.width} × {selected.height}
                      </Badge>
                      <Badge variant="outline">{selected.fileType}</Badge>
                    </div>
                  ) : null}
                  <div className="flex items-center gap-2 border-t border-line pt-3">
                    {canUpload ? (
                      <UploadButton
                        label="Replace file"
                        size="sm"
                        variant="outline"
                        onUploaded={async () => {
                          setSelectedId(null);
                          await refetch();
                        }}
                        runOnServer={async (form) => {
                          const response = await api<Asset>(`/api/v1/assets/${selected.id}`, {
                            method: "POST",
                            body: form,
                          });
                          return response.data;
                        }}
                      />
                    ) : null}
                    {canDelete ? (
                      <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                        <Trash2 />
                        Delete
                      </Button>
                    ) : null}
                  </div>
                  <p className="text-[10px] leading-relaxed text-faint">
                    Replacing a file keeps the asset ID, so every entry referencing it updates
                    automatically.
                  </p>
                </div>
              </DialogBody>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setSelectedId(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this asset?"
        description="The file is removed from storage. Entries referencing it will render an empty media field."
        confirmLabel="Delete asset"
        destructive
        onConfirm={remove}
      />

      <div className="flex items-start gap-2 rounded-[5px] border border-line bg-surface px-3.5 py-3">
        <Copy className="mt-0.5 size-3.5 shrink-0 text-faint" />
        <p className="text-[10.5px] leading-relaxed text-faint">
          Files live in workspace-prefixed storage paths. Uploads are validated server-side for MIME
          type and a 10 MB limit; the browser cannot bypass those checks. Workspace{" "}
          <span className="mono text-graphite">{workspace.slug}</span>.
        </p>
      </div>
    </div>
  );
}
