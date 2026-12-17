// src/components/incidents/IncidentsWorkspace.jsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Input, Select } from "@/components/ui";
import { cx } from "@/components/assessment/fields";
import { api } from "@/lib/api";
import { defaultCompanyId, rememberCompany } from "@/lib/companyPick";
import { INCIDENT_STATUSES, INCIDENT_TYPES } from "@/lib/assessmentOptions";
import { formatCompact, formatMoney } from "@/lib/format";
import { locationIdsFor, matchesLocations } from "@/lib/locations";
import { LocationFilter } from "@/components/company/LocationPicker";
import { IncidentEditor, newIncident } from "./IncidentEditor";
import { IncidentTable, IncidentYearChart } from "./IncidentViews";
import { currency } from "@/lib/currency";

const EMPTY_FILTERS = { q: "", exposure: "", owner: "", type: "", status: "", from: "", to: "", scenario: "", location: null };

function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx("mt-1.5 text-xl font-semibold tabular-nums sm:text-2xl", tone)}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function IncidentsWorkspace({ user, initialCompany, initialScenario }) {
  const superadmin = user.role === "superadmin";
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState(superadmin ? initialCompany : user.company?.id ?? "");
  // Superadmins: remember the company so it stays picked across pages
  useEffect(() => {
    if (superadmin && companyId) rememberCompany(user, companyId);
  }, [superadmin, companyId, user]);
  const [data, setData] = useState(null); // { incidents, strategy, people, scenarios, canEdit }
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, scenario: initialScenario });
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState("list");
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (!superadmin) return;
    api("/api/companies")
      .then(({ companies }) => {
        setCompanies(companies);
        setCompanyId((c) => c || defaultCompanyId(companies, user));
      })
      .catch((e) => setError(e.message));
  }, [superadmin]);

  useEffect(() => {
    if (!superadmin || !companyId) return;
    const url = new URL(window.location.href);
    url.searchParams.set("company", companyId);
    window.history.replaceState(null, "", url);
  }, [superadmin, companyId]);

  const query = superadmin ? `?company=${encodeURIComponent(companyId)}` : "";

  const load = useCallback(async () => {
    if (superadmin && !companyId) return;
    setError("");
    try {
      setData(await api(`/api/incidents${query}`));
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

  const strategy = data?.strategy;
  const people = data?.people ?? [];
  const scenarios = data?.scenarios ?? [];
  const exposureName = useCallback((k) => (k ? strategy?.exposures.find((e) => e.key === k)?.name ?? k : "—"), [strategy]);
  const personName = useCallback((id) => people.find((p) => p.id === id)?.name ?? null, [people]);
  const scenarioRef = useCallback((id) => scenarios.find((s) => s.id === id)?.refLabel ?? "—", [scenarios]);

  const years = useMemo(() => {
    const ys = new Set((data?.incidents ?? []).map((i) => i.year));
    return [...ys].sort((a, b) => b - a);
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = filters.q.trim().toLowerCase();
    const wantedLocations = locationIdsFor(filters.location, data.structure);
    return data.incidents.filter((i) => {
      if (!matchesLocations(i.locations, wantedLocations, filters.location?.exclusively)) return false;
      if (q && ![i.description, i.causes, i.consequence, i.reference, i.refLabel].some((t) => t?.toLowerCase().includes(q))) return false;
      if (filters.exposure && i.exposure !== filters.exposure) return false;
      if (filters.owner && i.owner !== filters.owner) return false;
      if (filters.type && i.type !== filters.type) return false;
      if (filters.status && i.status !== filters.status) return false;
      if (filters.from && i.year < Number(filters.from)) return false;
      if (filters.to && i.year > Number(filters.to)) return false;
      if (filters.scenario === "none" && i.scenario) return false;
      if (filters.scenario && filters.scenario !== "none" && i.scenario !== filters.scenario) return false;
      return true;
    });
  }, [data, filters]);

  const stats = useMemo(() => {
    const claims = filtered.filter((i) => i.type === "claim");
    return {
      count: filtered.length,
      incurred: claims.reduce((s, i) => s + i.incurredLoss, 0),
      retained: claims.reduce((s, i) => s + i.retainedLoss, 0),
      open: claims.filter((i) => i.status === "open").length,
      reserves: claims.filter((i) => i.status === "open").reduce((s, i) => s + i.lossReserves, 0),
      nearMisses: filtered.filter((i) => i.type === "near_miss").length,
      unlinked: filtered.filter((i) => !i.scenario).length,
    };
  }, [filtered]);

  const activeFilters = Object.values(filters).filter(Boolean).length;
  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch }));

  const onSave = async (id, payload) => {
    const { incident } = await api(id ? `/api/incidents/${id}${query}` : `/api/incidents${query}`, {
      method: id ? "PUT" : "POST",
      body: payload,
    });
    setData((d) => {
      const exists = d.incidents.some((i) => i.id === incident.id);
      const list = exists ? d.incidents.map((i) => (i.id === incident.id ? incident : i)) : [incident, ...d.incidents];
      return { ...d, incidents: list.sort((a, b) => b.dateIncurred.localeCompare(a.dateIncurred) || b.ref - a.ref) };
    });
    setEditing(null);
    setNotice(id ? `${incident.refLabel} saved` : `${incident.refLabel} registered`);
  };

  const onDelete = async (i) => {
    try {
      await api(`/api/incidents/${i.id}${query}`, { method: "DELETE" });
      setData((d) => ({ ...d, incidents: d.incidents.filter((x) => x.id !== i.id) }));
      setNotice(`${i.refLabel} deleted`);
    } catch (e) {
      setError(e.message);
    }
    setEditing(null);
  };

  const startNew = () =>
    setEditing(newIncident({ ownerId: user.id, scenario: scenarios.find((s) => s.id === filters.scenario) }));

  const companyName = superadmin ? companies?.find((c) => c.id === companyId)?.name : user.company?.name;
  const yearOptions = years.map((y) => <option key={y} value={y}>{y}</option>);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">{companyName ?? " "}</p>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Incidents</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Register claims, near misses and successes, and follow up open claims and what they cost.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          {superadmin && (
            <label className="w-full sm:w-56">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Company</span>
              <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={!companies}>
                {!companies && <option>Loading…</option>}
                {companies?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? "" : " (disabled)"}</option>)}
              </Select>
            </label>
          )}
          {data?.canEdit && <Button onClick={startNew}>+ Register incident</Button>}
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1"><Alert>{error}</Alert></div>
          <Button variant="secondary" size="sm" onClick={load}>Try again</Button>
        </div>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {superadmin && companies?.length === 0 && <Alert tone="info">Create a company first.</Alert>}
      {!data && !error && !(superadmin && companies?.length === 0) && (
        <div className="animate-pulse space-y-4" aria-hidden="true">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-lg bg-slate-200" />)}</div>
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 rounded-lg bg-slate-200" />)}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Incidents" value={stats.count} sub={activeFilters ? "Matching the filters" : "Registered"} />
            <Stat label="Incurred loss" value={formatCompact(stats.incurred)} sub={`${currency()} ${formatMoney(stats.retained)} retained`} tone={stats.incurred ? "text-red-700" : ""} />
            <Stat label="Open claims" value={stats.open} sub={stats.open ? `${currency()} ${formatCompact(stats.reserves)} in reserves` : "None open"} />
            <Stat label="Not linked" value={stats.unlinked} sub={`${stats.nearMisses} near miss${stats.nearMisses === 1 ? "" : "es"}`} tone={stats.unlinked ? "text-amber-600" : "text-emerald-600"} />
          </div>

          <div className="space-y-3 rounded-lg bg-white p-3 shadow-sm ring-1 ring-slate-200 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 basis-56">
                <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true">
                  <path fill="currentColor" d="M8.5 3a5.5 5.5 0 0 1 4.38 8.82l3.65 3.65a.75.75 0 1 1-1.06 1.06l-3.65-3.65A5.5 5.5 0 1 1 8.5 3Zm0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
                </svg>
                <Input type="search" value={filters.q} onChange={(e) => setFilter({ q: e.target.value })} placeholder="Search incidents…" className="pl-9" />
              </div>
              <Button variant="secondary" className="lg:hidden" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
                Filters{activeFilters ? ` (${activeFilters})` : ""}
              </Button>
              <div className="inline-flex rounded-md bg-slate-100 p-1 ring-1 ring-slate-200" role="group" aria-label="View">
                {[["list", "List"], ["chart", "Chart"]].map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}
                    className={cx("rounded px-3 py-1.5 text-sm font-medium", view === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600")}>
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className={cx("gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7", showFilters ? "grid" : "hidden lg:grid")}>
              <Select value={filters.exposure} onChange={(e) => setFilter({ exposure: e.target.value })} aria-label="Risk exposure" className="xl:col-span-2">
                <option value="">All exposures</option>
                {strategy.exposures.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
              </Select>
              <Select value={filters.owner} onChange={(e) => setFilter({ owner: e.target.value })} aria-label="Owner">
                <option value="">All owners</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
              <Select value={filters.type} onChange={(e) => setFilter({ type: e.target.value })} aria-label="Incident type">
                <option value="">All types</option>
                {INCIDENT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </Select>
              <Select value={filters.status} onChange={(e) => setFilter({ status: e.target.value })} aria-label="Status">
                <option value="">Any status</option>
                {INCIDENT_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label} claims</option>)}
              </Select>
              <div className="grid grid-cols-2 gap-2 xl:col-span-2">
                <Select value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} aria-label="Year from">
                  <option value="">From year</option>
                  {yearOptions}
                </Select>
                <Select value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} aria-label="Year to">
                  <option value="">To year</option>
                  {yearOptions}
                </Select>
              </div>
              {data.structure.locations.length > 0 && (
                <div className="sm:col-span-2 lg:col-span-2 xl:col-span-3">
                  <LocationFilter value={filters.location} structure={data.structure} onChange={(location) => setFilter({ location })} />
                </div>
              )}
              <Select value={filters.scenario} onChange={(e) => setFilter({ scenario: e.target.value })} aria-label="Risk scenario" className={data.structure.locations.length ? "sm:col-span-2 lg:col-span-2 xl:col-span-4" : "sm:col-span-2 lg:col-span-4 xl:col-span-7"}>
                <option value="">Any risk scenario</option>
                <option value="none">Not linked to a scenario</option>
                {scenarios.map((s) => <option key={s.id} value={s.id}>{s.refLabel} · {s.description.slice(0, 80)}</option>)}
              </Select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-slate-500">
                Showing <strong className="text-slate-900">{filtered.length}</strong> of {data.incidents.length}
              </span>
              {activeFilters > 0 && (
                <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="text-brand-600 hover:underline">Clear filters</button>
              )}
            </div>
          </div>

          {view === "chart" && <IncidentYearChart incidents={filtered} />}

          {data.incidents.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <h2 className="text-lg font-semibold text-slate-900">No incidents registered</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                Record claims, near misses and successes as they happen, and link them to the risk scenarios they belong to.
              </p>
              {data.canEdit && <Button className="mt-5" onClick={startNew}>+ Register the first incident</Button>}
            </div>
          ) : filtered.length === 0 ? (
            <p className="rounded-lg bg-white py-10 text-center text-sm text-slate-500 ring-1 ring-slate-200">No incidents match these filters.</p>
          ) : (
            view === "list" && (
              <IncidentTable incidents={filtered} exposureName={exposureName} personName={personName} scenarioRef={scenarioRef} onOpen={setEditing} />
            )
          )}

          {!data.canEdit && <p className="text-center text-xs text-slate-400">You have read-only access.</p>}
        </>
      )}

      {editing && strategy && (
        <IncidentEditor
          key={editing.id ?? "new"}
          initial={editing}
          strategy={strategy}
          people={people}
          scenarios={scenarios}
          structure={data.structure}
          canEdit={data.canEdit}
          companyParam={superadmin && companyId ? `&company=${encodeURIComponent(companyId)}` : ""}
          onSave={onSave}
          onDelete={onDelete}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
