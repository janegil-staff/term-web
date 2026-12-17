// src/components/company/CompanyWorkspace.jsx
"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Card, ConfirmButton, Input, Modal, Select } from "@/components/ui";
import { Labeled, NumberInput, cx, textareaClass } from "@/components/assessment/fields";
import { Pencil } from "@/components/strategy/shared";
import { api } from "@/lib/api";
import { defaultCompanyId, rememberCompany } from "@/lib/companyPick";
import { COUNTRIES, countryName } from "@/lib/countries";
import { groupCurrencies, intlCurrencies } from "@/lib/currencies";
import { setCurrency } from "@/lib/currency";
import { formatDate, formatMoney, formatRate } from "@/lib/format";
import { LocationPicker } from "./LocationPicker";

const KINDS = [
  { key: "locations", label: "Locations", one: "location" },
  { key: "businessUnits", label: "Business units", one: "business unit" },
  { key: "geoZones", label: "Geo zones", one: "geo zone" },
  { key: "projects", label: "Projects", one: "project" },
  { key: "insurers", label: "Insurers", one: "insurer" },
];

const BLANK = {
  locations: { name: "", country: "NO", businessUnit: null, annualRevenue: 0, grossProfit: 0, sicCodes: [] },
  businessUnits: { name: "", description: "" },
  geoZones: { name: "", countries: [] },
  projects: { name: "", description: "", locations: [] },
  insurers: { name: "", description: "" },
};

/* ---------- currency ---------- */

