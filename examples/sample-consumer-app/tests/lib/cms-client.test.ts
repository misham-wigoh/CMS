import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import { getCmsBaseUrl, getDeliveryApiKey, fetchBlogPosts, fetchBlogPostBySlug } from "../../src/lib/cms-client";

/**
 * Unit tests for Delivery API client module.
 */
describe("CMS Client Configuration & Requests", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("TC-CLI-01: resolves default base URL and trims trailing slashes", () => {
    delete process.env.LEDGER_CMS_BASE_URL;
    expect(getCmsBaseUrl()).toBe("http://localhost:3000");

    process.env.LEDGER_CMS_BASE_URL = "https://cms.example.com///";
    expect(getCmsBaseUrl()).toBe("https://cms.example.com");
  });

  it("TC-CLI-02: extracts API key from environment variable", () => {
    process.env.LEDGER_DELIVERY_API_KEY = "test_delivery_token_123";
    expect(getDeliveryApiKey()).toBe("test_delivery_token_123");
  });

  it("TC-CLI-03: formats headers and queries in fetchBlogPosts", async () => {
    process.env.LEDGER_DELIVERY_API_KEY = "test_key";
    process.env.LEDGER_CMS_BASE_URL = "http://localhost:3000";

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
    expect(calledUrl).toBe("http://localhost:3000/api/v1/delivery/blog-post?limit=5&include=2");
    expect(calledInit.headers.Authorization).toBe("Bearer test_key");
  });

  it("TC-CLI-04: encodes slugs and handles 404 gracefully", async () => {
    process.env.LEDGER_DELIVERY_API_KEY = "test_key";
    process.env.LEDGER_CMS_BASE_URL = "http://localhost:3000";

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
      "http://localhost:3000/api/v1/delivery/blog-post/hello%20world%20%26%20test?include=1",
    );
  });

  it("TC-CLI-06: throws actionable error when API key is missing", async () => {
    delete process.env.LEDGER_DELIVERY_API_KEY;
    vi.spyOn(fs, "existsSync").mockReturnValue(false);

    await expect(fetchBlogPosts()).rejects.toThrow(/Missing LEDGER_DELIVERY_API_KEY/);
  });
});
