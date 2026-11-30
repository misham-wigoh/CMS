"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Link2, Plus, Search, X } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/feedback";
import { useApi } from "@/components/dashboard/workspace-provider";
import { getEntryTitle } from "@/lib/content/display";
import { cn, truncate } from "@/lib/utils";
import type { ContentEntry, ContentType } from "@/types";

export function ReferencePicker({
  open,
  onOpenChange,
  value,
  multiple,
  contentTypeIds,
  contentTypes,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string | string[];
  multiple: boolean;
  contentTypeIds: string[];
  contentTypes: Array<Pick<ContentType, "id" | "name" | "apiId" | "fields">>;
  onSelect: (value: string | string[]) => void;
}) {
  const api = useApi();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>(contentTypeIds[0] ?? "");

  const selected = useMemo(() => {
    if (Array.isArray(value)) return value;
    return value ? [value] : [];
  }, [value]);

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ["reference-picker", contentTypeIds.join(","), typeFilter],
    enabled: open && Boolean(typeFilter),
    queryFn: async () => {
      const response = await api<ContentEntry[]>(
        `/api/v1/entries?contentTypeId=${encodeURIComponent(typeFilter)}&limit=100`,
      );
      return response.data;
    },
  });

  const typeMap = new Map(contentTypes.map((type) => [type.id, type]));
  const filtered = entries.filter((entry) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const type = typeMap.get(entry.contentTypeId);
    return (
      getEntryTitle(entry, type).toLowerCase().includes(q) ||
      (entry.slug ?? "").toLowerCase().includes(q)
    );
  });

  function choose(entryId: string) {
    if (!multiple) {
      onSelect(entryId);
      onOpenChange(false);
      return;
    }
    const next = selected.includes(entryId)
      ? selected.filter((id) => id !== entryId)
      : [...selected, entryId];
    onSelect(next);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[640px]">
        <DialogHeader
          eyebrow="Reference"
          title={multiple ? "Choose entries" : "Choose an entry"}
          description="Only entries in this environment are listed. Drafts are allowed here; publishing resolves live snapshots."
        />
        <DialogBody className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              options={contentTypeIds.map((id) => ({
                value: id,
                label: typeMap.get(id)?.name ?? id,
              }))}
            />
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search entries…"
                className="pl-8"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-11" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="dot-grid border border-dashed border-line-strong px-6 py-12 text-center">
              <Link2 className="mx-auto size-4 text-faint" />
              <p className="display mt-2 text-[20px] text-ink">No entries yet</p>
              <p className="mt-1 text-[11px] text-muted">
                Create an entry of this type first, then reference it here.
              </p>
            </div>
          ) : (
            <div className="max-h-[350px] space-y-1 overflow-y-auto pr-1">
              {filtered.map((entry) => {
                const type = typeMap.get(entry.contentTypeId);
                const isSelected = selected.includes(entry.id);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => choose(entry.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[4px] border px-2.5 py-2 text-left transition-colors",
                      isSelected
                        ? "border-accent/40 bg-accent/[0.04]"
                        : "border-transparent hover:border-line hover:bg-paper-deep/40",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded-[3px] border",
                        isSelected ? "border-ink bg-ink text-cream" : "border-line-strong",
                      )}
                    >
                      {isSelected ? <Check className="size-2.5" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-medium text-ink">
                        {getEntryTitle(entry, type)}
                      </span>
                      <span className="mono block truncate text-[8.5px] text-faint">
                        {type?.apiId ?? entry.contentTypeApiId} · v{entry.draftVersion} · {entry.status}
                      </span>
                    </span>
                    <span className="mono max-w-[70px] truncate text-[8px] text-faint">{entry.id}</span>
                  </button>
                );
              })}
            </div>
          )}

          {multiple && selected.length ? (
            <div className="flex flex-wrap gap-1.5 border-t border-line pt-3">
              {selected.map((id) => (
                <span
                  key={id}
                  className="mono inline-flex items-center gap-1 rounded-[3px] border border-line bg-paper-deep/40 px-1.5 py-1 text-[9px] text-graphite"
                >
                  {truncate(id, 18)}
                  <button
                    type="button"
                    onClick={() => onSelect(selected.filter((item) => item !== id))}
                    aria-label="Remove"
                  >
                    <X className="size-2.5" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {multiple ? "Done" : "Cancel"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function useReferencedEntries(ids: string[]) {
  const api = useApi();
  return useQuery({
    queryKey: ["referenced-entries", ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async () => {
      const results = await Promise.all(
        ids.map(async (id) => {
          try {
            const response = await api<{ entry: ContentEntry; contentType: ContentType }>(
              `/api/v1/entries/${id}`,
            );
            return response.data.entry;
          } catch {
            return null;
          }
        }),
      );
      return results.filter((entry): entry is ContentEntry => Boolean(entry));
    },
  });
}

export function ReferenceFieldValue({
  ids,
  contentTypes,
  onBrowse,
  onRemove,
}: {
  ids: string[];
  contentTypes: Array<Pick<ContentType, "id" | "name" | "apiId" | "fields">>;
  onBrowse: () => void;
  onRemove: (id: string) => void;
}) {
  const { data: entries = [] } = useReferencedEntries(ids);
  const entryMap = new Map(entries.map((entry) => [entry.id, entry]));

  if (!ids.length) {
    return (
      <button
        type="button"
        onClick={onBrowse}
        className="flex w-full items-center gap-2 rounded-[5px] border border-dashed border-line-strong bg-paper/40 px-3 py-2.5 text-left transition-colors hover:border-ink/30"
      >
        <Plus className="size-3.5 text-muted" />
        <span className="text-[11.5px] text-muted">Add a reference…</span>
      </button>
    );
  }
  return (
    <div className="space-y-1.5">
      {ids.map((id) => {
        const entry = entryMap.get(id);
        const type = entry
          ? contentTypes.find((candidate) => candidate.id === entry.contentTypeId)
          : undefined;
        return (
          <div
            key={id}
            className="flex items-center gap-2 rounded-[4px] border border-line bg-paper/40 px-2.5 py-1.5"
          >
            <Link2 className="size-3 text-muted" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] text-ink">
                {entry ? getEntryTitle(entry, type) : id}
              </span>
              <span className="mono block truncate text-[8px] text-faint">
                {type?.apiId ?? entry?.contentTypeApiId ?? "entry"} · {id}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onRemove(id)}
              className="text-muted hover:text-danger"
              aria-label="Remove reference"
            >
              <X className="size-3" />
            </button>
          </div>
        );
      })}
      <Button type="button" variant="ghost" size="sm" onClick={onBrowse}>
        <Plus />
        Add another
      </Button>
    </div>
  );
}
