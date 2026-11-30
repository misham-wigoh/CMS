import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { contentTypeCreateSchema } from "@/schemas/content-type.schema";
import {
  createContentType,
  getContentTypes,
} from "@/services/content-type.service";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "contentTypes.read");
    const contentTypes = await getContentTypes(ctx);
    return jsonResponse(contentTypes, {
      meta: { environment: ctx.environmentId, total: contentTypes.length },
    });
  });
}

export async function POST(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "contentTypes.create");
    const input = await parseJson(request, contentTypeCreateSchema);
    const contentType = await createContentType(ctx, input);
    return jsonResponse(contentType, { status: 201 });
  });
}
