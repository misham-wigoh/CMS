# API reference

Base URL: `/api/v1`. All responses are JSON.

## Conventions

Management endpoints require a signed-in session cookie. Dashboard calls also send:

```http
x-workspace-id: ws_…
x-environment-id: master
```

The server resolves those IDs against the caller's membership, role and environment scope. Supplying someone else's workspace returns `404` (not `403`) to avoid enumeration.

Every response uses one of two envelopes:

```json
{ "data": { … }, "meta": { "total": 12, "limit": 20, "nextCursor": "…" } }
```

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please fix the highlighted fields before saving",
    "details": { "fieldErrors": { "title": "Title is required" } }
  }
}
```

| Code | HTTP | Meaning |
| --- | --- | --- |
| `UNAUTHENTICATED` | 401 | No/invalid session or API key |
| `FORBIDDEN` | 403 | Role, environment or origin not allowed |
| `NOT_FOUND` | 404 | Resource or workspace not visible |
| `VALIDATION_ERROR` | 422 | Zod validation / field errors |
| `CONFLICT` | 409 | Duplicate slug, unique value, delete guard |
| `RATE_LIMITED` | 429 | Delivery key exceeded quota |
| `PAYLOAD_TOO_LARGE` | 413 | Upload > 10 MB |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | MIME not allowed |
| `BAD_REQUEST` | 400 | Malformed request |
| `INTERNAL` | 500 | Sanitised server error |

Cursors are opaque strings returned in `meta.nextCursor`. Send them back as `?cursor=…`. Never construct them.

## Authentication

### Sessions

```http
POST /api/auth/session
Content-Type: application/json

{ "email": "demo@ledger.local", "password": "demo1234" }
```

Local mode verifies the password and signs an HMAC token. Firebase mode accepts `{ "idToken": "…" }` from the client SDK and exchanges it for a session cookie via the Admin SDK.

Cookie: `ledger_session`, `HttpOnly`, `SameSite=Lax`, `Secure` in production, 5 days.

```http
GET    /api/auth/session   # current user + workspaces
DELETE /api/auth/session   # sign out, revoke Firebase refresh tokens
```

### Registration

`POST /api/auth/register` is the local-mode flow. In Firebase mode the client creates the account with the Firebase SDK and calls `/api/auth/session` with the ID token.

### Delivery keys

```http
Authorization: Bearer lgr_<workspaceId>.<secret>
x-api-key: lgr_<workspaceId>.<secret>
```

Keys are read-only, environment-scoped, stored as `sha256(pepper + secret)` and displayed once at creation. They cannot read drafts, write content or switch environments.

## Workspaces

```http
GET  /api/v1/workspaces
POST /api/v1/workspaces          { "name": "Northwind Studio", "slug": "northwind" }
PATCH /api/v1/workspaces/:id     { "name": "…", "slug": "…" }
DELETE /api/v1/workspaces/:id    { "confirmation": "northwind" }
```

`POST` also sets the active workspace cookie and provisions `master`, `development` and `staging`. Deleting requires the owner role and the exact slug.

## Content types

```http
GET  /api/v1/content-types
POST /api/v1/content-types
GET  /api/v1/content-types/:id
PATCH /api/v1/content-types/:id
DELETE /api/v1/content-types/:id
```

Create:

```json
{
  "name": "Blog Post",
  "apiId": "blog-post",
  "description": "Long-form editorial",
  "fields": [
    { "id": "title", "name": "Title", "type": "shortText", "required": true, "unique": false },
    { "id": "slug", "name": "Slug", "type": "slug", "required": true, "unique": true },
    {
      "id": "author", "name": "Author", "type": "reference", "required": true,
      "reference": { "contentTypeIds": ["ct_…"], "multiple": false }
    },
    {
      "id": "tags", "name": "Tags", "type": "multiSelect",
      "options": [{ "label": "Design", "value": "design" }]
    }
  ]
}
```

Field types: `shortText`, `longText`, `richText`, `number`, `boolean`, `date`, `media`, `singleSelect`, `multiSelect`, `reference`, `json`, `slug`.

Validation config: `required`, `unique`, `description`, `defaultValue`, `options`, `reference`, `media`, and `validations` (`minLength`, `maxLength`, `pattern`, `min`, `max`, `minItems`, `maxItems`).

`PATCH` bumps `version` when fields change. Removed fields move to `deprecatedFields`; entry documents keep their stored values. Deletion is refused while entries exist — archive instead.

## Entries

```http
GET  /api/v1/entries?contentTypeId=ct_…&status=published&q=grid&sort=updatedAt&direction=desc&limit=20&cursor=…
POST /api/v1/entries                { "contentTypeId": "ct_…", "fields": { … } }
GET  /api/v1/entries/:id            # entry + content type + revisions
PATCH /api/v1/entries/:id           { "fields": { … } }
DELETE /api/v1/entries/:id
```

Publishing:

```http
POST /api/v1/entries/:id/publish
POST /api/v1/entries/:id/unpublish
POST /api/v1/entries/:id/duplicate
GET  /api/v1/entries/:id/revisions
POST /api/v1/entries/:id/revisions/:revisionId/restore
```

- Every save validates required fields, types and ranges, enforces unique values, increments `draftVersion` and appends a revision.
- `PATCH` is a partial update; omitted fields are preserved, including fields no longer in the model.
- Publishing re-validates and writes an immutable `publishedEntries/{id}` snapshot. It does not alter past versions.
- Editing a published entry keeps the live snapshot intact. `status=published` with `publishedVersion !== draftVersion` means there are unpublished changes.
- Unpublishing removes the live snapshot; the draft and history remain.
- Restoring history replaces the draft only.

`PATCH` body with field errors returns:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": { "fieldErrors": { "title": "Title is required" } } } }
```

