"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/feedback";
import { useApi, useWorkspace } from "@/components/dashboard/workspace-provider";
import { hasPermission } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import type { Environment } from "@/types";

export interface EnvironmentWithStats {
  environment: Environment;
  contentTypes: number;
  entries: number;
}

export function EnvironmentsManager({
  environments,
  embedded = false,
}: {
  environments: EnvironmentWithStats[];
  embedded?: boolean;
}) {
  const router = useRouter();
  const api = useApi();
  const { role, environment: current } = useWorkspace();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [cloneFrom, setCloneFrom] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Environment | null>(null);

  const canCreate = hasPermission(role, "environments.create");
  const canDelete = hasPermission(role, "environments.delete");

  async function create() {
    setCreating(true);
    try {
      await api("/api/v1/environments", {
        method: "POST",
        json: { name, ...(cloneFrom ? { cloneFrom } : {}) },
      });
      toast.success("Environment created");
      setCreateOpen(false);
      setName("");
      setCloneFrom("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create environment");
    } finally {
      setCreating(false);
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    await api(`/api/v1/environments/${deleteTarget.id}`, { method: "DELETE" });
    toast.success("Environment deleted");
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="enter space-y-6">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-surface px-4 py-3">
          <div>
            <p className="eyebrow text-faint">Environments</p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {environments.length} environments · current: {current.name}. Each has isolated content types and entries.
            </p>
          </div>
          {canCreate ? (
            <Button size="md" onClick={() => setCreateOpen(true)}>
              <Plus />
              New environment
            </Button>
          ) : null}
        </div>
      ) : (
        <PageHeader
          eyebrow="Environments"
          title="Environments"
          description="Each environment has its own content types and entries. Master is the default; keys are scoped to exactly one environment."
          actions={
            canCreate ? (
              <Button size="md" onClick={() => setCreateOpen(true)}>
                <Plus />
                New environment
              </Button>
            ) : null
          }
          meta={
            <>
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
                {environments.length} environments
              </span>
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
                current · {current.name}
              </span>
            </>
          }
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {environments.map(({ environment, contentTypes, entries }) => {
          const isCurrent = environment.id === current.id;
          return (
            <div
              key={environment.id}
              className={`border bg-surface p-4 ${
                isCurrent ? "border-ink/30" : "border-line"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-[4px] border border-line bg-paper-deep/40 text-muted">
                    <Layers className="size-4" />
                  </span>
                  <div>
                    <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                      {environment.name}
                      {isCurrent ? <Badge variant="ink">Current</Badge> : null}
                    </p>
                    <p className="mono text-[9px] text-faint">{environment.id}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {environment.isDefault ? <Badge variant="outline">Default</Badge> : null}
                  {canDelete && !environment.isDefault ? (
                    <button
                      onClick={() => setDeleteTarget(environment)}
                      className="flex size-7 items-center justify-center rounded-[3px] text-muted hover:bg-danger/10 hover:text-danger"
                      aria-label={`Delete ${environment.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3">
                <div>
                  <p className="display text-[26px] leading-none text-ink">{entries}</p>
                  <p className="mono mt-1 text-[8px] uppercase tracking-[0.1em] text-faint">entries</p>
                </div>
                <div>
                  <p className="display text-[26px] leading-none text-ink">{contentTypes}</p>
                  <p className="mono mt-1 text-[8px] uppercase tracking-[0.1em] text-faint">
                    content types
                  </p>
                </div>
              </div>
              <p className="mono mt-3 border-t border-line pt-2 text-[8.5px] text-faint">
                created {formatDate(environment.createdAt)}
              </p>
            </div>
          );
        })}
      </div>

      <div className="rounded-[5px] border border-line bg-surface p-4">
        <p className="eyebrow text-faint">How isolation works</p>
        <p className="mt-2 max-w-3xl text-[11.5px] leading-relaxed text-muted">
          Content types, entries, revisions and published snapshots are stored under each
          environment. Creating an environment can clone the content model, but never clones
          entries. Delivery URLs select exactly one environment (`?environment=`), so a staging
          request can never read master content.
        </p>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader
            eyebrow="New environment"
            title="A separate content space."
            description="Starts empty, or clone the content model from an existing environment."
          />
          <DialogBody className="space-y-4">
            <Field
              label="Name"
              htmlFor="env-name"
              required
              description="The slug is derived automatically; it cannot be changed later."
            >
              <Input
                id="env-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Preview"
                autoFocus
              />
              <p className="mono mt-1 text-[9px] text-faint">
                id: {name ? name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : "—"}
              </p>
            </Field>
            <Field label="Clone content model" htmlFor="clone-from" description="Content types only — no entries or assets.">
              <Select
                id="clone-from"
                value={cloneFrom}
                onChange={(event) => setCloneFrom(event.target.value)}
                options={[
                  { value: "", label: "Start empty" },
                  ...environments.map(({ environment }) => ({
                    value: environment.id,
                    label: environment.name,
                  })),
                ]}
              />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void create()} disabled={creating || name.trim().length < 2}>
              {creating ? <Spinner /> : <Plus />}
              Create environment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete “${deleteTarget?.name ?? ""}”?`}
        description="All content types, entries, revisions and published snapshots in this environment are removed. Published content in it stops being served."
        confirmLabel="Delete environment"
        destructive
        requireText={deleteTarget?.id}
        onConfirm={remove}
      />
    </div>
  );
}
