import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { getSessionUser } from "@/lib/auth/session";
import { listWorkspacesForUser } from "@/repositories/workspace.repository";
import { getMember } from "@/repositories/workspace.repository";
import { CreateWorkspaceForm } from "@/components/onboarding/create-workspace-form";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Create a workspace" };

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/onboarding");

  const workspaces = await listWorkspacesForUser(user.id);
  const withRoles = await Promise.all(
    workspaces.map(async (workspace) => ({
      workspace,
      member: await getMember(workspace.id, user.id),
    })),
  );

  return (
    <div className="min-h-screen bg-paper">
      <div className="border-b border-line">
        <div className="mx-auto flex h-[64px] max-w-[1080px] items-center justify-between px-5 sm:px-8">
          <Wordmark />
          <div className="flex items-center gap-4">
            <span className="mono hidden text-[9px] uppercase tracking-[0.12em] text-faint sm:inline">
              {user.email}
            </span>
            <Link
              href="/dashboard"
              className="text-[12px] text-muted transition-colors hover:text-ink"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </div>

      <main className="mx-auto grid max-w-[1080px] gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:py-20">
        <div>
          <p className="eyebrow text-accent">Workspace setup</p>
          <h1 className="display mt-4 text-[46px] leading-[1.0] text-ink sm:text-[56px]">
            A clean slate,
            <br />
            <em className="italic">yours to structure.</em>
          </h1>
          <p className="mt-5 max-w-[380px] text-[13.5px] leading-relaxed text-muted">
            A workspace is an isolated home for one brand, client or product. It gets its own
            content models, entries, media, members, API keys and audit trail.
          </p>
          <div className="mt-8 space-y-3 border-t border-line pt-6">
            {[
              ["Environments", "Master, development and staging are created automatically."],
              ["Roles", "Invite admins, editors and viewers after setup."],
              ["Delivery", "Issue workspace-scoped API keys for published content."],
            ].map(([title, body], index) => (
              <div key={title} className="flex gap-4">
                <span className="mono pt-0.5 text-[9px] text-accent">0{index + 1}</span>
                <div>
                  <p className="text-[12.5px] font-medium text-ink">{title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{body}</p>
                </div>
              </div>
            ))}
          </div>

          {withRoles.length ? (
            <div className="mt-9">
              <p className="eyebrow mb-3 text-faint">Your workspaces</p>
              <div className="divide-y divide-line border border-line bg-surface">
                {withRoles.map(({ workspace, member }) => (
                  <Link
                    key={workspace.id}
                    href={`/w/${workspace.slug}/overview`}
                    className="flex items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-paper-deep/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-ink">{workspace.name}</p>
                      <p className="mono text-[9.5px] text-faint">/w/{workspace.slug}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {member ? <Badge variant="outline">{member.role}</Badge> : null}
                      <ArrowUpRight className="size-3.5 text-faint" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="lg:pt-3">
          <div className="border border-line bg-surface p-6 sm:p-8">
            <CreateWorkspaceForm />
          </div>
          <p className="mt-3 text-center mono text-[9px] uppercase tracking-[0.12em] text-faint">
            Workspace data is isolated at the document path level
          </p>
        </div>
      </main>
    </div>
  );
}
