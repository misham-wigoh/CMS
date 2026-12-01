"use client";

import Link from "next/link";
import { Activity, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime, relativeTime } from "@/lib/utils";
import type { AuditLog } from "@/types";

export function ActivityLogView({
  items,
  nextCursor,
  hasCursor,
  workspaceSlug,
}: {
  items: AuditLog[];
  nextCursor: string | null;
  hasCursor: boolean;
  workspaceSlug: string;
}) {
  const base = `/w/${workspaceSlug}/settings?tab=activity`;

  return (
    <div className="enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-surface px-4 py-3">
        <div>
          <p className="eyebrow text-faint">Audit trail</p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            An append-only record of workspace operations ({items.length} events on this page).
          </p>
        </div>
        {hasCursor ? (
          <Button asChild variant="outline" size="md">
            <Link href={base}>
              <ArrowLeft />
              Latest
            </Link>
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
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
              {items.map((log) => (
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
              Newest first · {items.length} shown
            </span>
            <Button
              asChild
              variant="outline"
              size="sm"
              disabled={!nextCursor}
              className={!nextCursor ? "pointer-events-none opacity-40" : ""}
            >
              <Link href={`${base}&cursor=${encodeURIComponent(nextCursor ?? "")}`}>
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
