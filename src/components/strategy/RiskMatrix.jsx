// src/components/strategy/RiskMatrix.jsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Input, Modal } from "@/components/ui";
import { EditActions, LevelChip, Pencil, cx, shortLabel, textOn } from "./shared";
import { isDiagonal, makeDiagonal, setCellDiagonal } from "@/lib/riskMatrix";

const draftFrom = (s) => ({
  matrix: s.matrix.map((r) => [...r]),
  toleranceLevel: s.toleranceLevel,
  probabilities: s.probabilities.map((p) => ({ ...p })),
  severities: s.severities.map((p) => ({ ...p })),
});

// Same limits as the API
const AXIS_MIN = 2;
const AXIS_MAX = 10;
const newKey = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function AxisInput({ value, onChange, label, className, focus }) {
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      maxLength={60}
      className={className}
      autoFocus={focus}
      onFocus={focus ? (e) => e.target.select() : undefined}
    />
  );
}

// In edit mode the axis names are buttons that open the rename dialog on that field
function AxisLabel({ editing, onRename, className, children }) {
  if (!editing) return <div className={className}>{children}</div>;
  return (
    <button
      type="button"
      onClick={onRename}
      title="Rename"
      className={cx(
        className,
        "cursor-pointer rounded-md underline decoration-slate-300 decoration-dashed underline-offset-4 hover:bg-slate-50 hover:text-brand-700 hover:decoration-brand-500"
      )}
    >
      {children}
    </button>
  );
}

function AxisStepper({ label, count, onAdd, onRemove, addLabel, removeLabel }) {
  return (
    <div className="flex items-center gap-1.5 text-sm text-slate-600">
      <span className="font-medium">{label}</span>
      <Button variant="secondary" size="sm" onClick={onRemove} disabled={count <= AXIS_MIN} aria-label={removeLabel} title={removeLabel}>
        −
      </Button>
      <span className="w-5 text-center tabular-nums">{count}</span>
      <Button variant="secondary" size="sm" onClick={onAdd} disabled={count >= AXIS_MAX} aria-label={addLabel} title={addLabel}>
        +
      </Button>
    </div>
  );
}

