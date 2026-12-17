// src/components/financing/FinancingWorkspace.jsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Input, Select } from "@/components/ui";
import { NumberInput, cx } from "@/components/assessment/fields";
import { LineChart, SERIES_COLORS } from "@/components/charts/LineChart";
import { Pencil } from "@/components/strategy/shared";
import { api } from "@/lib/api";
import { defaultCompanyId, rememberCompany } from "@/lib/companyPick";
import { INCIDENT_STATUSES } from "@/lib/assessmentOptions";
import { lossForecast, lossHistory } from "@/lib/financingMath";
import { formatCompact, formatMoney, formatNumber } from "@/lib/format";
import { LossFactorTable } from "./LossFactorTable";
import { currency } from "@/lib/currency";
import { locationIdsFor, matchesLocations } from "@/lib/locations";
import { LocationFilter } from "@/components/company/LocationPicker";

const TABS = [
  { key: "history", label: "Loss history" },
  { key: "forecast", label: "Loss forecasting" },
  { key: "factors", label: "Loss factors" },
];
const EMPTY_FILTERS = { q: "", exposure: "", owner: "", status: "", from: "", to: "", location: null };
const deductibleLabel = (d) => (d == null ? "No limit" : formatMoney(d));

function Stat({ label, value, sub, tone }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx("mt-1.5 text-xl font-semibold tabular-nums sm:text-2xl", tone)}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function ViewToggle({ value, onChange }) {
  return (
    <div className="inline-flex rounded-md bg-slate-100 p-1 ring-1 ring-slate-200" role="group" aria-label="View">
      {[["table", "Table"], ["chart", "Chart"]].map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}
          className={cx("rounded px-3 py-1 text-sm font-medium", value === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600")}>
          {l}
        </button>
      ))}
    </div>
  );
}

/* ---------- Loss history ---------- */

