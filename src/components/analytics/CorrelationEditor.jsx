// src/components/analytics/CorrelationEditor.jsx
"use client";

import { useState } from "react";
import { Alert, Button, ConfirmButton, Input, Modal, Select } from "@/components/ui";
import { Labeled, NumberInput, textareaClass } from "@/components/assessment/fields";

export function newCorrelation(scenarios) {
  return { id: null, name: "", scenarioA: scenarios[0]?.id ?? "", scenarioB: scenarios[1]?.id ?? "", aToB: 0.5, bToA: 0, description: "" };
}

const scenarioLabel = (s) => `${s.refLabel} · ${(s.description || "No description").slice(0, 60)}`;

export function CorrelationEditor({ initial, scenarios, canEdit, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const isNew = !draft.id;
  const a = scenarios.find((s) => s.id === draft.scenarioA);
  const b = scenarios.find((s) => s.id === draft.scenarioB);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const { id, name, scenarioA, scenarioB, aToB, bToA, description } = draft;
      await onSave(id, { name, scenarioA, scenarioB, aToB, bToA, description });
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={isNew ? "New correlation" : draft.name || "Correlation"}
      onClose={onClose}
      footer={
        canEdit ? (
          <>
            {!isNew && initial.canDelete && (
              <ConfirmButton variant="ghost" confirmLabel="Click again to delete" onConfirm={() => onDelete(initial)}>Delete</ConfirmButton>
            )}
            <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button onClick={save} loading={saving}>{isNew ? "Add correlation" : "Save"}</Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>Close</Button>
        )
      }
    >
      <fieldset disabled={!canEdit} className="space-y-3">
        <Alert>{error}</Alert>
        <Labeled label="Name">
          <Input value={draft.name} maxLength={200} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Fire stops production" autoFocus={isNew} />
        </Labeled>
        <Labeled label="Risk scenario 1">
          <Select value={draft.scenarioA} onChange={(e) => set({ scenarioA: e.target.value })}>
            {scenarios.map((s) => <option key={s.id} value={s.id}>{scenarioLabel(s)}</option>)}
          </Select>
        </Labeled>
        <Labeled label="Risk scenario 2">
          <Select value={draft.scenarioB} onChange={(e) => set({ scenarioB: e.target.value })}>
            {scenarios.map((s) => <option key={s.id} value={s.id}>{scenarioLabel(s)}</option>)}
          </Select>
        </Labeled>
        {draft.scenarioA && draft.scenarioA === draft.scenarioB && <p className="text-sm text-red-600">Pick two different scenarios.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Labeled label="1 → 2" hint={`If ${a?.refLabel ?? "1"} happens, chance ${b?.refLabel ?? "2"} happens too`}>
            <NumberInput value={Math.round(draft.aToB * 100)} onChange={(v) => set({ aToB: Math.min(100, v) / 100 })} suffix="%" />
          </Labeled>
          <Labeled label="1 ← 2" hint={`If ${b?.refLabel ?? "2"} happens, chance ${a?.refLabel ?? "1"} happens too`}>
            <NumberInput value={Math.round(draft.bToA * 100)} onChange={(v) => set({ bToA: Math.min(100, v) / 100 })} suffix="%" />
          </Labeled>
        </div>
        <Labeled label="Description">
          <textarea rows={3} maxLength={5000} value={draft.description} onChange={(e) => set({ description: e.target.value })} className={textareaClass} />
        </Labeled>
      </fieldset>
    </Modal>
  );
}
