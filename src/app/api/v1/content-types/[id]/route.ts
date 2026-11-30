import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { contentTypeUpdateSchema } from "@/schemas/content-type.schema";
import {
  deleteContentType,
  getContentTypeById,
  updateContentType,
} from "@/services/content-type.service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "contentTypes.read");
    const { id } = await params;
    const contentType = await getContentTypeById(ctx, id);
    return jsonResponse(contentType);
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "contentTypes.update");
    const { id } = await params;
    const input = await parseJson(request, contentTypeUpdateSchema);
    const contentType = await updateContentType(ctx, id, input);
    return jsonResponse(contentType);
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "contentTypes.delete");
    const { id } = await params;
    await deleteContentType(ctx, id);
    return jsonResponse({ ok: true });
  });
}
