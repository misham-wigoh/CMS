import { notFound } from "next/navigation";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { WorkspaceProvider } from "@/components/dashboard/workspace-provider";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const context = await getPageWorkspaceContext(workspaceSlug);
  if (!context) notFound();

  return (
    <WorkspaceProvider
      value={{
        workspace: {
          id: context.workspace.id,
          name: context.workspace.name,
          slug: context.workspace.slug,
        },
        environment: {
          id: context.environment.id,
          name: context.environment.name,
        },
        environments: context.environments.map((environment) => ({
          id: environment.id,
          name: environment.name,
          isDefault: environment.isDefault,
        })),
        workspaces: context.workspaces.map((workspace) => ({
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
        })),
        actor: {
          id: context.actor.id,
          name: context.actor.name,
          email: context.actor.email,
          photoURL: context.actor.photoURL,
        },
        role: context.role,
      }}
    >
      <DashboardShell>{children}</DashboardShell>
    </WorkspaceProvider>
  );
}
