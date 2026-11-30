import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireWorkspaceContext } from "@/lib/auth/guard";
import { entryCreateSchema, entriesQuerySchema } from "@/schemas/entry.schema";
import {
  createEntryForContext,
  listEntriesForContext,
} from "@/services/entry.service";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const ctx = await requireWorkspaceContext(request, "entries.read");
    const url = new URL(request.url);
    const query = entriesQuerySchema.parse(Object.fromEntries(url.searchParams.entries()));
    const result = await listEntriesForContext(ctx, query);
    return jsonResponse(result.items, {
      meta: {
        total: result.total,
        limit: query.limit,
        nextCursor: result.nextCursor,
        environment: ctx.environmentId,
      },
    });
  });
}

export async function POST(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, "entries.create");
    const input = await parseJson(request, entryCreateSchema);
    const entry = await createEntryForContext(ctx, input);
    return jsonResponse(entry, { status: 201 });
  });
}
