import { AppError } from "@/lib/errors";
import type { WorkspaceContext } from "@/lib/auth/guard";
import type { Asset } from "@/types";
import { newId, nowIso } from "@/lib/utils";
import {
  countAssets,
  deleteAssetRecord,
  findAssetsByIds,
  getAsset,
  listAssets,
  saveAsset,
} from "@/repositories/asset.repository";
import { deleteObject, MAX_UPLOAD_BYTES, uploadObject, validateUpload } from "@/lib/storage";
import { recordAudit } from "@/repositories/audit.repository";

function pngDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 24) return null;
  if (buffer[0] !== 0x89 || buffer.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function fileTypeFor(mimeType: string): "image" | "document" {
  return mimeType.startsWith("image/") ? "image" : "document";
}

export async function uploadAsset(
  ctx: WorkspaceContext,
  file: File,
  altText: string,
): Promise<Asset> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "Files must be smaller than 10 MB");
  }
  try {
    validateUpload(file.type, file.size);
  } catch (error) {
    throw new AppError(
      error instanceof Error && error.message.includes("smaller")
        ? "PAYLOAD_TOO_LARGE"
        : "UNSUPPORTED_MEDIA_TYPE",
      error instanceof Error ? error.message : "Invalid file",
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const assetId = newId("ast");
  const upload = await uploadObject({
    workspaceId: ctx.workspace.id,
    assetId,
    fileName: file.name || "upload",
    mimeType: file.type,
    buffer,
  });
  const dimensions = pngDimensions(buffer);
  const timestamp = nowIso();

  const asset: Asset = {
    id: assetId,
    fileName: file.name || "upload",
    fileType: fileTypeFor(file.type),
    mimeType: file.type,
    fileSize: buffer.byteLength,
    storagePath: upload.storagePath,
    downloadURL: upload.downloadURL,
    altText: altText.trim() || file.name || "Untitled asset",
    width: dimensions?.width ?? null,
    height: dimensions?.height ?? null,
    uploadedBy: ctx.actor.id,
    uploadedByName: ctx.actor.name,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await saveAsset(ctx.workspace.id, asset);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "asset.uploaded",
    resourceType: "asset",
    resourceId: asset.id,
    resourceName: asset.fileName,
    metadata: { mimeType: asset.mimeType, size: asset.fileSize },
  });
  return asset;
}

export async function listAssetsForContext(
  ctx: WorkspaceContext,
  options?: { q?: string; limit?: number; cursor?: string | null },
): Promise<{ items: Asset[]; nextCursor: string | null; total: number }> {
  const q = options?.q?.trim().toLowerCase();
  if (q) {
    // Small media libraries are filtered in memory; large libraries should move
    // to a dedicated search index (see docs/ARCHITECTURE.md §15).
    const page = await listAssets(ctx.workspace.id, { limit: 100 });
    const filtered = page.items.filter(
      (asset) =>
        asset.fileName.toLowerCase().includes(q) ||
        asset.altText.toLowerCase().includes(q) ||
        asset.mimeType.toLowerCase().includes(q),
    );
    return { items: filtered, nextCursor: null, total: filtered.length };
  }
  const [page, total] = await Promise.all([
    listAssets(ctx.workspace.id, options),
    countAssets(ctx.workspace.id),
  ]);
  return { ...page, total };
}

export async function updateAssetAltText(
  ctx: WorkspaceContext,
  assetId: string,
  altText: string,
): Promise<Asset> {
  const asset = await getAsset(ctx.workspace.id, assetId);
  if (!asset) throw new AppError("NOT_FOUND", "Asset not found");
  const nextAsset: Asset = { ...asset, altText: altText.trim(), updatedAt: nowIso() };
  await saveAsset(ctx.workspace.id, nextAsset);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "asset.updated",
    resourceType: "asset",
    resourceId: asset.id,
    resourceName: asset.fileName,
    metadata: { altText: nextAsset.altText },
  });
  return nextAsset;
}

export async function deleteAsset(ctx: WorkspaceContext, assetId: string): Promise<void> {
  const asset = await getAsset(ctx.workspace.id, assetId);
  if (!asset) throw new AppError("NOT_FOUND", "Asset not found");
  await deleteObject(asset.storagePath);
  await deleteAssetRecord(ctx.workspace.id, assetId);
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "asset.deleted",
    resourceType: "asset",
    resourceId: asset.id,
    resourceName: asset.fileName,
  });
}

export async function replaceAsset(
  ctx: WorkspaceContext,
  assetId: string,
  file: File,
): Promise<Asset> {
  const asset = await getAsset(ctx.workspace.id, assetId);
  if (!asset) throw new AppError("NOT_FOUND", "Asset not found");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "Files must be smaller than 10 MB");
  }
  try {
    validateUpload(file.type, file.size);
  } catch (error) {
    throw new AppError(
      "UNSUPPORTED_MEDIA_TYPE",
      error instanceof Error ? error.message : "Invalid file",
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const upload = await uploadObject({
    workspaceId: ctx.workspace.id,
    assetId,
    fileName: file.name || asset.fileName,
    mimeType: file.type,
    buffer,
  });
  const oldPath = asset.storagePath;
  const dimensions = pngDimensions(buffer);

  const nextAsset: Asset = {
    ...asset,
    fileName: file.name || asset.fileName,
    fileType: fileTypeFor(file.type),
    mimeType: file.type,
    fileSize: buffer.byteLength,
    storagePath: upload.storagePath,
    downloadURL: upload.downloadURL,
    width: dimensions?.width ?? null,
    height: dimensions?.height ?? null,
    updatedAt: nowIso(),
  };
  await saveAsset(ctx.workspace.id, nextAsset);
  if (oldPath !== upload.storagePath) {
    await deleteObject(oldPath).catch(() => undefined);
  }
  await recordAudit({
    workspaceId: ctx.workspace.id,
    actor: ctx.actor,
    action: "asset.replaced",
    resourceType: "asset",
    resourceId: asset.id,
    resourceName: nextAsset.fileName,
  });
  return nextAsset;
}

export async function getAssetsByIds(
  workspaceId: string,
  ids: string[],
): Promise<Asset[]> {
  return findAssetsByIds(workspaceId, ids);
}
