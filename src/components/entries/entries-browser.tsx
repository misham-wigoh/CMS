"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  FilePlus2,
  FileText,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Trash2,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useApi, useWorkspace } from "@/components/dashboard/workspace-provider";
import { hasPermission } from "@/lib/permissions";
import { getEntryTitle } from "@/lib/content/display";
import { formatDate, relativeTime } from "@/lib/utils";
import type { ContentEntry, ContentType } from "@/types";

interface EntriesResponseMeta {
  total?: number;
  nextCursor?: string | null;
}

export function EntriesBrowser({
  contentTypes,
  initialTypeId,
  initialStatus,
}: {
  contentTypes: ContentType[];
  initialTypeId?: string;
  initialStatus?: "draft" | "published" | "archived";
}) {
  const router = useRouter();
  const api = useApi();
  const { workspace, role } = useWorkspace();
  const base = `/w/${workspace.slug}`;

  const [typeId, setTypeId] = useState(initialTypeId ?? "");
  const [status, setStatus] = useState<"all" | "draft" | "published" | "archived">(
    initialStatus ?? "all",
  );
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [sort, setSort] = useState("updatedAt");
  const [cursor, setCursor] = useState<string | null>(null);
  const [stack, setStack] = useState<Array<string | null>>([]);
  const [newOpen, setNewOpen] = useState(contentTypes.length === 1 && !initialTypeId);
  const [deleteTarget, setDeleteTarget] = useState<ContentEntry | null>(null);

  const canCreate = hasPermission(role, "entries.create");
  const canUpdate = hasPermission(role, "entries.update");
  const canDelete = hasPermission(role, "entries.delete");
  const canPublish = hasPermission(role, "entries.publish");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q), 300);
    return () => window.clearTimeout(timer);
  }, [q]);

  const typeMap = useMemo(
    () => new Map(contentTypes.map((type) => [type.id, type])),
    [contentTypes],
  );

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["entries", typeId, status, debouncedQ, sort, cursor],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (typeId) params.set("contentTypeId", typeId);
      if (status !== "all") params.set("status", status);
      if (debouncedQ) params.set("q", debouncedQ);
      params.set("sort", sort === "title" ? "updatedAt" : sort);
      if (cursor) params.set("cursor", cursor);
      params.set("limit", "20");
      const response = await api<ContentEntry[]>(`/api/v1/entries?${params.toString()}`);
      return { entries: response.data, meta: (response.meta ?? {}) as EntriesResponseMeta };
    },
    placeholderData: keepPreviousData,
  });

  function resetPaging() {
    setCursor(null);
    setStack([]);
  }

  async function quickAction(entry: ContentEntry, action: "publish" | "unpublish" | "duplicate" | "delete") {
    try {
      if (action === "duplicate") {
        const response = await api<ContentEntry>(`/api/v1/entries/${entry.id}/duplicate`, {
          method: "POST",
        });
        toast.success("Entry duplicated");
        router.push(`${base}/entries/${entry.contentTypeApiId}/${response.data.id}`);
        return;
      }
      if (action === "delete") {
        setDeleteTarget(entry);
        return;
      }
      await api(`/api/v1/entries/${entry.id}/${action}`, { method: "POST" });
      toast.success(action === "publish" ? "Entry published" : "Entry unpublished");
      await refetch();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    }
  }

  const entries = data?.entries ?? [];
  const total = data?.meta.total ?? 0;
  const nextCursor = data?.meta.nextCursor ?? null;
  const activeType = typeId ? typeMap.get(typeId) : null;
  const hasFilters = Boolean(q || typeId || status !== "all");

  return (
    <div className="enter space-y-6">
      <PageHeader
        eyebrow="Content entries"
        title={activeType ? activeType.name : "Entries"}
        description={
          activeType
            ? `All ${activeType.name.toLowerCase()} entries in this environment. Drafts and live snapshots are kept separately.`
            : "Every entry across the content model, in this environment. Filter by type, status or search."
        }
        actions={
          canCreate ? (
            <Button
              size="md"
              onClick={() => {
                if (contentTypes.length === 1) {
                  router.push(`${base}/entries/${contentTypes[0].apiId}/new`);
                } else {
                  setNewOpen(true);
                }
              }}
            >
              <Plus />
              New entry
            </Button>
          ) : null
        }
        meta={
          <>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {isLoading ? "Loading…" : `${total} entries`}
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {contentTypes.length} content types
            </span>
            {hasFilters ? (
              <button
                onClick={() => {
                  setTypeId("");
                  setStatus("all");
                  setQ("");
                  resetPaging();
                }}
                className="mono text-[9px] uppercase tracking-[0.12em] text-accent hover:underline"
              >
                Clear filters
              </button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {[
              ["all", "All"],
              ["draft", "Drafts"],
              ["published", "Published"],
              ["archived", "Archived"],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => {
                  setStatus(value as typeof status);
                  resetPaging();
                }}
                className={`rounded-[4px] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
                  status === value
                    ? "bg-ink text-cream"
                    : "text-muted hover:bg-paper-deep hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <div className="w-[170px]">
            <Select
              value={typeId}
              onChange={(event) => {
                setTypeId(event.target.value);
                resetPaging();
              }}
              options={[
                { value: "", label: "All content types" },
                ...contentTypes.map((type) => ({ value: type.id, label: type.name })),
              ]}
              className="h-8 text-[11.5px]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-[250px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
            <Input
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                resetPaging();
              }}
              placeholder="Search entries…"
              className="h-8 pl-8 text-[11.5px]"
            />
          </div>
          <Select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              resetPaging();
            }}
            options={[
              { value: "updatedAt", label: "Recently updated" },
              { value: "createdAt", label: "Newest first" },
              { value: "publishedAt", label: "Recently published" },
            ]}
            className="h-8 w-[160px] text-[11.5px]"
          />
        </div>
      </div>

      {contentTypes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Create a content type first"
          description="Entries get their shape from a content model. Define one, then come back here."
          action={
            <Button asChild size="md">
              <Link href={`${base}/content-types/new`}>
                <Plus />
                New content type
              </Link>
            </Button>
          }
        />
      ) : isLoading && !data ? (
        <div className="space-y-2 border border-line bg-surface p-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={hasFilters ? "No entries match" : "No entries yet"}
          description={
            hasFilters
              ? "Try a different search, type or status."
              : "Start writing. Drafts are private until you publish them."
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  setTypeId("");
                  setStatus("all");
                  setQ("");
                  resetPaging();
                }}
              >
                Clear filters
              </Button>
            ) : canCreate ? (
              <Button size="md" onClick={() => setNewOpen(true)}>
                <FilePlus2 />
                Write the first entry
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="border border-line bg-surface">
          <Table>
            <THead>
              <tr>
                <TH>Entry</TH>
                <TH className="hidden md:table-cell">Type</TH>
                <TH>Status</TH>
                <TH className="hidden sm:table-cell">Version</TH>
                <TH className="hidden lg:table-cell">Updated</TH>
                <TH className="w-10" />
              </tr>
            </THead>
            <TBody>
              {entries.map((entry) => {
                const type = typeMap.get(entry.contentTypeId);
                const title = getEntryTitle(entry, type);
                return (
                  <TR key={entry.id}>
                    <TD className="max-w-[320px]">
                      <Link
                        href={`${base}/entries/${entry.contentTypeApiId}/${entry.id}`}
                        className="block min-w-0"
                      >
                        <span className="block truncate text-[12.5px] font-medium text-ink">
                          {title}
                        </span>
                        <span className="mono mt-0.5 block truncate text-[8.5px] text-faint">
                          {entry.slug ?? entry.id} · {entry.id}
                        </span>
                      </Link>
                    </TD>
                    <TD className="hidden md:table-cell">
                      <span className="mono rounded-[3px] border border-line bg-paper-deep/30 px-1.5 py-0.5 text-[9px] text-graphite">
                        {type?.apiId ?? entry.contentTypeApiId}
                      </span>
                    </TD>
                    <TD>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={entry.status} />
                        {entry.status === "published" &&
                        entry.publishedVersion !== entry.draftVersion ? (
                          <span className="mono text-[7.5px] uppercase tracking-[0.08em] text-gold">
                            Draft ahead
                          </span>
                        ) : null}
                      </div>
                    </TD>
                    <TD className="mono hidden text-[10px] sm:table-cell">
                      v{entry.draftVersion}
                      {entry.publishedVersion ? (
                        <span className="text-faint"> / live v{entry.publishedVersion}</span>
                      ) : null}
                    </TD>
                    <TD className="hidden lg:table-cell">
                      <span className="mono text-[9.5px] text-graphite">{relativeTime(entry.updatedAt)}</span>
                      <span className="mono block text-[8px] text-faint">
                        {entry.updatedByName || formatDate(entry.updatedAt)}
                      </span>
                    </TD>
                    <TD className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            className="flex size-7 items-center justify-center rounded-[4px] text-muted hover:bg-paper-deep hover:text-ink"
                            aria-label={`Actions for ${title}`}
                          >
                            <MoreHorizontal className="size-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem
                            onSelect={() =>
                              router.push(`${base}/entries/${entry.contentTypeApiId}/${entry.id}`)
                            }
                          >
                            <PencilIcon />
                            Open editor
                          </DropdownMenuItem>
                          {canPublish ? (
                            entry.status === "published" ? (
                              <DropdownMenuItem onSelect={() => void quickAction(entry, "unpublish")}>
                                <Undo2 />
                                Unpublish
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onSelect={() => void quickAction(entry, "publish")}>
                                <Send />
                                Publish
                              </DropdownMenuItem>
                            )
                          ) : null}
                          {canCreate ? (
                            <DropdownMenuItem onSelect={() => void quickAction(entry, "duplicate")}>
                              <Copy />
                              Duplicate
                            </DropdownMenuItem>
                          ) : null}
                          {canDelete ? (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-danger data-[highlighted]:bg-danger/8 data-[highlighted]:text-danger"
                                onSelect={() => void quickAction(entry, "delete")}
                              >
                                <Trash2 />
                                Delete
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
            <span className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              {total ? `Page ${stack.length + 1}` : "No results"} · {entries.length} shown
              {isFetching ? " · syncing" : ""}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={stack.length === 0}
                onClick={() => {
                  const previous = [...stack];
                  const last = previous.pop() ?? null;
                  setStack(previous);
                  setCursor(last);
                }}
              >
                <ArrowLeft />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!nextCursor}
                onClick={() => {
                  setStack((current) => [...current, cursor]);
                  setCursor(nextCursor);
                }}
              >
                Next
                <ArrowRight />
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader
            eyebrow="New entry"
            title="Choose a content type"
            description="The form is generated from the model's fields."
          />
          <DialogBody className="space-y-1.5">
            {contentTypes.map((type) => (
              <button
                key={type.id}
                onClick={() => {
                  setNewOpen(false);
                  router.push(`${base}/entries/${type.apiId}/new`);
                }}
                className="flex w-full items-center gap-3 rounded-[5px] border border-line bg-paper/40 px-3 py-2.5 text-left transition-colors hover:border-ink/30 hover:bg-paper-deep/40"
              >
                <FileText className="size-4 text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-medium text-ink">{type.name}</span>
                  <span className="mono block text-[9px] text-faint">
                    {type.apiId} · {type.fields.length} fields
                  </span>
                </span>
                <ArrowRight className="size-3.5 text-faint" />
              </button>
            ))}
            {contentTypes.length === 0 ? (
              <p className="py-6 text-center text-[11.5px] text-muted">No content types yet.</p>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this entry?"
        description="The entry, its revisions and published snapshot are permanently removed."
        confirmLabel="Delete entry"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await api(`/api/v1/entries/${deleteTarget.id}`, { method: "DELETE" });
          setDeleteTarget(null);
          toast.success("Entry deleted");
          await refetch();
          router.refresh();
        }}
      />

      <div className="flex items-center justify-between">
        <p className="text-[10.5px] text-faint">
          Drafts are never exposed through the delivery API — only published snapshots are.
        </p>
        {canUpdate && activeType ? (
          <Badge variant="outline">Model v{activeType.version}</Badge>
        ) : null}
      </div>
    </div>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5" aria-hidden>
      <path d="M3 11.5V13h1.5L12 5.5 10.5 4 3 11.5Z" stroke="currentColor" strokeWidth="1.2" />
      <path d="m9.6 5 1.5 1.5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
