// src/components/auth/ResetPasswordForm.jsx
"use client";

import { SetPasswordForm } from "./SetPasswordForm";

/** Opened from the "Reset your TERM password" email. */
export function ResetPasswordForm() {
  return (
    <SetPasswordForm
      checkPath="/api/auth/reset/check"
      acceptPath="/api/auth/reset/accept"
      greeting={(who) => (
        <>
          Choose a new password for <strong className="text-slate-900">{who.email}</strong>. You&apos;ll be signed out on
          all your devices.
        </>
      )}
      doneText="Your password is changed. Sign in with your new password."
      expiredLink={{ href: "/forgot-password", label: "Ask for a new link" }}
    />
  );
}
