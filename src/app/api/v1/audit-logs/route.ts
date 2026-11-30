import { apiRoute, jsonResponse } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { listAuditLogs } from "@/repositories/audit.repository";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "audit.read");
    const url = new URL(request.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 30), 1), 100);
    const page = await listAuditLogs(ctx.workspace.id, {
      limit,
      cursor: url.searchParams.get("cursor"),
    });
    return jsonResponse(page.items, {
      meta: { nextCursor: page.nextCursor, limit },
    });
  });
}
