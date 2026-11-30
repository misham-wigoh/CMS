import { apiRoute, assertSameOrigin, jsonResponse, parseJson } from "@/lib/errors";
import { requireActor } from "@/lib/auth/guard";
import { workspaceCreateSchema } from "@/schemas/workspace.schema";
import { createWorkspace } from "@/services/workspace.service";
import { listWorkspacesForUser, getMember } from "@/repositories/workspace.repository";
import { cookies } from "next/headers";
import { ENVIRONMENT_COOKIE, WORKSPACE_COOKIE } from "@/lib/auth/guard";

export async function GET() {
  return apiRoute(async () => {
    const actor = await requireActor();
    const workspaces = await listWorkspacesForUser(actor.id);
    const data = await Promise.all(
      workspaces.map(async (workspace) => {
        const member = await getMember(workspace.id, actor.id);
        return {
          ...workspace,
          role: member?.role ?? null,
          environmentIds: member?.environmentIds ?? [],
        };
      }),
    );
    return jsonResponse(data);
  });
}

export async function POST(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const actor = await requireActor();
    const input = await parseJson(request, workspaceCreateSchema);
    const workspace = await createWorkspace(
      { id: actor.id, name: actor.name, email: actor.email },
      input,
    );

    const cookieStore = await cookies();
    const secure = process.env.NODE_ENV === "production";
    cookieStore.set(WORKSPACE_COOKIE, workspace.id, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    cookieStore.set(ENVIRONMENT_COOKIE, "master", {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return jsonResponse(workspace, { status: 201 });
  });
}

export const dynamic = "force-dynamic";
