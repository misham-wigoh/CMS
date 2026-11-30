# Architecture

> Ledger is a multi-tenant headless CMS. The design optimises for **isolated tenants, safe publishing and a clean separation between business logic, data access and HTTP**. This document is the reference for how the system is put together and why.

## A. Requirements analysis

The product has five distinct jobs:

1. **Identity and tenancy.** People belong to many workspaces, with different roles in each. No request may read another tenant's content.
2. **Content modelling.** Customers define their own schemas at runtime. Forms, validation and API output are derived from those definitions, never hardcoded.
3. **Editorial workflow.** Drafts are private, publishing creates a snapshot, edits after publishing do not change live content, and history can be restored.
4. **Asset management.** Files live in storage; metadata and references live in the database. Both are workspace-scoped.
5. **Delivery.** External sites read published content through a narrow, read-only, rate-limited API that never exposes Firestore credentials or drafts.

Hard constraints:

- Firebase Admin SDK bypasses Security Rules, so every server operation must perform its own identity + membership + role + environment authorization.
- Firestore has no joins and per-document limits; schemas must be denormalised deliberately and pages must paginate.
- Dynamic content models mean arbitrary nested fields; indexes and uniqueness cannot depend on pre-declared field paths.
- The browser must never receive Admin credentials, API key hashes or draft content.

## B. System architecture

```
                    ┌──────────────────────────────────────────────┐
  Browser           │ Next.js (App Router)                         │
  (dashboard) ────► │                                              │
                    │  Server Components       Route Handlers       │
                    │  (read + guard)          (management API)     │
                    │        │                        │             │
                    │        └────────┬───────────────┘             │
                    │                 ▼                              │
                    │          Service layer (business rules)       │
                    │   workspace entry publishing asset api-key    │
                    │                 │                              │
                    │          Repository layer                     │
                    │   (Firestore driver | local file driver)      │
                    └─────────────────┼──────────────────────────────┘
                                      │
              ┌───────────────────────┼───────────────────────┐
              ▼                       ▼                       ▼
        Cloud Firestore        Firebase Auth          Firebase Storage
        (metadata)             (credentials,          (binary files,
                                session cookies)       public URLs)

  External site ──► GET /api/v1/delivery/... ──► delivery service ──► publishedEntries only
                         (hashed API key + rate limit + edge cache)
```

### Layers

| Layer | Location | Rule |
| --- | --- | --- |
| Presentation | `src/app/**`, `src/components/**` | No business logic. Server Components fetch through services; client components call the management API. |
| HTTP / API | `src/app/api/**` | Thin adapters: parse input, resolve context, call a service, serialise. |
| Business logic | `src/services/**` | Transactions, validation orchestration, permissions-sensitive decisions, audit events. No `Request`/`Response` objects. |
| Data access | `src/repositories/**` | Firestore/local documents and queries only. Portable between drivers. |
| Data contract | `src/types`, `src/schemas` | Domain interfaces + Zod validation. Shared by server and client where safe. |
| Cross-cutting | `src/lib/**` | Auth, permissions, Firebase init, errors, storage, search indexes, rate limiting. |

`WorkspaceContext` is the only object that carries an authorised tenant scope. It is created by `requireWorkspaceContext()` (API) or `getPageWorkspaceContext()` (pages) after the full check chain. Services accept it and never trust IDs from bodies.

## C. Firestore schema

All timestamps are ISO-8601 UTC strings. This keeps documents portable across drivers and avoids `Timestamp` objects crossing the RSC boundary.

