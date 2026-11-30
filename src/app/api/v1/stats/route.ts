import { apiRoute, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { getOverviewData } from "@/services/stats.service";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "entries.read");
    const overview = await getOverviewData(ctx);
    return jsonResponse(overview, { meta: { environment: ctx.environmentId } });
  });
}
