// src/components/auth/ForgotPasswordForm.jsx
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Alert, Button, Field, Input } from "../ui";

export function ForgotPasswordForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      await api("/api/auth/forgot", { method: "POST", body: { email: email.trim() } });
      setSentTo(email.trim());
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  if (sentTo) {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          If there&apos;s a TERM account for <strong>{sentTo}</strong>, we&apos;ve sent it a link to choose a new password.
        </Alert>
        <p className="text-sm text-slate-600">
          The link works for one hour. If nothing arrives in a few minutes, check your spam folder or ask your TERM administrator.
        </p>
        <Link href={`/login?email=${encodeURIComponent(sentTo)}`} className="block text-center text-sm font-medium text-brand-600 hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Alert>{error}</Alert>
      <Field label="Email">
        <Input
          type="email"
          name="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <Button type="submit" className="w-full" loading={sending} disabled={!email.trim()}>
        Send reset link
      </Button>
      <Link href="/login" className="block text-center text-sm font-medium text-brand-600 hover:underline">
        Back to sign in
      </Link>
    </form>
  );
}