```
users/{userId}
  id, name, email, photoURL, createdAt, updatedAt
  passwordHash                      # local driver only, never returned

workspaces/{workspaceId}
  id, name, slug, ownerId, createdAt, updatedAt

workspaces/{workspaceId}/members/{memberId}
  id, workspaceId, userId|null, name, email, role,
  status: active|invited, environmentIds[], invitedBy?, joinedAt

workspaces/{workspaceId}/environments/{environmentId}
  id, name, isDefault, createdAt
  # master, development, staging (+ custom)

workspaces/{workspaceId}/environments/{environmentId}/contentTypes/{contentTypeId}
  id, name, apiId, description, fields[], deprecatedFields[], status,
  version, createdBy, createdAt, updatedAt

workspaces/{workspaceId}/environments/{environmentId}/entries/{entryId}
  id, contentTypeId, contentTypeApiId,
  fields, slug, searchText, searchKeywords[],
  status: draft|published|archived,
  draftVersion, publishedVersion|null,
  createdBy, createdByName, updatedBy, updatedByName,
  createdAt, updatedAt, publishedAt|null, scheduledAt|null

  …/entries/{entryId}/revisions/{revisionId}
    id, entryId, version, fields, status, note,
    createdBy, createdByName, createdAt

workspaces/{workspaceId}/environments/{environmentId}/publishedEntries/{entryId}
  id, contentTypeId, contentTypeApiId, slug, fields, searchKeywords[],
  version, publishedAt, updatedAt, publishedBy
  # immutable snapshot; the only collection the delivery API reads

workspaces/{workspaceId}/environments/{environmentId}/uniqueValues/{hash}
  contentTypeId, fieldId, entryId, createdAt
  # hash(contentTypeId|fieldId|value) — see “Uniqueness” below

workspaces/{workspaceId}/assets/{assetId}
  id, fileName, fileType, mimeType, fileSize, storagePath, downloadURL,
  altText, width, height, uploadedBy, uploadedByName, createdAt, updatedAt

workspaces/{workspaceId}/apiKeys/{apiKeyId}
  id, name, keyHash, keyPrefix, permissions[], environmentId,
  createdBy, createdAt, lastUsedAt|null, revokedAt|null

workspaces/{workspaceId}/auditLogs/{logId}
  id, userId, userName, action, resourceType, resourceId,
  resourceName, timestamp, metadata
```

### Why these placements

- **Environment first, then content.** Moving or deleting an environment is a single document tree. Delivery keys are scoped to exactly one environment ID and cannot switch it.
- **Assets are workspace-level.** Media is shared across environments; entries reference asset IDs. This mirrors Contentful and avoids duplicate uploads. A deleted environment does not delete workspace media.
- **Published snapshots are separate documents.** Editing a draft never mutates live content. Unpublishing deletes the snapshot.
- **Revisions are a subcollection.** The revision history cannot grow a parent document past Firestore's 1 MiB limit.
- **Membership is a subcollection**, with a denormalised `userId`. Listing a user's workspaces uses a collection-group query. Pending invitations are member rows with `status: invited`, keyed by email; they convert on registration without losing the role.
- **Audit logs are append-only** and workspace-scoped.

### Uniqueness at scale

A naive check (`where("fields.slug", "==", value)`) requires a composite index for every dynamic field path — impossible to declare ahead of time. Instead, each unique value writes a deterministic document:

```
uniqueValues/{sha256(contentTypeId|fieldId|value)} = { contentTypeId, fieldId, entryId }
```

- O(1) lookup, no dynamic indexes.
- Before rejecting a value, the service loads the owning entry and verifies it still holds that value; stale records (deleted entry, removed field) are ignored and overwritten.
- Deleting an entry, changing a value, removing a field or turning off `unique` cleans up its records.
- *Limitation:* the check + write is not a Firestore transaction. Two simultaneous writers can race. The upgrade path is to wrap entry save + unique write in `runTransaction` (documented in risks).

### Search at scale

Full-text search is not a Firestore primitive. Each entry stores:

- `searchText` — lowercase concatenation of searchable fields (useful for client filtering / analytics).
- `searchKeywords[]` — tokens and prefixes (2–14 chars) from text, rich text, slugs and select values, capped at 500.

The management and delivery APIs query `array-contains` on the first token and filter additional tokens in memory. This supports prefix search (“gri…” → “grid”) without external infrastructure. A dedicated search engine (Algolia/Typesense) is the planned upgrade for relevance, typo tolerance and large corpora.

### Indexes

`firestore.indexes.json` declares the combinations used by the dashboard and delivery API: content type/status/sort, search keywords, published slug lookup, collection-group membership lookup and unique cleanup. Ad-hoc filters and sorts on custom fields may require an additional composite index; Firestore returns a creation link in server logs. This is an explicit v1 limitation.

## D. TypeScript interfaces

