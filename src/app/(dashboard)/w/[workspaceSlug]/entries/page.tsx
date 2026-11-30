import type { Metadata } from "next";
import { getPageWorkspaceContext } from "@/lib/auth/guard";
import { getContentTypes } from "@/services/content-type.service";
import { EntriesBrowser } from "@/components/entries/entries-browser";

export const metadata: Metadata = { title: "Entries" };

export default async function EntriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceSlug: string }>;
  searchParams: Promise<{ type?: string; status?: string }>;
}) {
  const [{ workspaceSlug }, query] = await Promise.all([params, searchParams]);
  const ctx = await getPageWorkspaceContext(workspaceSlug);
  const allTypes = await getContentTypes(ctx);
  const contentTypes = allTypes.filter((type) => type.status === "active");
  const typeId = query.type
    ? contentTypes.find((type) => type.apiId === query.type)?.id
    : undefined;
  const status =
    query.status === "draft" || query.status === "published" || query.status === "archived"
      ? query.status
      : undefined;

  return (
    <EntriesBrowser
      contentTypes={contentTypes}
      initialTypeId={typeId}
      initialStatus={status}
    />
  );
}
