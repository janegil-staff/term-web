// src/components/auth/InviteForm.jsx
"use client";

import { SetPasswordForm } from "./SetPasswordForm";

/** Opened from the invitation email. */
export function InviteForm() {
  return (
    <SetPasswordForm
      checkPath="/api/auth/invite/check"
      acceptPath="/api/auth/invite/accept"
      greeting={(who) => (
        <>
          Hi {who.name}{who.company ? ` from ${who.company}` : ""}. You&apos;ll sign in with{" "}
          <strong className="text-slate-900">{who.email}</strong>.
        </>
      )}
      doneText="Your password is set. You can sign in now."
      expiredLink={{ href: "/forgot-password", label: "Get a new link" }}
    />
  );
}