The canonical definitions are in [`src/types/index.ts`](../src/types/index.ts): `User`, `Workspace`, `WorkspaceMember`, `Environment`, `ContentField`, `ContentType`, `ContentEntry`, `ContentRevision`, `PublishedEntry`, `Asset`, `ApiKey`, `AuditLog`, plus delivery DTOs. Zod schemas in `src/schemas/` are the runtime source of truth for inputs and dynamic entry validation.

Key invariants:

- `ContentEntry.draftVersion` increases on every save; `publishedVersion` is the version currently live.
- `draftVersion !== publishedVersion` while `status === published` means there are unpublished changes.
- `PublishedEntry.version` always equals the published `draftVersion` at publish time.
- `searchKeywords` is derived, never user input.
- `deprecatedFields` preserves definitions removed from the model; entry documents keep their stored values.

## E. API architecture

### Management API

Dashboard calls use session cookies plus two headers:

```http
x-workspace-id: ws_…
x-environment-id: master
```

| Method | Path | Purpose |
| --- | --- | --- |
| GET/POST | `/api/v1/workspaces` | List memberships / create workspace |
| PATCH/DELETE | `/api/v1/workspaces/:id` | Settings / delete (owner) |
| GET/POST | `/api/v1/content-types` | List / create models |
| GET/PATCH/DELETE | `/api/v1/content-types/:id` | Inspect / update / delete |
| GET/POST | `/api/v1/entries` | Paginated list + search / create |
| GET/PATCH/DELETE | `/api/v1/entries/:id` | Entry + revisions / save draft / delete |
| POST | `/api/v1/entries/:id/publish` | Publish snapshot |
| POST | `/api/v1/entries/:id/unpublish` | Remove live snapshot |
| POST | `/api/v1/entries/:id/duplicate` | Copy draft |
| GET | `/api/v1/entries/:id/revisions` | History |
| POST | `/api/v1/entries/:id/revisions/:rev/restore` | Restore into draft |
| GET/POST | `/api/v1/assets` | Asset list (search) / multipart upload |
| PATCH/POST/DELETE | `/api/v1/assets/:id` | Alt text / replace file / delete |
| GET/POST | `/api/v1/members` | List / invite |
| PATCH/DELETE | `/api/v1/members/:id` | Role / remove |
| GET/POST | `/api/v1/api-keys` | List / create |
| DELETE | `/api/v1/api-keys/:id` | Revoke |
| GET/POST | `/api/v1/environments` | List / create (clone model) |
| DELETE | `/api/v1/environments/:id` | Delete non-default environment |
| GET | `/api/v1/audit-logs` | Activity |
| GET | `/api/v1/stats` | Overview data |

Responses:

```json
{ "data": …, "meta": { "total": 13, "limit": 20, "nextCursor": "…" } }
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": { "fieldErrors": {} } } }
```

Codes: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `RATE_LIMITED`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `BAD_REQUEST`, `INTERNAL`. Management responses are `private, no-store`.

### Delivery API

| Method | Path |
| --- | --- |
| GET | `/api/v1/delivery/:contentTypeApiId` |
| GET | `/api/v1/delivery/:contentTypeApiId/:slug` |
| GET | `/api/v1/delivery/assets` |

- `Authorization: Bearer lgr_<workspaceId>.<secret>` or `x-api-key`.
- The key determines the workspace **and** environment. There is no environment override.
- Filters: `?filter[fieldId]=value`; sort: `?order=-publishedAt` or `order=fields.price`; search: `?q=…`; pagination: `?limit=20&cursor=…`; expansion: `?include=2`.
- Media fields are always resolved to `{ id, url, fileName, mimeType, size, width, height, alt }`.
- References are expanded (published targets only) up to depth 3.
- `ETag` + `If-None-Match` → 304; `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`.
- Rate limited per key (`CMS_DELIVERY_RATE_LIMIT`, default 120/min).
- Only `publishedEntries` is queried. There is no code path from delivery to drafts.

## F. Authentication and authorisation flow

