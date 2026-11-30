import { createHash } from "node:crypto";

/**
 * Delivery responses are public and cacheable at the edge. An ETag lets clients
 * revalidate cheaply while `s-maxage` bounds staleness after publishing.
 */
export function cachedDeliveryResponse(
  request: Request,
  payload: { data: unknown; meta?: unknown },
): Response {
  const body = JSON.stringify(payload);
  const etag = `"${createHash("sha1").update(body).digest("base64url")}"`;
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
    ETag: etag,
    Vary: "Authorization, x-api-key, Accept-Encoding",
  };

  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, { status: 200, headers });
}
