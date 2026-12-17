// src/components/strategy/StrategyWorkspace.jsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Select } from "@/components/ui";
import { api } from "@/lib/api";
import { defaultCompanyId, rememberCompany } from "@/lib/companyPick";
import { ControlQualityPanel } from "./ControlQualityPanel";
import { RiskLevelsPanel } from "./RiskLevelsPanel";
import { RiskMatrix } from "./RiskMatrix";
import { SeverityPanel } from "./SeverityPanel";
import { LevelChip, cx, levelMap } from "./shared";

const TABS = [
  { key: "matrix", label: "Risk matrix", hint: "Probability × severity and your tolerance limit" },
  { key: "levels", label: "Risk levels", hint: "What each level means and its colour" },
  { key: "severity", label: "Severity", hint: "How severe each kind of exposure is" },
  { key: "controls", label: "Control quality", hint: "How strong existing controls are" },
];

function Stat({ label, children, sub }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1.5 flex min-h-7 items-center text-xl font-semibold text-slate-900">{children}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-hidden="true">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-lg bg-slate-200" />
        ))}
      </div>
      <div className="h-10 w-full max-w-xl rounded-lg bg-slate-200" />
      <div className="h-96 rounded-lg bg-slate-200" />
    </div>
  );
}

export function StrategyWorkspace({ user, initialTab, initialCompany }) {
  const superadmin = user.role === "superadmin";
  const [tab, setTab] = useState(initialTab);
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState(superadmin ? initialCompany : user.company?.id ?? "");
  // Superadmins: remember the company so it stays picked across pages
  useEffect(() => {
    if (superadmin && companyId) rememberCompany(user, companyId);
  }, [superadmin, companyId, user]);
  const [data, setData] = useState(null); // { strategy, canEdit }
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Keep tab + company in the URL so a reload or shared link lands in the same place
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    if (superadmin && companyId) url.searchParams.set("company", companyId);
    window.history.replaceState(null, "", url);
  }, [tab, companyId, superadmin]);

  // Superadmins work across companies, so they pick one first
  useEffect(() => {
    if (!superadmin) return;
    api("/api/companies")
      .then(({ companies }) => {
        setCompanies(companies);
        setCompanyId((current) => current || defaultCompanyId(companies, user));
      })
      .catch((e) => setError(e.message));
  }, [superadmin]);

  const query = superadmin ? `?company=${encodeURIComponent(companyId)}` : "";

  const load = useCallback(async () => {
    if (superadmin && !companyId) return;
    setError("");
    setData(null);
    try {
      setData(await api(`/api/strategy${query}`));
    } catch (e) {
      setError(e.message);
    }
  }, [query, superadmin, companyId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  /** Sends a change and swaps in the saved settings. Throws so the panel can stay in edit mode. */
  const save = useCallback(
    async (path, body, message = "Changes saved", method = path === "reset" ? "POST" : "PUT") => {
      const result = await api(`/api/strategy/${path}${query}`, { method, body });
      setData(result);
      setNotice(message);
      return result.strategy;
    },
    [query]
  );

  const strategy = data?.strategy;
  const canEdit = Boolean(data?.canEdit);
  const levels = useMemo(() => (strategy ? levelMap(strategy.riskLevels) : new Map()), [strategy]);

  const stats = useMemo(() => {
    if (!strategy) return null;
    const limit = levels.get(strategy.toleranceLevel);
    const cells = strategy.matrix.flat();
    const above = cells.filter((k) => (levels.get(k)?.rank ?? 0) > (limit?.rank ?? 0)).length;
    return { limit, above, total: cells.length };
  }, [strategy, levels]);

  const companyName = superadmin ? companies?.find((c) => c.id === companyId)?.name : user.company?.name;
  const activeTab = TABS.find((t) => t.key === tab) ?? TABS[0];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">{companyName ?? " "}</p>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Strategy</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Your risk appetite: how probability and severity combine into risk, where the tolerance limit sits, and how
            exposures and controls are measured.
          </p>
        </div>

        {superadmin && (
          <label className="w-full sm:w-64">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Company</span>
            <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={!companies}>
              {!companies && <option>Loading…</option>}
              {companies?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.active ? "" : " (disabled)"}
                </option>
              ))}
            </Select>
          </label>
        )}
      </div>

      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1">
            <Alert>{error}</Alert>
          </div>
          <Button variant="secondary" size="sm" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {superadmin && companies?.length === 0 && <Alert tone="info">Create a company first to set up its strategy.</Alert>}

      {!strategy && !error && !(superadmin && companies?.length === 0) && <Skeleton />}

      {strategy && (
        <>
          {/* Key figures */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Tolerance limit" sub="Highest risk level accepted">
              <LevelChip level={stats.limit} className="text-sm" />
            </Stat>
            <Stat label="Above tolerance" sub={`of ${stats.total} matrix cells`}>
              <span className={stats.above ? "text-red-600" : "text-emerald-600"}>{stats.above}</span>
            </Stat>
            <Stat label="Risk exposures" sub="With severity definitions">
              {strategy.exposures.length}
            </Stat>
            <Stat
              label="Last updated"
              sub={strategy.updatedAt ? new Date(strategy.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
            >
              <span className="text-base sm:text-xl">
                {strategy.updatedAt
                  ? new Date(strategy.updatedAt).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })
                  : "—"}
              </span>
            </Stat>
          </div>

          {/* Section tabs — 2×2 grid on phones, one row from tablet up */}
          <div>
            <div role="tablist" aria-label="Strategy sections" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 sm:inline-flex">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  type="button"
                  aria-selected={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={cx(
                    "whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition sm:px-4",
                    tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <p className="-mt-3 text-sm text-slate-500">{activeTab.hint}</p>

          {notice && <Alert tone="success">{notice}</Alert>}

          <div role="tabpanel">
            {tab === "matrix" && <RiskMatrix strategy={strategy} levels={levels} canEdit={canEdit} save={save} />}
            {tab === "levels" && <RiskLevelsPanel strategy={strategy} canEdit={canEdit} save={save} />}
            {tab === "severity" && <SeverityPanel strategy={strategy} canEdit={canEdit} save={save} />}
            {tab === "controls" && <ControlQualityPanel strategy={strategy} canEdit={canEdit} save={save} />}
          </div>

          {!canEdit && (
            <p className="text-center text-xs text-slate-400">Only admins can change the strategy settings.</p>
          )}
        </>
      )}
    </div>
  );
}