```
1. Login
   local:   email+password → scrypt verification → HMAC-signed token
   firebase: client SDK ID token → Admin verifyIdToken → createSessionCookie

2. Cookie
   ledger_session · HttpOnly · Secure (prod) · SameSite=Lax · Path=/ · 5 days

3. Every management request
   cookie → getSessionUser() (HMAC or Admin verifySessionCookie(checkRevoked))
        → requireWorkspaceContext():
            a. actor exists
            b. workspace exists
            c. member doc exists and status=active   (404 otherwise, no enumeration)
            d. hasPermission(member.role, requiredPermission)
            e. environment exists and is permitted by member.environmentIds
        → service(ctx)

4. Delivery request
   parse key → workspace lookup → sha256(pepper+secret) lookup → revoked check
   → permission delivery.read → environment exists → published-only repository
```

Role matrix (`src/lib/permissions.ts`):

| Capability | Owner | Admin | Editor | Viewer |
| --- | :--: | :--: | :--: | :--: |
| Workspace settings | ✓ | ✓ | — | — |
| Delete workspace | ✓ | — | — | — |
| Manage members | ✓ | ✓ | — | — |
| Content models | ✓ | ✓ | read | read |
| Entries create/edit/publish | ✓ | ✓ | ✓ | read |
| Assets upload/replace | ✓ | ✓ | ✓ | read |
| Assets delete | ✓ | ✓ | — | — |
| Environments create | ✓ | ✓ | — | read |
| API keys | ✓ | read | — | — |
| Audit log | ✓ | ✓ | — | — |

Additional defences:

- Same-origin check on every cookie-authenticated mutation (residual CSRF beyond SameSite).
- HttpOnly cookie inaccessible to JS; API keys hashed with a server pepper.
- Firestore rules deny all browser reads/writes except a user's own profile. The app never relies on client rules for authorization.
- Storage rules mirror workspace membership and write roles, but production uploads go through the validated server route (Admin SDK).
- Workspace IDs supplied by clients are always resolved to a membership; non-members receive 404.

## G. Folder structure

The requested structure is implemented with small additions:

```
src/
  app/
    (auth)/login|register|forgot-password
    (dashboard)/
      onboarding, dashboard
      w/[workspaceSlug]/overview|content-types|entries|assets|users|
                        api-keys|environments|activity|settings
    api/
      auth/session|register|password-reset
      files/[...path]              # local storage driver
      v1/…                         # management + delivery
  components/
    auth brand dashboard content-builder dynamic-form entries
    environments media-library rich-text-editor settings ui users
    providers
  lib/
    api auth content db firebase permissions storage utils
  repositories/  services/  schemas/  types/  hooks? (React Query used directly)
firestore.rules storage.rules firestore.indexes.json firebase.json
docs/ scripts/ tests/
```

## H. Phase 1 checklist and implementation status

**Phase 1 — Foundation**

- [x] Next.js 16 + TypeScript + App Router, strict mode
- [x] Tailwind CSS v4 design tokens, Radix-based UI primitives
- [x] Firebase client + Admin initialisation, env validation by driver
- [x] Firestore repository layer + local driver
- [x] Firebase Storage adapter + local storage
- [x] Folder structure, env template, error envelope
- [x] `firestore.rules`, `storage.rules`, indexes, demo seed

**Phase 2 — Auth & workspaces**

- [x] Registration/login/logout/reset flow (Firebase client path + local path)
- [x] HttpOnly secure session cookies, revoked-token check on Firebase
- [x] Workspace creation, switching, slug routing
- [x] Members, pending invitations, role changes, environment scoping
- [x] Protected layouts + server-side guards on every API

**Phase 3 — Content builder**

- [x] Create/edit/archive/delete with guards
- [x] 12 field types, options, references, media config, validation rules, defaults
- [x] Reorder, required, unique, descriptions, API IDs
- [x] Model version bump + deprecated field archive
- [x] Dynamic Zod schema generation

**Phase 4 — Entries**

- [x] Dynamic form renderer with all field types
- [x] Tiptap rich text stored as JSON, safe renderer, links/images
- [x] Media/reference pickers, search, filters, sort, pagination
- [x] Draft save, duplicate, delete, preview
- [x] Unique checks, API validation, preserved removed-field values

**Phase 5 — Media**

- [x] Upload, preview, search, alt text, replace, delete
- [x] Server MIME + size validation, workspace-prefixed paths
- [x] Asset selection inside entries; local file serving

