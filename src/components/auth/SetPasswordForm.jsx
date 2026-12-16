// src/components/auth/SetPasswordForm.jsx
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Alert, Button, Field, Input } from "../ui";

/**
 * Opened from an email link (?token=…): checks the link, then sets the password.
 * Used for invitations (/invite) and password resets (/reset-password).
 *   checkPath / acceptPath — the API endpoints
 *   greeting(who)          — text above the form, from what checkPath returns
 *   doneText               — shown after the password is set
 *   expiredLink            — { href, label } offered when the link doesn't work
 */
export function SetPasswordForm({ checkPath, acceptPath, greeting, doneText, expiredLink }) {
  const token = useSearchParams().get("token") ?? "";
  const [who, setWho] = useState(null);
  const [checking, setChecking] = useState(true);
  const [linkError, setLinkError] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setLinkError("This link is missing its code. Open the link from your email again.");
      setChecking(false);
      return;
    }
    api(checkPath, { method: "POST", body: { token } })
      .then(setWho)
      .catch((err) => setLinkError(err.message))
      .finally(() => setChecking(false));
  }, [token, checkPath]);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 10) return setError("Use at least 10 characters");
    if (password !== confirm) return setError("The passwords don't match");
    setSaving(true);
    try {
      await api(acceptPath, { method: "POST", body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  if (checking) return <div className="h-40 animate-pulse rounded-md bg-slate-100" aria-hidden="true" />;

  if (linkError) {
    return (
      <div className="space-y-4">
        <Alert>{linkError}</Alert>
        <Link href={expiredLink.href} className="block text-center text-sm font-medium text-brand-600 hover:underline">
          {expiredLink.label}
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{doneText}</Alert>
        <Link
          href={`/login?email=${encodeURIComponent(who.email)}`}
          className="flex w-full items-center justify-center rounded-md bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <p className="text-sm text-slate-600">{greeting(who)}</p>
      <Alert>{error}</Alert>
      {/* Lets password managers save the new password against the right account */}
      <input type="email" name="email" autoComplete="username" value={who.email} readOnly hidden />
      <Field label="New password" hint="At least 10 characters">
        <Input type="password" name="new-password" autoComplete="new-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field label="Confirm password">
        <Input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
      <Button type="submit" className="w-full" loading={saving} disabled={!password || !confirm}>
        Set password
      </Button>
    </form>
  );
}
