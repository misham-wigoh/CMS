import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Activity } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/feedback";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions";
import { listAuditLogs } from "@/repositories/audit.repository";
import { formatDateTime, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceSlug: string }>;
  searchParams: Promise<{ cursor?: string }>;
}) {
  const [{ workspaceSlug }, query] = await Promise.all([params, searchParams]);
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  if (!hasPermission(ctx.role, "audit.read")) notFound();

  const page = await listAuditLogs(ctx.workspace.id, {
    limit: 25,
    cursor: query.cursor ?? null,
  });
  const base = `/w/${workspaceSlug}/activity`;

  return (
    <div className="enter space-y-6">
      <PageHeader
        eyebrow="Audit trail"
        title="Activity"
        description="An append-only record of workspace operations. Entries include the actor and the affected resource."
        actions={
          query.cursor ? (
            <Button asChild variant="outline" size="md">
              <Link href={base}>
                <ArrowLeft />
                Latest
              </Link>
            </Button>
          ) : null
        }
        meta={
          <>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {page.items.length} events on this page
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              workspace-scoped
            </span>
          </>
        }
      />

      {page.items.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity yet"
          description="Saving content, inviting members and publishing entries will appear here."
        />
      ) : (
        <div className="border border-line bg-surface">
          <Table>
            <THead>
              <tr>
                <TH className="w-[140px]">Time</TH>
                <TH>Actor</TH>
                <TH>Action</TH>
                <TH className="hidden md:table-cell">Resource</TH>
                <TH className="hidden lg:table-cell">Metadata</TH>
              </tr>
            </THead>
            <TBody>
              {page.items.map((log) => (
                <TR key={log.id}>
                  <TD>
                    <span className="mono block text-[9.5px] text-graphite">
                      {relativeTime(log.timestamp)}
                    </span>
                    <span className="mono block text-[8px] text-faint">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </TD>
                  <TD>
                    <span className="text-[11.5px] text-ink">{log.userName}</span>
                  </TD>
                  <TD>
                    <span className="mono rounded-[3px] border border-line bg-paper-deep/30 px-1.5 py-0.5 text-[9px] text-graphite">
                      {log.action}
                    </span>
                  </TD>
                  <TD className="hidden md:table-cell">
                    <span className="block text-[11px] text-graphite">
                      {log.resourceName || log.resourceType}
                    </span>
                    <span className="mono block max-w-[200px] truncate text-[8px] text-faint">
                      {log.resourceType} · {log.resourceId}
                    </span>
                  </TD>
                  <TD className="hidden lg:table-cell">
                    <code className="mono block max-w-[280px] truncate text-[8.5px] text-faint">
                      {JSON.stringify(log.metadata)}
                    </code>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
            <span className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              Newest first · {page.items.length} shown
            </span>
            <Button
              asChild
              variant="outline"
              size="sm"
              disabled={!page.nextCursor}
              className={!page.nextCursor ? "pointer-events-none opacity-40" : ""}
            >
              <Link href={`${base}?cursor=${encodeURIComponent(page.nextCursor ?? "")}`}>
                Older events
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
