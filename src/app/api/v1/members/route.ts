import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { memberInviteSchema } from "@/schemas/workspace.schema";
import { getMembers, inviteMember } from "@/services/workspace.service";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "members.read");
    const members = await getMembers(ctx.workspace.id);
    return jsonResponse(members, { meta: { total: members.length } });
  });
}

export async function POST(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "members.invite");
    const input = await parseJson(request, memberInviteSchema);
    const result = await inviteMember(ctx, input);
    return jsonResponse(result, { status: 201 });
  });
}
