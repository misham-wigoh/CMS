# Headless CMS Feature Roadmap & Platform Standards

> Strategic roadmap, industry best-practice benchmarks, and prioritized architecture proposals for Wigoh CMS.

---

## 1. Executive Gap Analysis

Wigoh CMS currently implements foundational multi-tenant workspaces, dynamic content modeling, dynamic entry forms, Tiptap-powered rich text, revisions, published snapshots, and a public Delivery REST API. To achieve enterprise parity with established headless CMS platforms (Contentful, Strapi, Sanity, Payload CMS), the following architectural capabilities are planned.

---

## 2. Capability Matrix & Feature Proposals

### Phase A: Integrations & Delivery DX (Priority 1)

1. **Outbound Webhooks Engine**
   - **Target**: Trigger external HTTP requests on lifecycle events (`entry.publish`, `entry.unpublish`, `entry.delete`, `asset.upload`).
   - **Specification**:
     - Configurable target URL, secret token, and subscribed event types per environment.
     - HMAC-SHA256 signature verification (`X-Wigoh-Signature`).
     - Asynchronous dispatcher with exponential backoff retries and execution log audit.
     - Integration target: Next.js On-Demand Incremental Static Regeneration (`revalidateTag`, `revalidatePath`), Vercel deploy hooks, Algolia/Meilisearch sync.
   - **Core Files to Modify**:
     - [`/Users/deepak/Desktop/CMS/src/services/publishing.service.ts`](file:///Users/deepak/Desktop/CMS/src/services/publishing.service.ts)
     - [`/Users/deepak/Desktop/CMS/src/types/index.ts`](file:///Users/deepak/Desktop/CMS/src/types/index.ts)
     - New repository & service: `src/repositories/webhook.repository.ts`, `src/services/webhook.service.ts`

2. **Dedicated Content Preview API**
   - **Target**: Safe live draft previews for external frontends without dashboard authentication.
   - **Specification**:
     - Dedicated endpoint: `GET /api/v1/preview/[contentType]/[slug]`.
     - Scoped Preview API tokens (`preview:read`).
     - Resolves working drafts, staging entries, and unpublished reference graphs.
     - Native compatibility with Next.js Draft Mode.

3. **Scheduled Publishing Engine**
   - **Target**: Automated state transitions for future release times (`scheduledAt`).
   - **Specification**:
     - Schema hook already present: `scheduledAt: string | null` in [`/Users/deepak/Desktop/CMS/src/types/index.ts`](file:///Users/deepak/Desktop/CMS/src/types/index.ts).
     - Execution mechanism: Background worker/cron invoking `publishing.service.publish()` when `scheduledAt <= now()`.
     - Supported runtimes: Cloud Tasks, Vercel Cron, or Google Cloud Functions cron.

4. **GraphQL Delivery API**
   - **Target**: Flexible query interface avoiding REST over-fetching and multi-request cascades.
   - **Specification**:
     - Unified query endpoint: `POST /api/v1/graphql`.
     - Dynamically generated GraphQL schema compiled from runtime `ContentType` definitions.
     - Nested relation expansion and field selection at request time.

---

### Phase B: Advanced Content Modeling (Priority 2)

1. **Modular Blocks / Dynamic Zones (Page Builder)**
   - **Target**: Flexible page composition beyond static field sets.
   - **Specification**:
     - Introduce `blocks` field type in [`/Users/deepak/Desktop/CMS/src/schemas/field.schema.ts`](file:///Users/deepak/Desktop/CMS/src/schemas/field.schema.ts).
     - Allows editors to reorder polymorphic component blocks (e.g., Hero, FeatureGrid, CallToAction).
     - Type definitions and dynamic validation per block schema.

2. **Singletons (Global Settings Models)**
   - **Target**: Models restricted to a single instance.
   - **Specification**:
     - Add `isSingleton: boolean` flag to `ContentType`.
     - Direct delivery endpoint: `GET /api/v1/delivery/globals/[apiId]`.
     - Use cases: Site settings, header navigation, footer links, SEO defaults.

3. **Internationalization & Localization (i18n)**
   - **Target**: Multi-language content management across environments.
   - **Specification**:
     - Environment-level locale configuration (`defaultLocale`, `locales: string[]`, fallback mappings).
     - Field-level localization flag (`localized: boolean`).
     - Delivery API locale parameter (`?locale=es-ES&fallback=true`).

---

### Phase C: Media Handling & Transformation (Priority 3)

1. **On-the-Fly Image Transformation (Image CDN)**
   - **Target**: Real-time image processing without external cloud services.
   - **Specification**:
     - Dynamic URL parameters: `?w=1200&h=630&fit=crop&fm=webp&q=80`.
     - Edge caching of transformed assets via Next.js route handlers or Cloudflare Workers.
     - Native visual focal-point coordinate storage (`focalPoint: { x: number, y: number }`).

2. **Hierarchical Media Folders & Asset Tags**
   - **Target**: Scalable asset organization for large media libraries.
   - **Specification**:
     - Folder trees stored in workspace asset metadata.
     - Multi-select batch operations (move, tag, delete).

---

### Phase D: Editorial Collaboration & Governance (Priority 4)

1. **Real-Time Presence & Soft-Locking**
   - **Target**: Avoid conflicting simultaneous edits.
   - **Specification**:
     - Real-time heartbeat tracking active viewers/editors on `/w/[workspaceSlug]/entries/[contentType]/[entryId]`.
     - Non-blocking visual indicator ("User X is currently editing this draft").

2. **Custom Editorial Workflows & Approval Gates**
   - **Target**: Multi-stage review pipelines for enterprise editorial teams.
   - **Specification**:
     - State machine: `Draft` → `In Review` → `Approved` → `Published`.
     - Transition authorization: Only users with `ADMIN` or `OWNER` roles can advance from `In Review` to `Approved`.

3. **Field-Level Permissions**
   - **Target**: Restricting sensitive fields.
   - **Specification**:
     - Configurable read/write role matrix on individual field definitions.
     - Redaction during management reads and delivery based on the caller's role or public scope.

---

## 3. Best Practices Benchmark: Wigoh CMS vs Industry Leaders

| Feature / Standard | Contentful / Strapi / Sanity Standard | Wigoh CMS Implementation Strategy |
|---|---|---|
| **Client Type Generation** | Automated CLI exports TypeScript types matching content models (`cf-content-types-generator`) | Implement an `npm run types:generate` script that introspects local/remote models and outputs strict `.d.ts` definitions. |
| **Delivery Pagination** | Opaque cursor-based keyset pagination | Standardized opaque base64 cursor encoding `(publishedAt + id)` in [`/Users/deepak/Desktop/CMS/src/services/delivery.service.ts`](file:///Users/deepak/Desktop/CMS/src/services/delivery.service.ts). |
| **Reference Expansion** | Controlled recursion depth (`include=N`) | Hard ceiling of depth 3 to protect against cyclic queries and memory spikes. |
| **Storage Isolation** | Secure CDN distribution with private origins | Tenant-isolated storage buckets with path partitioning: `workspaces/{workspaceId}/assets/...`. |
| **Schema Migrations** | Code-driven migrations across environments | Scriptable migration DSL to apply content-model diffs from `development` to `staging` and `master`. |

---

## 4. Immediate Implementation Priorities

1. **Webhooks Service**: Scaffold `WebhookRepository` and dispatch hooks on publish/unpublish in [`/Users/deepak/Desktop/CMS/src/services/publishing.service.ts`](file:///Users/deepak/Desktop/CMS/src/services/publishing.service.ts).
2. **Draft Preview Route**: Implement `/api/v1/preview/[contentType]/[slug]` allowing authenticated draft reads.
3. **Dynamic Blocks Schema**: Update [`/Users/deepak/Desktop/CMS/src/schemas/field.schema.ts`](file:///Users/deepak/Desktop/CMS/src/schemas/field.schema.ts) and form renderers to support polymorphic component arrays.
4. **Automated CI/CD**: Implement GitHub Actions running typechecks, ESLint, and Vitest test suites.
