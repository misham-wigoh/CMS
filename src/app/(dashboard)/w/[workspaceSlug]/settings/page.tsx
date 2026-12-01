import type { Metadata } from "next";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions";
import { getMembers } from "@/services/workspace.service";
import { getContentTypesForEnvironment } from "@/services/content-type.service";
import { countEntries } from "@/repositories/entry.repository";
import { countContentTypes } from "@/repositories/content-type.repository";
import { listAuditLogs } from "@/repositories/audit.repository";
import { getDataDriver } from "@/lib/firebase/config";
import { WorkspaceSettings } from "@/components/settings/workspace-settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceSlug: string }>;
  searchParams: Promise<{ tab?: string; cursor?: string }>;
}) {
  const [{ workspaceSlug }, query] = await Promise.all([params, searchParams]);
  const ctx = await getPageWorkspaceContext(workspaceSlug);

  const canReadAudit = hasPermission(ctx.role, "audit.read");
  const canReadEnvs = hasPermission(ctx.role, "environments.read");

  const [members, contentTypesByEnvEntries, environmentsWithStats, auditLogsPage] =
    await Promise.all([
      getMembers(ctx.workspace.id),
      Promise.all(
        ctx.environments.map(async (env) => {
          const types = await getContentTypesForEnvironment(ctx.workspace.id, env.id);
          return [
            env.id,
            types
              .filter((ct) => ct.status === "active")
              .map((ct) => ({ apiId: ct.apiId, name: ct.name })),
          ] as const;
        }),
      ),
      canReadEnvs
        ? Promise.all(
            ctx.environments.map(async (env) => {
              const [entries, contentTypes] = await Promise.all([
                countEntries(ctx.workspace.id, env.id),
                countContentTypes(ctx.workspace.id, env.id),
              ]);
              return { environment: env, entries, contentTypes };
            }),
          )
        : Promise.resolve([]),
      canReadAudit
        ? listAuditLogs(ctx.workspace.id, {
            limit: 25,
            cursor: query.cursor ?? null,
          })
        : Promise.resolve({ items: [], nextCursor: null }),
    ]);

  const contentTypesByEnvironment = Object.fromEntries(contentTypesByEnvEntries);

  return (
    <WorkspaceSettings
      workspace={{
        id: ctx.workspace.id,
        name: ctx.workspace.name,
        slug: ctx.workspace.slug,
        ownerId: ctx.workspace.ownerId,
        createdAt: ctx.workspace.createdAt,
      }}
      environments={ctx.environments}
      environmentsWithStats={environmentsWithStats}
      members={members}
      auditLogs={auditLogsPage.items}
      auditNextCursor={auditLogsPage.nextCursor}
      hasAuditCursor={Boolean(query.cursor)}
      initialTab={query.tab}
      contentTypesByEnvironment={contentTypesByEnvironment}
      baseUrl={process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}
      memberCount={members.filter((member) => member.status === "active").length}
      driver={getDataDriver()}
      storage={
        (process.env.CMS_STORAGE_DRIVER as string | undefined) ??
        (getDataDriver() === "firebase" ? "firebase" : "local")
      }
      role={ctx.role}
      actorName={ctx.actor.name}
      actorEmail={ctx.actor.email}
      environment={{ id: ctx.environment.id, name: ctx.environment.name }}
    />
  );
}
