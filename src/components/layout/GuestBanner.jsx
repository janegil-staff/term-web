// src/components/layout/GuestBanner.jsx
"use client";

import { useState } from "react";
import { api } from "@/lib/api";

/** Shown on every page while someone looks around as a guest. */
export function GuestBanner({ company }) {
  const [leaving, setLeaving] = useState(false);

  async function signIn() {
    setLeaving(true);
    await api("/api/auth/logout", { method: "POST", body: {} }).catch(() => {});
    window.location.assign("/login");
  }

  return (
    <div className="border-b border-amber-200 bg-amber-50 text-amber-900">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 text-sm">
        <p>
          <strong className="font-semibold">Guest view.</strong> You&apos;re looking around {company ?? "sample data"}. Everything is read
          only.
        </p>
        <button type="button" onClick={signIn} disabled={leaving} className="font-medium underline underline-offset-2 hover:no-underline disabled:opacity-60">
          Sign in with your account
        </button>
      </div>
    </div>
  );
}
