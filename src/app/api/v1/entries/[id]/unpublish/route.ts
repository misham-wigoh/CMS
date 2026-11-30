import { apiRoute, assertSameOrigin, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { unpublishEntry } from "@/services/publishing.service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "entries.publish");
    const { id } = await params;
    const entry = await unpublishEntry(ctx, id);
    return jsonResponse(entry);
  });
}
