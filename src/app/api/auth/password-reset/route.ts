import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRoute, parseJson } from "@/lib/errors";
import { getDataDriver } from "@/lib/firebase/config";
import { findUserByEmail } from "@/repositories/user.repository";

const schema = z.object({ email: z.string().trim().toLowerCase().email() });

/**
 * Always returns a generic response to avoid account enumeration. In local mode
 * no email provider is configured; a production deployment pairs Firebase Auth
 * with its built-in reset flow (see docs/ARCHITECTURE.md §7).
 */
export async function POST(request: Request) {
  return apiRoute(async () => {
    const { email } = await parseJson(request, schema);
    if (getDataDriver() === "local") {
      const user = await findUserByEmail(email);
      if (user) console.info(`[ledger] password reset requested for ${email} (local mode)`);
    }
    return NextResponse.json({
      data: { ok: true, message: "If an account exists, a reset link has been sent." },
    });
  });
}
