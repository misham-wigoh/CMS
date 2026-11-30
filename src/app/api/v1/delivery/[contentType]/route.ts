import { after } from "next/server";
import { apiRoute } from "@/lib/errors";
import { authenticateDeliveryKey, touchApiKey } from "@/services/api-key.service";
import { deliveryList } from "@/services/delivery.service";
import { cachedDeliveryResponse } from "@/lib/api/delivery-response";
import {
  checkRateLimit,
  rateLimitExceeded,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";
import { deliveryQuerySchema } from "@/schemas/workspace.schema";

export const dynamic = "force-dynamic";

function parseFilters(url: URL): Record<string, string> {
  const filters: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    const match = /^filter\[([A-Za-z0-9_]+)\]$/.exec(key);
    if (match) filters[match[1]] = value;
  }
  return filters;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ contentType: string }> },
) {
  return apiRoute(async () => {
    const auth = await authenticateDeliveryKey(request);
    const limit = Number(process.env.CMS_DELIVERY_RATE_LIMIT ?? 120);
    const rate = checkRateLimit(`delivery:${auth.apiKey.id}`, Number.isFinite(limit) ? limit : 120);
    if (!rate.allowed) return rateLimitExceeded(rate);

    const { contentType } = await params;
    const url = new URL(request.url);
    const query = deliveryQuerySchema.parse({
      limit: url.searchParams.get("limit") ?? undefined,
      cursor: url.searchParams.get("cursor") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      order: url.searchParams.get("order") ?? undefined,
      include: url.searchParams.get("include") ?? undefined,
    });

    const result = await deliveryList(
      auth,
      decodeURIComponent(contentType),
      { ...query, filters: parseFilters(url) },
      url.origin,
    );

    after(() => touchApiKey(auth));
    const response = cachedDeliveryResponse(request, result);
    for (const [key, value] of Object.entries(rateLimitHeaders(rate))) {
      response.headers.set(key, value);
    }
    return response;
  });
}
