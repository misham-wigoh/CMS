import type { Metadata } from "next";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { getMembers } from "@/services/workspace.service";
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
  const members = await getMembers(ctx.workspace.id);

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
