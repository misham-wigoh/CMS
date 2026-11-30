import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions";
import { listApiKeysForWorkspace, toPublicApiKey } from "@/services/api-key.service";
import { listEnvironments } from "@/repositories/workspace.repository";
import { ApiKeysManager } from "@/components/api-keys/api-keys-manager";

export const metadata: Metadata = { title: "API keys" };

export default async function ApiKeysPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceSlug: string }>;
  searchParams: Promise<{ create?: string }>;
}) {
  const [{ workspaceSlug }, query] = await Promise.all([params, searchParams]);
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  if (!hasPermission(ctx.role, "apiKeys.read")) notFound();

  const [keys, environments] = await Promise.all([
    listApiKeysForWorkspace(ctx.workspace.id),
    listEnvironments(ctx.workspace.id),
  ]);

  return (
    <ApiKeysManager
      keys={keys.map(toPublicApiKey)}
      environments={environments}
      initialOpen={query.create === "1"}
    />
  );
}
