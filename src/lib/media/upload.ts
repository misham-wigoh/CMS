import type { Asset } from "@/types";
import { compressImage, type CompressedImage } from "@/lib/media/compress-image";

export class UploadError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(message: string, status = 0, code?: string) {
    super(message);
    this.name = "UploadError";
    this.status = status;
    this.code = code;
  }
}

export interface UploadContext {
  workspaceId: string;
  environmentId: string;
  altText?: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

interface UploadResponse {
  data?: Asset;
  error?: { message?: string; code?: string };
}

export function uploadAssetWithProgress(
  file: File,
  { workspaceId, environmentId, altText, onProgress, signal }: UploadContext,
  url = "/api/v1/assets",
): Promise<Asset> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new UploadError("Upload cancelled"));
      return;
    }

    const form = new FormData();
    form.append("file", file, file.name);
    form.append("altText", altText ?? file.name.replace(/\.[^.]+$/, ""));

    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader("x-workspace-id", workspaceId);
    xhr.setRequestHeader("x-environment-id", environmentId);

    const abort = () => xhr.abort();
    signal?.addEventListener("abort", abort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => {
      signal?.removeEventListener("abort", abort);
      reject(new UploadError("Upload failed. Check your connection and storage CORS settings."));
    };
    xhr.onabort = () => {
      signal?.removeEventListener("abort", abort);
      reject(new UploadError("Upload cancelled"));
    };
    xhr.onload = () => {
      signal?.removeEventListener("abort", abort);
      let payload: UploadResponse | null = null;
      try {
        payload = JSON.parse(xhr.responseText) as UploadResponse;
      } catch {
        payload = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload?.data) {
        onProgress?.(100);
        resolve(payload.data);
        return;
      }
      reject(
        new UploadError(
          payload?.error?.message ?? `Upload failed (HTTP ${xhr.status})`,
          xhr.status,
          payload?.error?.code,
        ),
      );
    };
    xhr.send(form);
  });
}

export interface UploadedAssetResult {
  asset: Asset;
  compression: CompressedImage;
}

/**
 * Compress an image, then upload it with progress. Non-image files skip the
 * compression step but still report progress.
 */
export async function uploadAssetFile(
  file: File,
  context: UploadContext,
  options?: { url?: string; compress?: boolean },
): Promise<UploadedAssetResult> {
  const compression = options?.compress === false
    ? { file, originalSize: file.size, compressedSize: file.size, optimized: false }
    : await compressImage(file);
  const asset = await uploadAssetWithProgress(compression.file, context, options?.url);
  return { asset, compression };
}
