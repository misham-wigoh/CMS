import { redirect } from "next/navigation";
import { getPageWorkspaceContext } from "@/lib/auth/guard";

export default async function EntriesByTypePage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; contentType: string }>;
}) {
  const { workspaceSlug, contentType } = await params;
  await getPageWorkspaceContext(workspaceSlug);
  redirect(`/w/${workspaceSlug}/entries?type=${encodeURIComponent(contentType)}`);
}
