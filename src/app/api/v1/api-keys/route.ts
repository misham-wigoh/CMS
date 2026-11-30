import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { apiKeyCreateSchema } from "@/schemas/workspace.schema";
import {
  createApiKey,
  listApiKeysForWorkspace,
  toPublicApiKey,
} from "@/services/api-key.service";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "apiKeys.read");
    const keys = await listApiKeysForWorkspace(ctx.workspace.id);
    return jsonResponse(keys.map(toPublicApiKey));
  });
}

export async function POST(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "apiKeys.create");
    const input = await parseJson(request, apiKeyCreateSchema);
    const result = await createApiKey(ctx, input);
    return jsonResponse(result, { status: 201 });
  });
}
