# Wigoh — a multi-tenant headless CMS

A production-oriented, Contentful-inspired headless CMS built with **Next.js 16, TypeScript, Firebase and Tailwind CSS**. Multiple organisations share one application while their content, media and members stay completely isolated.

![Overview](docs/images/overview.jpg)

## What is included

- **Multi-tenant workspaces** — workspace switcher, slug-based dashboard URLs, isolated repositories, membership verification on every request.
- **Roles and environments** — OWNER / ADMIN / EDITOR / VIEWER, granular permissions, master / development / staging with per-key environment scoping.
- **Content type builder** — 12 field types, required/unique/default values, validation rules, drag-order, API IDs, model versioning and archived fields.
- **Dynamic entries** — forms generated from the model, server-side Zod validation, unique-value index, drafts, publish/unpublish, immutable snapshots and revision restore.
- **Rich text** — Tiptap editor with slash commands, tables, task lists and image upload, storing structured ProseMirror JSON and rendered safely without `dangerouslySetInnerHTML`.
- **Conditional fields** — JSON Logic visibility/disable rules, role-aware conditions, optional clearing when hidden.
- **Editorial safety** — compressed image uploads with progress and cancellation, local draft recovery, and form-level undo/redo.
- **Media library** — uploads validated server-side, workspace-prefixed storage paths, alt text, replace-in-place, entry picker.
- **Delivery API** — public and keyless, published content only, filters, sorting, search, cursor pagination, reference expansion, media resolution, ETags and rate limiting.
- **Management API** — thin route handlers over service modules, consistent envelopes and error codes.
- **Security** — HttpOnly session cookies, Firebase Admin SDK server-side, restrictive Firestore/Storage rules, same-origin mutation checks, audit logs.
- **Demo mode** — a real file-backed data driver so the entire product runs without a Firebase project. Same repositories, same services, same UI.

> The **local driver is not mock UI**: it is a persistent document store implementing the same query contract as Firestore (including cursor pagination). Production switches to Firestore with environment variables only.

## Quick start

### Option A — run against the local Firebase emulator (current setup)

```bash
npm install
npm run emulators   # imports .emulator-data and exports on exit
npm run dev
```

Open <http://localhost:3000> and sign in with the account in the Auth emulator
(`misham@wigoh.ai` in this workspace). Emulator UI: <http://127.0.0.1:4000>.

The emulator persists to `.emulator-data/` in the project root (ignored by Git).
Always start it with `npm run emulators`, not plain `firebase emulators:start`,
or the workspace will not be restored on the next boot. The script imports the
previous export when one exists and writes a fresh export on exit.

### Option B — run without Firebase

```bash
cp .env.example .env.local
npm run seed        # destructive: resets .data/ and creates a demo
npm run dev
```

Demo login: `demo@wigoh.local` / `demo1234`.

> Never point `npm run seed` at a Firebase project. It only targets the local
> file driver.

The seed creates:

- Northwind Studio — 4 content models, 13 entries, 12 generated assets, 3 members and three environments.
- Hearth & Field — a second workspace for the same owner (workspace switching).
- Meridian Group — an isolated tenant owned by another user (demonstrates tenant isolation).
- A development-only draft to demonstrate environment isolation.
- Published entries available immediately from the public Delivery API.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js |
| `npm run build` / `npm start` | Production build and server |
| `npm run seed` | **Destructive** reset of local demo data, uploads and key |
| `npm run smoke` | End-to-end API checks against a running server |
| `npm test` | Vitest unit + component tests (39 tests) |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `node scripts/screenshots.mjs` | Capture the UI with local Chrome (Playwright) |

## Demo assets

The seed writes real PNG files generated locally (no external image hosts), so media fields, uploads and the delivery asset API work offline.

## Using Firebase in production

1. Create a Firebase project and enable **Authentication (Email/Password)**, **Firestore** and **Storage**.
2. Create a service account (Firebase console → Project settings → Service accounts) and issue a key.
3. Fill in the environment:

```dotenv
CMS_DATA_DRIVER=firebase
CMS_STORAGE_DRIVER=firebase
CMS_SESSION_SECRET=<openssl rand -hex 32>

NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

FIREBASE_PROJECT_ID=...
FIREBASE_CLIENT_EMAIL=...
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."
FIREBASE_STORAGE_BUCKET=...
```

`FIREBASE_SERVICE_ACCOUNT_JSON` / `FIREBASE_SERVICE_ACCOUNT_PATH` are also supported. Never expose these values to the browser.

4. Deploy rules and indexes:

```bash
npm i -g firebase-tools
firebase login
firebase deploy --only firestore:rules,firestore:indexes,storage
```

5. Deploy the Next.js app to Vercel (or any Node host) with the same environment variables. Admin SDK routes need the Node.js runtime (uploads already declare it).

No application code changes are required. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design and [docs/SECURITY.md](docs/SECURITY.md) for the threat model.

