#!/usr/bin/env bash
# out/apply-strategy-web.sh
# Adds the Strategy page (responsive risk matrix and definitions) and links it in the menu.
# Run from the root of your term-web repo:  bash apply-strategy-web.sh
set -euo pipefail

if [ ! -f package.json ] || ! grep -q '"name": "term-web"' package.json; then
  echo "Run this from the root of the term-web repo." >&2; exit 1
fi

mkdir -p "$(dirname 'src/app/(app)/strategy/page.jsx')"
cat > 'src/app/(app)/strategy/page.jsx' <<'__TERM_EOF__'
// src/app/(app)/strategy/page.jsx
import { StrategyWorkspace } from "@/components/strategy/StrategyWorkspace";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Strategy" };

const TABS = ["matrix", "levels", "severity", "controls"];

export default async function StrategyPage({ searchParams }) {
  const { user } = await requireViewer();
  const params = await searchParams;
  const tab = TABS.includes(params.tab) ? params.tab : "matrix";
  const company = typeof params.company === "string" ? params.company : "";

  return <StrategyWorkspace user={user} initialTab={tab} initialCompany={company} />;
}
__TERM_EOF__
echo "  wrote src/app/(app)/strategy/page.jsx"

mkdir -p "$(dirname 'src/components/strategy/shared.jsx')"
cat > 'src/components/strategy/shared.jsx' <<'__TERM_EOF__'
// src/components/strategy/shared.jsx
"use client";

import { Button, ConfirmButton } from "@/components/ui";

export const cx = (...c) => c.filter(Boolean).join(" ");

/** Black or white text, whichever reads better on the given background colour. */
export function textOn(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return "#0f172a";
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.4 ? "#0f172a" : "#ffffff";
}

/** "Medium-High risk" → "Medium-High" for tight spaces. */
export const shortLabel = (label) => label.replace(/\s+risk$/i, "");

export function levelMap(levels) {
  return new Map(levels.map((l, i) => [l.key, { ...l, rank: i }]));
}

export function LevelChip({ level, short = false, className }) {
  if (!level) return null;
  return (
    <span
      className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", className)}
      style={{ backgroundColor: level.color, color: textOn(level.color) }}
    >
      {short ? shortLabel(level.label) : level.label}
    </span>
  );
}

export function Pencil() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true">
      <path
        fill="currentColor"
        d="M13.6 2.6a2 2 0 0 1 2.8 0l1 1a2 2 0 0 1 0 2.8l-9.5 9.5a1 1 0 0 1-.46.26l-3.75 1a.75.75 0 0 1-.92-.92l1-3.75a1 1 0 0 1 .26-.46l9.57-9.43Z"
      />
    </svg>
  );
}

/**
 * Header actions for a section: Edit (view mode) or Cancel / Save (edit mode).
 * Read-only viewers see nothing.
 */
export function EditActions({ canEdit, editing, saving, dirty, onEdit, onCancel, onSave, onReset, editLabel = "Edit" }) {
  if (!canEdit) return null;
  if (!editing) {
    return (
      <Button variant="secondary" size="sm" onClick={onEdit}>
        <Pencil /> {editLabel}
      </Button>
    );
  }
  return (
    <>
      {onReset && (
        <ConfirmButton variant="ghost" size="sm" confirmLabel="Click again to reset" onConfirm={onReset} disabled={saving}>
          Reset to defaults
        </ConfirmButton>
      )}
      <Button variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
        Cancel
      </Button>
      <Button size="sm" onClick={onSave} loading={saving} disabled={!dirty}>
        Save changes
      </Button>
    </>
  );
}

export const textareaClass =
  "block w-full resize-y rounded-md border-0 bg-white px-3 py-2 text-base text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none sm:text-sm";
__TERM_EOF__
echo "  wrote src/components/strategy/shared.jsx"

