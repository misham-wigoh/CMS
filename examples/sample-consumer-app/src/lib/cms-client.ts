import type { BlogPostFields, DeliveryEntry, DeliveryListResponse } from "./types";

/**
 * Client for the public Wigoh CMS Delivery API.
 *
 * The API is read-only and keyless: the workspace slug is part of the URL and
 * the environment defaults to `master` on the server. Configure the target with
 * WIGOH_CMS_BASE_URL, WIGOH_WORKSPACE and WIGOH_CONTENT_TYPE; the environment
 * optionally comes from WIGOH_ENVIRONMENT (server default: `master`).
 */

const DEFAULT_BASE_URL = "http://localhost:3000";
const DEFAULT_WORKSPACE = "cancer-institute";
const DEFAULT_CONTENT_TYPE = "post";

/**
 * Resolves the CMS base URL without a trailing slash.
 */
export function getCmsBaseUrl(): string {
  return (process.env.WIGOH_CMS_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

/**
 * Resolves the public workspace slug used in delivery URLs.
 */
export function getWorkspace(): string {
  return (process.env.WIGOH_WORKSPACE || DEFAULT_WORKSPACE).trim().replace(/^\/+|\/+$/g, "");
}

/**
 * Optional environment override. The server defaults to `master`.
 */
export function getEnvironment(): string {
  return (process.env.WIGOH_ENVIRONMENT || "").trim();
}

/**
 * Content type API id to read. Defaults to `post`; set WIGOH_CONTENT_TYPE to
 * `blog-post` when targeting the local seed.
 */
export function getContentType(): string {
  return (process.env.WIGOH_CONTENT_TYPE || DEFAULT_CONTENT_TYPE)
    .trim()
    .replace(/^\/+|\/+$/g, "");
}

/**
 * Generic request helper for the Delivery API.
 *
 * @param endpoint Relative API path starting with /api/v1/delivery/
 * @param revalidate Seconds to cache the response in Next.js Data Cache (default: 60)
 */
async function deliveryFetch<T>(endpoint: string, revalidate: number = 60): Promise<T> {
  const baseUrl = getCmsBaseUrl();
  const workspace = getWorkspace();
  const environment = getEnvironment();

  const url = new URL(
    `${baseUrl}/api/v1/delivery/${encodeURIComponent(workspace)}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`,
  );
  if (environment) url.searchParams.set("environment", environment);

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    next: {
      revalidate,
    },
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`404: Resource not found at ${url}`);
    }
    const errorBody = await response.text();
    throw new Error(`Delivery API returned status ${response.status}: ${errorBody}`);
  }

  return response.json() as Promise<T>;
}

/**
 * Fetches a list of published blog posts from Wigoh CMS.
 *
 * @param options Query parameters for pagination and reference inclusion
 * @returns Paginated list of blog post entries
 */
export async function fetchBlogPosts(options: {
  limit?: number;
  cursor?: string;
  include?: number;
} = {}): Promise<DeliveryListResponse<BlogPostFields>> {
  const params = new URLSearchParams();
  if (options.limit) params.set("limit", options.limit.toString());
  if (options.cursor) params.set("cursor", options.cursor);
  // Default include=1 expands immediate media assets and referenced author entries
  params.set("include", (options.include ?? 1).toString());

  const query = params.toString() ? `?${params.toString()}` : "";
  return deliveryFetch<DeliveryListResponse<BlogPostFields>>(
    `/${encodeURIComponent(getContentType())}${query}`,
  );
}

/**
 * Fetches a single published blog post by its unique URL slug.
 *
 * @param slug URL slug identifier of the blog post
 * @param include Depth to expand references and assets (0-3, default 1)
 * @returns Single published entry or null if not found
 */
export async function fetchBlogPostBySlug(
  slug: string,
  include: number = 1,
): Promise<DeliveryEntry<BlogPostFields> | null> {
  try {
    const encodedSlug = encodeURIComponent(slug);
    const response = await deliveryFetch<{ data: DeliveryEntry<BlogPostFields> }>(
      `/${encodeURIComponent(getContentType())}/${encodedSlug}?include=${include}`,
    );
    return response.data;
  } catch (error) {
    if (error instanceof Error && error.message.includes("404")) {
      return null;
    }
    throw error;
  }
}
