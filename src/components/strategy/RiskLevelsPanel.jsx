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
