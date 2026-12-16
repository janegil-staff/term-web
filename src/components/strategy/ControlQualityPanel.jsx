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
