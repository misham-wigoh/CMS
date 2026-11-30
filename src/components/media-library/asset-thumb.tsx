"use client";

import { useQuery } from "@tanstack/react-query";
import { FileText, ImageOff } from "lucide-react";
import { useApi } from "@/components/dashboard/workspace-provider";
import type { Asset } from "@/types";
import { cn, formatBytes } from "@/lib/utils";

export function assetIsImage(asset: Pick<Asset, "mimeType">): boolean {
  return asset.mimeType.startsWith("image/");
}

export function AssetThumb({
  asset,
  className,
  imgClassName,
}: {
  asset: Pick<Asset, "downloadURL" | "fileName" | "mimeType" | "altText">;
  className?: string;
  imgClassName?: string;
}) {
  if (!assetIsImage(asset)) {
    return (
      <div className={cn("flex items-center justify-center bg-paper-deep/60 text-muted", className)}>
        <FileText className="size-6" />
      </div>
    );
  }
  return (
    <div className={cn("overflow-hidden bg-paper-deep/60", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={asset.downloadURL}
        alt={asset.altText || asset.fileName}
        loading="lazy"
        className={cn("size-full object-cover", imgClassName)}
      />
    </div>
  );
}

export function AssetMetaLine({ asset }: { asset: Pick<Asset, "mimeType" | "fileSize"> }) {
  return (
    <span className="mono text-[8.5px] uppercase tracking-[0.08em] text-faint">
      {asset.mimeType.split("/")[1]?.toUpperCase()} · {formatBytes(asset.fileSize)}
    </span>
  );
}

export function useAssetList(options?: { enabled?: boolean }) {
  const api = useApi();
  return useQuery({
    queryKey: ["assets", "list", options?.enabled],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const response = await api<Asset[]>("/api/v1/assets?limit=100");
      return response.data;
    },
  });
}

export function MissingImage() {
  return (
    <div className="flex h-16 items-center justify-center rounded-[4px] border border-dashed border-line bg-paper-deep/30 text-faint">
      <ImageOff className="size-4" />
    </div>
  );
}
