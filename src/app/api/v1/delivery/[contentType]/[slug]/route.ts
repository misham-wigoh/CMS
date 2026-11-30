import { after } from "next/server";
import { apiRoute } from "@/lib/errors";
import { authenticateDeliveryKey, touchApiKey } from "@/services/api-key.service";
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
  { params }: { params: Promise<{ contentType: string; slug: string }> },
) {
  return apiRoute(async () => {
    const auth = await authenticateDeliveryKey(request);
    const limit = Number(process.env.CMS_DELIVERY_RATE_LIMIT ?? 120);
    const rate = checkRateLimit(`delivery:${auth.apiKey.id}`, Number.isFinite(limit) ? limit : 120);
    if (!rate.allowed) return rateLimitExceeded(rate);

    const { contentType, slug } = await params;
    const url = new URL(request.url);
    const include = Math.min(Math.max(Number(url.searchParams.get("include") ?? 1), 0), 3);
    const result = await deliveryGetBySlug(
      auth,
      decodeURIComponent(contentType),
      decodeURIComponent(slug),
      { include },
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
