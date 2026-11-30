import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { memberUpdateSchema } from "@/schemas/workspace.schema";
import { changeMemberRole, removeMember } from "@/services/workspace.service";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ memberId: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "members.update");
    const { memberId } = await params;
    const input = await parseJson(request, memberUpdateSchema);
    const member = await changeMemberRole(ctx, memberId, input.role);
    return jsonResponse(member);
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ memberId: string }> },
) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "members.remove");
    const { memberId } = await params;
    await removeMember(ctx, memberId);
    return jsonResponse({ ok: true });
  });
}
