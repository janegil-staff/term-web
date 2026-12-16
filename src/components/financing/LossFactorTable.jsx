// src/components/financing/LossFactorTable.jsx
"use client";

import { useState } from "react";
import { Alert, Button, Card, ConfirmButton } from "@/components/ui";
import { Drawer, NumberInput, cx } from "@/components/assessment/fields";
import { Pencil } from "@/components/strategy/shared";
import { formatNumber } from "@/lib/format";

const copy = (rows) => rows.map((r) => ({ ...r, developmentFactors: { ...r.developmentFactors } }));

function factorSummary(row, exposures) {
  const changed = exposures.filter((e) => (row.developmentFactors[e.key] ?? 1) !== 1);
  if (!changed.length) return <span className="text-slate-400">All 1.0</span>;
  const max = Math.max(...changed.map((e) => row.developmentFactors[e.key]));
  return (
    <span>
      {changed.length} exposure{changed.length === 1 ? "" : "s"} adjusted
      <span className="text-slate-400"> · highest {formatNumber(max)}</span>
    </span>
  );
}

/** Drawer with one development factor per risk exposure for a single year. */
function FactorsDrawer({ row, exposures, readOnly, onApply, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(exposures.map((e) => [e.key, row.developmentFactors[e.key] ?? 1])));
  const [all, setAll] = useState(1);
  return (
    <Drawer
      open
      level={2}
      wide={false}
      title={`Development factors ${row.year}`}
      subtitle="How much claims from this year are expected to grow before they're settled"
      onClose={onClose}
      footer={
        readOnly ? (
          <Button variant="secondary" onClick={onClose}>Close</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} className="flex-1 sm:flex-none">Cancel</Button>
            <Button onClick={() => onApply(values)} className="flex-1 sm:flex-none">Apply</Button>
          </>
        )
      }
    >
      {!readOnly && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg bg-white p-3 ring-1 ring-slate-200">
          <label className="w-28">
            <span className="mb-1 block text-xs font-medium text-slate-600">Set all to</span>
            <NumberInput value={all} onChange={setAll} />
          </label>
          <Button variant="secondary" onClick={() => setValues(Object.fromEntries(exposures.map((e) => [e.key, all || 1])))}>
            Apply to all
          </Button>
        </div>
      )}
      <ul className="divide-y divide-slate-100 rounded-lg bg-white ring-1 ring-slate-200">
        {exposures.map((e) => (
          <li key={e.key} className="flex items-center gap-3 px-3 py-2">
            <span className={cx("min-w-0 flex-1 text-sm", values[e.key] !== 1 ? "font-medium text-slate-900" : "text-slate-600")}>{e.name}</span>
            <div className="w-24 shrink-0">
              <NumberInput
                aria-label={`Development factor for ${e.name}`}
                value={values[e.key]}
                disabled={readOnly}
                onChange={(v) => setValues((s) => ({ ...s, [e.key]: v }))}
              />
            </div>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}

export function LossFactorTable({ lossFactors, exposures, canEdit, onSave, onReset }) {
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState(() => copy(lossFactors));
  const [factorsFor, setFactorsFor] = useState(null); // year whose factors are open
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const view = editing ? rows : lossFactors;
  const weightSum = view.reduce((s, r) => s + (Number(r.weight) || 0), 0);
  const dirty = editing && JSON.stringify(rows) !== JSON.stringify(lossFactors);
  const update = (year, patch) => setRows((rs) => rs.map((r) => (r.year === year ? { ...r, ...patch } : r)));
  const sorted = [...view].sort((a, b) => a.year - b.year);
  const first = sorted[0]?.year ?? new Date().getFullYear();
  const last = sorted.at(-1)?.year ?? new Date().getFullYear() - 1;
  const addYear = (year) => setRows((rs) => [...rs, { year, trendFactor: 1, weight: 0, developmentFactors: {} }].sort((a, b) => a.year - b.year));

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
      title="Loss factor table"
      description="Per accident year: a trend factor to bring old losses to today's level, a weight for the expected annual loss, and development factors per risk exposure."
      actions={
        canEdit &&
        (editing ? (
          <>
            <ConfirmButton size="sm" variant="ghost" confirmLabel="Click again to reset" onConfirm={() => run(onReset)} disabled={saving}>
              Reset to defaults
            </ConfirmButton>
            <Button size="sm" variant="secondary" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
            <Button size="sm" onClick={() => run(() => onSave(rows))} loading={saving} disabled={!dirty}>Save changes</Button>
          </>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => { setRows(copy(lossFactors)); setError(""); setEditing(true); }}>
            <Pencil /> Edit
          </Button>
        ))
      }
    >
      <div className="space-y-3">
        <Alert>{error}</Alert>
        {editing && (
          <Button size="sm" variant="secondary" onClick={() => addYear(first - 1)}>+ Add {first - 1}</Button>
        )}

        <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide whitespace-nowrap text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">Year</th>
                <th className="px-3 py-2.5">Trend factor</th>
                <th className="px-3 py-2.5">Weight</th>
                <th className="px-3 py-2.5">Development factors</th>
                {editing && <th className="w-12" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((r) => (
                <tr key={r.year}>
                  <td className="px-3 py-2 font-medium text-slate-900">{r.year}</td>
                  <td className="px-3 py-2">
                    {editing ? (
                      <div className="w-24"><NumberInput aria-label={`Trend factor ${r.year}`} value={r.trendFactor} onChange={(v) => update(r.year, { trendFactor: v })} /></div>
                    ) : (
                      <span className="tabular-nums">{formatNumber(r.trendFactor)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {editing ? (
                      <div className="w-24"><NumberInput aria-label={`Weight ${r.year}`} value={r.weight} onChange={(v) => update(r.year, { weight: Math.min(v, 1) })} /></div>
                    ) : (
                      <span className="tabular-nums">{formatNumber(r.weight)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <button type="button" onClick={() => setFactorsFor(r.year)} className="text-left text-slate-700 hover:text-brand-600 hover:underline">
                      {factorSummary(r, exposures)}
                    </button>
                  </td>
                  {editing && (
                    <td className="py-2 pr-2 text-right">
                      <Button size="sm" variant="ghost" aria-label={`Remove ${r.year}`} onClick={() => setRows((rs) => rs.filter((x) => x.year !== r.year))}>
                        ✕
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-slate-500">No years in the table — all factors are 1.0.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {editing ? <Button size="sm" variant="secondary" onClick={() => addYear(last + 1)}>+ Add {last + 1}</Button> : <span />}
          <span className={cx("text-xs", Math.abs(weightSum - 1) > 0.001 ? "text-amber-700" : "text-slate-500")}>
            Weights add up to {formatNumber(weightSum)}
            {Math.abs(weightSum - 1) > 0.001 && " — they're scaled to 1.0 when used"}
            {editing && (
              <button
                type="button"
                className="ml-2 font-medium text-brand-600 hover:underline"
                onClick={() => setRows((rs) => rs.map((r) => ({ ...r, weight: Math.round((1 / rs.length) * 10000) / 10000 })))}
              >
                Spread evenly
              </button>
            )}
          </span>
        </div>
        <p className="text-xs text-slate-500">Years not in the table use 1.0 for every factor.</p>
      </div>

      {factorsFor != null && (
        <FactorsDrawer
          key={factorsFor}
          row={view.find((r) => r.year === factorsFor)}
          exposures={exposures}
          readOnly={!editing}
          onClose={() => setFactorsFor(null)}
          onApply={(values) => {
            update(factorsFor, { developmentFactors: Object.fromEntries(Object.entries(values).filter(([, v]) => v !== 1 && v > 0)) });
            setFactorsFor(null);
          }}
        />
      )}
    </Card>
  );
}
