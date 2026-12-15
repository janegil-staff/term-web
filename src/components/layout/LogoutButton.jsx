// src/components/layout/LogoutButton.jsx
"use client";

import { useState } from "react";
import { api } from "@/lib/api";

export function LogoutButton() {
  const [loading, setLoading] = useState(false);
  return (
    <button
      type="button"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        await api("/api/auth/logout", { method: "POST" }).catch(() => {});
        window.location.assign("/login");
      }}
      className="rounded-md px-3 py-1.5 text-sm text-brand-100 ring-1 ring-white/20 hover:bg-white/10 hover:text-white"
    >
      {loading ? "Signing out…" : "Log out"}
    </button>
  );
}
