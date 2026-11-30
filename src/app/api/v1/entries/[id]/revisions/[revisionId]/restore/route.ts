import { apiRoute, assertSameOrigin, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { restoreRevision } from "@/services/publishing.service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; revisionId: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "entries.restore");
    const { id, revisionId } = await params;
    const entry = await restoreRevision(ctx, id, revisionId);
    return jsonResponse(entry);
  });
}
