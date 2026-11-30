import { apiRoute, assertSameOrigin, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { deleteEnvironment } from "@/services/workspace.service";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "environments.delete");
    const { id } = await params;
    await deleteEnvironment(ctx, id);
    return jsonResponse({ ok: true });
  });
}
