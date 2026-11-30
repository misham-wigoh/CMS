import { apiRoute, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { getRevisionsForEntry } from "@/services/publishing.service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "entries.read");
    const { id } = await params;
    const revisions = await getRevisionsForEntry(ctx, id);
    return jsonResponse(revisions);
  });
}
