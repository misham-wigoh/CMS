import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { getDataDriver } from "@/lib/firebase/config";
import { getDatabase, paths, type UserRecord } from "@/lib/db";
import type { User } from "@/types";

export const SESSION_COOKIE = "ledger_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 5; // 5 days

function sessionSecret(): string {
  const secret = process.env.CMS_SESSION_SECRET;
  if (!secret || secret.length < 24) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("CMS_SESSION_SECRET must be set to at least 24 characters in production");
    }
    return "ledger-local-development-session-secret";
  }
  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createLocalSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + SESSION_MAX_AGE * 1000 }),
    "utf8",
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyLocalSessionToken(token: string): string | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  if (
    expected.length !== signature.length ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  ) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
      exp?: number;
    };
    if (!data.uid || !data.exp || data.exp < Date.now()) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
}

export async function getSessionCookie(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/**
 * Resolve the signed-in user. Firebase session cookies are verified and
 * revocation-checked; local sessions use an HMAC-signed token.
 */
export const getSessionUser = cache(async (): Promise<User | null> => {
  const token = await getSessionCookie();
  if (!token) return null;

  let userId: string | null = null;
  try {
    if (getDataDriver() === "firebase") {
      const { getAdminAuth } = await import("@/lib/firebase/admin");
      const decoded = await getAdminAuth().verifySessionCookie(token, true);
      userId = decoded.uid;
    } else {
      userId = verifyLocalSessionToken(token);
    }
  } catch {
    return null;
  }
  if (!userId) return null;

  const db = await getDatabase();
  const record = await db.get<UserRecord>(paths.user(userId));
  if (!record) return null;
  // Never return password hashes to callers.
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    photoURL: record.photoURL ?? null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
});

export async function revokeFirebaseSession(token: string | null): Promise<void> {
  if (!token || getDataDriver() !== "firebase") return;
  try {
    const { getAdminAuth } = await import("@/lib/firebase/admin");
    const decoded = await getAdminAuth().verifySessionCookie(token);
    await getAdminAuth().revokeRefreshTokens(decoded.sub);
  } catch {
    // Already invalid or expired — clearing the cookie is sufficient.
  }
}
