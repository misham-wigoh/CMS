import type { Metadata } from "next";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { listEnvironments } from "@/repositories/workspace.repository";
import { countEntries } from "@/repositories/entry.repository";
import { countContentTypes } from "@/repositories/content-type.repository";
import { EnvironmentsManager } from "@/components/environments/environments-manager";

export const metadata: Metadata = { title: "Environments" };

export default async function EnvironmentsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  const environments = await listEnvironments(ctx.workspace.id);

  const withStats = await Promise.all(
    environments.map(async (environment) => {
      const [entries, contentTypes] = await Promise.all([
        countEntries(ctx.workspace.id, environment.id),
        countContentTypes(ctx.workspace.id, environment.id),
      ]);
      return { environment, entries, contentTypes };
    }),
  );

  return <EnvironmentsManager environments={withStats} />;
}
