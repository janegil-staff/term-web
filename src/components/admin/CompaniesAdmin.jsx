// src/components/admin/CompaniesAdmin.jsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Alert, Badge, Button, Card, Field, Input, Modal } from "../ui";
import { SampleDataCard } from "./SampleDataCard";

function CompanyForm({ company, onSaved, onClose }) {
  const isNew = !company;
  const [form, setForm] = useState({
    name: company?.name ?? "",
    maxUsers: company?.maxUsers ?? 5,
    active: company?.active ?? true,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const body = { name: form.name, maxUsers: Number(form.maxUsers), ...(isNew ? {} : { active: form.active }) };
    try {
      if (isNew) await api("/api/companies", { method: "POST", body });
      else await api(`/api/companies/${company.id}`, { method: "PATCH", body });
      onSaved();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <Modal
      open
      title={isNew ? "Add company" : "Edit company"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="company-form" loading={loading}>Save</Button>
        </>
      }
    >
      <form id="company-form" onSubmit={onSubmit} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Company name">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus />
        </Field>
        <Field label="User licenses" hint="How many active users the company may have">
          <Input type="number" min={1} max={10000} value={form.maxUsers} onChange={(e) => setForm({ ...form, maxUsers: e.target.value })} required />
        </Field>
        {!isNew && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!form.active} onChange={(e) => setForm({ ...form, active: !e.target.checked })} className="size-4 rounded border-slate-300" />
            Disabled (nobody in this company can sign in)
          </label>
        )}
      </form>
    </Modal>
  );
}

export function CompaniesAdmin() {
  const [companies, setCompanies] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCompanies((await api("/api/companies")).companies);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <Card
        title="Companies"
        description="Each company is a separate TERM customer with its own users and license limit."
        actions={<Button onClick={() => setEditing("new")}>Add company</Button>}
      >
        <Alert>{error}</Alert>
        <ul className="mt-1 divide-y divide-slate-100 md:hidden">
          {companies.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium text-slate-900">{c.name}</span>
                  {c.sample && <Badge tone="purple">Sample</Badge>}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  {c.usersUsed} / {c.maxUsers} licenses
                  {c.usersUsed >= c.maxUsers && <Badge tone="amber">Full</Badge>}
                  {c.active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Disabled</Badge>}
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setEditing(c)}>Edit</Button>
            </li>
          ))}
          {!loading && companies.length === 0 && <li className="py-8 text-center text-slate-500">No companies yet.</li>}
        </ul>

        <div className="-mx-5 mt-1 hidden overflow-x-auto md:block">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-2">Name</th>
                <th className="px-3 py-2">Licenses</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-5 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-2.5 font-medium text-slate-900">
                    {c.name}
                    {c.sample && <span className="ml-2"><Badge tone="purple">Sample</Badge></span>}
                  </td>
                  <td className="px-3 py-2.5">
                    {c.usersUsed} / {c.maxUsers}
                    {c.usersUsed >= c.maxUsers && <span className="ml-2"><Badge tone="amber">Full</Badge></span>}
                  </td>
                  <td className="px-3 py-2.5">{c.active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Disabled</Badge>}</td>
                  <td className="px-5 py-2.5 text-right">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(c)}>Edit</Button>
                  </td>
                </tr>
              ))}
              {!loading && companies.length === 0 && (
                <tr><td colSpan={4} className="px-5 py-8 text-center text-slate-500">No companies yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {editing && (
          <CompanyForm
            company={editing === "new" ? null : editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              load();
            }}
          />
        )}
      </Card>
      <SampleDataCard onChanged={load} />
    </div>
  );
}
