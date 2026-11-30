import { after } from "next/server";
import { apiRoute } from "@/lib/errors";
import { authenticateDeliveryKey, touchApiKey } from "@/services/api-key.service";
import { deliveryAssets } from "@/services/delivery.service";
import { cachedDeliveryResponse } from "@/lib/api/delivery-response";
import {
  checkRateLimit,
  rateLimitExceeded,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return apiRoute(async () => {
    const auth = await authenticateDeliveryKey(request);
    const limit = Number(process.env.CMS_DELIVERY_RATE_LIMIT ?? 120);
    const rate = checkRateLimit(`delivery:${auth.apiKey.id}`, Number.isFinite(limit) ? limit : 120);
    if (!rate.allowed) return rateLimitExceeded(rate);

    const url = new URL(request.url);
    const numericLimit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 30), 1), 100);
    const result = await deliveryAssets(
      auth,
      {
        limit: numericLimit,
        cursor: url.searchParams.get("cursor") ?? undefined,
        q: url.searchParams.get("q") ?? undefined,
      },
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