function CurrencyCard({ company, canEdit, onChange }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ currency: "", rate: 1 });
  const [rateText, setRateText] = useState("1");
  const [rateInfo, setRateInfo] = useState(null); // { loading } | { rate, date, source } | { error }
  const [currencies, setCurrencies] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef("");

  // Load the currency list the first time the dialog opens; fall back to the browser's list.
  useEffect(() => {
    if (!open || currencies) return;
    let cancelled = false;
    api("/api/company/currencies")
      .then((r) => !cancelled && setCurrencies(r.currencies?.length ? r.currencies : intlCurrencies()))
      .catch(() => !cancelled && setCurrencies(intlCurrencies()));
    return () => {
      cancelled = true;
    };
  }, [open, currencies]);

  const groups = useMemo(() => groupCurrencies(currencies ?? [], company.currency), [currencies, company.currency]);

  const setRate = (n) => {
    setForm((f) => ({ ...f, rate: n }));
    setRateText(String(n));
  };

  const openDialog = () => {
    latest.current = "";
    setForm({ currency: "", rate: 1 });
    setRateText("1");
    setRateInfo(null);
    setError("");
    setOpen(true);
  };

  const pick = async (code) => {
    latest.current = code;
    setForm((f) => ({ ...f, currency: code }));
    if (!code) return setRateInfo(null);
    setRateInfo({ loading: true });
    try {
      const r = await api(`/api/company/exchange-rate?from=${encodeURIComponent(company.currency)}&to=${encodeURIComponent(code)}`);
      if (latest.current !== code) return; // the user picked another currency meanwhile
      setRate(r.rate);
      setRateInfo({ rate: r.rate, date: r.date, source: r.source });
    } catch (e) {
      if (latest.current !== code) return;
      setRateInfo({ error: e.message });
    }
  };

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      await onChange(form);
      setOpen(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const option = (c) => (
    <option key={c.code} value={c.code}>
      {c.code} — {c.name}
    </option>
  );

  return (
    <Card
      title="Currency"
      description="All amounts in TERM are in this currency."
      actions={canEdit && <Button size="sm" variant="secondary" onClick={openDialog}>Change currency</Button>}
    >
      <div className="flex flex-wrap items-end gap-6">
        <div className="text-3xl font-semibold tracking-wide text-slate-900">{company.currency}</div>
        {company.currencyHistory.length > 0 && (
          <details className="text-sm text-slate-600">
            <summary className="cursor-pointer text-brand-600 hover:underline">History ({company.currencyHistory.length})</summary>
            <ul className="mt-2 space-y-1">
              {company.currencyHistory.map((h, i) => (
                <li key={i}>{formatDate(h.changedAt)}: {h.from} → {h.to} at 1 {h.from} = {formatRate(h.rate)} {h.to}</li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <Modal
        open={open}
        title="Change currency"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submit} loading={saving} disabled={!form.currency || !(form.rate > 0) || rateInfo?.loading}>
              Convert to {form.currency || "…"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Alert>{error}</Alert>
          <p className="text-sm text-slate-600">Old currency: <strong>{company.currency}</strong></p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Labeled label="New currency">
              <Select value={form.currency} autoFocus disabled={!currencies} onChange={(e) => pick(e.target.value)}>
                <option value="">{currencies ? "Choose a currency…" : "Loading currencies…"}</option>
                {groups.common.length > 0 && <optgroup label="Common">{groups.common.map(option)}</optgroup>}
                <optgroup label="All currencies">{groups.rest.map(option)}</optgroup>
              </Select>
            </Labeled>
            <Labeled label="Exchange rate" hint={`1 ${company.currency} = ? ${form.currency || "new"}`}>
              <Input
                inputMode="decimal"
                value={rateText}
                disabled={rateInfo?.loading}
                className="text-right tabular-nums"
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^\d.,]/g, "").replace(/,/g, ".");
                  const n = Number(raw);
                  setRateText(raw);
                  setForm((f) => ({ ...f, rate: raw !== "" && Number.isFinite(n) ? n : 0 }));
                }}
              />
            </Labeled>
          </div>

          {rateInfo?.loading && <p className="text-xs text-slate-500">Fetching the latest rate…</p>}
          {rateInfo?.rate && (
            <p className="text-xs text-slate-500">
              Reference rate from {rateInfo.source}{rateInfo.date ? `, ${formatDate(rateInfo.date)}` : ""}: 1 {company.currency} = {formatRate(rateInfo.rate)} {form.currency}.
              {form.rate !== rateInfo.rate ? (
                <>
                  {" "}You changed it —{" "}
                  <button type="button" className="text-brand-600 hover:underline" onClick={() => setRate(rateInfo.rate)}>use the fetched rate</button>.
                </>
              ) : (
                " You can adjust it before converting."
              )}
            </p>
          )}
          {rateInfo?.error && <p className="text-xs text-amber-700">{rateInfo.error}</p>}

          <Alert tone="warning">
            Every amount — loss estimates, recommendation costs, incidents, deductibles, location revenue and impact analyses — is multiplied by
            the rate. For example 1,000,000 {company.currency} becomes {formatMoney(1_000_000 * (form.rate || 0))} {form.currency || "…"}.
          </Alert>
        </div>
      </Modal>
    </Card>
  );
}

/* ---------- item editors ---------- */

function ItemFields({ kind, draft, set, structure }) {
  switch (kind) {
    case "locations":
      return (
        <div className="space-y-3">
          <Labeled label="Name"><Input value={draft.name} maxLength={200} autoFocus onChange={(e) => set({ name: e.target.value })} /></Labeled>
          <div className="grid gap-3 sm:grid-cols-2">
            <Labeled label="Country">
              <Select value={draft.country ?? ""} onChange={(e) => set({ country: e.target.value || null })}>
                <option value="">Not set</option>
                {COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </Select>
            </Labeled>
            <Labeled label="Business unit">
              <Select value={draft.businessUnit ?? ""} onChange={(e) => set({ businessUnit: e.target.value || null })}>
                <option value="">None</option>
                {structure.businessUnits.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Labeled>
            <Labeled label="Annual revenue"><NumberInput value={draft.annualRevenue} onChange={(v) => set({ annualRevenue: v })} /></Labeled>
            <Labeled label="Gross profit (annual)" hint="Used by business impact analyses"><NumberInput value={draft.grossProfit} onChange={(v) => set({ grossProfit: v })} /></Labeled>
          </div>
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">SIC codes</div>
            <ul className="space-y-2">
              {draft.sicCodes.map((s, i) => (
                <li key={i} className="grid grid-cols-[6rem_1fr_auto] gap-2">
                  <Input value={s.code} maxLength={10} placeholder="Code" aria-label="SIC code"
                    onChange={(e) => set({ sicCodes: draft.sicCodes.map((x, xi) => (xi === i ? { ...x, code: e.target.value } : x)) })} />
                  <Input value={s.description} maxLength={200} placeholder="Description" aria-label="SIC description"
                    onChange={(e) => set({ sicCodes: draft.sicCodes.map((x, xi) => (xi === i ? { ...x, description: e.target.value } : x)) })} />
                  <Button variant="ghost" size="sm" aria-label="Remove SIC code" onClick={() => set({ sicCodes: draft.sicCodes.filter((_, xi) => xi !== i) })}>✕</Button>
                </li>
              ))}
            </ul>
            {draft.sicCodes.length < 20 && (
              <Button variant="secondary" size="sm" className="mt-2" onClick={() => set({ sicCodes: [...draft.sicCodes, { code: "", description: "" }] })}>+ Add SIC code</Button>
            )}
          </div>
        </div>
      );
    case "geoZones": {
      const chosen = new Set(draft.countries);
      return (
        <div className="space-y-3">
          <Labeled label="Name"><Input value={draft.name} maxLength={200} autoFocus onChange={(e) => set({ name: e.target.value })} /></Labeled>
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Countries ({draft.countries.length})</div>
            <div className="flex max-h-48 min-h-10 flex-wrap gap-1.5 overflow-y-auto rounded-md bg-white p-2 ring-1 ring-slate-300">
              {draft.countries.length === 0 && <span className="text-sm text-slate-500">No countries yet</span>}
              {draft.countries.map((c) => (
                <span key={c} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pr-1 pl-2.5 text-xs">
                  {countryName(c)}
                  <button type="button" aria-label={`Remove ${countryName(c)}`} onClick={() => set({ countries: draft.countries.filter((x) => x !== c) })} className="rounded-full px-1.5 hover:bg-slate-200">×</button>
                </span>
              ))}
            </div>
            <Select value="" className="mt-2" aria-label="Add country" onChange={(e) => e.target.value && set({ countries: [...draft.countries, e.target.value].sort() })}>
              <option value="">+ Add country…</option>
              {COUNTRIES.filter(([code]) => !chosen.has(code)).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </Select>
          </div>
        </div>
      );
    }
    case "projects":
      return (
        <div className="space-y-3">
          <Labeled label="Name"><Input value={draft.name} maxLength={200} autoFocus onChange={(e) => set({ name: e.target.value })} /></Labeled>
          <Labeled label="Description"><textarea rows={3} value={draft.description} maxLength={2000} onChange={(e) => set({ description: e.target.value })} className={textareaClass} /></Labeled>
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Locations</div>
            <LocationPicker value={draft.locations} structure={structure} onChange={(locations) => set({ locations })} allLabel="No locations" />
          </div>
        </div>
      );
    default:
      return (
        <div className="space-y-3">
          <Labeled label="Name"><Input value={draft.name} maxLength={200} autoFocus onChange={(e) => set({ name: e.target.value })} /></Labeled>
          <Labeled label="Description"><textarea rows={3} value={draft.description} maxLength={2000} onChange={(e) => set({ description: e.target.value })} className={textareaClass} /></Labeled>
        </div>
      );
  }
}

function ItemModal({ kind, initial, structure, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const meta = KINDS.find((k) => k.key === kind);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const { id, ...body } = draft;
      if (kind === "locations") body.sicCodes = body.sicCodes.filter((s) => s.code.trim());
      await onSave(kind, id, body);
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={initial.id ? `Edit ${meta.one}` : `New ${meta.one}`}
      onClose={onClose}
      footer={
        <>
          {initial.id && (
            <ConfirmButton variant="ghost" confirmLabel="Click again to delete" onConfirm={() => onDelete(kind, initial)}>Delete</ConfirmButton>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} loading={saving}>Save</Button>
        </>
      }
    >
      <div className="space-y-3">
        <Alert>{error}</Alert>
        <ItemFields kind={kind} draft={draft} set={set} structure={structure} />
        {initial.id && kind === "locations" && <p className="text-xs text-slate-500">Deleting a location removes it from scenarios, incidents, analyses and projects.</p>}
        {initial.id && kind === "insurers" && <p className="text-xs text-slate-500">Deleting an insurer keeps its name on existing incidents.</p>}
      </div>
    </Modal>
  );
}

/* ---------- lists ---------- */

function ItemList({ kind, items, structure, canEdit, onOpen }) {
  const meta = KINDS.find((k) => k.key === kind);
  const buName = (id) => structure.businessUnits.find((b) => b.id === id)?.name ?? "—";
  const locNames = (ids) => ids.map((id) => structure.locations.find((l) => l.id === id)?.name).filter(Boolean).join(", ") || "—";

  if (!items.length) {
    return <p className="py-8 text-center text-sm text-slate-500">No {meta.label.toLowerCase()} yet.</p>;
  }

  const row = (item) => {
    switch (kind) {
      case "locations":
        return [
          ["Country", countryName(item.country) || "—"],
          ["Business unit", buName(item.businessUnit)],
          ["Annual revenue", formatMoney(item.annualRevenue), "text-right tabular-nums"],
          ["Gross profit", formatMoney(item.grossProfit), "text-right tabular-nums"],
          ["SIC codes", item.sicCodes.map((s) => s.code).join(", ") || "—"],
        ];
      case "geoZones":
        return [["Countries", item.countries.length ? `${item.countries.length}: ${item.countries.slice(0, 8).map(countryName).join(", ")}${item.countries.length > 8 ? "…" : ""}` : "—"]];
      case "projects":
        return [["Locations", locNames(item.locations)], ["Description", item.description || "—"]];
      default:
        return [["Description", item.description || "—"]];
    }
  };
  const columns = row(items[0]).map(([label, , cls]) => [label, cls]);

  return (
    <>
      <div className="hidden overflow-hidden rounded-lg ring-1 ring-slate-200 md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-600 uppercase">
            <tr>
              <th className="px-3 py-2.5">Name</th>
              {columns.map(([l, cls]) => <th key={l} className={cx("px-3 py-2.5", cls)}>{l}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item.id} tabIndex={canEdit ? 0 : -1} onClick={() => canEdit && onOpen(item)} onKeyDown={(e) => canEdit && e.key === "Enter" && onOpen(item)}
                className={cx(canEdit && "cursor-pointer hover:bg-brand-50/50")}>
                <td className="px-3 py-2.5 font-medium text-slate-900">{item.name}</td>
                {row(item).map(([l, v, cls]) => <td key={l} className={cx("px-3 py-2.5 text-slate-600", cls)}>{v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2 md:hidden">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" disabled={!canEdit} onClick={() => onOpen(item)} className="w-full rounded-lg bg-white p-3 text-left ring-1 ring-slate-200 disabled:cursor-default">
              <div className="font-medium text-slate-900">{item.name}</div>
              <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {row(item).map(([l, v]) => (
                  <div key={l} className="min-w-0"><dt className="text-slate-500">{l}</dt><dd className="truncate text-slate-800">{v}</dd></div>
                ))}
              </dl>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ---------- page ---------- */

export function CompanyWorkspace({ user, initialCompany }) {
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
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState("locations");
  const [editing, setEditing] = useState(null); // { kind, item }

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
      setData(await api(`/api/company${query}`));
    } catch (e) {
      setError(e.message);
    }
  }, [query, superadmin, companyId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const counts = useMemo(() => Object.fromEntries(KINDS.map((k) => [k.key, data?.structure[k.key].length ?? 0])), [data]);

  const onSave = async (kind, id, body) => {
    const { item } = await api(id ? `/api/company/${kind}/${id}${query}` : `/api/company/${kind}${query}`, { method: id ? "PUT" : "POST", body });
    setData((d) => {
      const list = d.structure[kind];
      const next = list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
      return { ...d, structure: { ...d.structure, [kind]: next.sort((a, b) => a.name.localeCompare(b.name)) } };
    });
    setEditing(null);
    setNotice(`“${item.name}” saved`);
  };

  const onDelete = async (kind, item) => {
    try {
      await api(`/api/company/${kind}/${item.id}${query}`, { method: "DELETE" });
      await load(); // links in other lists may have changed
      setNotice(`“${item.name}” deleted`);
    } catch (e) {
      setError(e.message);
    }
    setEditing(null);
  };

  const onChangeCurrency = async (form) => {
    const res = await api(`/api/company/currency${query}`, { method: "PUT", body: form });
    setData((d) => ({ ...d, company: { ...d.company, currency: res.currency, currencyHistory: res.history } }));
    if (!superadmin) {
      setCurrency(res.currency);
      router.refresh(); // labels across the app pick up the new currency
    }
    setNotice(`Currency changed to ${res.currency}`);
  };

  const meta = KINDS.find((k) => k.key === tab);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">{data?.company.name ?? " "}</p>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Company</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Currency, locations and how they&apos;re grouped, projects and insurers — used across scenarios, incidents and analyses.
          </p>
        </div>
        {superadmin && (
          <label className="w-full sm:w-56">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Company</span>
            <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={!companies}>
              {!companies && <option>Loading…</option>}
              {companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </label>
        )}
      </div>

      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1"><Alert>{error}</Alert></div>
          <Button variant="secondary" size="sm" onClick={load}>Try again</Button>
        </div>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {!data && !error && <div className="h-96 animate-pulse rounded-lg bg-slate-200" aria-hidden="true" />}

      {data && (
        <>
          <CurrencyCard company={data.company} canEdit={data.canEdit} onChange={onChangeCurrency} />

          <div role="tablist" aria-label="Company structure" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 sm:inline-flex">
            {KINDS.map((k) => (
              <button key={k.key} type="button" role="tab" aria-selected={tab === k.key} onClick={() => setTab(k.key)}
                className={cx("rounded-md px-3 py-2 text-sm font-medium sm:px-4", tab === k.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900")}>
                {k.label} <span className="text-xs text-slate-400">{counts[k.key]}</span>
              </button>
            ))}
          </div>

          <Card
            title={meta.label}
            description={{
              locations: "Sites with their country, business unit and financial figures.",
              businessUnits: "Groups of locations, e.g. divisions.",
              geoZones: "Countries grouped into regions; locations belong by their country.",
              projects: "Projects and the locations they involve.",
              insurers: "Insurers and other parties risk is transferred to — chosen on claims.",
            }[tab]}
            actions={data.canEdit && <Button size="sm" onClick={() => setEditing({ kind: tab, item: structuredClone(BLANK[tab]) })}>+ New {meta.one}</Button>}
          >
            <ItemList kind={tab} items={data.structure[tab]} structure={data.structure} canEdit={data.canEdit} onOpen={(item) => setEditing({ kind: tab, item: structuredClone(item) })} />
            {data.canEdit && data.structure[tab].length > 0 && <p className="mt-3 flex items-center gap-1 text-xs text-slate-500"><Pencil /> Click a row to edit it.</p>}
          </Card>

          {!data.canEdit && <p className="text-center text-xs text-slate-400">Only admins can change company settings.</p>}
        </>
      )}

      {editing && data && (
        <ItemModal key={`${editing.kind}-${editing.item.id ?? "new"}`} kind={editing.kind} initial={editing.item} structure={data.structure}
          onSave={onSave} onDelete={onDelete} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
