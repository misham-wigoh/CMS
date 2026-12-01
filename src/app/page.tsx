import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Lock, Radio, Layers, GitBranch } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "WIGOH — Content, kept in order",
  description:
    "A multi-tenant headless CMS. Model content, publish immutable snapshots, and deliver it through a fast read-only API.",
};

const FEATURES = [
  {
    index: "01",
    title: "Model anything",
    body: "Twelve field types, dynamic forms, validation rules and model versioning. No schema hardcoding — your content model drives everything.",
    detail: "shortText · richText · reference · media · json",
  },
  {
    index: "02",
    title: "Publish safely",
    body: "Drafts stay separate from live content. Publishing writes an immutable snapshot with a full revision history you can restore.",
    detail: "draft → published → archived",
  },
  {
    index: "03",
    title: "Deliver anywhere",
    body: "A public read-only delivery API with filtering, reference expansion, cursors and edge caching. Point any site at it — no keys required.",
    detail: "GET /api/v1/delivery/{workspace}/post?include=1",
  },
  {
    index: "04",
    title: "Isolate everything",
    body: "Workspace-scoped data, role-based permissions and environment-level access. Every server operation verifies membership again.",
    detail: "owner · admin · editor · viewer",
  },
];

export default async function LandingPage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line">
        <div className="mx-auto flex h-[68px] max-w-[1180px] items-center justify-between px-5 sm:px-8">
          <Wordmark />
          <nav className="hidden items-center gap-7 md:flex">
            {[
              ["Platform", "#platform"],
              ["Delivery API", "#delivery"],
              ["Security", "#security"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="text-[12px] text-muted transition-colors hover:text-ink"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Button asChild size="md">
                <Link href="/dashboard">Open dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="md" className="hidden sm:inline-flex">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="md">
                  <Link href="/register">Start building</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-line bg-surface">
          <div className="pointer-events-none absolute inset-0 paper-grid opacity-70" />
          <div className="relative mx-auto grid max-w-[1180px] gap-12 px-5 pb-20 pt-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-24 lg:pt-24">
            <div className="enter">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1">
                <span className="size-1.5 rounded-full bg-accent" />
                <span className="mono text-[10px] font-medium uppercase tracking-[0.12em] text-graphite">
                  Multi-tenant headless CMS
                </span>
              </div>
              <h1 className="display mt-6 text-[44px] leading-[1.02] text-ink sm:text-[58px] lg:text-[66px]">
                Structured content,
                <br />
                built for <span className="text-accent">precision</span>.
              </h1>
              <p className="mt-6 max-w-[480px] text-[15px] leading-relaxed text-muted">
                Define your own schemas, manage drafts across isolated environments,
                publish immutable snapshots, and serve everything through a fast
                read-only Delivery API.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild variant="accent" size="lg">
                  <Link href={user ? "/dashboard" : "/register"}>
                    {user ? "Open dashboard" : "Create a workspace"}
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href={user ? "/dashboard" : "/login"}>
                    {user ? "Go to content" : "Sign in"}
                  </Link>
                </Button>
              </div>
              <dl className="mt-10 grid max-w-[460px] grid-cols-2 gap-4 border-t border-line pt-6 sm:grid-cols-4">
                {[
                  ["12", "Field types"],
                  ["∞", "Content models"],
                  ["3+", "Environments"],
                  ["0", "Cross-tenant reads"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dt className="mono text-[10px] uppercase tracking-[0.1em] text-faint">
                      {label}
                    </dt>
                    <dd className="display mt-1 text-[24px] text-ink tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Crisp Swiss Inspector Artifact */}
            <div className="relative mx-auto w-full max-w-[480px] lg:mx-0 lg:ml-auto">
              <div className="overflow-hidden rounded-[8px] border border-line-strong bg-surface shadow-[0_24px_60px_-30px_rgba(15,20,25,0.22)]">
                <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="mono text-[10px] font-medium uppercase tracking-[0.12em] text-graphite">
                      blog-post
                    </span>
                    <span className="text-line-strong">/</span>
                    <span className="mono text-[10px] text-muted">master</span>
                  </div>
                  <Badge variant="success">Published · v4</Badge>
                </div>
                <div className="p-5">
                  <h3 className="display text-[24px] leading-snug text-ink">
                    On quiet interfaces
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted">
                    Restraint is not the absence of design. It is the evidence of it — every
                    element earning the space it occupies.
                  </p>
                  <div className="mt-5 divide-y divide-line rounded-[6px] border border-line bg-paper/50">
                    {[
                      ["slug", "quiet-interfaces"],
                      ["author", "author_ada"],
                      ["published", "18 Jun 2026"],
                    ].map(([key, value]) => (
                      <div key={key} className="flex items-center justify-between px-3 py-2 font-mono text-[11px]">
                        <span className="text-faint">{key}</span>
                        <span className="text-ink">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border-t border-line bg-[#0b0f17] px-4 py-3.5 text-cream">
                  <div className="flex items-center justify-between">
                    <span className="mono text-[10px] text-cream/55">
                      GET /api/v1/delivery/blog-post?include=1
                    </span>
                    <span className="mono text-[10px] text-[#4ade80]">200 OK</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="platform" className="border-b border-line">
          <div className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 lg:py-24">
            <div className="grid gap-12 lg:grid-cols-[0.85fr_2fr]">
              <div>
                <h2 className="display text-[32px] leading-[1.08] text-ink sm:text-[36px]">
                  A CMS built around clean architecture.
                </h2>
                <p className="mt-4 max-w-[300px] text-[14px] leading-relaxed text-muted">
                  Structure is a feature. WIGOH gives every workspace the primitives to
                  build its own editorial system — and the guardrails to keep it safe.
                </p>
              </div>
              <div className="divide-y divide-line rounded-[8px] border border-line bg-surface">
                {FEATURES.map((feature) => (
                  <article key={feature.index} className="grid gap-4 p-6 sm:grid-cols-[1.2fr_1.6fr] sm:items-baseline">
                    <div>
                      <h3 className="display text-[20px] text-ink">{feature.title}</h3>
                      <p className="mono mt-1.5 text-[10px] uppercase tracking-[0.08em] text-accent">
                        {feature.detail}
                      </p>
                    </div>
                    <p className="text-[13.5px] leading-relaxed text-muted">{feature.body}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Delivery API */}
        <section id="delivery" className="relative overflow-hidden border-b border-line bg-sidebar text-cream">
          <div className="pointer-events-none absolute inset-0 opacity-[0.1]" style={{
            backgroundImage:
              "linear-gradient(to right, rgba(239,234,221,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(239,234,221,0.18) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }} />
          <div className="relative mx-auto grid max-w-[1180px] gap-12 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:py-24">
            <div>
              <p className="eyebrow text-accent">Content delivery API</p>
              <h2 className="display mt-4 text-[42px] leading-[1.02] text-cream sm:text-[52px]">
                Your content,
                <br />
                <em className="italic">not your database.</em>
              </h2>
              <p className="mt-5 max-w-[430px] text-[13.5px] leading-relaxed text-cream/55">
                External sites never touch Firestore. They get a read-only, workspace-scoped
                key that can only ever see published snapshots — never drafts, never another
                tenant.
              </p>
              <ul className="mt-8 space-y-3">
                {[
                  [Lock, "Read-only keys, hashed at rest"],
                  [GitBranch, "Reference expansion up to 3 levels"],
                  [Radio, "Cursor pagination, filters, sorting"],
                  [Layers, "Edge caching with ETags"],
                ].map(([Icon, label]) => {
                  const Component = Icon as typeof Lock;
                  return (
                    <li key={label as string} className="flex items-center gap-3 text-[12.5px] text-cream/70">
                      <Component className="size-3.5 text-accent" />
                      {label as string}
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="border border-cream/15 bg-[#0e0e0a] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)]">
              <div className="flex items-center justify-between border-b border-cream/10 px-4 py-2.5">
                <span className="mono text-[9px] uppercase tracking-[0.14em] text-cream/35">
                  Request
                </span>
                <span className="mono text-[9px] text-cream/25">api.wigoh.dev</span>
              </div>
              <div className="px-4 py-3 font-mono text-[10.5px] leading-relaxed">
                <p className="text-moss-soft/80">
                  <span className="text-accent">GET</span> /api/v1/delivery/northwind/blog-post?include=1&amp;limit=2
                </p>
                <p className="mt-1 text-cream/30">Accept: application/json</p>
              </div>
              <div className="border-t border-cream/10 px-4 py-2.5">
                <span className="mono text-[9px] uppercase tracking-[0.14em] text-cream/35">200 OK</span>
              </div>
              <pre className="overflow-x-auto px-4 py-3 font-mono text-[10px] leading-relaxed text-cream/60">
                {`{
  "data": [
    {
      "id": "ent_9f2k",
      "contentType": "post",
      "slug": "quiet-interfaces",
      "fields": {
        "title": "On quiet interfaces",
        "body": { "type": "doc", "content": […] },
        "author": {
          "id": "ent_a12",
          "contentType": "author",
          "fields": { "name": "Ada Lovelace" }
        }
      },
      "publishedAt": "2026-06-18T09:14:00Z"
    }
  ],
  "meta": { "total": 12, "limit": 2, "nextCursor": "ZW50Xzl…" }
}`}
              </pre>
            </div>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="border-b border-line">
          <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:py-24">
            <div>
              <p className="eyebrow text-accent">Built defensively</p>
              <h2 className="display mt-4 text-[40px] leading-[1.02] text-ink">
                Trust is a<br />
                <em className="italic">data model.</em>
              </h2>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {[
                ["Identity", "Firebase Auth with HttpOnly, Secure, SameSite session cookies."],
                ["Authorization", "Role and environment checks on every server operation — not just the UI."],
                ["Isolation", "Workspace IDs are verified against membership on every request."],
                ["Integrity", "Transactions and immutable published snapshots keep live content safe."],
              ].map(([title, body]) => (
                <div key={title} className="border-t border-ink/15 pt-4">
                  <h3 className="mono text-[10px] uppercase tracking-[0.14em] text-ink">{title}</h3>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 lg:py-24">
          <div className="flex flex-col items-start justify-between gap-6 border border-line bg-surface p-8 sm:flex-row sm:items-center lg:p-12">
            <div>
              <p className="eyebrow text-faint">Your next content system</p>
              <h2 className="display mt-3 text-[38px] leading-none text-ink">
                Start with a clean WIGOH.
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <Button asChild size="lg">
                <Link href={user ? "/dashboard" : "/register"}>
                  {user ? "Open dashboard" : "Create an account"}
                  <ArrowUpRight />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1180px] flex-col items-start justify-between gap-4 px-5 py-8 sm:flex-row sm:items-center sm:px-8">
          <Wordmark />
          <p className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
            Next.js · Firebase · Firestore · Built for many workspaces
          </p>
        </div>
      </footer>
    </div>
  );
}
