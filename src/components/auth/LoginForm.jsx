// src/components/auth/LoginForm.jsx
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, safeNext } from "@/lib/api";
import { Alert, Button, Field, Input } from "../ui";

export function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(params.get("expired") ? "Your sign-in expired. Please sign in again." : "");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api("/api/auth/login", { method: "POST", body: { email: email.trim(), password } });
      if (data.requires2fa) {
        window.location.assign(`/login/verify?next=${encodeURIComponent(next)}`);
      } else if (data.mfaSetupRequired) {
        window.location.assign("/account/security?setup=1");
      } else {
        window.location.assign(next);
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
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
          autoFocus={!params.get("email")}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <Field label="Password">
        <Input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus={Boolean(params.get("email"))}
        />
      </Field>
      <div className="-mt-2 text-right">
        <Link
          href={email.trim() ? `/forgot-password?email=${encodeURIComponent(email.trim())}` : "/forgot-password"}
          className="text-sm font-medium text-brand-600 hover:underline"
        >
          Forgot password?
        </Link>
      </div>
      <Button type="submit" className="w-full" loading={loading} disabled={!email.trim() || !password}>
        Sign in
      </Button>
    </form>
  );
}