## Delivery API in 30 seconds

```bash
curl "http://localhost:3000/api/v1/delivery/northwind/blog-post?limit=2&include=1"
```

The workspace slug is the only scope parameter — there is no key to issue. Add
`?environment=staging` to read another environment (default: `master`).

```json
{
  "data": [
    {
      "id": "ent_...",
      "contentType": "blog-post",
      "slug": "on-quiet-interfaces",
      "fields": {
        "title": "On quiet interfaces",
        "cover_image": { "url": "…", "alt": "cover 1", "width": 1200, "height": 760 },
        "author": { "id": "ent_...", "contentType": "author", "fields": { "name": "Ada Lovelace" } }
      },
      "version": 3,
      "publishedAt": "2026-11-14T…"
    }
  ],
  "meta": { "total": 4, "limit": 2, "nextCursor": "ZW50X…", "environment": "master" }
}
```

Drafts, revisions and workspace-private data never appear. Endpoints, filters and errors are documented in [docs/API.md](docs/API.md).

## Project structure

```
src/
  app/
    (auth)/                  login, register, forgot password
    (dashboard)/             onboarding + /w/[workspaceSlug]/…
    api/
      auth/                  session + registration
      v1/
        content-types/       management API
        entries/             CRUD + publish + revisions
        assets/              multipart uploads
        members/ environments/ audit-logs/ stats/ workspaces/
        delivery/            public read-only API
      files/                 local driver file serving
  components/
    ui/                      design-system primitives
    dashboard/               shell, switcher, command menu
    content-builder/         dynamic model builder
    dynamic-form/            schema-driven fields + preview
    rich-text-editor/        Tiptap
    media-library/           pickers and library
    entries/ users/ environments/ settings/
  lib/
    auth/ db/ firebase/ permissions/ validation/ api/ content/ storage/
  repositories/              Firestore/local data access
  services/                  business logic
  schemas/                   Zod contracts
  types/                     domain model
firestore.rules  storage.rules  firestore.indexes.json  firebase.json
docs/  scripts/  tests/
```

## Screens

| | |
| --- | --- |
| ![Dashboard](docs/images/overview.jpg) | ![Entry editor](docs/images/entry-editor.jpg) |
| Overview with live counts and activity | Dynamic entry form with drafting, publishing and history |
| ![Model builder](docs/images/content-type-builder.jpg) | ![Sign in](docs/images/login.jpg) |
| Field builder, validation and versioning | Editorial sign-in surface |

## Design

Wigoh is intentionally editorial rather than “dashboard template”: warm paper, ink-black navigation, Instrument Serif display type, JetBrains Mono metadata, a vermilion accent, one-pixel rules and restrained motion. Components are built on Radix primitives in the shadcn/ui style, without pulling in a component library.

## Rebrand notes

The product was renamed **Ledger → Wigoh** (November 2026). The rename covers the dashboard and marketing page, the demo content, the sample consumer app, scripts, source comments and all documentation. What changed:

| Area | Now |
| --- | --- |
| Product name and UI copy | **Wigoh CMS** |
| npm package | `wigoh-cms` |
| Session / workspace / environment cookies | `wigoh_session`, `wigoh_workspace`, `wigoh_env` |
| Local draft recovery keys | `wigoh:draft:…` |
| Demo accounts | `demo@wigoh.local`, `jonas@wigoh.local`, `mira@wigoh.local` (password `demo1234`) |
| Sample app env vars | `WIGOH_CMS_BASE_URL`, `WIGOH_WORKSPACE`, `WIGOH_ENVIRONMENT` |
| Brand component | `WigohMark` (in `src/components/brand/wordmark.tsx`) |
| Server log prefix | `[wigoh]` |

Intentionally unchanged so existing environments keep working:

- The Firebase project id, Auth domain and Storage bucket (`.firebaserc`, `.env.local`, emulator commands) still point at the existing project.
- `CMS_*` server settings are unchanged.
- Generated files — `firebase-debug.log`, `.next/`, `tsconfig.tsbuildinfo` — were left untouched.

> **API keys removed:** delivery is now public and read-only. The workspace slug
> is part of the URL and the environment defaults to `master`; see
> [docs/API.md](docs/API.md#delivery-api).

After pulling this change, re-seed so the demo accounts use the new domain:

```bash
npm run seed            # local file driver
npm run seed:emulator   # Firebase emulator
```

Existing sessions, workspace/environment cookies and local drafts are invalidated by the new names; signing in again recreates them. The sample consumer app needs its `.env.local` updated to the `WIGOH_*` variable names.

## Status

Phases 1–7 are implemented; Phase 8 is covered by unit/component tests, an end-to-end smoke suite and production build checks. Scheduled publishing, GraphQL, localisation, webhooks, approval workflows, live preview, custom roles and App Check are intentionally left as extension points. See [docs/PHASES.md](docs/PHASES.md).