## Assets

```http
GET    /api/v1/assets?q=cover&limit=48&cursor=…
POST   /api/v1/assets                multipart: file, altText
PATCH  /api/v1/assets/:id            { "altText": "…" }
POST   /api/v1/assets/:id            multipart: file   (replace in place)
DELETE /api/v1/assets/:id
```

- Max 10 MB, MIME allowlist (`png/jpeg/webp/gif/avif`, `pdf`, `txt`, `csv`, `json`, Office documents), validated server-side.
- Storage path: `{workspaceId}/{assetId}-{safeFileName}`. Replacing keeps the asset ID, so entries stay connected.
- Returns `downloadURL`, dimensions, MIME, size and alt text.

## Members

```http
GET    /api/v1/members
POST   /api/v1/members             { "email": "…", "role": "editor", "environmentIds": [] }
PATCH  /api/v1/members/:memberId   { "role": "viewer" }
DELETE /api/v1/members/:memberId
```

- Existing accounts are added immediately. Unknown emails become pending invitations and activate on registration with the same email.
- Roles: `admin`, `editor`, `viewer` (owner is not assignable here).
- `environmentIds: []` means all environments.
- Admins cannot modify owners or other admins; owners cannot be removed.

## API keys

```http
GET    /api/v1/api-keys
POST   /api/v1/api-keys           { "name": "Marketing site", "environmentId": "master", "permissions": ["delivery.read"] }
DELETE /api/v1/api-keys/:id       # revoke
```

The create response is the only time `secret` is available:

```json
{ "data": { "apiKey": { "id": "key_…", "keyPrefix": "lgr_ws_…", "revokedAt": null }, "secret": "lgr_ws_….…" } }
```

## Environments

```http
GET    /api/v1/environments
POST   /api/v1/environments       { "name": "preview", "cloneFrom": "master" }
DELETE /api/v1/environments/:id
```

`cloneFrom` copies content **types** only, never entries. Default environments and the last environment cannot be deleted.

## Audit and stats

```http
GET /api/v1/audit-logs?limit=30&cursor=…   # requires audit.read
GET /api/v1/stats                          # requires entries.read
```

## Delivery API

### List published entries

```http
GET /api/v1/delivery/blog-post?limit=10&include=1
Authorization: Bearer $KEY
```

```json
{
  "data": [
    {
      "id": "ent_…",
      "contentType": "blog-post",
      "slug": "on-quiet-interfaces",
      "fields": {
        "title": "On quiet interfaces",
        "body": { "type": "doc", "content": [ … ] },
        "cover_image": {
          "id": "ast_…", "url": "https://…", "fileName": "cover-1.png",
          "mimeType": "image/png", "size": 1048576, "width": 1200, "height": 760,
          "alt": "cover 1"
        },
        "author": {
          "id": "ent_…", "contentType": "author", "slug": "ada-lovelace",
          "fields": { "name": "Ada Lovelace", … }
        }
      },
      "version": 3,
      "publishedAt": "2026-11-14T09:00:00.000Z",
      "updatedAt": "2026-11-14T09:00:00.000Z"
    }
  ],
  "meta": { "total": 4, "limit": 10, "nextCursor": null, "environment": "master" }
}
```

Query parameters:

| Parameter | Example | Notes |
| --- | --- | --- |
| `limit` | `20` | 1–100 |
| `cursor` | `ZW50X…` | From `meta.nextCursor` |
| `q` | `quiet` | Prefix-token search |
| `order` | `-publishedAt`, `fields.price` | Prefix `-` for descending; scalar fields only |
| `include` | `2` | Reference expansion depth, 0–3 |
| `filter[field]` | `filter[featured]=true` | Scalar fields; numbers/booleans coerced |

Single entry:

```http
GET /api/v1/delivery/blog-post/on-quiet-interfaces?include=2
```

Assets:

```http
GET /api/v1/delivery/assets?limit=30&q=cover
```

Cache and rate limit:

- `ETag`; send `If-None-Match` to get `304`.
- `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=300`.
- `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`; `Retry-After` on 429.
- Default 120 requests/minute/key (`CMS_DELIVERY_RATE_LIMIT`).

External use:

```ts
const response = await fetch(
  `https://cms.example.com/api/v1/delivery/blog-post?limit=10`,
  { headers: { Authorization: `Bearer ${process.env.CMS_DELIVERY_KEY}` } },
);
const { data, meta } = await response.json();
```

Do not call the delivery API from a browser with a key embedded in client code; proxy it server-side.
