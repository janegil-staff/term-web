// src/components/analytics/AnalyticsWorkspace.jsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Select } from "@/components/ui";
import { cx } from "@/components/assessment/fields";
import { api } from "@/lib/api";
import { defaultCompanyId, rememberCompany } from "@/lib/companyPick";
import { formatCompact, formatMoney } from "@/lib/format";
import { BiaEditor, newBia } from "./BiaEditor";
import { CorrelationEditor, newCorrelation } from "./CorrelationEditor";
import { SimulationPanel } from "./SimulationPanel";
import { currency } from "@/lib/currency";
import { locationIdsFor, matchesLocations } from "@/lib/locations";
import { LocationFilter } from "@/components/company/LocationPicker";

const TABS = [
  { key: "bia", label: "Business impact" },
  { key: "correlations", label: "Correlations" },
  { key: "simulation", label: "Monte Carlo" },
];

function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx("mt-1.5 text-xl font-semibold tabular-nums sm:text-2xl", tone)}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function AnalyticsWorkspace({ user, initialCompany }) {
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
  const [exposure, setExposure] = useState("");
  const [location, setLocation] = useState(null);
  const [tab, setTab] = useState("bia");
  const [editingBia, setEditingBia] = useState(null);
  const [editingCorrelation, setEditingCorrelation] = useState(null);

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
  const companyParam = superadmin && companyId ? `&company=${encodeURIComponent(companyId)}` : "";

  const load = useCallback(async () => {
    if (superadmin && !companyId) return;
    setError("");
    try {
      setData(await api(`/api/analytics${query}`));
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

  const exposureName = useCallback((k) => data?.strategy.exposures.find((e) => e.key === k)?.name ?? k, [data]);
  const personName = useCallback((id) => data?.people.find((p) => p.id === id)?.name ?? null, [data]);
  const scenarioById = useMemo(() => new Map((data?.scenarios ?? []).map((s) => [s.id, s])), [data]);

  const view = useMemo(() => {
    if (!data) return null;
    const wanted = locationIdsFor(location, data.structure);
    const keep = (x) => (!exposure || x.exposure === exposure) && matchesLocations(x.locations, wanted, location?.exclusively);
    const scenarios = data.scenarios.filter(keep);
    const ids = new Set(scenarios.map((s) => s.id));
    const filtered = Boolean(exposure || wanted);
    return {
      bias: data.bias.filter(keep),
      scenarios,
      correlations: filtered ? data.correlations.filter((c) => ids.has(c.scenarioA) || ids.has(c.scenarioB)) : data.correlations,
    };
  }, [data, exposure, location]);

  /* ---------- BIA actions ---------- */

  const putBia = (bia) =>
    setData((d) => ({ ...d, bias: d.bias.some((b) => b.id === bia.id) ? d.bias.map((b) => (b.id === bia.id ? bia : b)) : [bia, ...d.bias] }));

  const saveBia = async (id, payload) => {
    const { bia } = await api(id ? `/api/analytics/bia/${id}${query}` : `/api/analytics/bia${query}`, { method: id ? "PUT" : "POST", body: payload });
    putBia(bia);
    return bia;
  };

  const onSaveBia = async (id, payload) => {
    const bia = await saveBia(id, payload);
    setEditingBia(null);
    setNotice(`${bia.refLabel} saved`);
  };

  const onCreateScenario = async (id, payload) => {
    const saved = await saveBia(id, payload);
    const { bia, scenario } = await api(`/api/analytics/bia/${saved.id}/scenario${query}`, { method: "POST" });
    putBia(bia);
    await load(); // the new scenario joins the lists used by correlations and the simulation
    setEditingBia(null);
    setNotice(`${bia.refLabel} saved and ${scenario.refLabel} created — rate its probability and severity under Assessment & Treatment`);
  };

  const onDeleteBia = async (b) => {
    try {
      await api(`/api/analytics/bia/${b.id}${query}`, { method: "DELETE" });
      setData((d) => ({ ...d, bias: d.bias.filter((x) => x.id !== b.id) }));
      setNotice(`${b.refLabel} deleted`);
    } catch (e) {
      setError(e.message);
    }
    setEditingBia(null);
  };

  /* ---------- correlation actions ---------- */

  const onSaveCorrelation = async (id, payload) => {
    const { correlation } = await api(id ? `/api/analytics/correlations/${id}${query}` : `/api/analytics/correlations${query}`, {
      method: id ? "PUT" : "POST",
      body: payload,
    });
    setData((d) => ({
      ...d,
      correlations: d.correlations.some((c) => c.id === correlation.id)
        ? d.correlations.map((c) => (c.id === correlation.id ? correlation : c))
        : [...d.correlations, correlation],
    }));
    setEditingCorrelation(null);
    setNotice(`“${correlation.name}” saved`);
  };

  const onDeleteCorrelation = async (c) => {
    try {
      await api(`/api/analytics/correlations/${c.id}${query}`, { method: "DELETE" });
      setData((d) => ({ ...d, correlations: d.correlations.filter((x) => x.id !== c.id) }));
      setNotice(`“${c.name}” deleted`);
    } catch (e) {
      setError(e.message);
    }
    setEditingCorrelation(null);
  };

  const companyName = superadmin ? companies?.find((c) => c.id === companyId)?.name : user.company?.name;
  const totalBi = view?.bias.reduce((s, b) => s + b.biLoss, 0) ?? 0;

  return (
    <div className="space-y-6">
      {/* Title left, compact filters on the same line to the right (desktop); filters wrap below on smaller screens */}
      <div className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-brand-600">{companyName ?? " "}</p>
            <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Analytics</h1>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end lg:shrink-0">
            {superadmin && (
              <label className="min-w-0 sm:flex-1 lg:w-44 lg:flex-none">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Company</span>
                <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={!companies}>
                  {!companies && <option>Loading…</option>}
                  {companies?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? "" : " (disabled)"}</option>)}
                </Select>
              </label>
            )}
            {data && (
              <label className="min-w-0 sm:flex-1 lg:w-44 lg:flex-none">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Risk exposure</span>
                <Select value={exposure} onChange={(e) => setExposure(e.target.value)}>
                  <option value="">All exposures</option>
                  {data.strategy.exposures.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
                </Select>
              </label>
            )}
            {data?.structure.locations.length > 0 && (
              <div className="min-w-0 sm:flex-1 lg:w-60 lg:flex-none">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Location</span>
                <LocationFilter value={location} structure={data.structure} onChange={setLocation} />
              </div>
            )}
          </div>
        </div>
        <p className="max-w-2xl text-sm text-slate-500">
          What disruptions cost over time, how risks trigger each other, and how bad a year can get.
        </p>
      </div>

      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1"><Alert>{error}</Alert></div>
          <Button variant="secondary" size="sm" onClick={load}>Try again</Button>
        </div>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {!data && !error && (
        <div className="animate-pulse space-y-4" aria-hidden="true">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-lg bg-slate-200" />)}</div>
          <div className="h-80 rounded-lg bg-slate-200" />
        </div>
      )}

      {data && view && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Impact analyses" value={view.bias.length} sub={`${view.bias.filter((b) => !b.scenario).length} without a risk scenario`} />
            <Stat label="Total BI loss" value={formatCompact(totalBi)} sub={`${currency()}, all analyses`} tone={totalBi ? "text-red-700" : ""} />
            <Stat label="Correlations" value={view.correlations.length} sub="Between risk scenarios" />
            <Stat label="Risk scenarios" value={view.scenarios.length} sub="Used in the simulation" />
          </div>

          <div role="tablist" aria-label="Analytics sections" className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-1 sm:inline-flex">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={cx("rounded-md px-2 py-2 text-sm font-medium sm:px-4", tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900")}>
                {t.label}
              </button>
            ))}
          </div>

          <div role="tabpanel">
            {tab === "bia" && (
              <Card
                title="Business impact analysis"
                description="How long a disruption lasts, how much of the business it takes, and what it costs."
                actions={data.canEdit && (
                  <Button size="sm" onClick={() => setEditingBia(newBia({ ownerId: user.id, exposure: exposure || "business_interruption" }))}>
                    + New analysis
                  </Button>
                )}
              >
                {view.bias.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">No business impact analyses yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {view.bias.map((b) => {
                      const linked = b.scenario ? scenarioById.get(b.scenario) : null;
                      return (
                        <li key={b.id}>
                          <button type="button" onClick={() => setEditingBia(b)} className="grid w-full gap-1 py-3 text-left hover:bg-slate-50 sm:grid-cols-[6rem_1fr_9rem_6rem_9rem] sm:items-center sm:gap-3 sm:px-2">
                            <span className="font-mono text-xs font-semibold text-slate-500">{b.refLabel}</span>
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-slate-900">{b.description || <span className="italic text-slate-400">No description</span>}</span>
                              <span className="block truncate text-xs text-slate-500">
                                {exposureName(b.exposure)}{personName(b.owner) ? ` · ${personName(b.owner)}` : ""}
                              </span>
                            </span>
                            <span className="text-xs">
                              {linked ? <span className="font-mono text-slate-600">{linked.refLabel}</span> : <span className="text-amber-600">No risk scenario</span>}
                            </span>
                            <span className="text-sm text-slate-600 tabular-nums">{b.periodMonths} months</span>
                            <span className="text-right font-semibold tabular-nums text-red-700 sm:text-right">{formatMoney(b.biLoss)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            )}

            {tab === "correlations" && (
              <Card
                title="Risk scenario correlations"
                description="When one scenario makes another more likely — used by the simulation when correlations are on."
                actions={data.canEdit && data.scenarios.length >= 2 && (
                  <Button size="sm" onClick={() => setEditingCorrelation(newCorrelation(data.scenarios))}>+ New correlation</Button>
                )}
              >
                {data.scenarios.length < 2 && <Alert tone="info">You need at least two risk scenarios to add a correlation.</Alert>}
                {view.correlations.length === 0 ? (
                  data.scenarios.length >= 2 && <p className="py-8 text-center text-sm text-slate-500">No correlations yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {view.correlations.map((c) => {
                      const a = scenarioById.get(c.scenarioA);
                      const b = scenarioById.get(c.scenarioB);
                      return (
                        <li key={c.id}>
                          <button type="button" onClick={() => setEditingCorrelation(c)} className="w-full py-3 text-left hover:bg-slate-50 sm:px-2">
                            <div className="font-medium text-slate-900">{c.name}</div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
                              <span className="font-mono text-xs">{a?.refLabel}</span>
                              <span className="truncate">{a?.description?.slice(0, 40)}</span>
                              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                                → {Math.round(c.aToB * 100)}% · ← {Math.round(c.bToA * 100)}%
                              </span>
                              <span className="font-mono text-xs">{b?.refLabel}</span>
                              <span className="truncate">{b?.description?.slice(0, 40)}</span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            )}

            {tab === "simulation" && (
              <SimulationPanel scenarios={view.scenarios} correlations={view.correlations} probabilities={data.strategy.probabilities} />
            )}
          </div>

          {!data.canEdit && <p className="text-center text-xs text-slate-400">You have read-only access.</p>}
        </>
      )}

      {editingBia && data && (
        <BiaEditor
          key={editingBia.id ?? "new"}
          initial={editingBia}
          strategy={data.strategy}
          people={data.people}
          scenarios={data.scenarios}
          structure={data.structure}
          canEdit={data.canEdit}
          companyParam={companyParam}
          onSave={onSaveBia}
          onCreateScenario={onCreateScenario}
          onDelete={onDeleteBia}
          onClose={() => setEditingBia(null)}
        />
      )}
      {editingCorrelation && data && (
        <CorrelationEditor
          key={editingCorrelation.id ?? "new"}
          initial={editingCorrelation}
          scenarios={data.scenarios}
          canEdit={data.canEdit}
          onSave={onSaveCorrelation}
          onDelete={onDeleteCorrelation}
          onClose={() => setEditingCorrelation(null)}
        />
      )}
    </div>
  );
}
