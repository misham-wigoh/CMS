import path from "node:path";
import { promises as fs } from "node:fs";
import { localUploadRoot } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  if (process.env.CMS_STORAGE_DRIVER === "firebase") {
    return new Response("Not found", { status: 404 });
  }

  const { path: segments } = await params;
  const root = path.resolve(localUploadRoot());
  const target = path.resolve(root, ...segments);
  if (!target.startsWith(`${root}${path.sep}`)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const file = await fs.readFile(target);
    const extension = path.extname(target).toLowerCase();
    const mime = MIME_BY_EXT[extension] ?? "application/octet-stream";
    const download = new URL(request.url).searchParams.get("download") === "1";
    const isImage = mime.startsWith("image/");

    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": mime,
        "Content-Length": String(file.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        ...(isImage
          ? { "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'" }
          : { "Content-Disposition": "attachment" }),
        ...(download ? { "Content-Disposition": "attachment" } : {}),
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
