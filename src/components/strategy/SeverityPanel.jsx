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

const NEW = -1; // editIndex while adding an exposure

export function SeverityPanel({ strategy, canEdit, save }) {
  const [query, setQuery] = useState("");
  const [editIndex, setEditIndex] = useState(null); // null = closed, NEW = adding, else the row being edited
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
  const openNew = () => {
    setDraft({ name: "", definitions: severities.map(() => "") });
    setError("");
    setEditIndex(NEW);
  };
  const close = () => setEditIndex(null);
  const isNew = editIndex === NEW;
  const editing = editIndex !== null && !isNew ? exposures[editIndex] : null;

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      if (isNew) {
        await save("exposures", draft, `“${draft.name.trim()}” added`, "POST");
        setQuery("");
      } else {
        const next = exposures.map((e, i) => (i === editIndex ? { key: e.key, ...draft } : e));
        await save("exposures", { exposures: next }, `“${draft.name}” saved`);
      }
      close();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    setError("");
    try {
      await save(`exposures/${encodeURIComponent(editing.key)}`, undefined, `“${editing.name}” deleted`, "DELETE");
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
          <div className="flex flex-wrap items-center gap-2">
            <ConfirmButton variant="ghost" size="sm" confirmLabel="Click again to reset all" onConfirm={resetAll}>
              Reset to defaults
            </ConfirmButton>
            <Button size="sm" onClick={openNew}>
              + New exposure
            </Button>
          </div>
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
        title={isNew ? "New risk exposure" : editing ? `Edit ${editing.name}` : ""}
        footer={
          <>
            {editing && exposures.length > 1 && (
              <ConfirmButton
                variant="ghost"
                confirmLabel="Click again to delete"
                onConfirm={remove}
                disabled={saving}
                className="mr-auto"
              >
                Delete
              </ConfirmButton>
            )}
            <Button variant="secondary" onClick={close} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving} disabled={!draft?.name.trim()}>
              {isNew ? "Add exposure" : "Save"}
            </Button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4">
            <Alert>{error}</Alert>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Exposure name</span>
              <Input
                value={draft.name}
                maxLength={120}
                autoFocus={isNew}
                placeholder={isNew ? "e.g. Cyber exposure" : undefined}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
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
