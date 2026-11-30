import path from "node:path";
import { promises as fs } from "node:fs";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const DOCUMENT_TYPES = new Set([
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/json",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export const ALLOWED_MIME_TYPES = new Set([...IMAGE_TYPES, ...DOCUMENT_TYPES]);

export function isImageMime(mimeType: string): boolean {
  return IMAGE_TYPES.has(mimeType);
}

export function validateUpload(mimeType: string, size: number): void {
  if (size <= 0) {
    throw new Error("The file is empty");
  }
  if (size > MAX_UPLOAD_BYTES) {
    throw new Error(`Files must be smaller than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB`);
  }
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error("This file type is not allowed");
  }
}

export function safeFileName(name: string): string {
  const parsed = path.parse(name);
  const base = parsed.name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 80);
  const ext = parsed.ext.toLowerCase().replace(/[^a-z0-9.]/g, "").slice(0, 12);
  return `${base || "file"}${ext}`;
}

export interface UploadInput {
  workspaceId: string;
  assetId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}

export interface UploadResult {
  storagePath: string;
  downloadURL: string;
}

function storageDriver(): "local" | "firebase" {
  const explicit = process.env.CMS_STORAGE_DRIVER?.toLowerCase();
  if (explicit === "local" || explicit === "firebase") return explicit;
  return process.env.CMS_DATA_DRIVER?.toLowerCase() === "firebase" ? "firebase" : "local";
}

export function localUploadRoot(): string {
  return path.join(process.env.CMS_LOCAL_DATA_DIR ?? path.join(process.cwd(), ".data"), "uploads");
}

export async function uploadObject(input: UploadInput): Promise<UploadResult> {
  const safe = safeFileName(input.fileName);
  const storagePath = `${input.workspaceId}/${input.assetId}-${safe}`;

  if (storageDriver() === "firebase") {
    const { getAdminBucket } = await import("@/lib/firebase/admin");
    const bucket = getAdminBucket();
    const file = bucket.file(storagePath);
    const emulatorHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
    await file.save(input.buffer, {
      resumable: false,
      contentType: input.mimeType,
      ...(emulatorHost ? {} : { public: true }),
      metadata: {
        cacheControl: "public, max-age=31536000, immutable",
        metadata: { workspaceId: input.workspaceId, assetId: input.assetId },
      },
    });
    if (emulatorHost) {
      const origin = emulatorHost.startsWith("http")
        ? emulatorHost
        : `http://${emulatorHost}`;
      const downloadURL = `${origin}/v0/b/${bucket.name}/o/${encodeURIComponent(storagePath)}?alt=media`;
      return { storagePath, downloadURL };
    }
    return { storagePath, downloadURL: file.publicUrl() };
  }

  const target = path.join(localUploadRoot(), storagePath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, input.buffer);
  const url = `/api/files/${storagePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")}`;
  return { storagePath, downloadURL: url };
}

export async function deleteObject(storagePath: string): Promise<void> {
  if (!storagePath) return;
  if (storageDriver() === "firebase") {
    const { getAdminBucket } = await import("@/lib/firebase/admin");
    await getAdminBucket()
      .file(storagePath)
      .delete({ ignoreNotFound: true });
    return;
  }
  const root = localUploadRoot();
  const target = path.resolve(root, storagePath);
  if (!target.startsWith(path.resolve(root) + path.sep)) {
    throw new Error("Invalid storage path");
  }
  await fs.rm(target, { force: true });
}
