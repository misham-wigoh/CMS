"use client";

import { useState } from "react";
import { ImagePlus, RefreshCw, Search, X } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/feedback";
import { AssetMetaLine, AssetThumb, useAssetList } from "@/components/media-library/asset-thumb";
import { UploadButton } from "@/components/media-library/upload-button";
import { cn, formatBytes } from "@/lib/utils";
import type { Asset } from "@/types";

export function MediaPicker({
  open,
  onOpenChange,
  accept,
  onSelect,
  selectedId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accept: "image" | "any";
  onSelect: (asset: Asset) => void;
  selectedId?: string | null;
}) {
  const { data: assets = [], isLoading, refetch } = useAssetList({ enabled: open });
  const [query, setQuery] = useState("");
  const filtered = assets.filter((asset) => {
    if (accept === "image" && !asset.mimeType.startsWith("image/")) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return asset.fileName.toLowerCase().includes(q) || asset.altText.toLowerCase().includes(q);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[880px]">
        <DialogHeader
          eyebrow="Media library"
          title="Choose an asset"
          description="Files are workspace-scoped. Uploading here adds to the shared library."
        />
        <DialogBody className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:w-[280px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name or alt text…"
                className="pl-8"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => void refetch()}>
                <RefreshCw />
                Refresh
              </Button>
              <UploadButton
                size="sm"
                accept={
                  accept === "image"
                    ? "image/png,image/jpeg,image/webp,image/gif,image/avif"
                    : undefined
                }
                label="Upload new"
                onUploaded={(asset) => onSelect(asset)}
              />
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <Skeleton key={index} className="h-28" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="dot-grid flex flex-col items-center justify-center border border-dashed border-line-strong px-6 py-14 text-center">
              <ImagePlus className="size-5 text-faint" />
              <p className="display mt-3 text-[21px] text-ink">No assets found</p>
              <p className="mt-1 max-w-xs text-[11.5px] text-muted">
                Upload an image or document, or clear the search.
              </p>
            </div>
          ) : (
            <div className="grid max-h-[420px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
              {filtered.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => onSelect(asset)}
                  className={cn(
                    "group overflow-hidden rounded-[5px] border bg-surface text-left transition-all hover:border-ink/40",
                    selectedId === asset.id ? "border-accent ring-2 ring-accent/15" : "border-line",
                  )}
                >
                  <AssetThumb asset={asset} className="h-24 w-full" />
                  <div className="px-2 py-2">
                    <p className="truncate text-[10.5px] font-medium text-ink">{asset.fileName}</p>
                    <div className="mt-0.5 flex items-center justify-between">
                      <AssetMetaLine asset={asset} />
                      <span className="mono text-[8px] text-faint">{formatBytes(asset.fileSize)}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MediaFieldValue({
  asset,
  onRemove,
  onBrowse,
  accept,
}: {
  asset?: Asset | null;
  onRemove: () => void;
  onBrowse: () => void;
  accept: "image" | "any";
}) {
  if (!asset) {
    return (
      <button
        type="button"
        onClick={onBrowse}
        className="dot-grid flex w-full flex-col items-center justify-center rounded-[5px] border border-dashed border-line-strong bg-paper/40 px-4 py-7 text-center transition-colors hover:border-ink/30 hover:bg-paper-deep/30"
      >
        <ImagePlus className="size-4 text-muted" />
        <span className="mt-2 text-[11.5px] font-medium text-ink">
          {accept === "image" ? "Choose an image" : "Choose a file"}
        </span>
        <span className="mono mt-0.5 text-[8.5px] uppercase tracking-[0.1em] text-faint">
          From the media library
        </span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-[5px] border border-line bg-paper/40 p-2.5">
      <AssetThumb asset={asset} className="size-14 rounded-[4px]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11.5px] font-medium text-ink">{asset.fileName}</p>
        <div className="mt-0.5 flex items-center gap-2">
          <AssetMetaLine asset={asset} />
        </div>
        <p className="mt-0.5 truncate text-[10px] text-muted">{asset.altText}</p>
      </div>
      <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="sm" onClick={onBrowse}>
          Replace
        </Button>
        <button
          type="button"
          onClick={onRemove}
          className="flex size-7 items-center justify-center rounded-[3px] text-muted hover:bg-danger/10 hover:text-danger"
          aria-label="Remove asset"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
