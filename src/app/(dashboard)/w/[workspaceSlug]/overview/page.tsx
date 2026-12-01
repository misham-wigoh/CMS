import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Blocks,
  FileText,
  FolderOpen,
  Layers,
  Plus,
  Sparkles,
} from "lucide-react";
import { PageHeader, MetaItem, SectionHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { getOverviewData } from "@/services/stats.service";
import { formatDate, pluralize, relativeTime } from "@/lib/utils";
import { getEntryTitle } from "@/lib/content/display";
import { ContentTypeQuickActions } from "@/components/content-builder/content-type-quick-actions";
import { auditActionLabel } from "@/lib/content/audit";

export const metadata: Metadata = { title: "Overview" };

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function OverviewPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  const overview = await getOverviewData(ctx);
  const firstName = ctx.actor.name.split(" ")[0];
  const base = `/w/${workspaceSlug}`;

  const metrics = [
    { label: "Content models", value: overview.counts.contentTypes, href: `${base}/content-types`, note: "active types" },
    { label: "Total entries", value: overview.counts.entries, href: `${base}/entries`, note: "in this environment" },
    { label: "Published", value: overview.counts.published, href: `${base}/entries?status=published`, note: "live snapshots" },
    { label: "Drafts", value: overview.counts.drafts, href: `${base}/entries?status=draft`, note: "not yet live" },
    { label: "Assets", value: overview.counts.assets, href: `${base}/assets`, note: "media files" },
  ];

  return (
    <div className="enter space-y-8">
      <PageHeader
        title={
          <>
            {greeting()}, {firstName}
          </>
        }
        description={
          <>
            Overview for <span className="font-medium text-ink">{ctx.workspace.name}</span> in{" "}
            <span className="mono text-[12px] text-accent">{ctx.environment.name}</span> ·{" "}
            {formatDate(new Date().toISOString(), { weekday: "long" })}.
          </>
        }
        actions={
          <>
            <Button asChild variant="outline" size="md">
              <Link href={`${base}/content-types/new`}>
                <Blocks />
                New model
              </Link>
            </Button>
            <Button asChild size="md">
              <Link href={`${base}/entries`}>
                <Plus />
                New entry
              </Link>
            </Button>
          </>
        }
        meta={
          <>
            <MetaItem label="Workspace">{ctx.workspace.slug}</MetaItem>
            <MetaItem label="Environment">{ctx.environmentId}</MetaItem>
            <MetaItem label="Role">{ctx.role}</MetaItem>
            <MetaItem label="Members">{overview.counts.members}</MetaItem>
          </>
        }
      />

      <section className="grid grid-cols-2 divide-x divide-y divide-line overflow-hidden border border-line bg-surface sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0">
        {metrics.map((metric, index) => (
          <Link
            key={metric.label}
            href={metric.href}
            className="group px-4 py-4 transition-colors hover:bg-paper-deep/35 last:col-span-2 sm:last:col-span-1"
          >
            <div className="flex items-baseline justify-between">
              <span className="mono text-[8.5px] uppercase tracking-[0.14em] text-faint">
                {String(index + 1).padStart(2, "0")}
              </span>
              <ArrowUpRight className="size-3 text-faint/0 transition-colors group-hover:text-faint" />
            </div>
            <div className="display mt-3 text-[34px] leading-none text-ink">{metric.value}</div>
            <div className="mt-2 text-[11.5px] font-medium text-graphite">{metric.label}</div>
            <div className="mono mt-0.5 text-[8.5px] uppercase tracking-[0.1em] text-faint">
              {metric.note}
            </div>
          </Link>
        ))}
      </section>

      {overview.contentTypeStats.length === 0 ? (
        <section className="border border-line bg-surface">
          <div className="dot-grid flex flex-col items-start gap-6 px-6 py-12 sm:px-10 sm:py-16">
            <div className="flex size-10 items-center justify-center rounded-[6px] border border-line bg-surface">
              <Sparkles className="size-4 text-accent" />
            </div>
            <div className="max-w-xl">
              <p className="eyebrow text-accent">Start here</p>
              <h2 className="display mt-2 text-[38px] leading-[1.02] text-ink">
                Your WIGOH is empty. <em className="italic">Define the first model.</em>
              </h2>
              <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
                A content type is the shape of your content — a blog post, a product, an author.
                Pick your fields and WIGOH generates the entry forms, validation and API output.
              </p>
            </div>
            <div className="grid w-full gap-px border border-line bg-line sm:grid-cols-3">
              {[
                ["01", "Model", "Add fields like title, slug, rich text and references."],
                ["02", "Write", "Create entries through a form generated from your model."],
                ["03", "Publish", "Snapshot a version and serve it through the delivery API."],
              ].map(([index, title, body]) => (
                <div key={index} className="bg-surface p-4">
                  <span className="mono text-[9px] text-accent">{index}</span>
                  <p className="mt-2 text-[12px] font-medium text-ink">{title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{body}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button asChild size="md">
                <Link href={`${base}/content-types/new`}>
                  <Plus />
                  Create a content type
                </Link>
              </Button>
              <Button asChild variant="ghost" size="md">
                <Link href={`${base}/entries`}>Browse entries</Link>
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="grid items-start gap-6 lg:grid-cols-[1.65fr_1fr]">
            <div className="border border-line bg-surface">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <SectionHeader title="Content models" />
                <Button asChild variant="ghost" size="sm">
                  <Link href={`${base}/content-types`}>
                    View all
                    <ArrowRight />
                  </Link>
                </Button>
              </div>
              <div className="divide-y divide-line/80">
                {overview.contentTypeStats.map(({ contentType, total, published }) => (
                  <div
                    key={contentType.id}
                    className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-paper-deep/30"
                  >
                    <Link href={`${base}/content-types/${contentType.id}`} className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">{contentType.name}</p>
                      <p className="mono text-[9.5px] text-faint">
                        {contentType.apiId} · {pluralize(contentType.fields.length, "field")}
                      </p>
                    </Link>
                    <div className="hidden items-center gap-5 sm:flex">
                      <div className="text-right">
                        <p className="mono text-[11px] text-ink">{total}</p>
                        <p className="mono text-[8px] uppercase tracking-[0.1em] text-faint">entries</p>
                      </div>
                      <div className="text-right">
                        <p className="mono text-[11px] text-moss">{published}</p>
                        <p className="mono text-[8px] uppercase tracking-[0.1em] text-faint">live</p>
                      </div>
                    </div>
                    <ContentTypeQuickActions
                      workspaceSlug={workspaceSlug}
                      contentTypeId={contentType.id}
                      contentTypeApiId={contentType.apiId}
                      contentTypeName={contentType.name}
                      canDelete={total === 0}
                      compact
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-line bg-surface">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <SectionHeader title="Recent activity" />
                <Button asChild variant="ghost" size="sm">
                  <Link href={`${base}/activity`}>Log</Link>
                </Button>
              </div>
              <div className="px-4 py-2">
                {overview.recentActivity.length === 0 ? (
                  <p className="py-8 text-center text-[11.5px] text-muted">No activity yet.</p>
                ) : (
                  overview.recentActivity.slice(0, 6).map((log) => (
                    <div key={log.id} className="flex gap-3 border-b border-line/60 py-3 last:border-0">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent/70" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11.5px] leading-snug text-graphite">
                          <span className="font-medium text-ink">{log.userName}</span>{" "}
                          <span className="text-muted">{auditActionLabel(log.action)}</span>
                        </p>
                        <p className="mono mt-0.5 truncate text-[9px] text-faint">
                          {log.resourceName || log.resourceType} · {relativeTime(log.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          <section className="border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <SectionHeader title="Recently updated" description="The last six entries touched in this environment." />
              <Button asChild variant="ghost" size="sm">
                <Link href={`${base}/entries`}>
                  All entries
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            {overview.recentEntries.length === 0 ? (
              <div className="px-4 py-8">
                <EmptyState
                  compact
                  icon={FileText}
                  title="No entries yet"
                  description="Create a content type, then write your first entry."
                  action={
                    <Button asChild size="sm">
                      <Link href={`${base}/entries`}>
                        <Plus />
                        New entry
                      </Link>
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-line/80">
                {overview.recentEntries.map((entry) => {
                  const type = overview.contentTypeStats.find(
                    (stat) => stat.contentType.id === entry.contentTypeId,
                  )?.contentType;
                  return (
                    <Link
                      key={entry.id}
                      href={`${base}/entries/${entry.contentTypeApiId}/${entry.id}`}
                      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-paper-deep/30"
                    >
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-[4px] border border-line bg-paper-deep/40 text-muted">
                        <FileText className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-ink">
                          {getEntryTitle(entry, type)}
                        </p>
                        <p className="mono mt-0.5 text-[9px] text-faint">
                          {entry.contentTypeApiId} · v{entry.draftVersion} · updated{" "}
                          {relativeTime(entry.updatedAt)}
                        </p>
                      </div>
                      <div className="hidden sm:block">
                        <StatusBadge status={entry.status} />
                      </div>
                      {entry.status === "published" &&
                      entry.publishedVersion !== entry.draftVersion ? (
                        <span className="mono hidden text-[8px] uppercase tracking-[0.1em] text-gold md:inline">
                          Unpublished edits
                        </span>
                      ) : null}
                      <ArrowUpRight className="size-3.5 text-faint/50 transition-colors group-hover:text-ink" />
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: FolderOpen,
            title: "Media library",
            body: "Upload, replace and describe assets in one workspace-scoped library.",
            href: `${base}/assets`,
          },
          {
            icon: Layers,
            title: "Environments",
            body: "Master, development and staging scopes for models, entries and publishing.",
            href: `${base}/environments`,
          },
          {
            icon: Blocks,
            title: "Content model",
            body: "Version fields, keep old values and generate forms dynamically.",
            href: `${base}/content-types`,
          },
        ].map(({ icon: Icon, title, body, href }) => (
          <Link
            key={title}
            href={href}
            className="group border border-line bg-surface p-4 transition-colors hover:border-line-strong"
          >
            <Icon className="size-4 text-muted" />
            <p className="mt-3 text-[12px] font-medium text-ink">{title}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{body}</p>
            <span className="mono mt-3 inline-flex items-center gap-1 text-[8.5px] uppercase tracking-[0.12em] text-accent">
              Open <ArrowUpRight className="size-2.5" />
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
