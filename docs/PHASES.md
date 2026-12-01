# Delivery phases

Status at the time of writing. The product is functional end-to-end; the
remaining items are explicit next steps rather than placeholders.

> Naming: the product is now **Wigoh** (previously Ledger). The phase history
> below is unchanged; see the rebrand notes in the [README](../README.md#rebrand-notes)
> for the identifiers that moved and those deliberately kept for continuity.

## Phase 1 — Foundation · complete

- [x] Next.js 16 App Router + TypeScript strict
- [x] Tailwind v4 theme, editorial design system, Radix primitives
- [x] Firebase config split (client/public, Admin/server)
- [x] Repository abstraction with Firestore + local drivers
- [x] Storage abstraction with Firebase Storage + local driver
- [x] Env template, validation, error envelope
- [x] Security rules, indexes, `firebase.json`
- [x] Seed script and demo data

## Phase 2 — Auth & workspaces · complete

- [x] Login, registration, forgot password, logout
- [x] Session cookies (HMAC local, Firebase session cookie)
- [x] Workspace create/switch, slugs, provisioning of 3 environments
- [x] Members, roles, invitations, environment scoping
- [x] Protected layouts and API authorization chain
- [x] Onboarding and empty workspace state
- [x] Workspace settings and owner-only deletion

## Phase 3 — Content type builder · complete

- [x] Create/edit/archive/delete with entry guard
- [x] 12 field types
- [x] Required/unique/default/description/validation rules
- [x] Field reorder and immutable field IDs
- [x] References to other models, media config, select options
- [x] Model versioning and archived fields
- [x] Dynamic Zod schema generation

## Phase 4 — Entries · complete

- [x] Dynamic form renderer for every field type
- [x] Tiptap rich text (JSON) with toolbar and safe preview
- [x] Media + reference pickers
- [x] Server-side validation and unique index
- [x] Drafts, duplicate, delete, preview
- [x] Search, status/type filters, sorting, cursor pagination
- [x] Removed-field values preserved

## Phase 5 — Media · complete

- [x] Upload with server-side MIME/size validation
- [x] Images + documents, preview, metadata
- [x] Alt text, replace-in-place, delete
- [x] Search, selection inside entries
- [x] Workspace-scoped storage paths
- [x] Local serving with cache + security headers

## Phase 6 — Publishing · complete

- [x] Draft/published separation
- [x] Immutable published snapshots
- [x] Publish/unpublish
- [x] Revision history and restore
- [x] Unpublished-changes state
- [x] Preview
- [x] Environment isolation

## Phase 7 — Delivery API · complete

- [x] Public keyless endpoints scoped by workspace slug
- [x] Published-only list/slug/assets endpoints
- [x] Filters, sorting, search, cursor pagination
- [x] Reference expansion (depth 3) and media resolution
- [x] ETags, edge cache headers, rate limiting
- [x] Environment selection via `?environment=` (default `master`)
- [x] External fetch documentation

## Phase A — editorial UX hardening · complete

- [x] Conditional fields using a validated JSON Logic subset
- [x] Server-side condition evaluation, role-aware rules and clear-on-hidden
- [x] Image compression to WebP, upload progress and cancellation
- [x] Slash-command block menu, tables and task lists in Tiptap
- [x] Rich-text image upload through the media API
- [x] Local draft autosave with explicit restore/discard
- [x] Form-level undo/redo with coalesced typing history
- [x] Unit/component coverage for conditions, undo history and compression decisions

## Phase 8 — Testing & deployment · mostly complete

- [x] Vitest unit tests (permissions, dynamic validation, utils, key hashing)
- [x] React Testing Library component test (dynamic form)
- [x] API smoke suite: 20+ checks covering auth, roles, isolation, CRUD, unique conflicts, publish flow, search, media, CSRF, delivery
- [x] Typecheck + lint + production build
- [x] Screenshot runner via Playwright/Chrome
- [ ] Playwright assertions in CI
- [ ] Firebase Emulator integration suite (Java required)
- [ ] GitHub Actions pipeline
- [ ] Vercel + Firebase production deployment
- [ ] Monitoring/alerting
- [ ] Backup/restore drill

## Next milestones

1. Transactions around unique indexes and publish.
2. Redis rate limiting and idempotency keys for publish.
3. Invitation emails and a signed accept flow.
4. Ownership transfer + leave workspace.
5. Scheduled publishing Cloud Function.
6. Webhooks with retry/outbox.
7. Localisation and reusable components.
8. Algolia/Typesense search.
9. GraphQL endpoint over the delivery service.
10. App Check on future callable endpoints.
