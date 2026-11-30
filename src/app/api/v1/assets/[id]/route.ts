import { z } from "zod";
import { AppError, apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import {
  deleteAsset,
  replaceAsset,
  updateAssetAltText,
} from "@/services/asset.service";
import { MAX_UPLOAD_BYTES } from "@/lib/storage";

export const runtime = "nodejs";

const patchSchema = z.object({ altText: z.string().trim().max(500) });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "assets.update");
    const { id } = await params;
    const input = await parseJson(request, patchSchema);
    const asset = await updateAssetAltText(ctx, id, input.altText);
    return jsonResponse(asset);
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "assets.upload");
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > MAX_UPLOAD_BYTES + 2_000_000) {
      throw new AppError("PAYLOAD_TOO_LARGE", "Uploads are limited to 10 MB");
    }
    const { id } = await params;
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new AppError("BAD_REQUEST", "Expected multipart form data");
    }
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new AppError("BAD_REQUEST", "Attach a replacement file in the 'file' field");
    }
    const asset = await replaceAsset(ctx, id, file);
    return jsonResponse(asset);
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "assets.delete");
    const { id } = await params;
    await deleteAsset(ctx, id);
    return jsonResponse({ ok: true });
  });
}
