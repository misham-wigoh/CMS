import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRoute, assertSameOrigin, parseJson } from "@/lib/errors";
import { requireActor } from "@/lib/auth/guard";
import { updateProfile } from "@/services/auth.service";

const schema = z.object({ name: z.string().trim().min(2).max(80) });

export async function PATCH(request: Request) {
  return apiRoute(async () => {
    assertSameOrigin(request);
    const actor = await requireActor();
    const input = await parseJson(request, schema);
    const user = await updateProfile(actor.id, input);
    return NextResponse.json({ data: user });
  });
}
