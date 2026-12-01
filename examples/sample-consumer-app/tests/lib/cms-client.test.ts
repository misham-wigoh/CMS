import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  fetchBlogPostBySlug,
  fetchBlogPosts,
  getCmsBaseUrl,
  getContentType,
  getEnvironment,
  getWorkspace,
} from "../../src/lib/cms-client";

const ENV_KEYS = [
  "WIGOH_CMS_BASE_URL",
  "WIGOH_WORKSPACE",
  "WIGOH_CONTENT_TYPE",
  "WIGOH_ENVIRONMENT",
] as const;

/**
 * Unit tests for the public (keyless) Delivery API client.
 */
describe("CMS Client Configuration & Requests", () => {
  let saved: Record<string, string | undefined>;

  beforeEach(() => {
    saved = {};
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    vi.restoreAllMocks();
  });

  it("TC-CLI-01: resolves the default base URL and trims trailing slashes", () => {
    expect(getCmsBaseUrl()).toBe("http://localhost:3000");

    process.env.WIGOH_CMS_BASE_URL = "https://cms.example.com///";
    expect(getCmsBaseUrl()).toBe("https://cms.example.com");
  });

  it("TC-CLI-02: resolves workspace and content type defaults and overrides", () => {
    expect(getWorkspace()).toBe("cancer-institute");
    expect(getContentType()).toBe("post");

    process.env.WIGOH_WORKSPACE = "/northwind/";
    process.env.WIGOH_CONTENT_TYPE = "/blog-post/";
    expect(getWorkspace()).toBe("northwind");
    expect(getContentType()).toBe("blog-post");
  });

  it("TC-CLI-03: builds public URLs with the workspace and query parameters", async () => {
    process.env.WIGOH_CMS_BASE_URL = "http://localhost:3000";

    const mockResponse = {
      data: [],
      meta: { total: 0, limit: 5, environment: "master" },
    };

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });
    global.fetch = mockFetch;

    const result = await fetchBlogPosts({ limit: 5, include: 2 });
    expect(result).toEqual(mockResponse);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe(
      "http://localhost:3000/api/v1/delivery/cancer-institute/post?limit=5&include=2",
    );
    expect(calledInit.headers.Authorization).toBeUndefined();
    expect(calledInit.headers.Accept).toBe("application/json");
  });

  it("TC-CLI-04: encodes slugs and handles 404 gracefully", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      text: async () => "Not Found",
    });
    global.fetch = mockFetch;

    const result = await fetchBlogPostBySlug("hello world & test");
    expect(result).toBeNull();

    const [calledUrl] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe(
      "http://localhost:3000/api/v1/delivery/cancer-institute/post/hello%20world%20%26%20test?include=1",
    );
  });

  it("TC-CLI-05: forwards an optional environment override", async () => {
    process.env.WIGOH_WORKSPACE = "northwind";
    process.env.WIGOH_CONTENT_TYPE = "blog-post";
    process.env.WIGOH_ENVIRONMENT = "staging";
    expect(getEnvironment()).toBe("staging");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [], meta: { total: 0 } }),
    });
    global.fetch = mockFetch;

    await fetchBlogPosts({ limit: 1 });
    const [calledUrl] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe(
      "http://localhost:3000/api/v1/delivery/northwind/blog-post?limit=1&include=1&environment=staging",
    );
  });
});
