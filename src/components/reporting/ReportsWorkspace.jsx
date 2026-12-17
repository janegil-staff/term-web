// src/components/reporting/ReportsWorkspace.jsx
"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Input, Modal, Select } from "@/components/ui";
import { Labeled } from "@/components/assessment/fields";
import { api } from "@/lib/api";
import { defaultCompanyId, rememberCompany } from "@/lib/companyPick";
import { formatDate } from "@/lib/format";

const TEMPLATE_HINTS = {
  risk_management_report: "Full annual report: policy, strategy, risk assessment, treatment, losses and financing.",
  risk_catalog: "Risk matrix, every risk scenario and the recommendations.",
  business_continuity_plan: "Critical processes, business impact analyses, recovery and crisis organisation.",
  project_risk_plan: "Risk approach, criteria, register and treatment for a project.",
  blank: "Start from an empty report.",
};

export function ReportsWorkspace({ user, initialCompany }) {
  const router = useRouter();
  const superadmin = user.role === "superadmin";
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState(superadmin ? initialCompany : user.company?.id ?? "");
  // Superadmins: remember the company so it stays picked across pages
  useEffect(() => {
    if (superadmin && companyId) rememberCompany(user, companyId);
  }, [superadmin, companyId, user]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [owner, setOwner] = useState("");
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(null); // { title, template }
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    if (!superadmin) return;
    api("/api/companies")
      .then(({ companies }) => {
        setCompanies(companies);
        setCompanyId((c) => c || defaultCompanyId(companies, user));
      })
      .catch((e) => setError(e.message));
  }, [superadmin]);

  const query = superadmin ? `?company=${encodeURIComponent(companyId)}` : "";

  const load = useCallback(async () => {
    if (superadmin && !companyId) return;
    setError("");
    try {
      setData(await api(`/api/reports${query}`));
    } catch (e) {
      setError(e.message);
    }
  }, [query, superadmin, companyId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const reports = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data.reports.filter((r) => (!owner || r.owner === owner) && (!term || `${r.title} ${r.subtitle} ${r.refLabel}`.toLowerCase().includes(term)));
  }, [data, owner, q]);

  const personName = (id) => data?.people.find((p) => p.id === id)?.name ?? "—";

  const create = async () => {
    setSaving(true);
    setCreateError("");
    try {
      const { report } = await api(`/api/reports${query}`, { method: "POST", body: creating });
      router.push(`/reporting/${report.id}${query}`);
    } catch (e) {
      setCreateError(e.message);
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">{(superadmin ? companies?.find((c) => c.id === companyId)?.name : user.company?.name) ?? " "}</p>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Reporting</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Build reports from templates. Risk matrices, catalogs, tables and charts always show your latest data, and any report can be printed or saved as PDF.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          {superadmin && (
            <label className="w-full sm:w-56">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Company</span>
              <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={!companies}>
                {!companies && <option>Loading…</option>}
                {companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </label>
          )}
          {data?.canEdit && <Button onClick={() => { setCreateError(""); setCreating({ title: "", template: "risk_management_report" }); }}>+ New report</Button>}
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {!data && !error && <div className="h-64 animate-pulse rounded-lg bg-slate-200" aria-hidden="true" />}

      {data && (
        <>
          <div className="flex flex-col gap-2 rounded-lg bg-white p-3 shadow-sm ring-1 ring-slate-200 sm:flex-row">
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reports…" className="sm:flex-1" />
            <Select value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Owner" className="sm:w-64">
              <option value="">All owners</option>
              {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>

          {data.reports.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <h2 className="text-lg font-semibold text-slate-900">No reports yet</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">Start from a template such as the Risk Management Report or the Business Continuity Plan.</p>
              {data.canEdit && <Button className="mt-5" onClick={() => setCreating({ title: "", template: "risk_management_report" })}>+ Create the first report</Button>}
            </div>
          ) : reports.length === 0 ? (
            <p className="rounded-lg bg-white py-10 text-center text-sm text-slate-500 ring-1 ring-slate-200">No reports match.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {reports.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => router.push(`/reporting/${r.id}${query}`)}
                    className="flex h-full w-full flex-col rounded-lg bg-white p-4 text-left shadow-sm ring-1 ring-slate-200 transition hover:ring-brand-500">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-500">{r.refLabel}</span>
                      <span className="text-slate-400">{r.blockCount} elements</span>
                    </div>
                    <h2 className="mt-2 line-clamp-2 font-semibold text-slate-900">{r.title}</h2>
                    {r.subtitle && <p className="mt-0.5 line-clamp-1 text-sm text-slate-500">{r.subtitle}</p>}
                    <p className="mt-auto pt-3 text-xs text-slate-500">{personName(r.owner)} · updated {formatDate(r.updatedAt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Modal
        open={Boolean(creating)}
        title="New report"
        onClose={() => setCreating(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(null)} disabled={saving}>Cancel</Button>
            <Button onClick={create} loading={saving}>Create report</Button>
          </>
        }
      >
        {creating && (
          <div className="space-y-4">
            <Alert>{createError}</Alert>
            <Labeled label="Title">
              <Input value={creating.title} maxLength={200} autoFocus onChange={(e) => setCreating((c) => ({ ...c, title: e.target.value }))} placeholder="e.g. Risk report 2026" />
            </Labeled>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">Template</legend>
              <div className="space-y-2">
                {data?.templates.map((t) => (
                  <label key={t.key} className={`flex cursor-pointer gap-3 rounded-lg p-3 ring-1 ${creating.template === t.key ? "bg-brand-50 ring-brand-500" : "ring-slate-200 hover:bg-slate-50"}`}>
                    <input type="radio" name="template" value={t.key} checked={creating.template === t.key} onChange={() => setCreating((c) => ({ ...c, template: t.key }))} className="mt-1 accent-brand-600" />
                    <span>
                      <span className="block text-sm font-medium text-slate-900">{t.name}</span>
                      <span className="block text-xs text-slate-500">{TEMPLATE_HINTS[t.key]}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </Modal>
    </div>
  );
}
