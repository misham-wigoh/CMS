"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useApi } from "@/components/dashboard/workspace-provider";
import { cn } from "@/lib/utils";

export function ContentTypeQuickActions({
  workspaceSlug,
  contentTypeId,
  contentTypeApiId,
  contentTypeName,
  canDelete,
  compact,
}: {
  workspaceSlug: string;
  contentTypeId: string;
  contentTypeApiId: string;
  contentTypeName: string;
  canDelete: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const api = useApi();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const base = `/w/${workspaceSlug}`;

  async function remove() {
    await api(`/api/v1/content-types/${contentTypeId}`, { method: "DELETE" });
    toast.success(`“${contentTypeName}” deleted`);
    router.refresh();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(
              "flex items-center justify-center rounded-[4px] text-muted transition-colors hover:bg-paper-deep hover:text-ink",
              compact ? "size-7" : "size-8 border border-line bg-surface",
            )}
            aria-label={`Actions for ${contentTypeName}`}
          >
            <MoreHorizontal className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            onSelect={() => router.push(`${base}/content-types/${contentTypeId}`)}
          >
            <Pencil />
            Edit model
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => router.push(`${base}/entries?type=${contentTypeApiId}`)}
          >
            <ExternalLink />
            View entries
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!canDelete}
            onSelect={(event) => {
              if (!canDelete) {
                event.preventDefault();
                return;
              }
              setConfirmOpen(true);
            }}
            className="text-danger data-[highlighted]:bg-danger/8 data-[highlighted]:text-danger"
          >
            <Trash2 />
            {canDelete ? "Delete model" : "Delete (has entries)"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete “${contentTypeName}”?`}
        description="The model and its field definitions will be removed. This is only possible when no entries reference it."
        confirmLabel="Delete content type"
        destructive
        onConfirm={remove}
      />
    </>
  );
}
