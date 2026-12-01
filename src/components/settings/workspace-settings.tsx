"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, CircleUser, Database, HardDrive, Layers, Settings, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/feedback";
import { useApi, useWorkspace } from "@/components/dashboard/workspace-provider";
import { DeliveryApiCard } from "@/components/settings/delivery-api-card";
import { ActivityLogView } from "@/components/settings/activity-log-view";
import { MembersTable } from "@/components/users/members-table";
import { EnvironmentsManager, type EnvironmentWithStats } from "@/components/environments/environments-manager";
import { hasPermission } from "@/lib/permissions";
import { cn, formatDate, getErrorMessage, slugify } from "@/lib/utils";
import type { AuditLog, Environment, Role, WorkspaceMember } from "@/types";

type SettingsTab = "general" | "users" | "environments" | "activity";

export function WorkspaceSettings({
  workspace,
  environments,
  environmentsWithStats,
  members,
  auditLogs,
  auditNextCursor,
  hasAuditCursor,
  initialTab,
  contentTypesByEnvironment,
  baseUrl,
  memberCount,
  driver,
  storage,
  role,
  actorName,
  actorEmail,
  environment,
}: {
  workspace: { id: string; name: string; slug: string; ownerId: string; createdAt: string };
  environments: Environment[];
  environmentsWithStats: EnvironmentWithStats[];
  members: WorkspaceMember[];
  auditLogs: AuditLog[];
  auditNextCursor: string | null;
  hasAuditCursor: boolean;
  initialTab?: string;
  contentTypesByEnvironment: Record<string, { apiId: string; name: string }[]>;
  baseUrl: string;
  memberCount: number;
  driver: "local" | "firebase";
  storage: string;
  role: Role;
  actorName: string;
  actorEmail: string;
  environment: { id: string; name: string };
}) {
  const router = useRouter();
  const api = useApi();
  const { workspace: contextWorkspace } = useWorkspace();

  const canReadMembers = hasPermission(role, "members.read");
  const canReadEnvs = hasPermission(role, "environments.read");
  const canReadAudit = hasPermission(role, "audit.read");

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Settings; visible: boolean }> = [
    { id: "general", label: "General", icon: Settings, visible: true },
    { id: "users", label: "Users & Permissions", icon: CircleUser, visible: canReadMembers },
    { id: "environments", label: "Environments", icon: Layers, visible: canReadEnvs },
    { id: "activity", label: "Activity Logs", icon: Activity, visible: canReadAudit },
  ];
  const visibleTabs = tabs.filter((t) => t.visible);

  const resolvedInitialTab: SettingsTab =
    visibleTabs.some((t) => t.id === initialTab) ? (initialTab as SettingsTab) : "general";

  const [activeTab, setActiveTab] = useState<SettingsTab>(resolvedInitialTab);
  const [name, setName] = useState(workspace.name);
  const [slug, setSlug] = useState(workspace.slug);
  const [profileName, setProfileName] = useState(actorName);
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canUpdate = hasPermission(role, "workspace.update");
  const canDelete = role === "owner";
  const workspaceDirty = name !== workspace.name || slug !== workspace.slug;

  async function saveWorkspace() {
    setSavingWorkspace(true);
    try {
      const response = await api<{ slug: string }>(`/api/v1/workspaces/${workspace.id}`, {
        method: "PATCH",
        json: { name, slug },
      });
      toast.success("Workspace updated");
      if (response.data.slug !== workspace.slug) {
        router.push(`/w/${response.data.slug}/settings`);
      }
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingWorkspace(false);
    }
  }

  async function saveProfile() {
    setSavingProfile(true);
    try {
      await api("/api/v1/profile", { method: "PATCH", json: { name: profileName } });
      toast.success("Profile updated");
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  }

  async function deleteWorkspace(confirmation: string) {
    await api(`/api/v1/workspaces/${workspace.id}`, {
      method: "DELETE",
      json: { confirmation },
    });
    toast.success("Workspace deleted");
    router.push("/onboarding");
    router.refresh();
  }

  return (
    <div className="enter space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Workspace & account"
        description="Identity, team permissions, environments, activity logs and delivery endpoints."
        meta={
          <>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              id · {workspace.id}
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              created {formatDate(workspace.createdAt)}
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
              role · {role}
            </span>
          </>
        }
      />

      <nav
        aria-label="Settings sections"
        className="flex flex-wrap gap-1 border-b border-line pb-3"
      >
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                const target =
                  tab.id === "general"
                    ? `/w/${workspace.slug}/settings`
                    : `/w/${workspace.slug}/settings?tab=${tab.id}`;
                window.history.replaceState(null, "", target);
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-[4px] border px-3 py-1.5 text-[11.5px] font-medium transition-colors",
                active
                  ? "border-ink bg-ink text-paper"
                  : "border-transparent text-muted hover:border-line hover:bg-surface hover:text-ink",
              )}
            >
              <Icon className="size-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === "users" && canReadMembers ? (
        <MembersTable
          members={members}
          environments={environments.map((env) => ({ id: env.id, name: env.name }))}
          embedded
        />
      ) : null}

      {activeTab === "environments" && canReadEnvs ? (
        <EnvironmentsManager environments={environmentsWithStats} embedded />
      ) : null}

      {activeTab === "activity" && canReadAudit ? (
        <ActivityLogView
          items={auditLogs}
          nextCursor={auditNextCursor}
          hasCursor={hasAuditCursor}
          workspaceSlug={workspace.slug}
        />
      ) : null}

      {activeTab === "general" ? (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
        <section className="border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Database className="size-3.5 text-muted" />
              <p className="eyebrow text-faint">Workspace</p>
            </div>
            <Badge variant="outline">{contextWorkspace.slug}</Badge>
          </div>
          <div className="space-y-4 p-4">
            <Field label="Name" htmlFor="ws-name" required>
              <Input
                id="ws-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={!canUpdate}
              />
            </Field>
            <Field
              label="Slug"
              htmlFor="ws-slug"
              required
              description="Changing this changes dashboard URLs. The workspace ID does not change."
            >
              <div className="flex items-center gap-2">
                <span className="mono text-[10px] text-faint">/w/</span>
                <Input
                  id="ws-slug"
                  value={slug}
                  disabled={!canUpdate}
                  onChange={(event) => setSlug(slugify(event.target.value))}
                  className="mono text-[12px]"
                />
              </div>
            </Field>
            {canUpdate ? (
              <Button
                size="md"
                onClick={() => void saveWorkspace()}
                disabled={savingWorkspace || !workspaceDirty}
              >
                {savingWorkspace ? <Spinner /> : null}
                Save workspace
              </Button>
            ) : (
              <p className="text-[10.5px] text-faint">
                Your role can view settings but not change them.
              </p>
            )}
          </div>
        </section>

        <section className="border border-line bg-surface">
          <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
            <UserRound className="size-3.5 text-muted" />
            <p className="eyebrow text-faint">Your profile</p>
          </div>
          <div className="space-y-4 p-4">
            <Field label="Display name" htmlFor="profile-name" required>
              <Input
                id="profile-name"
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
              />
            </Field>
            <Field label="Email" htmlFor="profile-email" description="Authentication email — contact an owner to change it.">
              <Input id="profile-email" value={actorEmail} disabled />
            </Field>
            <Button
              variant="outline"
              size="md"
              onClick={() => void saveProfile()}
              disabled={savingProfile || profileName.trim().length < 2 || profileName === actorName}
            >
              {savingProfile ? <Spinner /> : null}
              Save profile
            </Button>
          </div>
        </section>
      </div>

      <section className="border border-line bg-surface">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <HardDrive className="size-3.5 text-muted" />
          <p className="eyebrow text-faint">Runtime</p>
        </div>
        <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Data driver", driver === "firebase" ? "Firestore" : "Local file store"],
            ["Storage", storage === "firebase" ? "Firebase Storage" : "Local disk"],
            ["Environment", `${environment.name} (${environment.id})`],
            ["Members", `${memberCount} active`],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="mono text-[8px] uppercase tracking-[0.12em] text-faint">{label}</p>
              <p className="mt-1 text-[11.5px] text-ink">{value}</p>
            </div>
          ))}
        </div>
        <div className="border-t border-line bg-paper/50 px-4 py-3">
          <p className="text-[10.5px] leading-relaxed text-muted">
            {driver === "local" ? (
              <>
                This preview runs on the <span className="text-ink">local driver</span>: a real
                file-backed store at <span className="mono text-ink">.data/db.json</span>. Set{" "}
                <span className="mono text-ink">CMS_DATA_DRIVER=firebase</span> and Firebase Admin
                credentials to switch to Firestore, Firebase Auth and Firebase Storage without
                changing application code.
              </>
            ) : (
              <>
                Connected to <span className="text-ink">Firestore</span> with the Admin SDK.
                Client reads are denied by Security Rules; all access is authorized server-side.
              </>
            )}
          </p>
        </div>
      </section>

      <section className="border border-line bg-surface">
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-3.5 text-muted" />
            <p className="eyebrow text-faint">Environments</p>
          </div>
          <span className="mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
            {environments.length} total
          </span>
        </div>
        <div className="divide-y divide-line/70">
          {environments.map((env) => (
            <div key={env.id} className="flex items-center justify-between px-4 py-2.5">
              <div>
                <p className="text-[11.5px] text-ink">{env.name}</p>
                <p className="mono text-[8.5px] text-faint">{env.id}</p>
              </div>
              <div className="flex items-center gap-2">
                {env.isDefault ? <Badge variant="outline">Default</Badge> : null}
                {env.id === environment.id ? <Badge variant="success">Current</Badge> : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      <DeliveryApiCard
        workspaceSlug={workspace.slug}
        environments={environments}
        currentEnvironmentId={environment.id}
        contentTypesByEnvironment={contentTypesByEnvironment}
        baseUrl={baseUrl}
      />

      <section className="border border-danger/25 bg-danger/[0.025]">
        <div className="flex items-center gap-2 border-b border-danger/20 px-4 py-2.5">
          <Trash2 className="size-3.5 text-danger" />
          <p className="eyebrow text-danger">Danger zone</p>
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[12px] font-medium text-ink">Delete this workspace</p>
            <p className="mt-0.5 max-w-xl text-[10.5px] leading-relaxed text-muted">
              Permanently removes content models, entries, revisions, media metadata and audit
              logs for every environment. Stored files are deleted where possible.
            </p>
          </div>
          {canDelete ? (
            <Button variant="danger" size="md" onClick={() => setDeleteOpen(true)}>
              <Trash2 />
              Delete workspace
            </Button>
          ) : (
            <Badge variant="outline">Owner only</Badge>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete “${workspace.name}”?`}
        description="Every environment, entry, revision, key and media record in this workspace will be removed."
        confirmLabel="Delete workspace"
        destructive
        requireText={workspace.slug}
        onConfirm={async () => {
          await deleteWorkspace(workspace.slug);
        }}
      />
        </>
      ) : null}
    </div>
  );
}
