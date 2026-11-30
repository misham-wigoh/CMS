import { apiRoute, assertSameOrigin, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { duplicateEntryForContext } from "@/services/entry.service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "entries.create");
    const { id } = await params;
    const entry = await duplicateEntryForContext(ctx, id);
    return jsonResponse(entry, { status: 201 });
  });
}
