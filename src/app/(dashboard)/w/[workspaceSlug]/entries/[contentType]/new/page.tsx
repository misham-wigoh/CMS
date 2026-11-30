import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { findContentTypeByApiId, listContentTypes } from "@/repositories/content-type.repository";
import { EntryEditor } from "@/components/entries/entry-editor";

export const metadata: Metadata = { title: "New entry" };

export default async function NewEntryPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; contentType: string }>;
}) {
  const { workspaceSlug, contentType: contentTypeApiId } = await params;
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  const contentType = await findContentTypeByApiId(
    ctx.workspace.id,
    ctx.environmentId,
    contentTypeApiId,
  );
  if (!contentType || contentType.status !== "active") notFound();

  const allTypes = await listContentTypes(ctx.workspace.id, ctx.environmentId, false);

  return (
    <EntryEditor
      key={`new-${contentType.id}`}
      contentType={contentType}
      contentTypes={allTypes.map((type) => ({
        id: type.id,
        name: type.name,
        apiId: type.apiId,
        fields: type.fields,
      }))}
      entry={null}
      revisions={[]}
    />
  );
}
