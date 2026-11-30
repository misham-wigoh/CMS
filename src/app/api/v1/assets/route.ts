import { AppError, apiRoute, assertSameOrigin, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import {
  listAssetsForContext,
  uploadAsset,
} from "@/services/asset.service";
import { MAX_UPLOAD_BYTES } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "assets.read");
    const url = new URL(request.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 48), 1), 100);
    const result = await listAssetsForContext(ctx, {
      q: url.searchParams.get("q") ?? undefined,
      limit,
      cursor: url.searchParams.get("cursor"),
    });
    return jsonResponse(result.items, {
      meta: { total: result.total, nextCursor: result.nextCursor, limit },
    });
  });
}

export async function POST(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "assets.upload");
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > MAX_UPLOAD_BYTES + 2_000_000) {
      throw new AppError("PAYLOAD_TOO_LARGE", "Uploads are limited to 10 MB");
    }
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new AppError("BAD_REQUEST", "Expected multipart form data");
    }
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new AppError("BAD_REQUEST", "Attach a file in the 'file' field");
    }
    const altText = String(form.get("altText") ?? "");
    const asset = await uploadAsset(ctx, file, altText);
    return jsonResponse(asset, { status: 201 });
  });
}
