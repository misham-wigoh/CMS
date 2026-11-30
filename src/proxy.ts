import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge-safe request guard and security headers. This only checks for the
 * presence of a session cookie; actual verification and authorization happen
 * in the dashboard layout and in every API route via the Admin SDK context.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get("ledger_session")?.value);

  if (!hasSession && (pathname.startsWith("/w/") || pathname.startsWith("/onboarding"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // Do not redirect /login → /dashboard based only on cookie presence: a stale
  // cookie (for example after reseeding, or a revoked Firebase session) would
  // otherwise create a redirect loop with the layouts' verified check.
  const response = NextResponse.next();
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/files).*)"],
};
