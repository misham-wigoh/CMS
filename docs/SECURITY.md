# Security

## Threat model

| Threat | Owner of the defence |
| --- | --- |
| Reading another tenant's content or media | Server context guard, rules, scoped paths |
| Privilege escalation (viewer → editor) | Role matrix evaluated server-side |
| Draft leakage through the delivery API | Separate `publishedEntries` collection |
| Anonymous delivery abuse | Public read-only API, published-only queries, per-IP rate limits |
| Session theft / XSS | HttpOnly cookie, no `dangerouslySetInnerHTML`, safe rich-text renderer, headers |
| CSRF | SameSite=Lax + same-origin mutation check |
| Malicious uploads | Server-side MIME + size allowlist, no SVG/HTML, sandboxed file headers |
| Index/cost abuse | Pagination, bounded limits, aggregation counts |
| Enumeration | Non-members get 404 for workspace routes |

## Defence layers

### 1. Authentication

- Firebase Authentication (email/password) in production; scrypt-hashed passwords in the local driver.
- Server exchanges a Firebase ID token for an Admin-issued session cookie (`createSessionCookie`, 5 days).
- `verifySessionCookie(cookie, true)` checks revocation.
- Cookie: `HttpOnly; Secure (prod); SameSite=Lax; Path=/`.
- Sign-out revokes Firebase refresh tokens and clears the cookie.

### 2. Authorization

Every management request passes through:

```
session → actor → workspace exists → active membership → role permission → environment access
```

- The check lives in `requireWorkspaceContext()`; route handlers cannot skip it.
- Workspace membership is verified against the cookie user, never against a client-supplied user ID.
- Non-members receive 404 to prevent workspace enumeration.
- Environment access is enforced even after role checks (`environmentIds`).
- Role definitions live in one module and are unit-tested.

### 3. Admin SDK boundary

Firebase Admin bypasses Security Rules. Therefore:

- Browser Firestore is effectively unusable: rules deny all content collections.
- Every server operation authorises independently.
- Admin credentials are read only in `src/lib/firebase/admin.ts`, which is imported by server modules.
- No Admin credential is exposed through `NEXT_PUBLIC_*`.

### 4. Firestore and Storage rules

- Firestore: deny-by-default; a user may read only their own profile. Everything else through APIs.
- Storage: workspace path membership + write role; deny elsewhere.
- Uploads normally use the server route, which validates MIME/size before writing.

### 5. Sessions and CSRF

- `SameSite=Lax` blocks cross-site cookie submission for POSTs.
- Mutations that use cookies also call `assertSameOrigin(request)`, rejecting a mismatched `Origin`.
- The Delivery API is public and read-only; it cannot use cookie-only or mutation endpoints.

### 6. Public delivery boundary

- Delivery is keyless: the workspace slug is in the URL and the environment
  defaults to `master` (`?environment=` to override).
- Only `publishedEntries` are queried; drafts, revisions and private collections
  have no delivery code path.
- The API is read-only: every delivery handler is a `GET` and cannot reach
  management routes or mutations.
- Requests are rate-limited per client IP (`CMS_DELIVERY_RATE_LIMIT`, default
  120/min) and responses are publicly cacheable with ETags.
- Unknown workspace or environment slugs return `404`, so the endpoint does not
  expose which tenants exist beyond published URLs.

### 7. Uploads

- 10 MB limit checked before and after reading the body.
- MIME allowlist: PNG/JPEG/WebP/GIF/AVIF, PDF, text, CSV, JSON, Office documents.
- SVG and HTML are rejected.
- Filenames are normalised; storage keys are workspace-prefixed.
- Local file serving validates path traversal, sets `nosniff`, immutable caching and a restrictive CSP for images.

### 8. Rich text

- Stored as ProseMirror JSON, not HTML.
- The renderer builds React elements; text is escaped by React.
- Link URLs are restricted to `http(s)`, `mailto` and relative paths.
- Image sources are restricted similarly.
- No `innerHTML`, no HTML string allowed through the field.

### 9. Secrets and environment

- `.env.local` is gitignored; `.env.example` documents required variables.
- Firebase private keys accept newline escaping.
- Errors never include stack traces or infrastructure details in responses.
- Production startup requires `CMS_SESSION_SECRET` and Firebase credentials.

### 10. Observability

- Workspace audit log for every significant action, with actor and metadata.
- Server errors are logged (`[wigoh] unhandled error`) but not exposed.
- Delivery rate-limit headers expose quota state per client for monitoring.

## Production checklist

- [ ] Set a strong `CMS_SESSION_SECRET`.
- [ ] Use a dedicated Firebase project; restrict service account access.
- [ ] Deploy `firestore.rules`, `storage.rules`, `firestore.indexes.json`.
- [ ] Enable Firebase Auth email verification and a verified sender domain.
- [ ] Enforce HTTPS at the edge; keep `Secure` cookies on.
- [ ] Replace the in-memory rate limiter with Redis for multi-instance deployments.
- [ ] Add database backups / point-in-time recovery.
- [ ] Review Storage bucket CORS and public access policy.
- [ ] Add monitoring (Sentry/Cloud Logging) and alerts on 5xx/429.
- [ ] Add App Check before exposing any additional callable client endpoints.
- [ ] Review the public Delivery API rate limit and cache policy before launch.

## Known gaps (v1)

- In-memory rate limiting is per instance.
- Invitation emails are not sent; membership activates on matching registration.
- Ownership transfer and leaving a workspace are not implemented.
- No automated audit of admin actions beyond the in-app log.
- No CSP nonce yet (a strict CSP requires nonce plumbing with Next's inline scripts).
- The local development driver is not designed for hostile input or concurrent multi-process writes.

These are listed with mitigations in [ARCHITECTURE.md §I](ARCHITECTURE.md#i-technical-limitations-and-risks).
