import type { Metadata } from "next";
import Link from "next/link";
import { Blocks, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { getContentTypes } from "@/services/content-type.service";
import { countEntries } from "@/repositories/entry.repository";
import { formatDate, pluralize } from "@/lib/utils";
import { ContentTypeQuickActions } from "@/components/content-builder/content-type-quick-actions";

export const metadata: Metadata = { title: "Content types" };

export default async function ContentTypesPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceSlug: string }>;
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const [{ workspaceSlug }, query] = await Promise.all([params, searchParams]);
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  const allTypes = await getContentTypes(ctx);
  const base = `/w/${workspaceSlug}`;

  const status = query.status === "archived" || query.status === "active" ? query.status : "all";
  const q = query.q?.trim().toLowerCase() ?? "";
  const types = allTypes.filter((type) => {
    if (status !== "all" && type.status !== status) return false;
    if (q && !type.name.toLowerCase().includes(q) && !type.apiId.includes(q)) return false;
    return true;
  });

  const counts = await Promise.all(
    types.map(async (type) => {
      const [total, published] = await Promise.all([
        countEntries(ctx.workspace.id, ctx.environmentId, [
          { field: "contentTypeId", op: "==", value: type.id },
        ]),
        countEntries(ctx.workspace.id, ctx.environmentId, [
          { field: "contentTypeId", op: "==", value: type.id },
          { field: "status", op: "==", value: "published" },
        ]),
      ]);
      return { id: type.id, total, published };
    }),
  );
  const countById = new Map(counts.map((item) => [item.id, item]));

  return (
    <div className="enter space-y-7">
      <PageHeader
        eyebrow={`Content model · ${ctx.environment.name}`}
        title="Content types"
        description="The shapes your content can take. Every field here drives forms, validation, API output and model versions."
        actions={
          <Button asChild size="md">
            <Link href={`${base}/content-types/new`}>
              <Plus />
              New content type
            </Link>
          </Button>
        }
        meta={
          <>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {pluralize(allTypes.length, "model")}
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {allTypes.filter((type) => type.status === "archived").length} archived
            </span>
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1">
          {[
            ["all", "All"],
            ["active", "Active"],
            ["archived", "Archived"],
          ].map(([value, label]) => (
            <Link
              key={value}
              href={`${base}/content-types${value === "all" ? "" : `?status=${value}`}${q ? `${value === "all" ? "?" : "&"}q=${encodeURIComponent(q)}` : ""}`}
              className={`rounded-[4px] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
                status === value
                  ? "bg-ink text-cream"
                  : "text-muted hover:bg-paper-deep hover:text-ink"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        <form action={`${base}/content-types`} className="relative w-full sm:w-[260px]">
          {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search models…"
            className="h-8 w-full rounded-[5px] border border-line-strong bg-surface pl-8 pr-3 text-[12px] text-ink placeholder:text-faint focus:border-ink/40 focus:outline-none focus:ring-2 focus:ring-accent/15"
          />
        </form>
      </div>

      {types.length === 0 ? (
        <EmptyState
          icon={Blocks}
          title={allTypes.length === 0 ? "No content models yet" : "Nothing matches"}
          description={
            allTypes.length === 0
              ? "Start with a blog post, product, author or anything else. WIGOH generates the rest."
              : "Try a different filter or search term."
          }
          action={
            allTypes.length === 0 ? (
              <Button asChild size="md">
                <Link href={`${base}/content-types/new`}>
                  <Plus />
                  Create a content type
                </Link>
              </Button>
            ) : (
              <Button asChild variant="outline" size="md">
                <Link href={`${base}/content-types`}>Clear filters</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="border border-line bg-surface">
          <Table>
            <THead>
              <tr>
                <TH>Model</TH>
                <TH className="hidden md:table-cell">API ID</TH>
                <TH className="hidden sm:table-cell">Fields</TH>
                <TH>Entries</TH>
                <TH className="hidden lg:table-cell">Version</TH>
                <TH className="hidden lg:table-cell">Updated</TH>
                <TH className="w-10" />
              </tr>
            </THead>
            <TBody>
              {types.map((type) => {
                const count = countById.get(type.id);
                return (
                  <TR key={type.id}>
                    <TD className="max-w-[260px]">
                      <Link href={`${base}/content-types/${type.id}`} className="block min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[12.5px] font-medium text-ink">
                            {type.name}
                          </span>
                          {type.status === "archived" ? <Badge variant="outline">Archived</Badge> : null}
                        </span>
                        {type.description ? (
                          <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                            {type.description}
                          </span>
                        ) : null}
                      </Link>
                    </TD>
                    <TD className="hidden md:table-cell">
                      <span className="mono rounded-[3px] border border-line bg-paper-deep/40 px-1.5 py-0.5 text-[9.5px] text-graphite">
                        {type.apiId}
                      </span>
                    </TD>
                    <TD className="mono hidden text-[10.5px] sm:table-cell">
                      {type.fields.length}
                      {type.deprecatedFields?.length ? (
                        <span className="ml-1 text-faint">+{type.deprecatedFields.length}</span>
                      ) : null}
                    </TD>
                    <TD>
                      <span className="mono text-[10.5px] text-ink">{count?.total ?? 0}</span>
                      <span className="mono ml-1 text-[8.5px] text-faint">
                        / {count?.published ?? 0} live
                      </span>
                    </TD>
                    <TD className="mono hidden text-[10.5px] lg:table-cell">v{type.version}</TD>
                    <TD className="mono hidden text-[9.5px] text-faint lg:table-cell">
                      {formatDate(type.updatedAt)}
                    </TD>
                    <TD className="text-right">
                      <ContentTypeQuickActions
                        workspaceSlug={workspaceSlug}
                        contentTypeId={type.id}
                        contentTypeApiId={type.apiId}
                        contentTypeName={type.name}
                        canDelete={(count?.total ?? 0) === 0}
                      />
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}

      <p className="text-[10.5px] leading-relaxed text-faint">
        Removing a field archives its definition instead of deleting stored values. Existing entries
        keep their data when a model changes.
      </p>
    </div>
  );
}
