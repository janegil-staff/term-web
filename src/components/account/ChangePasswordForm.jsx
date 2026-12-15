// src/components/account/ChangePasswordForm.jsx
"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Alert, Button, Card, Field, Input } from "../ui";

export function ChangePasswordForm() {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setDone(false);
    if (form.newPassword !== form.confirm) return setError("The new passwords don't match");
    setLoading(true);
    try {
      await api("/api/auth/password", {
        method: "POST",
        body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
      });
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card title="Change password" description="Other devices will be signed out.">
      <form onSubmit={onSubmit} className="space-y-4 sm:max-w-sm">
        <Alert>{error}</Alert>
        {done && <Alert tone="success">Password changed.</Alert>}
        <Field label="Current password">
          <Input type="password" autoComplete="current-password" value={form.currentPassword} onChange={set("currentPassword")} required />
        </Field>
        <Field label="New password" hint="At least 10 characters">
          <Input type="password" autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} minLength={10} required />
        </Field>
        <Field label="Confirm new password">
          <Input type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} required />
        </Field>
        <Button type="submit" className="w-full sm:w-auto" loading={loading} disabled={!form.currentPassword || form.newPassword.length < 10}>
          Change password
        </Button>
      </form>
    </Card>
  );
}
