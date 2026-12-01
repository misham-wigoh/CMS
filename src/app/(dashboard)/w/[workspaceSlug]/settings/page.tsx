import type { Metadata } from "next";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { getMembers } from "@/services/workspace.service";
import { getContentTypesForEnvironment } from "@/services/content-type.service";
import { getDataDriver } from "@/lib/firebase/config";
import { WorkspaceSettings } from "@/components/settings/workspace-settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  const [members, contentTypesByEnvEntries] = await Promise.all([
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
