import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { getContentTypes } from "@/services/content-type.service";
import { getContentType } from "@/repositories/content-type.repository";
import { ContentTypeBuilder } from "@/components/content-builder/content-type-builder";

export const metadata: Metadata = { title: "Edit content type" };

export default async function EditContentTypePage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; id: string }>;
}) {
  const { workspaceSlug, id } = await params;
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  if (ctx.role === "viewer" || ctx.role === "editor") notFound();
  const contentType = await getContentType(ctx.workspace.id, ctx.environmentId, id);
  if (!contentType) notFound();
  const contentTypes = await getContentTypes(ctx);

  return (
    <ContentTypeBuilder
      workspaceSlug={workspaceSlug}
      mode="edit"
      contentType={contentType}
      contentTypes={contentTypes.map((type) => ({
        id: type.id,
        name: type.name,
        apiId: type.apiId,
      }))}
    />
  );
}
