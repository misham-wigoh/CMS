import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getActiveWorkspaceForUser } from "@/lib/auth/guard";

export default async function DashboardIndexPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard");
  const active = await getActiveWorkspaceForUser(user.id);
  if (!active) redirect("/onboarding");
  redirect(`/w/${active.workspace.slug}/overview`);
}
