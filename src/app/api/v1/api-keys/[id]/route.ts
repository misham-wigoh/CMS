import { apiRoute, assertSameOrigin, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { revokeApiKey } from "@/services/api-key.service";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "apiKeys.revoke");
    const { id } = await params;
    const key = await revokeApiKey(ctx, id);
    return jsonResponse(key);
  });
}
