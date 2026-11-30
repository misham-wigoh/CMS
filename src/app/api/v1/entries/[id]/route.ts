import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { entryUpdateSchema } from "@/schemas/entry.schema";
import {
  deleteEntryForContext,
  getEntryForContext,
  updateEntryForContext,
} from "@/services/entry.service";
import { getRevisionsForEntry } from "@/services/publishing.service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "entries.read");
    const { id } = await params;
    const { entry, contentType } = await getEntryForContext(ctx, id);
    const revisions = await getRevisionsForEntry(ctx, id);
    return jsonResponse({ entry, contentType, revisions });
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "entries.update");
    const { id } = await params;
    const input = await parseJson(request, entryUpdateSchema);
    const entry = await updateEntryForContext(ctx, id, input);
    return jsonResponse(entry);
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "entries.delete");
    const { id } = await params;
    await deleteEntryForContext(ctx, id);
    return jsonResponse({ ok: true });
  });
}