export function RiskMatrix({ strategy, levels, canEdit, save }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => draftFrom(strategy));
  const [cell, setCell] = useState(null); // [row, col] being edited
  const [renaming, setRenaming] = useState(false);
  const [focusField, setFocusField] = useState(null); // "probabilities-2", "severities-4" …
  const [focusAbove, setFocusAbove] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [moved, setMoved] = useState([]); // "row-col" keys adjusted by the last change

  const rankOf = (k) => levels.get(k)?.rank ?? 0;

  // Highlight cells that followed the last change for a moment
  useEffect(() => {
    if (!moved.length) return;
    const t = setTimeout(() => setMoved([]), 2200);
    return () => clearTimeout(t);
  }, [moved]);

  const view = editing ? draft : strategy;
  const limit = levels.get(view.toleranceLevel);
  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(draftFrom(strategy));
  const ordered = useMemo(() => [...strategy.riskLevels].reverse(), [strategy.riskLevels]); // highest first
  const counts = useMemo(() => {
    const m = new Map();
    view.matrix.flat().forEach((k) => m.set(k, (m.get(k) ?? 0) + 1));
    return m;
  }, [view.matrix]);

  const diagonal = useMemo(() => isDiagonal(view.matrix, rankOf), [view.matrix, levels]); // eslint-disable-line react-hooks/exhaustive-deps

  const startEdit = () => {
    setMoved([]);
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

  // Changing a cell drags the cells diagonally with it, so risk never drops
  // when probability or severity goes up.
  const setCellLevel = (key) => {
    const [r, c] = cell;
    const { matrix, adjusted } = setCellDiagonal(draft.matrix, r, c, key, rankOf);
    setDraft((d) => ({ ...d, matrix }));
    setMoved(adjusted);
    setCell(null);
  };
  const fixDiagonal = () => {
    const before = draft.matrix;
    const matrix = makeDiagonal(before, rankOf);
    setDraft((d) => ({ ...d, matrix }));
    setMoved(matrix.flatMap((row, r) => row.map((k, c) => (k !== before[r][c] ? `${r}-${c}` : null)).filter(Boolean)));
  };
  const openRename = (field = null) => {
    setFocusField(field);
    setRenaming(true);
  };
  const setAxis = (axis, i, label) => setAxisField(axis, i, { label });
  const setAxisField = (axis, i, patch) =>
    setDraft((d) => ({ ...d, [axis]: d[axis].map((x, xi) => (xi === i ? { ...x, ...patch } : x)) }));

  // Rows are added below the rarest probability and columns right of the worst severity,
  // copying the neighbouring row/column's risk levels. Removing takes the last one.
  const addRow = () =>
    setDraft((d) => {
      const last = d.probabilities.at(-1);
      const perYear = Number(((last?.perYear ?? 1) / 10).toPrecision(3));
      return {
        ...d,
        probabilities: [...d.probabilities, { key: newKey("p"), label: "New probability", description: "", perYear, frequencyLabel: "" }],
        matrix: [...d.matrix, [...d.matrix.at(-1)]],
      };
    });
  const removeRow = () => setDraft((d) => ({ ...d, probabilities: d.probabilities.slice(0, -1), matrix: d.matrix.slice(0, -1) }));
  const addColumn = () =>
    setDraft((d) => ({
      ...d,
      severities: [...d.severities, { key: newKey("s"), label: "New severity", description: "" }],
      matrix: d.matrix.map((row) => [...row, row.at(-1)]),
    }));
  const removeColumn = () =>
    setDraft((d) => ({ ...d, severities: d.severities.slice(0, -1), matrix: d.matrix.map((row) => row.slice(0, -1)) }));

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

        {editing && moved.length > 0 && (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200">
            {moved.length === 1 ? "1 other cell was" : `${moved.length} other cells were`} adjusted so risk never drops when
            probability or severity goes up.
          </p>
        )}
        {editing && !diagonal && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
            <span>Some cells have a lower risk than a less likely or less severe cell.</span>
            <Button variant="secondary" size="sm" onClick={fixDiagonal}>
              Fix diagonal
            </Button>
          </div>
        )}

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
                    <AxisLabel
                      editing={editing}
                      onRename={() => openRename(`probabilities-${r}`)}
                      className="flex flex-col justify-center pr-1 text-left text-xs font-medium text-slate-600 sm:text-sm"
                    >
                      <span>{p.label}</span>
                      {p.frequencyLabel && <span className="text-[10px] font-normal text-slate-400 sm:text-xs">{p.frequencyLabel}</span>}
                    </AxisLabel>
                    {view.matrix[r].map((key, c) => {
                      const level = levels.get(key);
                      const above = level && limit && level.rank > limit.rank;
                      const atLimit = level && limit && level.rank === limit.rank;
                      const dim = focusAbove && !editing && !above;
                      const followed = editing && moved.includes(`${r}-${c}`);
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
                            dim && "opacity-25 saturate-0",
                            followed && "animate-pulse ring-2 ring-slate-900 ring-offset-2"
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
                  <AxisLabel
                    key={s.key}
                    editing={editing}
                    onRename={() => openRename(`severities-${c}`)}
                    className="pt-1 text-center text-xs font-medium text-slate-600 sm:text-sm"
                  >
                    {s.label}
                  </AxisLabel>
                ))}
              </div>
            </div>
            <div className="mt-2 text-center text-xs font-semibold uppercase tracking-widest text-slate-400">Severity →</div>
            {editing && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                <AxisStepper
                  label="Rows"
                  count={draft.probabilities.length}
                  onAdd={addRow}
                  onRemove={removeRow}
                  addLabel="Add a probability row at the bottom"
                  removeLabel={`Remove “${draft.probabilities.at(-1)?.label}”`}
                />
                <AxisStepper
                  label="Columns"
                  count={draft.severities.length}
                  onAdd={addColumn}
                  onRemove={removeColumn}
                  addLabel="Add a severity column on the right"
                  removeLabel={`Remove “${draft.severities.at(-1)?.label}”`}
                />
                <Button variant="secondary" size="sm" onClick={() => openRename()}>
                  <Pencil /> Edit rows &amp; columns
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
            <p className="text-sm text-slate-500">
              Choose the risk level for this combination. Cells that are more likely and more severe are raised to match, and cells
              that are less likely and less severe are lowered to match.
            </p>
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
        title="Rows & columns"
        footer={<Button onClick={() => setRenaming(false)}>Done</Button>}
      >
        <div className="grid gap-6 sm:grid-cols-[3fr_2fr]">
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-semibold text-slate-900">Probability (rows)</legend>
            {draft.probabilities.map((p, i) => (
              <div key={p.key} className="space-y-1.5 rounded-lg p-2 ring-1 ring-slate-200">
                <AxisInput value={p.label} onChange={(v) => setAxis("probabilities", i, v)} label={`Probability ${i + 1} name`}
                  focus={focusField === `probabilities-${i}`}
                />
                <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-1.5">
                  <label className="block">
                    <span className="mb-0.5 block text-[11px] font-medium text-slate-500">Times per year</span>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={p.perYear ?? ""}
                      onChange={(e) => setAxisField("probabilities", i, { perYear: e.target.value === "" ? undefined : Number(e.target.value) })}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-0.5 block text-[11px] font-medium text-slate-500">Shown as</span>
                    <Input
                      value={p.frequencyLabel ?? ""}
                      maxLength={60}
                      placeholder="e.g. Every 1000 years"
                      onChange={(e) => setAxisField("probabilities", i, { frequencyLabel: e.target.value })}
                    />
                  </label>
                </div>
              </div>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold text-slate-900">Severity (columns)</legend>
            {draft.severities.map((x, i) => (
              <AxisInput
                key={x.key}
                value={x.label}
                onChange={(v) => setAxis("severities", i, v)}
                label={`Severity ${i + 1}`}
                focus={focusField === `severities-${i}`}
              />
            ))}
          </fieldset>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Removing a severity column also removes that column&apos;s definition for every risk exposure. Rows and columns used by a
          risk scenario can&apos;t be removed.
        </p>
      </Modal>

      {editing && dirty && (
        <p className="mt-4 text-xs text-amber-700">You have unsaved changes. Tolerance limit: <LevelChip level={limit} /></p>
      )}
    </Card>
  );
}
