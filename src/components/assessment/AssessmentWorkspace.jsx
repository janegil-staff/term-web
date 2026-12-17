// src/components/assessment/AssessmentWorkspace.jsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Input, Select } from "@/components/ui";
import { levelMap } from "@/components/strategy/shared";
import { api } from "@/lib/api";
import { defaultCompanyId, rememberCompany } from "@/lib/companyPick";
import { POTENTIAL_EFFECTS } from "@/lib/assessmentOptions";
import { formatCompact, formatMoney } from "@/lib/format";
import { locationIdsFor, matchesLocations } from "@/lib/locations";
import { LocationFilter } from "@/components/company/LocationPicker";
import { cx } from "./fields";
import { ScenarioEditor, newScenario } from "./ScenarioEditor";
import { ScenarioHeatmap, ScenarioTable } from "./ScenarioViews";
import { currency } from "@/lib/currency";

const EMPTY_FILTERS = { q: "", exposure: "", owner: "", effect: "", level: "", levelMode: "eq", recs: "", location: null, cell: null };

function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx("mt-1.5 text-xl font-semibold tabular-nums sm:text-2xl", tone)}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-hidden="true">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-lg bg-slate-200" />)}
      </div>
      <div className="h-12 rounded-lg bg-slate-200" />
      {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-lg bg-slate-200" />)}
    </div>
  );
}

