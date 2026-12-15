// src/components/auth/VerifyForm.jsx
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, safeNext } from "@/lib/api";
import { Alert, Button, CodeInput, Field, Input } from "../ui";

export function VerifyForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState("totp"); // "totp" | "recovery"
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  async function submit(value) {
    setError("");
    setLoading(true);
    try {
      const data = await api("/api/auth/2fa/verify", { method: "POST", body: { code: value } });
      if (data.usedRecoveryCode) {
        setNotice(data.recoveryCodesRemaining);
        setLoading(false);
        return;
      }
      window.location.assign(next);
    } catch (err) {
      setError(err.message);
      if (err.code === "PENDING_EXPIRED") setExpired(true);
      setCode("");
      setLoading(false);
    }
  }

  if (notice !== null) {
    return (
      <div className="space-y-4">
        <Alert tone="warning">
          You signed in with a recovery code. You have <strong>{notice}</strong> left. Generate new codes from your
          security page if you're running low.
        </Alert>
        <Button className="w-full" onClick={() => window.location.assign(notice <= 3 ? "/account/security" : next)}>
          Continue
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(code);
      }}
      className="space-y-4"
    >
      <Alert>{error}</Alert>
      {expired ? (
        <Link href="/login" className="block text-center text-sm font-medium text-brand-600 hover:underline">
          Back to sign in
        </Link>
      ) : (
        <>
          {mode === "totp" ? (
            <Field label="6-digit code from your authenticator app">
              <CodeInput
                autoFocus
                value={code}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setCode(v);
                  if (v.length === 6 && !loading) submit(v);
                }}
              />
            </Field>
          ) : (
            <Field label="Recovery code" hint="One of the codes you saved when you set up 2FA, e.g. a1b2c-3d4e5">
              <Input autoFocus autoComplete="off" className="font-mono" value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
          )}
          <Button type="submit" className="w-full" loading={loading} disabled={code.length < 6}>
            Verify
          </Button>
          <button
            type="button"
            className="block w-full text-center text-sm text-brand-600 hover:underline"
            onClick={() => {
              setMode(mode === "totp" ? "recovery" : "totp");
              setCode("");
              setError("");
            }}
          >
            {mode === "totp" ? "Use a recovery code instead" : "Use authenticator app instead"}
          </button>
        </>
      )}
    </form>
  );
}
