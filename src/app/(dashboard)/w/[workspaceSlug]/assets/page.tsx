import type { Metadata } from "next";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { MediaLibrary } from "@/components/media-library/media-library";
import { hasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Media library" };

export default async function AssetsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const ctx = await getPageWorkspaceContext(workspaceSlug);

  return (
    <MediaLibrary
      canUpload={hasPermission(ctx.role, "assets.upload")}
      canUpdate={hasPermission(ctx.role, "assets.update")}
      canDelete={hasPermission(ctx.role, "assets.delete")}
    />
  );
}
