// src/proxy.js
// Next.js 16 proxy (formerly middleware). Two jobs:
//  1. /api/*: forward to the Express API, adding the shared PROXY_SECRET and the
//     visitor's real IP (the API refuses requests without the secret in production).
//  2. Pages: quick redirects based on the session cookie. The cookie is read, not
//     verified, here. The API verifies every request, and server components fetch the user from it.
import { decodeJwt } from "jose";
import { NextResponse } from "next/server";
import { hasRole, mfaSetupRequired } from "./lib/roles.js";

const SESSION_COOKIE = "term_session";
const PUBLIC_PAGES = new Set(["/login", "/login/verify", "/invite", "/forgot-password", "/reset-password"]);
const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

function forwardToApi(req) {
  const { pathname, search } = req.nextUrl;
  const headers = new Headers(req.headers);
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "";
  headers.set("x-term-client-ip", clientIp);
  if (process.env.PROXY_SECRET) headers.set("x-term-proxy-secret", process.env.PROXY_SECRET);
  else headers.delete("x-term-proxy-secret");
  return NextResponse.rewrite(new URL(pathname + search, API_URL), { request: { headers } });
}

function readSessionHint(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const claims = decodeJwt(token);
    if (claims.typ !== "session" || (claims.exp && claims.exp * 1000 < Date.now())) return null;
    return { role: String(claims.role), mfa: claims.mfa === true, guest: claims.guest === true };
  } catch {
    return null;
  }
}

export function proxy(req) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/")) return forwardToApi(req);
  if (PUBLIC_PAGES.has(pathname)) return NextResponse.next();

  const session = readSessionHint(req);
  if (!session) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (mfaSetupRequired(session.role, session.mfa, { guest: session.guest }) && pathname !== "/account/security") {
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:png|jpe?g|gif|svg|webp|ico)$).*)"],
};