**Phase 6 — Publishing**

- [x] Draft/published separation and immutable snapshots
- [x] Publish/unpublish with required-field validation
- [x] Revision history + restore (does not change live content)
- [x] Unpublished-changes indicator, preview

**Phase 7 — Delivery API**

- [x] Key creation/revocation, hashing, one-time reveal
- [x] Published-only endpoints, filters, sort, search, cursor pagination
- [x] Reference expansion, media resolution, ETags, rate limits, caching
- [x] Environment-scoped keys

**Phase 8 — Testing & deployment**

- [x] Vitest unit + React Testing Library tests
- [x] End-to-end API smoke suite (auth, roles, isolation, CRUD, publish, delivery, media, CSRF)
- [x] Production build verification, lint and typecheck
- [ ] Playwright browser E2E suite (screenshot script provided; assertions next)
- [ ] Firebase Emulator-based integration tests (requires Java; not available in this environment)
- [ ] CI pipeline + Vercel/Firebase deployment

## I. Technical limitations and risks

| Risk | Impact | Mitigation / next step |
| --- | --- | --- |
| No Firebase project in this environment | Cannot call real Firestore/Auth/Storage here | Full Firebase code paths implemented; local driver used for the demo. Swap env vars to switch. |
| Unique check is not transactional | A rare concurrent write can create duplicates | Move entry save + unique record into a Firestore transaction; add a cleanup job. |
| Custom field filters/sorts need composite indexes | A new filter can 500 with an index link in production | Document index creation; planned EAV/search index service. |
| Search is prefix-token, not full-text | No typo tolerance or relevance ranking | Algolia/Typesense or Postgres FTS integration. |
| In-memory rate limiter | Per-instance only; resets on deploy | Redis/Upstash with a shared window. |
| Invitations do not send email | Invitee must register with the same email | Add transactional email provider + signed invite link. |
| No ownership transfer | Owner cannot hand over a workspace | Add audited two-step transfer. |
| Assets are workspace-level (not env-scoped) | Staging entries can reference production assets | Intentional v1 trade-off; add environment-prefixed storage if needed. |
| Rich text in Firestore documents | Very large bodies approach the 1 MiB doc limit | Store content blocks as subdocuments / object storage for media-heavy bodies. |
| Local driver is single-process, whole-file | Not safe for multi-instance production | Explicitly development-only; production uses Firestore. |
| Delivery expansion is N+1 at depth | Deep graphs increase reads and latency | Batch hydration per level; cache resolved references. |
| App Check not enabled | Public client endpoints could be scripted | Add App Check for any future client-side callable endpoints; delivery is key-based by design. |
| Scheduled publishing/webhooks/approvals | Not in v1 | Reserved fields (`scheduledAt`) and snapshot model; implement as Cloud Functions/triggers. |

## Performance choices

- Server Components for authenticated reads; client components only for interactions.
- Firestore cursor pagination everywhere; no unbounded collection reads.
- Immutable published snapshots make delivery a single indexed query.
- Counts use aggregation queries (Firestore `count()`); local driver mirrors it.
- TanStack Query caches client lists and media; stale time 15s.
- Edge caching with ETags; mutations are `no-store`.
- Uploads are bounded at 10 MB and validated before storage; local files are immutable-cached.
- Next.js Cache Components are disabled deliberately: every dashboard route reads a session. The delivery API and asset responses carry their own caching policy.

## Extension points

- **GraphQL** — wrap the delivery service; no changes to repositories.
- **Localisation** — add locale to the environment/entry key and make field values locale maps; versioned snapshots contain the locale.
- **Webhooks** — Firestore triggers on `publishedEntries` or outbox documents written in the publish transaction.
- **Scheduled publishing** — a Cloud Function scans `scheduledAt` and calls the same publish routine (extract it into a shared package).
- **Approvals** — add `reviewStatus` to entries and a transition guard in publishing service.
- **Custom roles** — replace the static permission map with a role document per workspace.
- **Live preview** — add a signed preview token route that reads the draft by entry ID, scoped to a workspace and environment.
- **Reusable components** — model a `component` content type and reference it; delivery expansion already supports nested references.
