import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRoute, parseJson } from "@/lib/errors";
import { getDataDriver } from "@/lib/firebase/config";
import {
  clearSessionCookie,
  createLocalSessionToken,
  getSessionCookie,
  revokeFirebaseSession,
  SESSION_MAX_AGE,
  setSessionCookie,
} from "@/lib/auth/session";
import { authenticateLocalUser, upsertFirebaseUser } from "@/services/auth.service";
import { getSessionUser } from "@/lib/auth/session";
import { listWorkspacesForUser } from "@/repositories/workspace.repository";

const bodySchema = z.union([
  z.object({ idToken: z.string().min(10) }),
  z.object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1),
  }),
]);

export async function POST(request: Request) {
  return apiRoute(async () => {
    const body = await parseJson(request, bodySchema);
    if ("idToken" in body) {
      if (getDataDriver() !== "firebase") {
        return NextResponse.json(
          { error: { code: "BAD_REQUEST", message: "ID token sign-in requires Firebase mode" } },
          { status: 400 },
        );
      }
      const { getAdminAuth } = await import("@/lib/firebase/admin");
      const decoded = await getAdminAuth().verifyIdToken(body.idToken, true);
      const user = await upsertFirebaseUser({
        uid: decoded.uid,
        email: decoded.email ?? "",
        name: (decoded.name as string | undefined) ?? undefined,
        photoURL: (decoded.picture as string | undefined) ?? null,
      });
      const sessionCookie = await getAdminAuth().createSessionCookie(body.idToken, {
        expiresIn: SESSION_MAX_AGE * 1000,
      });
      await setSessionCookie(sessionCookie);
      return NextResponse.json({ data: { user } });
    }

    const user = await authenticateLocalUser(body.email, body.password);
    await setSessionCookie(createLocalSessionToken(user.id));
    return NextResponse.json({ data: { user } });
  });
}

export async function GET() {
  return apiRoute(async () => {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ data: { user: null, workspaces: [] } });
    const workspaces = await listWorkspacesForUser(user.id);
    return NextResponse.json({ data: { user, workspaces } });
  });
}

export async function DELETE() {
  return apiRoute(async () => {
    const token = await getSessionCookie();
    await revokeFirebaseSession(token);
    await clearSessionCookie();
    return NextResponse.json({ data: { ok: true } });
  });
}
