import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import {
  findContentTypeByApiId,
  listContentTypes,
} from "@/repositories/content-type.repository";
import { getEntry, listRevisions } from "@/repositories/entry.repository";
import { EntryEditor } from "@/components/entries/entry-editor";

export const metadata: Metadata = { title: "Edit entry" };

export default async function EditEntryPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; contentType: string; entryId: string }>;
}) {
  const { workspaceSlug, contentType: contentTypeApiId, entryId } = await params;
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  const contentType = await findContentTypeByApiId(
    ctx.workspace.id,
    ctx.environmentId,
    contentTypeApiId,
  );
  if (!contentType) notFound();

  const entry = await getEntry(ctx.workspace.id, ctx.environmentId, entryId);
  if (!entry || entry.contentTypeId !== contentType.id) notFound();

  const [allTypes, revisions] = await Promise.all([
    listContentTypes(ctx.workspace.id, ctx.environmentId, false),
    listRevisions(ctx.workspace.id, ctx.environmentId, entryId),
  ]);

  return (
    <EntryEditor
      key={entry.id}
      contentType={contentType}
      contentTypes={allTypes.map((type) => ({
        id: type.id,
        name: type.name,
        apiId: type.apiId,
        fields: type.fields,
      }))}
      entry={entry}
      revisions={revisions}
    />
  );
}