mkdir -p "$(dirname 'src/components/strategy/StrategyWorkspace.jsx')"
cat > 'src/components/strategy/StrategyWorkspace.jsx' <<'__TERM_EOF__'
// src/components/strategy/StrategyWorkspace.jsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Select } from "@/components/ui";
import { api } from "@/lib/api";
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
        setCompanyId((current) => current || companies.find((c) => c.active)?.id || companies[0]?.id || "");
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
    async (path, body, message = "Changes saved") => {
      const result = await api(`/api/strategy/${path}${query}`, { method: path === "reset" ? "POST" : "PUT", body });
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
__TERM_EOF__
echo "  wrote src/components/strategy/StrategyWorkspace.jsx"

mkdir -p "$(dirname 'src/components/strategy/RiskMatrix.jsx')"
cat > 'src/components/strategy/RiskMatrix.jsx' <<'__TERM_EOF__'
// src/components/strategy/RiskMatrix.jsx
"use client";

import { useMemo, useState } from "react";
import { Alert, Button, Card, Input, Modal } from "@/components/ui";
import { EditActions, LevelChip, Pencil, cx, shortLabel, textOn } from "./shared";

const draftFrom = (s) => ({
  matrix: s.matrix.map((r) => [...r]),
  toleranceLevel: s.toleranceLevel,
  probabilities: s.probabilities.map((p) => ({ ...p })),
  severities: s.severities.map((p) => ({ ...p })),
});

function AxisInput({ value, onChange, label, className }) {
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      maxLength={60}
      className={className}
    />
  );
}

