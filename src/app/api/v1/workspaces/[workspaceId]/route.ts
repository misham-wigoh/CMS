import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext, WORKSPACE_COOKIE } from "@/lib/auth/guard";
import { workspaceUpdateSchema } from "@/schemas/workspace.schema";
import { deleteWorkspace, updateWorkspaceSettings } from "@/services/workspace.service";
import { cookies } from "next/headers";
import { z } from "zod";

const deleteSchema = z.object({ confirmation: z.string().min(1) });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const { workspaceId } = await params;
    const ctx = await requireWorkspaceContext(request, "workspace.update");
    if (ctx.workspace.id !== workspaceId) {
      return jsonResponse(null, { status: 404 });
    }
    const input = await parseJson(request, workspaceUpdateSchema);
    const workspace = await updateWorkspaceSettings(ctx, input);
    return jsonResponse(workspace);
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const { workspaceId } = await params;
    const ctx = await requireWorkspaceContext(request, "workspace.delete");
    if (ctx.workspace.id !== workspaceId) {
      return jsonResponse(null, { status: 404 });
    }
    const { confirmation } = await parseJson(request, deleteSchema);
    await deleteWorkspace(ctx, confirmation);
    (await cookies()).set(WORKSPACE_COOKIE, "", { path: "/", maxAge: 0 });
    return jsonResponse({ ok: true });
  });
}