function HistorySection({ rows, from, to }) {
  const [view, setView] = useState("table");
  const total = rows.reduce(
    (t, r) => ({ count: t.count + r.count, paid: t.paid + r.paid, reserves: t.reserves + r.reserves, incurred: t.incurred + r.incurred, ultimate: t.ultimate + r.ultimate }),
    { count: 0, paid: 0, reserves: 0, incurred: 0, ultimate: 0 }
  );
  return (
    <Card title={`Loss history ${from}–${to}`} description="Claims by accident year, developed to their expected final cost." actions={<ViewToggle value={view} onChange={setView} />}>
      {view === "chart" ? (
        <LineChart
          xLabels={rows.map((r) => String(r.year))}
          series={[
            { name: "Paid losses", color: SERIES_COLORS[0], values: rows.map((r) => r.paid) },
            { name: "Loss reserves", color: SERIES_COLORS[1], values: rows.map((r) => r.reserves) },
            { name: "Incurred loss", color: SERIES_COLORS[2], values: rows.map((r) => r.incurred) },
            { name: "Ultimate loss", color: SERIES_COLORS[3], values: rows.map((r) => r.ultimate) },
          ]}
          format={formatCompact}
          yLabel={`${currency()}`}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
          <table className="w-full min-w-[46rem] text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wide whitespace-nowrap text-slate-600 uppercase">
              <tr className="text-right">
                <th className="px-3 py-2.5 text-left">Year</th>
                <th className="px-3 py-2.5">Losses</th>
                <th className="px-3 py-2.5">Paid</th>
                <th className="px-3 py-2.5">Reserves</th>
                <th className="px-3 py-2.5">Incurred</th>
                <th className="px-3 py-2.5">Dev. factor</th>
                <th className="px-3 py-2.5">Trend</th>
                <th className="px-3 py-2.5">Ultimate ({currency()})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-right tabular-nums">
              {[...rows].reverse().map((r) => (
                <tr key={r.year} className={r.count ? "" : "text-slate-400"}>
                  <td className="px-3 py-2 text-left font-medium text-slate-900">{r.year}</td>
                  <td className="px-3 py-2">{r.count}</td>
                  <td className="px-3 py-2">{formatMoney(r.paid)}</td>
                  <td className="px-3 py-2">{formatMoney(r.reserves)}</td>
                  <td className="px-3 py-2">{formatMoney(r.incurred)}</td>
                  <td className="px-3 py-2">{formatNumber(r.developmentFactor)}</td>
                  <td className="px-3 py-2">{formatNumber(r.trendFactor)}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">{formatMoney(r.ultimate)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-right font-semibold tabular-nums">
              <tr>
                <td className="px-3 py-2 text-left">Total</td>
                <td className="px-3 py-2">{total.count}</td>
                <td className="px-3 py-2">{formatMoney(total.paid)}</td>
                <td className="px-3 py-2">{formatMoney(total.reserves)}</td>
                <td className="px-3 py-2">{formatMoney(total.incurred)}</td>
                <td colSpan={2} />
                <td className="px-3 py-2">{formatMoney(total.ultimate)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Card>
  );
}

/* ---------- Loss forecasting ---------- */

function ForecastSection({ rows, deductibles, from, to, canEdit, onSaveDeductibles }) {
  const [view, setView] = useState("table");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(deductibles);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSaveDeductibles(draft.filter((d) => Number.isFinite(d)));
      setEditing(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    ["Expected annual retained", "retained"],
    ["Expected annual transferred", "transferred"],
    ["Retained scenario loss", "scenarioRetained"],
    ["Transferred scenario loss", "scenarioTransferred"],
    ["Retained target loss", "targetRetained"],
    ["Transferred target loss", "targetTransferred"],
  ];
  const chartRows = [...rows].reverse(); // smallest deductible first, no limit last

  return (
    <Card
      title={`Loss forecasting ${from}–${to}`}
      description="Expected annual loss split by what a per-claim deductible keeps and what it transfers to insurers — from claim history, current risk scenarios and their recommendation targets."
      actions={
        <>
          {canEdit && !editing && (
            <Button size="sm" variant="secondary" onClick={() => { setDraft(deductibles); setEditing(true); setView("table"); }}>
              <Pencil /> Deductibles
            </Button>
          )}
          {!editing && <ViewToggle value={view} onChange={setView} />}
        </>
      }
    >
      <Alert>{error}</Alert>

      {editing && (
        <div className="mb-4 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
          <div className="mb-2 text-sm font-medium text-slate-700">Per claim deductibles ({currency()})</div>
          <div className="flex flex-wrap items-center gap-2">
            {draft.map((d, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="w-36"><NumberInput aria-label={`Deductible ${i + 1}`} value={d} onChange={(v) => setDraft((s) => s.map((x, xi) => (xi === i ? v : x)))} /></div>
                {draft.length > 1 && (
                  <Button size="sm" variant="ghost" aria-label="Remove deductible" onClick={() => setDraft((s) => s.filter((_, xi) => xi !== i))}>✕</Button>
                )}
              </div>
            ))}
            {draft.length < 8 && <Button size="sm" variant="secondary" onClick={() => setDraft((s) => [...s, 0])}>+ Add</Button>}
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
            <Button size="sm" onClick={save} loading={saving}>Save deductibles</Button>
          </div>
        </div>
      )}

      {view === "chart" && !editing ? (
        <LineChart
          xLabels={chartRows.map((r) => deductibleLabel(r.deductible))}
          series={[
            { name: "Transferred scenario loss", color: SERIES_COLORS[0], values: chartRows.map((r) => r.scenarioTransferred) },
            { name: "Transferred target loss", color: SERIES_COLORS[1], values: chartRows.map((r) => r.targetTransferred) },
            { name: "Transferred loss (history)", color: SERIES_COLORS[2], values: chartRows.map((r) => r.transferred) },
          ]}
          format={formatCompact}
          yLabel={`${currency()} per year`}
          xLabel={`Per claim deductible (${currency()})`}
        />
      ) : (
        <>
          {/* Large screens: one row per deductible */}
          <div className="hidden overflow-x-auto rounded-lg ring-1 ring-slate-200 lg:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <tr className="text-right align-bottom">
                  <th className="px-3 py-2.5 text-left">Deductible</th>
                  {columns.map(([l]) => <th key={l} className="px-3 py-2.5">{l}</th>)}
                  <th className="px-3 py-2.5" title="Retained loss at this deductible ÷ retained loss at the smallest one">ILF scenario</th>
                  <th className="px-3 py-2.5">ILF target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-right tabular-nums">
                {rows.map((r) => (
                  <tr key={String(r.deductible)}>
                    <td className="px-3 py-2 text-left font-semibold text-slate-900">{deductibleLabel(r.deductible)}</td>
                    {columns.map(([l, k]) => (
                      <td key={k} className={cx("px-3 py-2", k.toLowerCase().includes("transferred") && r[k] > 0 && "text-brand-700")}>{formatMoney(r[k])}</td>
                    ))}
                    <td className="px-3 py-2">{formatNumber(r.ilfScenario)}</td>
                    <td className="px-3 py-2">{formatNumber(r.ilfTarget)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones and tablets: one card per deductible */}
          <ul className="space-y-2 lg:hidden">
            {rows.map((r) => (
              <li key={String(r.deductible)} className="rounded-lg p-3 ring-1 ring-slate-200">
                <div className="mb-2 font-semibold text-slate-900">Deductible: {deductibleLabel(r.deductible)}</div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {columns.map(([l, k]) => (
                    <div key={k}>
                      <dt className="text-slate-500">{l}</dt>
                      <dd className="font-medium tabular-nums text-slate-900">{formatMoney(r[k])}</dd>
                    </div>
                  ))}
                  <div>
                    <dt className="text-slate-500">ILF scenario / target</dt>
                    <dd className="font-medium tabular-nums text-slate-900">{formatNumber(r.ilfScenario)} / {formatNumber(r.ilfTarget)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-3 text-xs text-slate-500">
        ILF = increased limit factor: retained loss at the deductible ÷ retained loss at the smallest deductible. Target loss uses each scenario&apos;s
        lowest-cost recommendation that isn&apos;t waived.
      </p>
    </Card>
  );
}

/* ---------- Page ---------- */

export function FinancingWorkspace({ user, initialCompany }) {
  const superadmin = user.role === "superadmin";
  const thisYear = new Date().getFullYear();
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState(superadmin ? initialCompany : user.company?.id ?? "");
  // Superadmins: remember the company so it stays picked across pages
  useEffect(() => {
    if (superadmin && companyId) rememberCompany(user, companyId);
  }, [superadmin, companyId, user]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [tab, setTab] = useState("history");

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
      setData(await api(`/api/financing${query}`));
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

  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const activeFilters = Object.values(filters).filter(Boolean).length;

  // Year range: earliest claim (or this year) to this year, unless filtered
  const allYears = useMemo(() => {
    if (!data) return [];
    const years = data.claims.map((c) => Number(c.dateIncurred.slice(0, 4)));
    const first = Math.min(thisYear, ...years, ...data.financing.lossFactors.map((f) => f.year));
    return Array.from({ length: thisYear - first + 1 }, (_, i) => thisYear - i);
  }, [data, thisYear]);

  const computed = useMemo(() => {
    if (!data) return null;
    const earliestClaim = Math.min(thisYear, ...data.claims.map((c) => Number(c.dateIncurred.slice(0, 4))));
    const from = Number(filters.from) || earliestClaim;
    const to = Number(filters.to) || thisYear;
    const q = filters.q.trim().toLowerCase();
    const wantedLocations = locationIdsFor(filters.location, data.structure);
    const claims = data.claims.filter((c) => {
      if (!matchesLocations(c.locations, wantedLocations, filters.location?.exclusively)) return false;
      const y = Number(c.dateIncurred.slice(0, 4));
      if (y < from || y > to) return false;
      if (q && ![c.description, c.reference, c.refLabel].some((t) => t?.toLowerCase().includes(q))) return false;
      if (filters.exposure && c.exposure !== filters.exposure) return false;
      if (filters.owner && c.owner !== filters.owner) return false;
      if (filters.status && c.status !== filters.status) return false;
      return true;
    });
    const scenarios = data.scenarios.filter((s) => {
      if (!matchesLocations(s.locations, wantedLocations, filters.location?.exclusively)) return false;
      if (q && !s.description?.toLowerCase().includes(q)) return false;
      if (filters.exposure && s.exposure !== filters.exposure) return false;
      if (filters.owner && s.owner !== filters.owner) return false;
      return true;
    });
    const lossFactors = data.financing.lossFactors;
    const history = lossHistory(claims, lossFactors, Math.min(from, to), Math.max(from, to));
    const forecast = lossForecast({
      claims,
      scenarios,
      lossFactors,
      probabilities: data.strategy.probabilities,
      from: Math.min(from, to),
      to: Math.max(from, to),
      deductibles: data.financing.deductibles,
    });
    return { from: Math.min(from, to), to: Math.max(from, to), claims, scenarios, history, forecast };
  }, [data, filters, thisYear]);

  const saveFinancing = async (path, body, message) => {
    const result = await api(`/api/financing/${path}${query}`, { method: path.endsWith("reset") ? "POST" : "PUT", body });
    setData((d) => ({ ...d, financing: result.financing }));
    setNotice(message);
  };

  const companyName = superadmin ? companies?.find((c) => c.id === companyId)?.name : user.company?.name;
  const noLimit = computed?.forecast[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">{companyName ?? " "}</p>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Financing</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            How much loss to keep and how much to insure: claim history developed to final cost, and the expected annual loss at different deductibles.
          </p>
        </div>
        {superadmin && (
          <label className="w-full sm:w-56">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Company</span>
            <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={!companies}>
              {!companies && <option>Loading…</option>}
              {companies?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? "" : " (disabled)"}</option>)}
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
      {!data && !error && (
        <div className="animate-pulse space-y-4" aria-hidden="true">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-lg bg-slate-200" />)}</div>
          <div className="h-80 rounded-lg bg-slate-200" />
        </div>
      )}

      {data && computed && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Claims" value={computed.claims.length} sub={`${computed.from}–${computed.to}`} />
            <Stat label="Ultimate loss" value={formatCompact(computed.history.reduce((s, r) => s + r.ultimate, 0))} sub={`Developed and trended, ${currency()}`} tone="text-red-700" />
            <Stat label="Expected annual loss" value={formatCompact(noLimit.retained)} sub={`Weighted from history, ${currency()}/yr`} />
            <Stat label="Scenario annual loss" value={formatCompact(noLimit.scenarioRetained)} sub={`Target ${formatCompact(noLimit.targetRetained)} ${currency()}/yr`} />
          </div>

          {tab !== "factors" && (
            <div className="space-y-3 rounded-lg bg-white p-3 shadow-sm ring-1 ring-slate-200 sm:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1 basis-56">
                  <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true">
                    <path fill="currentColor" d="M8.5 3a5.5 5.5 0 0 1 4.38 8.82l3.65 3.65a.75.75 0 1 1-1.06 1.06l-3.65-3.65A5.5 5.5 0 1 1 8.5 3Zm0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
                  </svg>
                  <Input type="search" value={filters.q} onChange={(e) => setFilter({ q: e.target.value })} placeholder="Search claims and scenarios…" className="pl-9" />
                </div>
                <Button variant="secondary" className="lg:hidden" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
                  Filters{activeFilters ? ` (${activeFilters})` : ""}
                </Button>
              </div>
              <div className={cx("gap-2 sm:grid-cols-2 lg:grid-cols-5", showFilters ? "grid" : "hidden lg:grid")}>
                <Select value={filters.exposure} onChange={(e) => setFilter({ exposure: e.target.value })} aria-label="Risk exposure">
                  <option value="">All exposures</option>
                  {data.strategy.exposures.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
                </Select>
                <Select value={filters.owner} onChange={(e) => setFilter({ owner: e.target.value })} aria-label="Owner">
                  <option value="">All owners</option>
                  {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
                <Select value={filters.status} onChange={(e) => setFilter({ status: e.target.value })} aria-label="Claim status">
                  <option value="">Open &amp; closed claims</option>
                  {INCIDENT_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label} claims</option>)}
                </Select>
                <Select value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} aria-label="Year from">
                  <option value="">From {computed.from}</option>
                  {allYears.map((y) => <option key={y} value={y}>{y}</option>)}
                </Select>
                <Select value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} aria-label="Year to">
                  <option value="">To {thisYear}</option>
                  {allYears.map((y) => <option key={y} value={y}>{y}</option>)}
                </Select>
                {data.structure.locations.length > 0 && (
                  <div className="sm:col-span-2">
                    <LocationFilter value={filters.location} structure={data.structure} onChange={(location) => setFilter({ location })} />
                  </div>
                )}
              </div>
              {activeFilters > 0 && (
                <div className="text-right text-sm">
                  <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="text-brand-600 hover:underline">Clear filters</button>
                </div>
              )}
            </div>
          )}

          <div role="tablist" aria-label="Financing sections" className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-1 sm:inline-flex">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={cx("rounded-md px-2 py-2 text-sm font-medium transition sm:px-4", tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900")}>
                {t.label}
              </button>
            ))}
          </div>

          <div role="tabpanel">
            {tab === "history" && <HistorySection rows={computed.history} from={computed.from} to={computed.to} />}
            {tab === "forecast" && (
              <ForecastSection
                key={data.financing.deductibles.join()}
                rows={computed.forecast}
                deductibles={data.financing.deductibles}
                from={computed.from}
                to={computed.to}
                canEdit={data.canEdit}
                onSaveDeductibles={(deductibles) => saveFinancing("deductibles", { deductibles }, "Deductibles saved")}
              />
            )}
            {tab === "factors" && (
              <LossFactorTable
                key={JSON.stringify(data.financing.lossFactors)}
                lossFactors={data.financing.lossFactors}
                exposures={data.strategy.exposures}
                canEdit={data.canEdit}
                onSave={(lossFactors) => saveFinancing("loss-factors", { lossFactors }, "Loss factor table saved")}
                onReset={() => saveFinancing("loss-factors/reset", undefined, "Loss factor table reset")}
              />
            )}
          </div>

          {!data.canEdit && <p className="text-center text-xs text-slate-400">Only admins can change deductibles and loss factors.</p>}
        </>
      )}
    </div>
  );
}