export function RiskMatrix({ strategy, levels, canEdit, save }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => draftFrom(strategy));
  const [cell, setCell] = useState(null); // [row, col] being edited
  const [renaming, setRenaming] = useState(false);
  const [focusAbove, setFocusAbove] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const view = editing ? draft : strategy;
  const limit = levels.get(view.toleranceLevel);
  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(draftFrom(strategy));
  const ordered = useMemo(() => [...strategy.riskLevels].reverse(), [strategy.riskLevels]); // highest first
  const counts = useMemo(() => {
    const m = new Map();
    view.matrix.flat().forEach((k) => m.set(k, (m.get(k) ?? 0) + 1));
    return m;
  }, [view.matrix]);

  const startEdit = () => {
    setDraft(draftFrom(strategy));
    setError("");
    setEditing(true);
  };
  const cancel = () => {
    setEditing(false);
    setError("");
  };
  const run = async (fn) => {
    setSaving(true);
    setError("");
    try {
      await fn();
      setEditing(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const setCellLevel = (key) => {
    const [r, c] = cell;
    setDraft((d) => ({ ...d, matrix: d.matrix.map((row, ri) => row.map((v, ci) => (ri === r && ci === c ? key : v))) }));
    setCell(null);
  };
  const setAxis = (axis, i, label) =>
    setDraft((d) => ({ ...d, [axis]: d[axis].map((x, xi) => (xi === i ? { ...x, label } : x)) }));

  const cols = view.severities.length;

  return (
    <Card
      title="Risk matrix"
      description={editing ? "Tap a cell to change its risk level, and a level in the list to set the tolerance limit." : "How likely × how severe gives the risk level."}
      actions={
        <EditActions
          canEdit={canEdit}
          editing={editing}
          saving={saving}
          dirty={dirty}
          editLabel="Edit matrix"
          onEdit={startEdit}
          onCancel={cancel}
          onSave={() => run(() => save("matrix", draft, "Risk matrix saved"))}
          onReset={() => run(() => save("reset", { section: "matrix" }, "Risk matrix reset to defaults"))}
        />
      }
    >
      <div className="space-y-5">
        <Alert>{error}</Alert>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
          {/* Matrix */}
          <div className="min-w-0">
            <p className="mb-2 text-xs text-slate-500 sm:hidden">Rows: probability · Columns: severity</p>
            <div className="flex gap-2 sm:gap-3">
              <div className="hidden items-center sm:flex">
                <span className="rotate-180 text-xs font-semibold uppercase tracking-widest text-slate-400 [writing-mode:vertical-rl]">
                  Probability →
                </span>
              </div>

              <div
                className="grid flex-1 gap-1 sm:gap-2"
                style={{ gridTemplateColumns: `minmax(4.25rem, max-content) repeat(${cols}, minmax(0, 1fr))` }}
              >
                {view.probabilities.map((p, r) => (
                  <div key={p.key} className="contents">
                    <div className="flex items-center pr-1 text-xs font-medium text-slate-600 sm:text-sm">
                      {p.label}
                    </div>
                    {view.matrix[r].map((key, c) => {
                      const level = levels.get(key);
                      const above = level && limit && level.rank > limit.rank;
                      const atLimit = level && limit && level.rank === limit.rank;
                      const dim = focusAbove && !editing && !above;
                      const Tag = editing ? "button" : "div";
                      return (
                        <Tag
                          key={c}
                          type={editing ? "button" : undefined}
                          onClick={editing ? () => setCell([r, c]) : undefined}
                          title={`${p.label} × ${view.severities[c].label}: ${level?.label ?? "—"}`}
                          className={cx(
                            "relative flex min-h-12 items-center justify-center rounded-md px-1 py-2 text-center text-[11px] leading-tight font-semibold shadow-sm transition sm:min-h-16 sm:rounded-lg sm:text-sm",
                            editing && "cursor-pointer ring-offset-2 hover:scale-[1.03] hover:ring-2 hover:ring-brand-500 focus-visible:ring-2",
                            dim && "opacity-25 saturate-0"
                          )}
                          style={{
                            backgroundColor: level?.color ?? "#e2e8f0",
                            color: textOn(level?.color),
                            outline: atLimit ? "2px dashed rgba(15,23,42,.45)" : undefined,
                            outlineOffset: atLimit ? "-5px" : undefined,
                          }}
                        >
                          <span className="sm:hidden">{level ? shortLabel(level.label) : "—"}</span>
                          <span className="hidden sm:inline">{level?.label ?? "—"}</span>
                        </Tag>
                      );
                    })}
                  </div>
                ))}

                {/* Severity axis */}
                <div />
                {view.severities.map((s, c) => (
                  <div key={s.key} className="pt-1 text-center text-xs font-medium text-slate-600 sm:text-sm">
                    {s.label}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 text-center text-xs font-semibold uppercase tracking-widest text-slate-400">Severity →</div>
            {editing && (
              <div className="mt-3 text-center">
                <Button variant="secondary" size="sm" onClick={() => setRenaming(true)}>
                  <Pencil /> Rename rows &amp; columns
                </Button>
              </div>
            )}
          </div>

          {/* Legend + tolerance */}
          <aside className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Risk levels</h3>
              {!editing && (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={focusAbove}
                    onChange={(e) => setFocusAbove(e.target.checked)}
                    className="size-4 rounded border-slate-300 accent-brand-600"
                  />
                  Show only above limit
                </label>
              )}
            </div>
            {editing && <p className="text-xs text-slate-500">Tap a level to make it the tolerance limit.</p>}

            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
              {ordered.map((l) => {
                const rank = levels.get(l.key).rank;
                const state = rank > limit.rank ? "above" : rank === limit.rank ? "limit" : "ok";
                const Row = editing ? "button" : "div";
                return (
                  <li key={l.key}>
                    <Row
                      type={editing ? "button" : undefined}
                      onClick={editing ? () => setDraft((d) => ({ ...d, toleranceLevel: l.key })) : undefined}
                      aria-pressed={editing ? state === "limit" : undefined}
                      className={cx(
                        "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm ring-1 transition",
                        state === "limit" ? "bg-slate-50 ring-slate-400" : "ring-slate-200",
                        editing && "hover:bg-slate-50 hover:ring-brand-500"
                      )}
                    >
                      <span className="size-4 shrink-0 rounded" style={{ backgroundColor: l.color }} />
                      <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{l.label}</span>
                      <span className="text-xs tabular-nums text-slate-400">{counts.get(l.key) ?? 0}</span>
                      <span
                        className={cx(
                          "w-14 text-right text-[11px] font-semibold uppercase",
                          state === "above" && "text-red-600",
                          state === "limit" && "text-slate-900",
                          state === "ok" && "text-emerald-600"
                        )}
                      >
                        {state === "above" ? "Above" : state === "limit" ? "Limit" : "OK"}
                      </span>
                    </Row>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-slate-500">
              Numbers show how many matrix cells use each level. The dashed outline marks cells at the limit.
            </p>
          </aside>
        </div>

        {/* Tolerance bar */}
        <div
          className="flex flex-col items-center justify-center gap-1 rounded-lg px-4 py-3 text-center sm:flex-row sm:gap-2"
          style={{ backgroundColor: limit?.color, color: textOn(limit?.color) }}
        >
          <span className="text-xs font-semibold uppercase tracking-wider opacity-80">Risk tolerance limit</span>
          <span className="text-base font-semibold">{limit?.label}</span>
        </div>
      </div>

      <Modal
        open={Boolean(cell)}
        onClose={() => setCell(null)}
        title={cell ? `${draft.probabilities[cell[0]].label} × ${draft.severities[cell[1]].label}` : ""}
      >
        {cell && (
          <div className="space-y-2">
            <p className="text-sm text-slate-500">Choose the risk level for this combination.</p>
            {ordered.map((l) => {
              const selected = draft.matrix[cell[0]][cell[1]] === l.key;
              return (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => setCellLevel(l.key)}
                  className={cx(
                    "flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm font-semibold transition hover:brightness-95",
                    selected && "ring-2 ring-slate-900 ring-offset-2"
                  )}
                  style={{ backgroundColor: l.color, color: textOn(l.color) }}
                >
                  {l.label}
                  {selected && <span className="text-xs font-medium">Current</span>}
                </button>
              );
            })}
          </div>
        )}
      </Modal>

      <Modal
        open={renaming}
        onClose={() => setRenaming(false)}
        title="Rename rows & columns"
        footer={<Button onClick={() => setRenaming(false)}>Done</Button>}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          {[
            ["probabilities", "Probability (rows)"],
            ["severities", "Severity (columns)"],
          ].map(([axis, title]) => (
            <fieldset key={axis} className="space-y-2">
              <legend className="mb-2 text-sm font-semibold text-slate-900">{title}</legend>
              {draft[axis].map((x, i) => (
                <AxisInput key={x.key} value={x.label} onChange={(v) => setAxis(axis, i, v)} label={`${title} ${i + 1}`} />
              ))}
            </fieldset>
          ))}
        </div>
      </Modal>

      {editing && dirty && (
        <p className="mt-4 text-xs text-amber-700">You have unsaved changes. Tolerance limit: <LevelChip level={limit} /></p>
      )}
    </Card>
  );
}
__TERM_EOF__
echo "  wrote src/components/strategy/RiskMatrix.jsx"

mkdir -p "$(dirname 'src/components/strategy/RiskLevelsPanel.jsx')"
cat > 'src/components/strategy/RiskLevelsPanel.jsx' <<'__TERM_EOF__'
// src/components/strategy/RiskLevelsPanel.jsx
"use client";

import { useState } from "react";
import { Alert, Card, Input } from "@/components/ui";
import { EditActions, textOn, textareaClass } from "./shared";

const draftFrom = (s) => s.riskLevels.map((l) => ({ ...l }));

export function RiskLevelsPanel({ strategy, canEdit, save }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => draftFrom(strategy));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const list = editing ? draft : strategy.riskLevels;
  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(draftFrom(strategy));
  const limitRank = strategy.riskLevels.findIndex((l) => l.key === strategy.toleranceLevel);

  const run = async (fn) => {
    setSaving(true);
    setError("");
    try {
      await fn();
      setEditing(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };
  const update = (i, patch) => setDraft((d) => d.map((l, li) => (li === i ? { ...l, ...patch } : l)));

  return (
    <Card
      title="Risk level definitions"
      description="From highest to lowest. Colours are used everywhere risk levels appear."
      actions={
        <EditActions
          canEdit={canEdit}
          editing={editing}
          saving={saving}
          dirty={dirty}
          onEdit={() => {
            setDraft(draftFrom(strategy));
            setError("");
            setEditing(true);
          }}
          onCancel={() => setEditing(false)}
          onSave={() => run(() => save("risk-levels", { riskLevels: draft }, "Risk levels saved"))}
          onReset={() => run(() => save("reset", { section: "riskLevels" }, "Risk levels reset to defaults"))}
        />
      }
    >
      <Alert>{error}</Alert>
      <ol className="mt-1 space-y-3">
        {list
          .map((l, i) => ({ l, i }))
          .reverse()
          .map(({ l, i }) => (
            <li key={l.key} className="flex gap-3 rounded-lg p-3 ring-1 ring-slate-200 sm:gap-4 sm:p-4">
              <div
                className="flex size-11 shrink-0 items-center justify-center rounded-lg text-sm font-bold sm:size-12"
                style={{ backgroundColor: l.color, color: textOn(l.color) }}
                aria-hidden="true"
              >
                {i + 1}
              </div>

              {editing ? (
                <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_auto]">
                  <Input value={l.label} maxLength={60} onChange={(e) => update(i, { label: e.target.value })} aria-label="Level name" />
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="color"
                      value={l.color}
                      onChange={(e) => update(i, { color: e.target.value })}
                      className="h-10 w-14 cursor-pointer rounded-md border-0 bg-transparent p-0 sm:h-9"
                      aria-label={`Colour for ${l.label}`}
                    />
                    <span className="font-mono text-xs uppercase">{l.color}</span>
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={l.description}
                    onChange={(e) => update(i, { description: e.target.value })}
                    className={`${textareaClass} sm:col-span-2`}
                    aria-label={`Description for ${l.label}`}
                    placeholder="What this level means and what should happen"
                  />
                </div>
              ) : (
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{l.label}</h3>
                    {i === limitRank && (
                      <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-semibold uppercase text-white">Tolerance limit</span>
                    )}
                    {i > limitRank && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold uppercase text-red-700">Above limit</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{l.description || <span className="italic text-slate-400">No description</span>}</p>
                </div>
              )}
            </li>
          ))}
      </ol>
    </Card>
  );
}
__TERM_EOF__
echo "  wrote src/components/strategy/RiskLevelsPanel.jsx"

mkdir -p "$(dirname 'src/components/strategy/SeverityPanel.jsx')"
cat > 'src/components/strategy/SeverityPanel.jsx' <<'__TERM_EOF__'
// src/components/strategy/SeverityPanel.jsx
"use client";

import { useMemo, useState } from "react";
import { Alert, Button, Card, ConfirmButton, Input, Modal } from "@/components/ui";
import { Pencil, cx, textareaClass } from "./shared";

// Dot colours for severity columns, mildest → worst
const SEVERITY_TONES = ["#10b981", "#f59e0b", "#f97316", "#ef4444", "#b91c1c", "#7f1d1d"];
const tone = (i, n) => SEVERITY_TONES[Math.round((i / Math.max(n - 1, 1)) * 3)] ?? SEVERITY_TONES[3];

function SeverityHeading({ label, i, n }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="size-2.5 rounded-full" style={{ backgroundColor: tone(i, n) }} />
      {label}
    </span>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true">
      <path fill="currentColor" d="M8.5 3a5.5 5.5 0 0 1 4.38 8.82l3.65 3.65a.75.75 0 1 1-1.06 1.06l-3.65-3.65A5.5 5.5 0 1 1 8.5 3Zm0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
    </svg>
  );
}

export function SeverityPanel({ strategy, canEdit, save }) {
  const [query, setQuery] = useState("");
  const [editIndex, setEditIndex] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { severities, exposures } = strategy;
  const n = severities.length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = exposures.map((e, i) => ({ ...e, i }));
    if (!q) return all;
    return all.filter((e) => e.name.toLowerCase().includes(q) || e.definitions.some((d) => d.toLowerCase().includes(q)));
  }, [exposures, query]);

  const open = (i) => {
    setDraft({ name: exposures[i].name, definitions: [...exposures[i].definitions] });
    setError("");
    setEditIndex(i);
  };
  const close = () => setEditIndex(null);

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const next = exposures.map((e, i) => (i === editIndex ? { key: e.key, ...draft } : e));
      await save("exposures", { exposures: next }, `“${draft.name}” saved`);
      close();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const resetAll = async () => {
    try {
      await save("reset", { section: "exposures" }, "Severity definitions reset to defaults");
    } catch (e) {
      setError(e.message);
    }
  };

  const EditButton = ({ i, className }) =>
    canEdit ? (
      <Button variant="ghost" size="sm" onClick={() => open(i)} className={className} aria-label={`Edit ${exposures[i].name}`}>
        <Pencil />
        <span className="lg:sr-only">Edit</span>
      </Button>
    ) : null;

  return (
    <Card
      title="Risk exposure / severity definitions"
      description={`What “${severities.map((s) => s.label).join("”, “")}” means for each kind of exposure.`}
      actions={
        canEdit && (
          <ConfirmButton variant="ghost" size="sm" confirmLabel="Click again to reset all" onConfirm={resetAll}>
            Reset to defaults
          </ConfirmButton>
        )
      }
    >
      <div className="space-y-4">
        {editIndex === null && <Alert>{error}</Alert>}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <SearchIcon />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search exposures…" className="pl-9" type="search" />
          </div>
          <p className="text-xs text-slate-500">
            {filtered.length} of {exposures.length} exposures
          </p>
        </div>

        {filtered.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No exposures match “{query}”.</p>}

        {/* Large screens: table */}
        {filtered.length > 0 && (
          <div className="hidden overflow-hidden rounded-lg ring-1 ring-slate-200 lg:block">
            <table className="w-full table-fixed text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="w-[20%] px-4 py-3">Risk exposure</th>
                  {severities.map((s, i) => (
                    <th key={s.key} className="px-4 py-3">
                      <SeverityHeading label={s.label} i={i} n={n} />
                    </th>
                  ))}
                  {canEdit && <th className="w-12" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((e) => (
                  <tr key={e.key} className="align-top hover:bg-slate-50/70">
                    <th scope="row" className="px-4 py-3 text-left font-semibold text-slate-900">
                      {e.name}
                    </th>
                    {e.definitions.map((d, i) => (
                      <td key={i} className="px-4 py-3 text-slate-600">
                        {d || <span className="text-slate-300">—</span>}
                      </td>
                    ))}
                    {canEdit && (
                      <td className="py-2 pr-2 text-right">
                        <EditButton i={e.i} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Phones and tablets: expandable cards */}
        <ul className="space-y-2 lg:hidden">
          {filtered.map((e) => (
            <li key={e.key}>
              <details className="group rounded-lg ring-1 ring-slate-200 open:bg-slate-50/50">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium text-slate-900 [&::-webkit-details-marker]:hidden">
                  <span>{e.name}</span>
                  <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-slate-400 transition group-open:rotate-180" aria-hidden="true">
                    <path fill="currentColor" d="M5.2 7.2a.75.75 0 0 1 1.06 0L10 10.94l3.74-3.74a.75.75 0 1 1 1.06 1.06l-4.27 4.27a.75.75 0 0 1-1.06 0L5.2 8.26a.75.75 0 0 1 0-1.06Z" />
                  </svg>
                </summary>
                <dl className="grid gap-3 border-t border-slate-200 px-4 py-3 sm:grid-cols-2">
                  {severities.map((s, i) => (
                    <div key={s.key}>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <SeverityHeading label={s.label} i={i} n={n} />
                      </dt>
                      <dd className="mt-1 text-sm text-slate-700">{e.definitions[i] || "—"}</dd>
                    </div>
                  ))}
                </dl>
                {canEdit && (
                  <div className="border-t border-slate-200 px-2 py-2">
                    <EditButton i={e.i} className="w-full sm:w-auto" />
                  </div>
                )}
              </details>
            </li>
          ))}
        </ul>
      </div>

      <Modal
        open={editIndex !== null}
        onClose={close}
        title={editIndex !== null ? `Edit ${exposures[editIndex].name}` : ""}
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving}>
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4">
            <Alert>{error}</Alert>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Exposure name</span>
              <Input value={draft.name} maxLength={120} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            </label>
            {severities.map((s, i) => (
              <label key={s.key} className="block">
                <span className={cx("mb-1 block text-sm font-medium text-slate-700")}>
                  <SeverityHeading label={s.label} i={i} n={n} />
                </span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={draft.definitions[i] ?? ""}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, definitions: d.definitions.map((v, vi) => (vi === i ? e.target.value : v)) }))
                  }
                  className={textareaClass}
                />
              </label>
            ))}
          </div>
        )}
      </Modal>
    </Card>
  );
}
__TERM_EOF__
echo "  wrote src/components/strategy/SeverityPanel.jsx"

mkdir -p "$(dirname 'src/components/strategy/ControlQualityPanel.jsx')"
cat > 'src/components/strategy/ControlQualityPanel.jsx' <<'__TERM_EOF__'
// src/components/strategy/ControlQualityPanel.jsx
"use client";

import { useState } from "react";
import { Alert, Card, Input } from "@/components/ui";
import { EditActions, cx, textareaClass } from "./shared";

const draftFrom = (s) => s.controlQualities.map((q) => ({ ...q }));

function Strength({ value, max }) {
  return (
    <div className="flex gap-1" aria-label={`Strength ${value} of ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={cx("h-1.5 flex-1 rounded-full", i < value ? "bg-brand-600" : "bg-slate-200")} />
      ))}
    </div>
  );
}

export function ControlQualityPanel({ strategy, canEdit, save }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => draftFrom(strategy));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const list = editing ? draft : strategy.controlQualities;
  const max = list.length - 1;
  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(draftFrom(strategy));
  const update = (i, patch) => setDraft((d) => d.map((q, qi) => (qi === i ? { ...q, ...patch } : q)));

  const run = async (fn) => {
    setSaving(true);
    setError("");
    try {
      await fn();
      setEditing(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="Quality of control definitions"
      description="Used when assessing how well existing controls reduce a risk."
      actions={
        <EditActions
          canEdit={canEdit}
          editing={editing}
          saving={saving}
          dirty={dirty}
          onEdit={() => {
            setDraft(draftFrom(strategy));
            setError("");
            setEditing(true);
          }}
          onCancel={() => setEditing(false)}
          onSave={() => run(() => save("control-qualities", { controlQualities: draft }, "Control quality saved"))}
          onReset={() => run(() => save("reset", { section: "controlQualities" }, "Control quality reset to defaults"))}
        />
      }
    >
      <Alert>{error}</Alert>
      <ul className="mt-1 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((q, i) => (
          <li key={q.key} className="flex flex-col gap-3 rounded-lg p-4 ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-3">
              {editing ? (
                <Input value={q.label} maxLength={60} onChange={(e) => update(i, { label: e.target.value })} aria-label="Control quality name" />
              ) : (
                <h3 className="font-semibold text-slate-900">{q.label}</h3>
              )}
              <span className="shrink-0 text-xs font-medium text-slate-400">
                {i}/{max}
              </span>
            </div>
            <Strength value={i} max={max} />
            {editing ? (
              <textarea
                rows={3}
                maxLength={1000}
                value={q.description}
                onChange={(e) => update(i, { description: e.target.value })}
                className={textareaClass}
                aria-label={`Description for ${q.label}`}
              />
            ) : (
              <p className="text-sm text-slate-600">{q.description || <span className="italic text-slate-400">No description</span>}</p>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
__TERM_EOF__
echo "  wrote src/components/strategy/ControlQualityPanel.jsx"

mkdir -p "$(dirname 'src/components/layout/TopBar.jsx')"
cat > 'src/components/layout/TopBar.jsx' <<'__TERM_EOF__'
// src/components/layout/TopBar.jsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ROLE_LABELS, hasRole } from "@/lib/roles";
import { Logo } from "../Logo";
import { LogoutButton } from "./LogoutButton";

// Same modules as the old TERM menu. `href: null` = not migrated yet.
const MODULES = [
  { label: "Home", href: "/" },
  { label: "Company", href: null },
  { label: "Strategy", href: "/strategy" },
  { label: "Assessment & Treatment", href: null },
  { label: "Incidents", href: null },
  { label: "Financing", href: null },
  { label: "Analytics", href: null },
  { label: "Reporting", href: null },
];

function isActive(item, pathname) {
  if (!item.href) return false;
  return item.href === "/" ? pathname === "/" : pathname.startsWith(item.match ?? item.href);
}

function MenuIcon({ open }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      {open ? (
        <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function TopBar({ user, setupMode = false }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const items = [
    ...MODULES,
    ...(hasRole(user.role, "admin") ? [{ label: "Admin", href: "/admin/users", match: "/admin" }] : []),
    { label: "Account", href: "/account/security", match: "/account" },
  ];
  const who = `${ROLE_LABELS[user.role]}${user.company?.name ? ` · ${user.company.name}` : " · All companies"}`;

  // Close after navigating, on Escape, and when the screen grows past the breakpoint
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const mq = window.matchMedia("(min-width: 1024px)");
    const onResize = () => mq.matches && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onResize);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onResize);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 bg-brand-900 text-white">
      {/* Top row: logo · (user + log out on desktop) · (menu button on smaller screens) */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Link href="/" className="shrink-0" aria-label="TERM home">
          <Logo inverted />
        </Link>

        <div className="hidden items-center gap-4 text-sm lg:flex">
          <div className="text-right">
            <div className="font-medium">{user.name}</div>
            <div className="text-xs text-brand-200">{who}</div>
          </div>
          <LogoutButton />
        </div>

        {setupMode ? (
          <div className="lg:hidden">
            <LogoutButton />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="-mr-2 rounded-md p-2 text-brand-100 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <MenuIcon open={open} />
          </button>
        )}
      </div>

      {/* Desktop: tab bar */}
      {!setupMode && (
        <nav aria-label="Main" className="hidden border-t border-white/10 bg-brand-700 lg:block">
          <ul className="mx-auto flex max-w-7xl gap-1 px-4">
            {items.map((item) => {
              const active = isActive(item, pathname);
              return (
                <li key={item.label} className="shrink-0">
                  {item.href ? (
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`block border-b-2 px-3 py-2.5 text-sm transition-colors ${
                        active ? "border-white font-medium text-white" : "border-transparent text-brand-100 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      title="Being migrated"
                      className="block cursor-not-allowed border-b-2 border-transparent px-3 py-2.5 text-sm text-brand-200/60"
                    >
                      {item.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* Phones and tablets: menu panel under the top row */}
      {open && (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-full h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] overflow-y-auto overscroll-contain border-t border-white/10 bg-brand-900 lg:hidden"
        >
          <nav aria-label="Main" className="mx-auto max-w-7xl px-2 py-2">
            <ul>
              {items.map((item) => {
                const active = isActive(item, pathname);
                return (
                  <li key={item.label}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`block rounded-md px-3 py-3 text-base ${
                          active ? "bg-white/10 font-medium text-white" : "text-brand-100 hover:bg-white/5"
                        }`}
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <span className="flex items-center justify-between rounded-md px-3 py-3 text-base text-brand-200/50">
                        {item.label}
                        <span className="text-xs">Coming soon</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 border-t border-white/10 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="min-w-0">
              <div className="truncate font-medium">{user.name}</div>
              <div className="truncate text-xs text-brand-200">{who}</div>
            </div>
            <LogoutButton />
          </div>
        </div>
      )}
    </header>
  );
}
__TERM_EOF__
echo "  wrote src/components/layout/TopBar.jsx"

mkdir -p "$(dirname 'src/app/(app)/page.jsx')"
cat > 'src/app/(app)/page.jsx' <<'__TERM_EOF__'
// src/app/(app)/page.jsx
import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import { ROLE_LABELS, hasRole } from "@/lib/roles";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Home" };

const MODULES = [
  ["Company", "Locations, organisation and business units"],
  ["Strategy", "Risk appetite and strategic objectives", "/strategy"],
  ["Assessment & Treatment", "Risk scenarios, recommendations and treatment plans"],
  ["Incidents", "Register and follow up incidents"],
  ["Financing", "Insurance and risk financing"],
  ["Analytics", "Earnings variability by risk exposure"],
  ["Reporting", "Reports and exports"],
];

export default async function HomePage() {
  const { user } = await requireViewer();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{user.company?.name ?? "All companies"}</h1>
        <p className="mt-1 text-sm text-slate-500">Welcome back, {user.name}.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Your account">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Login name</dt><dd className="font-medium">{user.username}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Role</dt><dd><Badge tone="blue">{ROLE_LABELS[user.role]}</Badge></dd></div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Two-factor</dt>
              <dd>{user.twoFactorEnabled ? <Badge tone="green">Enabled</Badge> : <Badge tone="amber">Off</Badge>}</dd>
            </div>
          </dl>
          {!user.twoFactorEnabled && (
            <Link href="/account/security" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">
              Turn on two-factor →
            </Link>
          )}
        </Card>

        {hasRole(user.role, "admin") && (
          <Card title="Administration" className="md:col-span-2">
            <p className="text-sm text-slate-600">Manage who can sign in, their roles and two-factor status.</p>
            <div className="mt-4 flex flex-wrap gap-3 text-sm font-medium">
              <Link href="/admin/users" className="text-brand-600 hover:underline">Manage users →</Link>
              {user.role === "superadmin" && (
                <Link href="/admin/companies" className="text-brand-600 hover:underline">Manage companies →</Link>
              )}
            </div>
          </Card>
        )}
      </div>

      <Card title="Modules" description="Being moved over from the old TERM app, one module at a time.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(([name, text, href]) =>
            href ? (
              <li key={name}>
                <Link
                  href={href}
                  className="block h-full rounded-md p-3 ring-1 ring-brand-200 transition hover:bg-brand-50 hover:ring-brand-500"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">{name}</span>
                    <Badge tone="blue">Open →</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{text}</p>
                </Link>
              </li>
            ) : (
              <li key={name} className="rounded-md border border-dashed border-slate-300 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-800">{name}</span>
                  <Badge>Coming soon</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">{text}</p>
              </li>
            )
          )}
        </ul>
      </Card>
    </div>
  );
}
__TERM_EOF__
echo "  wrote src/app/(app)/page.jsx"

echo "Done."
