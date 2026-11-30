import { NextResponse } from "next/server";
import { apiRoute, assertSameOrigin, parseJson } from "@/lib/errors";
import { z } from "zod";
import { requireActor } from "@/lib/auth/guard";
import { findWorkspace, getMember, getEnvironment } from "@/repositories/workspace.repository";
import { canAccessEnvironment } from "@/lib/permissions";
import { cookies } from "next/headers";
import { ENVIRONMENT_COOKIE, WORKSPACE_COOKIE } from "@/lib/auth/guard";

const schema = z.object({
  workspaceId: z.string().min(1),
  environmentId: z.string().min(1).optional(),
});

export async function POST(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const actor = await requireActor();
    const input = await parseJson(request, schema);
    const workspace = await findWorkspace(input.workspaceId);
    if (!workspace) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Workspace not found" } },
        { status: 404 },
      );
    }
    const member = await getMember(workspace.id, actor.id);
    if (!member || member.status !== "active") {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Workspace not found" } },
        { status: 404 },
      );
    }
    if (input.environmentId) {
      const environment = await getEnvironment(workspace.id, input.environmentId);
      if (!environment || !canAccessEnvironment(member.environmentIds ?? [], environment.id)) {
        return NextResponse.json(
          { error: { code: "FORBIDDEN", message: "No access to that environment" } },
          { status: 403 },
        );
      }
    }

    const cookieStore = await cookies();
    const secure = process.env.NODE_ENV === "production";
    cookieStore.set(WORKSPACE_COOKIE, workspace.id, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    if (input.environmentId) {
      cookieStore.set(ENVIRONMENT_COOKIE, input.environmentId, {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return NextResponse.json({ data: { workspaceSlug: workspace.slug } });
  });
}
