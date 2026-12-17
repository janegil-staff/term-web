// src/components/account/TwoFactorPanel.jsx
"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Alert, Badge, Button, Card, CodeInput, Field, Input } from "../ui";

function RecoveryCodes({ codes, onDone, doneLabel = "I've saved these codes" }) {
  const [copied, setCopied] = useState(false);
  const text = `TERM recovery codes\nEach code works once.\n\n${codes.join("\n")}\n`;

  return (
    <div className="space-y-4">
      <Alert tone="warning">
        Save these recovery codes somewhere safe, like a password manager. Each one works once if you lose your phone.
        <strong> They won't be shown again.</strong>
      </Alert>
      <ul className="grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-4 font-mono text-sm ring-1 ring-slate-200">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
            const a = Object.assign(document.createElement("a"), { href: url, download: "term-recovery-codes.txt" });
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          Download .txt
        </Button>
        <Button className="w-full sm:ml-auto sm:w-auto" onClick={onDone}>{doneLabel}</Button>
      </div>
    </div>
  );
}

function SetupFlow({ setupMode }) {
  const [step, setStep] = useState("start"); // start | scan | codes
  const [data, setData] = useState(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function start() {
    setError("");
    setLoading(true);
    try {
      setData(await api("/api/auth/2fa/setup", { method: "POST" }));
      setStep("scan");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function confirm(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api("/api/auth/2fa/enable", { method: "POST", body: { code } });
      setCodes(res.recoveryCodes);
      setStep("codes");
    } catch (err) {
      setError(err.message);
      setCode("");
    } finally {
      setLoading(false);
    }
  }

  if (step === "codes") {
    return (
      <RecoveryCodes
        codes={codes}
        doneLabel={setupMode ? "Continue to TERM" : "Done"}
        onDone={() => window.location.assign(setupMode ? "/" : "/account/security")}
      />
    );
  }

  if (step === "scan" && data) {
    return (
      <form onSubmit={confirm} className="space-y-5">
        <Alert>{error}</Alert>
        <ol className="space-y-4 text-sm text-slate-700">
          <li>
            <strong>1.</strong> Add TERM to an authenticator app (Microsoft Authenticator, Google Authenticator, 1Password…).
            {/* On a phone the QR code is on the same screen, so offer the otpauth:// link first */}
            <a
              href={data.uri}
              className="mt-3 flex w-full items-center justify-center rounded-md bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 sm:hidden"
            >
              Open in authenticator app
            </a>
            <p className="mt-2 text-xs text-slate-500 sm:hidden">Or scan the code from another device, or enter the key by hand:</p>
            <div className="mt-3 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={data.qr} alt="QR code for your authenticator app" width={180} height={180} className="rounded-md ring-1 ring-slate-200" />
              <div className="text-xs text-slate-500">
                Can't scan? Enter this key manually:
                <code className="mt-1 block rounded bg-slate-100 px-2 py-1 font-mono text-sm text-slate-800 select-all">
                  {data.secret.match(/.{1,4}/g).map((g, i) => (
                    <span key={i} className="mr-[1ch] inline-block last:mr-0">{g}</span>
                  ))}
                </code>
              </div>
            </div>
          </li>
          <li>
            <strong>2.</strong> Enter the 6-digit code the app shows.
            <div className="mt-2 max-w-48">
              <CodeInput value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} autoFocus />
            </div>
          </li>
        </ol>
        <Button type="submit" className="w-full sm:w-auto" loading={loading} disabled={code.length !== 6}>Turn on two-factor</Button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <Alert>{error}</Alert>
      <p className="text-sm text-slate-600">
        Two-factor authentication asks for a code from your phone in addition to your password, so a stolen password
        isn't enough to get in.
      </p>
      <Button onClick={start} className="w-full sm:w-auto" loading={loading}>Set up two-factor</Button>
    </div>
  );
}

function EnabledView({ user, required }) {
  const [panel, setPanel] = useState(null); // null | "regen" | "disable"
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [codes, setCodes] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setPanel(null);
    setCode("");
    setPassword("");
    setError("");
  };

  async function regenerate(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await api("/api/auth/2fa/recovery-codes", { method: "POST", body: { code } });
      setCodes(res.recoveryCodes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setCode("");
    }
  }

  async function disable(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api("/api/auth/2fa/disable", { method: "POST", body: { password, code } });
      window.location.reload();
    } catch (err) {
      setError(err.message);
      setLoading(false);
      setCode("");
    }
  }

  if (codes) return <RecoveryCodes codes={codes} doneLabel="Done" onDone={() => window.location.reload()} />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        You have <strong>{user.recoveryCodesRemaining}</strong> unused recovery code{user.recoveryCodesRemaining === 1 ? "" : "s"}.
      </p>
      {user.recoveryCodesRemaining <= 3 && (
        <Alert tone="warning">You're running low on recovery codes. Generate a new set.</Alert>
      )}

      {panel === null && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setPanel("regen")}>New recovery codes</Button>
          {!required && <Button variant="secondary" onClick={() => setPanel("disable")}>Turn off two-factor</Button>}
        </div>
      )}

      {panel === "regen" && (
        <form onSubmit={regenerate} className="space-y-3 rounded-md bg-slate-50 p-4 ring-1 ring-slate-200">
          <Alert>{error}</Alert>
          <p className="text-sm text-slate-600">Your old recovery codes will stop working.</p>
          <Field label="Code from your authenticator app">
            <div className="max-w-48"><CodeInput value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} autoFocus /></div>
          </Field>
          <div className="flex gap-2">
            <Button type="submit" loading={loading} disabled={code.length !== 6}>Generate</Button>
            <Button type="button" variant="ghost" onClick={reset}>Cancel</Button>
          </div>
        </form>
      )}

      {panel === "disable" && (
        <form onSubmit={disable} className="space-y-3 rounded-md bg-red-50/60 p-4 ring-1 ring-red-200">
          <Alert>{error}</Alert>
          <Field label="Password">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          </Field>
          <Field label="Code from your authenticator app">
            <div className="max-w-48"><CodeInput value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} /></div>
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="danger" loading={loading} disabled={!password || code.length !== 6}>Turn off</Button>
            <Button type="button" variant="ghost" onClick={reset}>Cancel</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function TwoFactorPanel({ user, required, setupMode }) {
  return (
    <Card
      title="Two-factor authentication"
      description={required ? "Required for every TERM account." : "Recommended for everyone."}
      actions={user.twoFactorEnabled ? <Badge tone="green">Enabled</Badge> : <Badge tone="amber">Off</Badge>}
    >
      {user.twoFactorEnabled ? <EnabledView user={user} required={required} /> : <SetupFlow setupMode={setupMode} />}
    </Card>
  );
}
