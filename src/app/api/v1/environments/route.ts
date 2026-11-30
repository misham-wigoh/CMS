import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { environmentCreateSchema } from "@/schemas/workspace.schema";
import {
  createEnvironment,
  getEnvironmentsForWorkspace,
} from "@/services/workspace.service";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "environments.read");
    const environments = await getEnvironmentsForWorkspace(ctx.workspace.id);
    return jsonResponse(environments);
  });
}

export async function POST(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "environments.create");
    const input = await parseJson(request, environmentCreateSchema);
    const environment = await createEnvironment(ctx, input);
    return jsonResponse(environment, { status: 201 });
  });
}
