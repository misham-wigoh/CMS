"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Plus, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/form";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { Spinner } from "@/components/ui/feedback";
import { useApi, useWorkspace } from "@/components/dashboard/workspace-provider";
import { hasPermission } from "@/lib/permissions";
import { formatDate, relativeTime } from "@/lib/utils";
import type { ApiKey, Environment } from "@/types";

export function ApiKeysManager({
  keys,
  environments,
  initialOpen,
}: {
  keys: Array<Omit<ApiKey, "keyHash">>;
  environments: Environment[];
  initialOpen: boolean;
}) {
  const router = useRouter();
  const api = useApi();
  const { role, workspace } = useWorkspace();
  const [createOpen, setCreateOpen] = useState(initialOpen);
  const [name, setName] = useState("");
  const [environmentId, setEnvironmentId] = useState(
    environments.find((environment) => environment.isDefault)?.id ?? environments[0]?.id ?? "master",
  );
  const [creating, setCreating] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<Omit<ApiKey, "keyHash"> | null>(null);

  const canCreate = hasPermission(role, "apiKeys.create");
  const canRevoke = hasPermission(role, "apiKeys.revoke");

  async function create() {
    setCreating(true);
    try {
      const response = await api<{ apiKey: Omit<ApiKey, "keyHash">; secret: string }>(
        "/api/v1/api-keys",
        {
          method: "POST",
          json: { name, environmentId, permissions: ["delivery.read"] },
        },
      );
      setSecret(response.data.secret);
      setCreateOpen(false);
      setName("");
      toast.success("API key created — copy it now");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create key");
    } finally {
      setCreating(false);
    }
  }

  async function revoke() {
    if (!revokeTarget) return;
    await api(`/api/v1/api-keys/${revokeTarget.id}`, { method: "DELETE" });
    toast.success("API key revoked");
    setRevokeTarget(null);
    router.refresh();
  }

  const active = keys.filter((key) => !key.revokedAt);

  return (
    <div className="enter space-y-6">
      <PageHeader
        eyebrow="Content delivery"
        title="API keys"
        description="Read-only keys scoped to a workspace and environment. Keys are hashed at rest and shown only once."
        actions={
          canCreate ? (
            <Button size="md" onClick={() => setCreateOpen(true)}>
              <Plus />
              Create API key
            </Button>
          ) : null
        }
        meta={
          <>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              {active.length} active
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              published content only
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              rate limited
            </span>
          </>
        }
      />

      {keys.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="No delivery keys yet"
          description="Create a key to let an external site read published entries. Drafts are never exposed."
          action={
            canCreate ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus />
                Create the first key
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="border border-line bg-surface">
          <Table>
            <THead>
              <tr>
                <TH>Key</TH>
                <TH>Environment</TH>
                <TH className="hidden sm:table-cell">Created</TH>
                <TH className="hidden md:table-cell">Last used</TH>
                <TH>Status</TH>
                <TH className="w-24" />
              </tr>
            </THead>
            <TBody>
              {keys.map((key) => (
                <TR key={key.id}>
                  <TD>
                    <p className="text-[12px] font-medium text-ink">{key.name}</p>
                    <p className="mono mt-0.5 text-[9px] text-faint">{key.keyPrefix}……</p>
                  </TD>
                  <TD>
                    <Badge variant="outline">{key.environmentId}</Badge>
                  </TD>
                  <TD className="mono hidden text-[9.5px] text-faint sm:table-cell">
                    {formatDate(key.createdAt)}
                  </TD>
                  <TD className="mono hidden text-[9.5px] text-faint md:table-cell">
                    {key.lastUsedAt ? relativeTime(key.lastUsedAt) : "Never"}
                  </TD>
                  <TD>
                    {key.revokedAt ? (
                      <Badge variant="danger">Revoked</Badge>
                    ) : (
                      <Badge variant="success">Active</Badge>
                    )}
                  </TD>
                  <TD className="text-right">
                    {canRevoke && !key.revokedAt ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-danger hover:bg-danger/8"
                        onClick={() => setRevokeTarget(key)}
                      >
                        Revoke
                      </Button>
                    ) : (
                      <span className="mono text-[8px] text-faint">
                        {key.revokedAt ? "revoked" : ""}
                      </span>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="border border-line bg-surface p-4">
          <p className="eyebrow text-faint">Request</p>
          <pre className="mt-3 overflow-x-auto rounded-[4px] border border-line bg-paper p-3 font-mono text-[9.5px] leading-relaxed text-graphite">
{`curl "https://your-app.com/api/v1/delivery/blog-post?limit=10&include=1" \\
  -H "Authorization: Bearer lgr_${workspace.id.slice(0, 8)}.••••••••"

# Filter + sort
?filter[slug]=quiet-interfaces
?order=-publishedAt
?q=performance`}
          </pre>
        </div>
        <div className="border border-line bg-surface p-4">
          <p className="eyebrow text-faint">Guarantees</p>
          <ul className="mt-3 space-y-2">
            {[
              "Only the published environment snapshot is readable",
              "Keys are SHA-256 hashed with a server pepper",
              "Revocation takes effect immediately",
              "Responses are cacheable and ETagged",
              "Rate limit: 120 requests / minute / key",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-[10.5px] leading-relaxed text-muted">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader
            eyebrow="New API key"
            title="Read-only delivery credentials."
            description="The full key is shown once. Store it in your external site's environment variables."
          />
          <DialogBody className="space-y-4">
            <Field label="Key name" htmlFor="key-name" required>
              <Input
                id="key-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Marketing site"
                autoFocus
              />
            </Field>
            <Field label="Environment" htmlFor="key-environment" required>
              <Select
                id="key-environment"
                value={environmentId}
                onChange={(event) => setEnvironmentId(event.target.value)}
                options={environments.map((environment) => ({
                  value: environment.id,
                  label: `${environment.name}${environment.isDefault ? " (default)" : ""}`,
                }))}
              />
            </Field>
            <div className="rounded-[4px] border border-line bg-paper/60 px-2.5 py-2">
              <p className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">Permissions</p>
              <p className="mono mt-1 text-[10px] text-graphite">delivery.read</p>
              <p className="mt-1 text-[10px] text-muted">
                Delivery keys cannot write, read drafts or access other workspaces.
              </p>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void create()} disabled={creating || !name}>
              {creating ? <Spinner /> : <KeyRound />}
              Create key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(secret)} onOpenChange={(open) => !open && setSecret(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader
            eyebrow="Copy now"
            title="Your new API key"
            description="This is the only time the full key will be displayed. It cannot be recovered."
          />
          <DialogBody className="space-y-3">
            <div className="rounded-[5px] border border-accent/25 bg-accent-soft/30 p-3">
              <code className="mono block break-all text-[11px] leading-relaxed text-ink">{secret}</code>
            </div>
            <div className="flex items-center gap-2">
              <CopyButton value={secret ?? ""} label="Copy key" variant="outline" size="md" />
              <span className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
                Store in an environment variable
              </span>
            </div>
            <p className="text-[10.5px] leading-relaxed text-muted">
              The key is scoped to environment{" "}
              <span className="mono text-ink">{environmentId}</span>. Revoke it here at any time.
            </p>
          </DialogBody>
          <DialogFooter>
            <Button onClick={() => setSecret(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        title={`Revoke “${revokeTarget?.name ?? ""}”?`}
        description="Any external site using this key will immediately receive 401 responses."
        confirmLabel="Revoke key"
        destructive
        onConfirm={revoke}
      />

      <div className="flex items-start gap-2 rounded-[5px] border border-line bg-surface px-3.5 py-3">
        <ShieldOff className="mt-0.5 size-3.5 shrink-0 text-faint" />
        <p className="text-[10.5px] leading-relaxed text-faint">
          Create separate keys per environment and per consumer. Never use a delivery key in a
          browser where it can be copied — proxy requests server-side instead.
        </p>
      </div>
    </div>
  );
}
