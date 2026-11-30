import { NextResponse } from "next/server";
import { apiRoute, parseJson } from "@/lib/errors";
import { getDataDriver } from "@/lib/firebase/config";
import { registerSchema } from "@/schemas/workspace.schema";
import { registerLocalUser } from "@/services/auth.service";
import { createLocalSessionToken, setSessionCookie } from "@/lib/auth/session";

export async function POST(request: Request) {
  return apiRoute(async () => {
    if (getDataDriver() !== "local") {
      return NextResponse.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Registration is handled by Firebase Authentication in this environment",
          },
        },
        { status: 400 },
      );
    }
    const input = await parseJson(request, registerSchema);
    const user = await registerLocalUser(input);
    await setSessionCookie(createLocalSessionToken(user.id));
    return NextResponse.json({ data: { user } }, { status: 201 });
  });
}
