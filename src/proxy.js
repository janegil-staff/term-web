// src/proxy.js
// Next.js 16 proxy (formerly middleware). Only routes pages for a smooth UX —
// it reads the session cookie without verifying it. The Express API verifies
// every request, and server components fetch the user from the API.
import { decodeJwt } from "jose";
import { NextResponse } from "next/server";
import { hasRole, mfaSetupRequired } from "./lib/roles.js";

const SESSION_COOKIE = "term_session";
const PUBLIC_PAGES = new Set(["/login", "/login/verify"]);

function readSessionHint(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const claims = decodeJwt(token);
    if (claims.typ !== "session" || (claims.exp && claims.exp * 1000 < Date.now())) return null;
    return { role: String(claims.role), mfa: claims.mfa === true };
  } catch {
    return null;
  }
}

export function proxy(req) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC_PAGES.has(pathname)) return NextResponse.next();

  const session = readSessionHint(req);
  if (!session) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (mfaSetupRequired(session.role, session.mfa) && pathname !== "/account/security") {
    return NextResponse.redirect(new URL("/account/security?setup=1", req.url));
  }
  if (pathname.startsWith("/admin") && !hasRole(session.role, "admin")) {
    return NextResponse.redirect(new URL("/", req.url));
  }
  if (pathname.startsWith("/admin/companies") && session.role !== "superadmin") {
    return NextResponse.redirect(new URL("/admin/users", req.url));
  }
  return NextResponse.next();
}

export const config = {
  // /api/* is forwarded to the Express API (see next.config.js) and guarded there
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
