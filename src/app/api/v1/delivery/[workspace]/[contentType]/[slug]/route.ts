import { apiRoute } from "@/lib/errors";
import { deliveryClientKey, resolveDeliveryScope } from "@/lib/api/delivery-scope";
import { deliveryGetBySlug } from "@/services/delivery.service";
import { cachedDeliveryResponse } from "@/lib/api/delivery-response";
import {
  checkRateLimit,
  rateLimitExceeded,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspace: string; contentType: string; slug: string }> },
) {
  return apiRoute(async () => {
    const { workspace, contentType, slug } = await params;
    const url = new URL(request.url);
    const scope = await resolveDeliveryScope(workspace, url.searchParams.get("environment"));

    const limit = Number(process.env.CMS_DELIVERY_RATE_LIMIT ?? 120);
    const rate = checkRateLimit(
      `delivery:${deliveryClientKey(request)}`,
      Number.isFinite(limit) ? limit : 120,
    );
    if (!rate.allowed) return rateLimitExceeded(rate);

    const include = Math.min(Math.max(Number(url.searchParams.get("include") ?? 1), 0), 3);
    const result = await deliveryGetBySlug(
      scope,
      decodeURIComponent(contentType),
      decodeURIComponent(slug),
      { include },
      url.origin,
    );

    const response = cachedDeliveryResponse(request, result);
    for (const [key, value] of Object.entries(rateLimitHeaders(rate))) {
      response.headers.set(key, value);
    }
    return response;
  });
}
