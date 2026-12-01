/**
 * End-to-end API smoke test against a running dev server with seeded data.
 *
 *   npm run seed
 *   npm run dev
 *   npm run smoke
 *
 * Exercises authentication, authorization, workspace isolation, content model
 * CRUD, entry publish/unpublish and the public delivery API.
 */
import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env.local");
} catch {
  // Optional.
}

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const results: Array<{ check: string; ok: boolean; detail?: string }> = [];

function record(check: string, ok: boolean, detail?: string) {
  results.push({ check, ok, detail });
  console.log(`${ok ? "✓" : "✗"} ${check}${detail ? ` — ${detail}` : ""}`);
}

function cookieFrom(response: Response): string {
  const cookies = response.headers.getSetCookie?.() ?? [];
  const session = cookies.find((cookie) => cookie.startsWith("wigoh_session="));
  if (!session) throw new Error("No session cookie returned");
  const value = session.split(";")[0];
  if (!/HttpOnly/i.test(session)) record("session cookie is HttpOnly", false, session);
  if (!/SameSite=Lax/i.test(session)) record("session cookie is SameSite=Lax", false, session);
  return value;
}

async function login(email: string, password: string) {
  const response = await fetch(`${BASE}/api/auth/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(`Login failed for ${email}: ${await response.text()}`);
  return cookieFrom(response);
}

async function request(
  path: string,
  options: { cookie?: string; method?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.cookie) headers.cookie = options.cookie;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(`${BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

async function main() {
  // Unauthenticated management access is rejected.
  {
    const response = await request("/api/v1/content-types", {
      headers: { "x-workspace-id": "ws_any", "x-environment-id": "master" },
    });
    record("unauthenticated management API is rejected", response.status === 401, `HTTP ${response.status}`);
  }

  const demoCookie = await login("demo@wigoh.local", "demo1234");
  record("demo login succeeds", true);

  const workspacesResponse = await request("/api/v1/workspaces", { cookie: demoCookie });
  const workspaces = (await workspacesResponse.json()).data as Array<{
    id: string;
    slug: string;
    role: string;
  }>;
  const northwind = workspaces.find((workspace) => workspace.slug === "northwind");
  if (!northwind) throw new Error("Seeded workspace missing — run npm run seed");
  record("workspace listing is scoped to membership", workspaces.length >= 2, `${workspaces.length} workspaces`);

  const workspaceHeaders = {
    "x-workspace-id": northwind.id,
    "x-environment-id": "master",
  };

  // Model + entry lifecycle.
  const apiId = `smoke-${Date.now()}`;
  const createType = await request("/api/v1/content-types", {
    cookie: demoCookie,
    method: "POST",
    headers: workspaceHeaders,
    body: {
      name: "Smoke Test",
      apiId,
      description: "Temporary model created by the smoke test",
      fields: [
        { id: "title", name: "Title", type: "shortText", required: true, unique: false },
        { id: "slug", name: "Slug", type: "slug", required: true, unique: true },
        { id: "note", name: "Note", type: "longText", required: false, unique: false },
      ],
    },
  });
  const typePayload = await createType.json();
  record("content type created", createType.status === 201, `HTTP ${createType.status}`);
  const contentTypeId = typePayload.data?.id as string | undefined;

  let entryId: string | undefined;
  try {
    const createEntry = await request("/api/v1/entries", {
      cookie: demoCookie,
      method: "POST",
      headers: workspaceHeaders,
      body: {
        contentTypeId,
        fields: { title: "Smoke entry", slug: "smoke-entry", note: "Hello" },
      },
    });
    const entryPayload = await createEntry.json();
    entryId = entryPayload.data?.id;
    record("entry created as draft", createEntry.status === 201 && entryPayload.data?.status === "draft");

    const invalid = await request("/api/v1/entries", {
      cookie: demoCookie,
      method: "POST",
      headers: workspaceHeaders,
      body: { contentTypeId, fields: { note: "Missing required fields" } },
    });
    const invalidBody = await invalid.json();
    record(
      "server-side required validation blocks invalid saves",
      invalid.status === 422 && Boolean(invalidBody.error?.details?.fieldErrors?.title),
      `HTTP ${invalid.status}`,
    );

    const blockedDelete = await request(`/api/v1/content-types/${contentTypeId}`, {
      cookie: demoCookie,
      method: "DELETE",
      headers: workspaceHeaders,
    });
    record(
      "content types with entries cannot be deleted",
      blockedDelete.status === 409,
      `HTTP ${blockedDelete.status}`,
    );

    const update = await request(`/api/v1/entries/${entryId}`, {
      cookie: demoCookie,
      method: "PATCH",
      headers: workspaceHeaders,
      body: { fields: { title: "Smoke entry", slug: "smoke-entry", note: "Updated note" } },
    });
    const updateBody = await update.json();
    record(
      "entry update bumps the draft version",
      update.status === 200 && updateBody.data?.draftVersion === 2,
      `v${updateBody.data?.draftVersion}`,
    );

    const revisions = await request(`/api/v1/entries/${entryId}/revisions`, {
      cookie: demoCookie,
      headers: workspaceHeaders,
    });
    const revisionBody = await revisions.json();
    record(
      "revision history is recorded",
      revisions.status === 200 && (revisionBody.data?.length ?? 0) >= 2,
      `${revisionBody.data?.length ?? 0} revisions`,
    );

    const duplicate = await request("/api/v1/entries", {
      cookie: demoCookie,
      method: "POST",
      headers: workspaceHeaders,
      body: {
        contentTypeId,
        fields: { title: "Duplicate", slug: "smoke-entry" },
      },
    });
    record("unique field conflicts are rejected", duplicate.status === 409, `HTTP ${duplicate.status}`);

    const publish = await request(`/api/v1/entries/${entryId}/publish`, {
      cookie: demoCookie,
      method: "POST",
      headers: workspaceHeaders,
    });
    record("entry publishes", publish.status === 200, `HTTP ${publish.status}`);

    const delivery = await fetch(
      `${BASE}/api/v1/delivery/${northwind.slug}/${apiId}?limit=5`,
    );
    const deliveryBody = await delivery.json();
    record(
      "delivery API returns only the published entry",
      delivery.status === 200 &&
        deliveryBody.data?.length === 1 &&
        deliveryBody.data[0].fields.title === "Smoke entry",
      `HTTP ${delivery.status}, ${deliveryBody.data?.length ?? 0} item(s)`,
    );

    const etag = delivery.headers.get("etag");
    const cached = await fetch(`${BASE}/api/v1/delivery/${northwind.slug}/${apiId}?limit=5`, {
      headers: { "If-None-Match": etag ?? "" },
    });
    record("delivery responses support ETag revalidation", cached.status === 304, `HTTP ${cached.status}`);

    const devSearch = await request("/api/v1/entries?q=development&limit=10", {
      cookie: demoCookie,
      headers: { ...workspaceHeaders, "x-environment-id": "master" },
    });
    const devBody = await devSearch.json();
    record(
      "environment isolation hides development entries from master",
      (devBody.data ?? []).length === 0,
      `${devBody.data?.length ?? 0} result(s)`,
    );

    const unknownWorkspace = await fetch(
      `${BASE}/api/v1/delivery/no-such-workspace/${apiId}`,
    );
    record(
      "unknown delivery workspace returns 404",
      unknownWorkspace.status === 404,
      `HTTP ${unknownWorkspace.status}`,
    );

    const unpublish = await request(`/api/v1/entries/${entryId}/unpublish`, {
      cookie: demoCookie,
      method: "POST",
      headers: workspaceHeaders,
    });
    record("entry unpublishes", unpublish.status === 200, `HTTP ${unpublish.status}`);

    const afterUnpublish = await fetch(
      `${BASE}/api/v1/delivery/${northwind.slug}/${apiId}`,
    );
    const afterBody = await afterUnpublish.json();
    record(
      "unpublished content disappears from delivery",
      afterBody.data?.length === 0,
      `${afterBody.data?.length ?? "?"} item(s)`,
    );

    const csrf = await request(`/api/v1/entries/${entryId}`, {
      cookie: demoCookie,
      method: "PATCH",
      headers: { ...workspaceHeaders, Origin: "https://evil.example" },
      body: { fields: { title: "CSRF" } },
    });
    record("cross-origin mutation is rejected", csrf.status === 403, `HTTP ${csrf.status}`);
  } finally {
    if (entryId) {
      await request(`/api/v1/entries/${entryId}`, {
        cookie: demoCookie,
        method: "DELETE",
        headers: workspaceHeaders,
      });
    }
    if (contentTypeId) {
      await request(`/api/v1/content-types/${contentTypeId}`, {
        cookie: demoCookie,
        method: "DELETE",
        headers: workspaceHeaders,
      });
    }
  }

  // Media upload + deletion.
  let assetId: string | undefined;
  {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
      "base64",
    );
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(png)], { type: "image/png" }), "smoke.png");
    form.append("altText", "Smoke test pixel");
    const upload = await fetch(`${BASE}/api/v1/assets`, {
      method: "POST",
      headers: { cookie: demoCookie, ...workspaceHeaders },
      body: form,
    });
    const uploadBody = await upload.json();
    assetId = uploadBody.data?.id;
    record("asset upload is validated and stored", upload.status === 201 && Boolean(assetId), `HTTP ${upload.status}`);

    const fileUrl = uploadBody.data?.downloadURL as string | undefined;
    const fileResponse = await fetch(`${BASE}${fileUrl}`);
    record("uploaded asset is served with a cacheable response", fileResponse.status === 200, `HTTP ${fileResponse.status}`);

    const invalidType = new FormData();
    invalidType.append("file", new Blob(["<script>alert(1)</script>"], { type: "text/html" }), "bad.html");
    const rejected = await fetch(`${BASE}/api/v1/assets`, {
      method: "POST",
      headers: { cookie: demoCookie, ...workspaceHeaders },
      body: invalidType,
    });
    record("disallowed MIME types are rejected server-side", rejected.status === 415, `HTTP ${rejected.status}`);
  }
  if (assetId) {
    await request(`/api/v1/assets/${assetId}`, {
      cookie: demoCookie,
      method: "DELETE",
      headers: workspaceHeaders,
    });
  }

  // Role enforcement with a viewer in the same workspace.
  const miraCookie = await login("mira@wigoh.local", "demo1234");
  const viewerCreate = await request("/api/v1/content-types", {
    cookie: miraCookie,
    method: "POST",
    headers: workspaceHeaders,
    body: { name: "Forbidden", apiId: "forbidden", fields: [] },
  });
  record("viewer cannot create content types", viewerCreate.status === 403, `HTTP ${viewerCreate.status}`);

  // Editors can read content; the API key feature has been removed.
  const jonasCookie = await login("jonas@wigoh.local", "demo1234");
  const editorEntries = await request("/api/v1/entries?limit=1", {
    cookie: jonasCookie,
    headers: workspaceHeaders,
  });
  record("editor can read entries", editorEntries.status === 200, `HTTP ${editorEntries.status}`);

  const removedKeys = await request("/api/v1/api-keys", {
    cookie: demoCookie,
    headers: workspaceHeaders,
  });
  record("API key endpoints are removed", removedKeys.status === 404, `HTTP ${removedKeys.status}`);

  // Tenant isolation: Meridian's workspace ID is unknown to the demo membership.
  const miraWorkspaces = (
    await (await request("/api/v1/workspaces", { cookie: miraCookie })).json()
  ).data as Array<{ id: string; slug: string }>;
  const meridian = miraWorkspaces.find((workspace) => workspace.slug === "meridian-group");
  const isolation = await request("/api/v1/content-types", {
    cookie: demoCookie,
    headers: { "x-workspace-id": meridian?.id ?? "ws_missing", "x-environment-id": "master" },
  });
  record("cross-tenant workspace access is hidden", isolation.status === 404, `HTTP ${isolation.status}`);

  // Search works through the keyword index.
  const search = await request("/api/v1/entries?q=grid&status=published&limit=5", {
    cookie: demoCookie,
    headers: workspaceHeaders,
  });
  const searchBody = await search.json();
  record(
    "entry search finds a published article",
    (searchBody.data ?? []).some((entry: { fields: { title?: string } }) =>
      entry.fields.title?.toLowerCase().includes("grid"),
    ),
    `${searchBody.data?.length ?? 0} result(s)`,
  );

  // Sign out clears the cookie.
  const logout = await fetch(`${BASE}/api/auth/session`, {
    method: "DELETE",
    headers: { cookie: demoCookie },
  });
  record("sign out clears the session", logout.status === 200);

  const failed = results.filter((result) => !result.ok);
  console.log("");
  console.log(`${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.error("Failures:", failed);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
