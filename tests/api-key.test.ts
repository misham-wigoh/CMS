import { beforeEach, describe, expect, it } from "vitest";
import { hashApiKey, authenticateDeliveryKey } from "@/services/api-key.service";

describe("delivery key handling", () => {
  beforeEach(() => {
    process.env.CMS_API_KEY_PEPPER = "test-pepper-value-123456";
  });

  it("hashes deterministically and depends on the pepper", () => {
    const first = hashApiKey("secret-value");
    expect(first).toBe(hashApiKey("secret-value"));
    expect(first).toHaveLength(64);
    process.env.CMS_API_KEY_PEPPER = "another-pepper-value-123";
    expect(hashApiKey("secret-value")).not.toBe(first);
  });

  it("rejects missing credentials before any database lookup", async () => {
    await expect(
      authenticateDeliveryKey(new Request("http://localhost/api/v1/delivery/blog")),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("rejects malformed keys before any database lookup", async () => {
    const request = new Request("http://localhost/api/v1/delivery/blog", {
      headers: { "x-api-key": "not-a-valid-key" },
    });
    await expect(authenticateDeliveryKey(request)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });
});
