// src/lib/viewer.js
// Server-only: asks the API who is signed in, forwarding the browser's cookies.
import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export const getViewer = cache(async () => {
  const store = await cookies();
  const cookieHeader = store.getAll().map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join("; ");
  if (!cookieHeader) return null;

  const incoming = await headers();
  const clientIp = incoming.get("x-forwarded-for")?.split(",")[0].trim() || incoming.get("x-real-ip") || "";
  const apiHeaders = { cookie: cookieHeader, "x-term-client-ip": clientIp };
  if (process.env.PROXY_SECRET) apiHeaders["x-term-proxy-secret"] = process.env.PROXY_SECRET;

  const res = await fetch(`${API_URL}/api/auth/me`, { headers: apiHeaders, cache: "no-store" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`TERM API error ${res.status} on /api/auth/me`);

  const data = await res.json();
  return { user: data.user, setupRequired: data.mfaSetupRequired };
});

/** Redirects to login when the API doesn't accept the session (expired, disabled, signed out elsewhere). */
export async function requireViewer() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?expired=1");
  return viewer;
}
