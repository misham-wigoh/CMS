import type CompressorType from "compressorjs";

const COMPRESSIBLE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DEFAULT_MIN_BYTES = 320_000;
const DEFAULT_MAX_DIMENSION = 2000;
const DEFAULT_QUALITY = 0.82;

export interface CompressImageOptions {
  maxDimension?: number;
  quality?: number;
  minBytes?: number;
}

export interface CompressedImage {
  file: File;
  originalSize: number;
  compressedSize: number;
  optimized: boolean;
}

export function shouldCompressImage(file: File, minBytes = DEFAULT_MIN_BYTES): boolean {
  return COMPRESSIBLE_TYPES.has(file.type) && file.size > minBytes;
}

export function renameForMime(fileName: string, mimeType: string): string {
  const extension =
    mimeType === "image/webp"
      ? ".webp"
      : mimeType === "image/png"
        ? ".png"
        : mimeType === "image/jpeg"
          ? ".jpg"
          : "";
  if (!extension) return fileName;
  return `${fileName.replace(/\.[^.]+$/, "")}${extension}`;
}

/**
 * Client-side image optimisation. Uses compressorjs (MIT) dynamically so the
 * library is not loaded for document uploads or pages that never upload media.
 */
export async function compressImage(
  file: File,
  options: CompressImageOptions = {},
): Promise<CompressedImage> {
  const originalSize = file.size;
  if (!shouldCompressImage(file, options.minBytes)) {
    return { file, originalSize, compressedSize: originalSize, optimized: false };
  }

  try {
    const Compressor: typeof CompressorType = (await import("compressorjs")).default;
    const outputType = "image/webp";
    const compressed = await new Promise<Blob>((resolve, reject) => {
      new Compressor(file, {
        quality: options.quality ?? DEFAULT_QUALITY,
        maxWidth: options.maxDimension ?? DEFAULT_MAX_DIMENSION,
        maxHeight: options.maxDimension ?? DEFAULT_MAX_DIMENSION,
        mimeType: outputType,
        convertSize: 0,
        success: resolve,
        error: reject,
      });
    });

    if (compressed.size >= originalSize) {
      return { file, originalSize, compressedSize: originalSize, optimized: false };
    }

    const optimizedFile = new File(
      [compressed],
      renameForMime(file.name || "upload", outputType),
      {
        type: outputType,
        lastModified: Date.now(),
      },
    );
    return {
      file: optimizedFile,
      originalSize,
      compressedSize: optimizedFile.size,
      optimized: true,
    };
  } catch {
    // Never block an upload because the browser could not optimise it. The
    // server still validates size and MIME type.
    return { file, originalSize, compressedSize: originalSize, optimized: false };
  }
}
