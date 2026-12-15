// src/lib/api.js
// Small fetch wrapper for client components.

export class ApiError extends Error {
  constructor(message, { status, code, fields } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const firstField = data.fields && Object.values(data.fields)[0]?.[0];
    throw new ApiError(firstField || data.error || "Something went wrong", {
      status: res.status,
      code: data.code,
      fields: data.fields,
    });
  }
  return data;
}

/** Only allow same-site relative redirects after login. */
export function safeNext(next) {
  if (typeof next !== "string") return "/";
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next.startsWith("/login")) return "/";
  return next;
}
