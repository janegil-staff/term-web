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
                    <div className="flex flex-col justify-center pr-1 text-xs font-medium text-slate-600 sm:text-sm">
                      {p.label}
                      {p.frequencyLabel && <span className="text-[10px] font-normal text-slate-400 sm:text-xs">{p.frequencyLabel}</span>}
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
