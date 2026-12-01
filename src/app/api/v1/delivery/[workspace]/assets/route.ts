import { apiRoute } from "@/lib/errors";
import { deliveryClientKey, resolveDeliveryScope } from "@/lib/api/delivery-scope";
import { deliveryAssets } from "@/services/delivery.service";
import { cachedDeliveryResponse } from "@/lib/api/delivery-response";
import {
  checkRateLimit,
  rateLimitExceeded,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspace: string }> },
) {
  return apiRoute(async () => {
    const { workspace } = await params;
    const url = new URL(request.url);
    const scope = await resolveDeliveryScope(workspace, url.searchParams.get("environment"));

    const limit = Number(process.env.CMS_DELIVERY_RATE_LIMIT ?? 120);
    const rate = checkRateLimit(
      `delivery:${deliveryClientKey(request)}`,
      Number.isFinite(limit) ? limit : 120,
    );
    if (!rate.allowed) return rateLimitExceeded(rate);

    const numericLimit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 30), 1), 100);
    const result = await deliveryAssets(
      scope,
      {
        limit: numericLimit,
        cursor: url.searchParams.get("cursor") ?? undefined,
        q: url.searchParams.get("q") ?? undefined,
      },
      url.origin,
    );

    const response = cachedDeliveryResponse(request, result);
    for (const [key, value] of Object.entries(rateLimitHeaders(rate))) {
      response.headers.set(key, value);
    }
    return response;
  });
}