export function AssessmentWorkspace({ user, initialCompany, initialScenario = "" }) {
  const superadmin = user.role === "superadmin";
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState(superadmin ? initialCompany : user.company?.id ?? "");
  // Superadmins: remember the company so it stays picked across pages
  useEffect(() => {
    if (superadmin && companyId) rememberCompany(user, companyId);
  }, [superadmin, companyId, user]);
  const [data, setData] = useState(null); // { scenarios, strategy, people, canEdit }
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState("list");
  const [showRecs, setShowRecs] = useState(false);
  const [sort, setSort] = useState({ field: "ref", dir: "desc" });
  const [editing, setEditing] = useState(null); // scenario open in the editor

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
      setData(await api(`/api/scenarios${query}`));
    } catch (e) {
      setError(e.message);
    }
  }, [query, superadmin, companyId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  // Opened from an incident: show that scenario straight away
  const [openedInitial, setOpenedInitial] = useState(false);
  useEffect(() => {
    if (!data || openedInitial || !initialScenario) return;
    setOpenedInitial(true);
    const found = data.scenarios.find((s) => s.id === initialScenario);
    if (found) setEditing(found);
  }, [data, openedInitial, initialScenario]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const strategy = data?.strategy;
  const levels = useMemo(() => (strategy ? levelMap(strategy.riskLevels) : new Map()), [strategy]);
  const people = data?.people ?? [];
  const exposureName = useCallback((key) => strategy?.exposures.find((e) => e.key === key)?.name ?? key, [strategy]);
  const personName = useCallback((id) => people.find((p) => p.id === id)?.name ?? null, [people]);

  const { filtered, beforeCell } = useMemo(() => {
    if (!data) return { filtered: [], beforeCell: [] };
    const q = filters.q.trim().toLowerCase();
    const rank = (k) => levels.get(k)?.rank ?? -1;
    const wanted = filters.level ? rank(filters.level) : null;
    const wantedLocations = locationIdsFor(filters.location, data.structure);
    const list = data.scenarios.filter((s) => {
      if (!matchesLocations(s.locations, wantedLocations, filters.location?.exclusively)) return false;
      if (q && ![s.description, s.causes, s.impact, s.refLabel].some((t) => t?.toLowerCase().includes(q))) return false;
      if (filters.exposure && s.exposure !== filters.exposure) return false;
      if (filters.owner && s.owner !== filters.owner) return false;
      if (filters.effect && s.potentialEffect !== filters.effect) return false;
      if (wanted != null) {
        const r = rank(s.currentLevel);
        if (filters.levelMode === "eq" && r !== wanted) return false;
        if (filters.levelMode === "lte" && r > wanted) return false;
        if (filters.levelMode === "gte" && r < wanted) return false;
      }
      const recs = s.recommendations;
      if (filters.recs === "with" && !recs.length) return false;
      if (filters.recs === "without" && recs.length) return false;
      if (filters.recs === "open" && !recs.some((r) => r.status === "assigned")) return false;
      if (filters.recs === "done" && !(recs.length && recs.every((r) => r.status !== "assigned"))) return false;
      return true;
    });
    const inCell = filters.cell
      ? list.filter((s) => s.probability === filters.cell.probability && s.severity === filters.cell.severity)
      : list;
    const value = {
      ref: (s) => s.ref,
      eal: (s) => s.expectedAnnualLoss,
      level: (s) => rank(s.currentLevel) * 1e15 + s.expectedAnnualLoss,
    }[sort.field];
    const sorted = [...inCell].sort((a, b) => (sort.dir === "asc" ? value(a) - value(b) : value(b) - value(a)));
    return { filtered: sorted, beforeCell: list };
  }, [data, filters, sort, levels]);

  const stats = useMemo(() => {
    if (!data) return null;
    const all = data.scenarios;
    const openRecs = all.flatMap((s) => s.recommendations.filter((r) => r.status === "assigned"));
    return {
      count: all.length,
      eal: all.reduce((sum, s) => sum + s.expectedAnnualLoss, 0),
      above: all.filter((s) => s.aboveTolerance).length,
      openRecs: openRecs.length,
      openNpv: openRecs.reduce((sum, r) => sum + Math.max(0, r.npv), 0),
    };
  }, [data]);

  const activeFilters = Object.entries(filters).filter(([k, v]) => k !== "levelMode" && v).length;
  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const onSort = (field) => setSort((s) => ({ field, dir: s.field === field && s.dir === "desc" ? "asc" : "desc" }));

  /* ---------- editor actions ---------- */

  const replaceScenario = (saved) =>
    setData((d) => {
      const exists = d.scenarios.some((s) => s.id === saved.id);
      return { ...d, scenarios: exists ? d.scenarios.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...d.scenarios] };
    });

  const onSave = async (id, payload) => {
    const { scenario } = await api(id ? `/api/scenarios/${id}${query}` : `/api/scenarios${query}`, {
      method: id ? "PUT" : "POST",
      body: payload,
    });
    replaceScenario(scenario);
    setEditing(null);
    setNotice(id ? `${scenario.refLabel} saved` : `${scenario.refLabel} created`);
  };

  const onDuplicate = async (s) => {
    try {
      const { scenario } = await api(`/api/scenarios/${s.id}/duplicate${query}`, { method: "POST" });
      replaceScenario(scenario);
      setEditing(scenario);
      setNotice(`${s.refLabel} copied to ${scenario.refLabel}`);
    } catch (e) {
      setError(e.message);
    }
  };

  const onDelete = async (s) => {
    try {
      await api(`/api/scenarios/${s.id}${query}`, { method: "DELETE" });
      setData((d) => ({ ...d, scenarios: d.scenarios.filter((x) => x.id !== s.id) }));
      setEditing(null);
      setNotice(`${s.refLabel} deleted`);
    } catch (e) {
      setError(e.message);
      setEditing(null);
    }
  };

  const companyName = superadmin ? companies?.find((c) => c.id === companyId)?.name : user.company?.name;
  const filterSelects = strategy && (
    <>
      <Select value={filters.exposure} onChange={(e) => setFilter({ exposure: e.target.value })} aria-label="Risk exposure">
        <option value="">All exposures</option>
        {strategy.exposures.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
      </Select>
      <Select value={filters.owner} onChange={(e) => setFilter({ owner: e.target.value })} aria-label="Owner">
        <option value="">All owners</option>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>
      <Select value={filters.effect} onChange={(e) => setFilter({ effect: e.target.value })} aria-label="Potential effect">
        <option value="">Hazard &amp; speculative</option>
        {POTENTIAL_EFFECTS.map((p) => <option key={p.key} value={p.key}>{p.label} only</option>)}
      </Select>
      <div className="flex gap-1">
        <Select value={filters.level} onChange={(e) => setFilter({ level: e.target.value })} aria-label="Current risk level" className="min-w-0 flex-1">
          <option value="">All risk levels</option>
          {[...strategy.riskLevels].reverse().map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
        </Select>
        {filters.level && (
          <Select value={filters.levelMode} onChange={(e) => setFilter({ levelMode: e.target.value })} aria-label="Level match" className="w-28 shrink-0">
            <option value="eq">Exactly</option>
            <option value="gte">& higher</option>
            <option value="lte">& lower</option>
          </Select>
        )}
      </div>
      <Select value={filters.recs} onChange={(e) => setFilter({ recs: e.target.value })} aria-label="Recommendations">
        <option value="">Any recommendations</option>
        <option value="with">With recommendations</option>
        <option value="without">Without recommendations</option>
        <option value="open">With open recommendations</option>
        <option value="done">All recommendations closed</option>
      </Select>
      {data.structure.locations.length > 0 && (
        <div className="sm:col-span-2 lg:col-span-2">
          <LocationFilter value={filters.location} structure={data.structure} onChange={(location) => setFilter({ location })} />
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">{companyName ?? " "}</p>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Assessment &amp; Treatment</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Register risk scenarios, estimate what they could cost, and plan recommendations that bring them within your risk appetite.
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
          {data?.canEdit && (
            <Button onClick={() => setEditing(newScenario(strategy, user.id))}>+ New risk scenario</Button>
          )}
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
      {!data && !error && !(superadmin && companies?.length === 0) && <Skeleton />}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Risk scenarios" value={stats.count} sub="Registered" />
            <Stat label="Expected annual loss" value={formatCompact(stats.eal)} sub={`${currency()} ${formatMoney(stats.eal)} in total`} />
            <Stat label="Above tolerance" value={stats.above} tone={stats.above ? "text-red-600" : "text-emerald-600"} sub="Need treatment" />
            <Stat label="Open recommendations" value={stats.openRecs} sub={stats.openRecs ? `${currency()} ${formatCompact(stats.openNpv)} positive NPV` : "Nothing assigned"} />
          </div>

          {/* Toolbar */}
          <div className="space-y-3 rounded-lg bg-white p-3 shadow-sm ring-1 ring-slate-200 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 basis-56">
                <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true">
                  <path fill="currentColor" d="M8.5 3a5.5 5.5 0 0 1 4.38 8.82l3.65 3.65a.75.75 0 1 1-1.06 1.06l-3.65-3.65A5.5 5.5 0 1 1 8.5 3Zm0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
                </svg>
                <Input type="search" value={filters.q} onChange={(e) => setFilter({ q: e.target.value })} placeholder="Search descriptions…" className="pl-9" />
              </div>
              <Button variant="secondary" className="lg:hidden" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
                Filters{activeFilters ? ` (${activeFilters})` : ""}
              </Button>
              <div className="inline-flex rounded-md bg-slate-100 p-1 ring-1 ring-slate-200" role="group" aria-label="View">
                {[["list", "List"], ["matrix", "Matrix"]].map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={view === k}
                    onClick={() => setView(k)}
                    className={cx("rounded px-3 py-1.5 text-sm font-medium", view === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600")}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className={cx("grid gap-2 sm:grid-cols-2 lg:grid-cols-5", showFilters ? "grid" : "hidden lg:grid")}>{filterSelects}</div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-slate-500">
                Showing <strong className="text-slate-900">{filtered.length}</strong> of {data.scenarios.length}
                {filters.cell && (
                  <button type="button" onClick={() => setFilter({ cell: null })} className="ml-2 rounded-full bg-slate-900 px-2 py-0.5 text-xs text-white">
                    {strategy.probabilities.find((p) => p.key === filters.cell.probability)?.label} × {strategy.severities.find((s) => s.key === filters.cell.severity)?.label} ✕
                  </button>
                )}
              </span>
              <div className="flex items-center gap-4">
                {activeFilters > 0 && (
                  <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="text-brand-600 hover:underline">Clear filters</button>
                )}
                <label className="flex cursor-pointer items-center gap-2 text-slate-600">
                  <input type="checkbox" checked={showRecs} onChange={(e) => setShowRecs(e.target.checked)} className="size-4 accent-brand-600" />
                  Show recommendations
                </label>
              </div>
            </div>
          </div>

          {view === "matrix" && (
            <ScenarioHeatmap
              scenarios={beforeCell}
              strategy={strategy}
              levels={levels}
              selected={filters.cell}
              onSelect={(cell) => setFilter({ cell })}
            />
          )}

          {data.scenarios.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <h2 className="text-lg font-semibold text-slate-900">No risk scenarios yet</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                A risk scenario describes something that could go wrong, how likely it is, and what it would cost.
              </p>
              {data.canEdit && (
                <Button className="mt-5" onClick={() => setEditing(newScenario(strategy, user.id))}>+ Add the first scenario</Button>
              )}
            </div>
          ) : filtered.length === 0 ? (
            <p className="rounded-lg bg-white py-10 text-center text-sm text-slate-500 ring-1 ring-slate-200">No scenarios match these filters.</p>
          ) : (
            <ScenarioTable
              scenarios={filtered}
              levels={levels}
              exposureName={exposureName}
              personName={personName}
              showRecs={showRecs}
              sort={sort}
              onSort={onSort}
              onOpen={(s) => setEditing(s)}
            />
          )}

          {!data.canEdit && <p className="text-center text-xs text-slate-400">You have read-only access.</p>}
        </>
      )}

      {editing && strategy && (
        <ScenarioEditor
          key={editing.id ?? "new"}
          initial={editing}
          strategy={strategy}
          people={people}
          structure={data.structure}
          canEdit={data.canEdit}
          companyParam={superadmin && companyId ? `&company=${encodeURIComponent(companyId)}` : ""}
          onSave={onSave}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
