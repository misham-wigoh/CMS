# Sample Next.js Consumer App for Wigoh CMS

A clean, production-ready Next.js 16 consumer application that fetches and renders published content from **Wigoh Headless CMS** via its public, read-only Delivery API. No API key is required — the workspace slug is part of the URL.

---

## Architecture & Features

- **React Server Components (RSC)**: Directly fetches published content on the server with Next.js Data Cache and Incremental Static Regeneration (`revalidate = 60`).
- **Safe Rich Text**: Parses and renders structured ProseMirror JSON from the Tiptap editor without `dangerouslySetInnerHTML`.
- **Reference & Media Resolution**: Uses `include=1` on the Delivery API to resolve author references and media objects in a single round-trip.
- **Static Generation (`generateStaticParams`)**: Pre-renders known published post slugs at build time.
- **Zero-Friction Local Testing**: Defaults to the `cancer-institute` workspace and `post` content type on `http://localhost:3000`; no credentials or key files are needed. Point the env vars at `northwind` / `blog-post` for the local seed.

---

## Directory Structure

```text
/Users/deepak/Desktop/CMS/examples/sample-consumer-app/
├── src/
│   ├── app/
│   │   ├── globals.css              # Tailwind CSS base styles
│   │   ├── layout.tsx               # Root layout & navbar wrapper
│   │   ├── page.tsx                 # Blog archive index (/)
│   │   └── posts/[slug]/page.tsx    # Article detail page (/posts/[slug])
│   ├── components/
│   │   ├── navbar.tsx               # Header navigation & status indicator
│   │   ├── post-card.tsx            # Article teaser card
│   │   └── rich-text-view.tsx       # Semantic ProseMirror JSON AST renderer
│   └── lib/
│       ├── cms-client.ts            # Typed Delivery API client
│       └── types.ts                 # TypeScript interfaces for Delivery entries
├── tests/
│   ├── TEST_CASES.md                # Living test catalog
│   ├── lib/cms-client.test.ts       # Client unit tests
│   └── components/rich-text-view.test.tsx # Component tests
├── .env.example
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## Quick Start Guide

### Step 1: Start the Wigoh CMS Backend

In the root CMS directory:

```bash
cd /Users/deepak/Desktop/CMS

# 1. Install CMS dependencies (if not already installed)
npm install

# 2. Seed local demo content (published entries are served publicly)
npm run seed

# 3. Start the CMS dev server on port 3000
npm run dev
```

The CMS will be live at `http://localhost:3000`.

---

### Step 2: Start the Consumer App

Open a second terminal window:

```bash
cd /Users/deepak/Desktop/CMS/examples/sample-consumer-app

# 1. Install dependencies
npm install

# 2. (Optional) Configure the target workspace
# Defaults to http://localhost:3000 and the seeded `northwind` workspace.
cp .env.example .env.local

# 3. Start the consumer dev server on port 3001
PORT=3001 npm run dev
```

Open your browser at `http://localhost:3001` to view the rendered blog.

---

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `WIGOH_CMS_BASE_URL` | Base URL of your Wigoh CMS instance | `http://localhost:3000` |
| `WIGOH_WORKSPACE` | Public workspace slug (last segment of `/w/{slug}`) | `cancer-institute` |
| `WIGOH_CONTENT_TYPE` | Content type API id to render | `post` |
| `WIGOH_ENVIRONMENT` | Optional environment to read | `master` (server default) |

Because delivery is public, there is no delivery key to create or copy. Point the
client at a workspace whose content is published.

For the local `npm run seed` demo, set `WIGOH_WORKSPACE=northwind` and
`WIGOH_CONTENT_TYPE=blog-post`.

---

## Running Tests

```bash
cd /Users/deepak/Desktop/CMS/examples/sample-consumer-app
npm test
```
