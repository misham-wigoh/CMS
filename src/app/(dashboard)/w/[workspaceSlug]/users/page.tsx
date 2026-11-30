import type { Metadata } from "next";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { getMembers } from "@/services/workspace.service";
import { MembersTable } from "@/components/users/members-table";

export const metadata: Metadata = { title: "Members" };

export default async function MembersPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  const members = await getMembers(ctx.workspace.id);

  return (
    <MembersTable
      members={members}
      environments={ctx.environments.map((environment) => ({
        id: environment.id,
        name: environment.name,
      }))}
    />
  );
}
