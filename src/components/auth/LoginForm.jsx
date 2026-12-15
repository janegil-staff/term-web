// src/components/auth/LoginForm.jsx
"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, safeNext } from "@/lib/api";
import { Alert, Button, Field, Input } from "../ui";

export function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(params.get("expired") ? "Your sign-in expired. Please sign in again." : "");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api("/api/auth/login", { method: "POST", body: { identifier, password } });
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
      <Field label="Username or email">
        <Input
          name="username"
          autoComplete="username"
          autoFocus
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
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
        />
      </Field>
      <Button type="submit" className="w-full" loading={loading} disabled={!identifier || !password}>
        Sign in
      </Button>
    </form>
  );
}
