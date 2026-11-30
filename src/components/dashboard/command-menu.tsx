"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, Blocks, FileText, FolderOpen, Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export interface CommandItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
}

const ACTIONS = [
  { id: "new-content-type", label: "New content type", icon: Blocks, group: "Create" },
  { id: "new-entry", label: "New content entry", icon: FileText, group: "Create" },
  { id: "upload", label: "Upload media", icon: FolderOpen, group: "Create" },
];

export function CommandMenu({
  open,
  onOpenChange,
  items,
  onAction,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CommandItem[];
  onAction: (action: string) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const navItems = items
      .filter((item) => !q || item.label.toLowerCase().includes(q))
      .map((item) => ({ type: "nav" as const, ...item }));
    const actionItems = ACTIONS.filter(
      (action) => !q || action.label.toLowerCase().includes(q),
    ).map((action) => ({ type: "action" as const, ...action }));
    return [...navItems, ...actionItems];
  }, [items, query]);

  function reset() {
    setQuery("");
    setActive(0);
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  function run(index: number) {
    const item = results[index];
    if (!item) return;
    handleOpenChange(false);
    if (item.type === "nav") {
      router.push(item.href);
    } else {
      onAction(item.id);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[540px] p-0" hideClose>
        <DialogHeader title="Go anywhere" eyebrow="Command menu" description="">
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
            <Input
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActive((value) => Math.min(value + 1, results.length - 1));
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((value) => Math.max(value - 1, 0));
                }
                if (event.key === "Enter") {
                  event.preventDefault();
                  run(active);
                }
              }}
              placeholder="Search pages and actions…"
              className="pl-8"
            />
          </div>
        </DialogHeader>
        <div className="max-h-[340px] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-[12px] text-muted">No results.</p>
          ) : (
            results.map((item, index) => {
              const Icon = item.icon;
              const showGroup = index === 0 || results[index - 1]?.group !== item.group;
              return (
                <div key={`${item.type}-${item.label}`}>
                  {showGroup ? (
                    <p className="mono px-2 pb-1 pt-3 text-[8.5px] uppercase tracking-[0.14em] text-faint">
                      {item.group}
                    </p>
                  ) : null}
                  <button
                    onMouseEnter={() => setActive(index)}
                    onClick={() => run(index)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left text-[12.5px] transition-colors",
                      active === index ? "bg-paper-deep text-ink" : "text-graphite",
                    )}
                  >
                    <Icon className="size-3.5 text-muted" />
                    <span className="flex-1">{item.label}</span>
                    <ArrowRight className="size-3 text-faint" />
                  </button>
                </div>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-between border-t border-line px-3 py-2">
          <span className="mono text-[8.5px] uppercase tracking-[0.12em] text-faint">
            ↑↓ to move · ⏎ to open
          </span>
          <span className="mono text-[8.5px] uppercase tracking-[0.12em] text-faint">Esc to close</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
