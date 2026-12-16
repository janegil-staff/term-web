// src/components/analytics/BiaEditor.jsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, ConfirmButton, Input, Select } from "@/components/ui";
import { Drawer, Labeled, Metric, NumberInput, Section, textareaClass } from "@/components/assessment/fields";
import { biaResults, MAX_MONTHS } from "@/lib/biaMath";
import { formatDate, formatMoney } from "@/lib/format";
import { currency } from "@/lib/currency";
import { LocationPicker } from "@/components/company/LocationPicker";

const LEVELS = Array.from({ length: 11 }, (_, i) => i * 10);
const MONTHS = Array.from({ length: MAX_MONTHS + 1 }, (_, i) => i);

export function newBia({ ownerId, exposure }) {
  return { id: null, owner: ownerId ?? null, exposure, description: "", locations: [], monthlyGrossProfit: 0, factors: [], scenario: null };
}

const FIELDS = ["owner", "exposure", "description", "locations", "monthlyGrossProfit", "factors"];
const toPayload = (b) => Object.fromEntries(FIELDS.map((f) => [f, b[f]]));

/** Months 0–36 as a strip, shaded by how much of the business is lost. */
export function ImpactTimeline({ buckets }) {
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[36rem] grid-cols-9 gap-1">
        {buckets.map((b) => (
          <div key={b.from} className="text-center">
            <div
              className="flex h-14 items-end justify-center rounded-md bg-slate-100 ring-1 ring-slate-200"
              title={`${b.from}–${b.to} months: ${Math.round(b.impact * 100)}% lost`}
            >
              <div className="w-full rounded-md bg-red-500" style={{ height: `${b.impact * 100}%`, opacity: b.impact ? 0.35 + b.impact * 0.65 : 0 }} />
            </div>
            <div className="mt-1 text-xs font-semibold tabular-nums text-slate-900">{Math.round(b.impact * 100)}%</div>
            <div className="text-[11px] text-slate-500">{b.from}–{b.to} mo</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BiaEditor({ initial, strategy, people, scenarios, structure, canEdit, companyParam = "", onSave, onCreateScenario, onDelete, onClose }) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setFactor = (i, patch) => setDraft((d) => ({ ...d, factors: d.factors.map((f, fi) => (fi === i ? { ...f, ...patch } : f)) }));
  const readOnly = !canEdit;
  const isNew = !draft.id;
  const dirty = JSON.stringify(toPayload(draft)) !== JSON.stringify(toPayload(initial));
  const results = biaResults(draft, structure.locations);
  const fromLocations = results.basisSource === "locations";
  const linked = scenarios.find((s) => s.id === draft.scenario);
  const requestClose = () => (dirty && canEdit ? setConfirmClose(true) : onClose());

  const run = async (fn) => {
    setSaving(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open
      title={isNew ? "New business impact analysis" : initial.refLabel}
      subtitle={isNew ? "What a disruption costs over time" : `Created ${formatDate(initial.createdAt)} · updated ${formatDate(initial.updatedAt)}`}
      onClose={requestClose}
      footer={
        confirmClose ? (
          <>
            <span className="mr-auto text-sm text-slate-600">Discard unsaved changes?</span>
            <Button variant="secondary" onClick={() => setConfirmClose(false)}>Keep editing</Button>
            <Button variant="danger" onClick={onClose}>Discard</Button>
          </>
        ) : readOnly ? (
          <Button variant="secondary" onClick={onClose}>Close</Button>
        ) : (
          <>
            <div className="flex w-full sm:mr-auto sm:w-auto">
              {!isNew && initial.canDelete && (
                <ConfirmButton size="sm" variant="ghost" confirmLabel="Click again to delete" onConfirm={() => onDelete(initial)}>
                  Delete
                </ConfirmButton>
              )}
            </div>
            {!linked && (
              <Button variant="secondary" onClick={() => run(() => onCreateScenario(draft.id, toPayload(draft)))} disabled={saving} className="w-full sm:w-auto">
                Save and create risk scenario
              </Button>
            )}
            <Button variant="secondary" onClick={requestClose} disabled={saving} className="flex-1 sm:flex-none">Cancel</Button>
            <Button onClick={() => run(() => onSave(draft.id, toPayload(draft)))} loading={saving} disabled={!dirty && !isNew} className="flex-1 sm:flex-none">
              {isNew ? "Create analysis" : "Save changes"}
            </Button>
          </>
        )
      }
    >
      <Alert>{error}</Alert>

      <Section title="Analysis">
        <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-2">
          <Labeled label="Risk exposure" className="sm:col-span-2">
            <Select value={draft.exposure} onChange={(e) => set({ exposure: e.target.value })}>
              {strategy.exposures.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
            </Select>
          </Labeled>
          <Labeled label="Owner">
            <Select value={draft.owner ?? ""} onChange={(e) => set({ owner: e.target.value || null })}>
              <option value="">No owner</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (disabled)"}</option>)}
            </Select>
          </Labeled>
          <div className="sm:col-span-2">
            <div className="mb-1 text-sm font-medium text-slate-700">Affected locations</div>
            <LocationPicker value={draft.locations ?? []} structure={structure} onChange={(locations) => set({ locations })} disabled={readOnly} allLabel="None — type the gross profit" />
          </div>
          {fromLocations ? (
            <div className="rounded-md bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200 sm:col-span-2">
              <div className="text-slate-500">Monthly gross profit at risk</div>
              <div className="font-semibold text-slate-900 tabular-nums">{formatMoney(results.monthlyBasis)} {currency()}</div>
              <div className="text-xs text-slate-500">The locations&apos; annual gross profit ÷ 12 — change it under Company.</div>
            </div>
          ) : (
            <Labeled label={`Monthly gross profit at risk (${currency()})`} hint="What the affected business earns per month">
              <NumberInput value={draft.monthlyGrossProfit} onChange={(v) => set({ monthlyGrossProfit: v })} />
            </Labeled>
          )}
          <Labeled label="Description" className="sm:col-span-2">
            <textarea rows={3} maxLength={5000} value={draft.description} onChange={(e) => set({ description: e.target.value })} className={textareaClass} placeholder="What disruption is analysed?" />
          </Labeled>
        </fieldset>
        {linked && (
          <p className="mt-3 text-sm text-slate-600">
            Risk scenario:{" "}
            <Link href={`/assessment?scenario=${linked.id}${companyParam}`} className="font-medium text-brand-600 hover:underline">
              {linked.refLabel} →
            </Link>
          </p>
        )}
      </Section>

      <Section
        title={`Factors (${draft.factors.length})`}
        description="Each factor reduces the business for a period. Where factors overlap, the largest reduction counts."
        actions={
          canEdit && (
            <Button size="sm" variant="secondary" onClick={() => set({ factors: [...draft.factors, { name: "", beginMonth: 0, endMonth: 3, reducedLevel: 50, extraCost: 0 }] })}>
              + Add factor
            </Button>
          )
        }
      >
        {draft.factors.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            Add factors such as &ldquo;Production line down&rdquo; or &ldquo;Rented temporary premises&rdquo;.
          </p>
        ) : (
          <fieldset disabled={readOnly}>
            <ul className="space-y-2">
              {draft.factors.map((f, i) => (
                <li key={i} className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 sm:grid-cols-[1fr_6.5rem_6rem_6.5rem_8rem_auto] sm:items-end">
                  <Labeled label="Factor" className="col-span-2 sm:col-span-1">
                    <Input value={f.name} maxLength={200} onChange={(e) => setFactor(i, { name: e.target.value })} placeholder="Name" />
                  </Labeled>
                  <Labeled label="From month">
                    <Select value={f.beginMonth} onChange={(e) => setFactor(i, { beginMonth: Number(e.target.value) })}>
                      {MONTHS.slice(0, -1).map((m) => <option key={m} value={m}>{m}</option>)}
                    </Select>
                  </Labeled>
                  <Labeled label="To month">
                    <Select value={f.endMonth} onChange={(e) => setFactor(i, { endMonth: Number(e.target.value) })}>
                      {MONTHS.slice(1).map((m) => <option key={m} value={m}>{m}</option>)}
                    </Select>
                  </Labeled>
                  <Labeled label="Business lost">
                    <Select value={f.reducedLevel} onChange={(e) => setFactor(i, { reducedLevel: Number(e.target.value) })}>
                      {LEVELS.map((l) => <option key={l} value={l}>{l}%</option>)}
                    </Select>
                  </Labeled>
                  <Labeled label={`Extra cost (${currency()})`}>
                    <NumberInput value={f.extraCost} onChange={(v) => setFactor(i, { extraCost: v })} />
                  </Labeled>
                  {canEdit && (
                    <Button variant="ghost" size="sm" aria-label={`Remove ${f.name || "factor"}`} className="col-span-2 text-red-600 sm:col-span-1"
                      onClick={() => set({ factors: draft.factors.filter((_, fi) => fi !== i) })}>
                      Remove
                    </Button>
                  )}
                  {f.endMonth <= f.beginMonth && <p className="col-span-full text-xs text-red-600">The factor must end after it begins.</p>}
                </li>
              ))}
            </ul>
          </fieldset>
        )}
      </Section>

      <Section title="Impact over time">
        <ImpactTimeline buckets={results.buckets} />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Period" value={`${results.periodMonths} mo`} />
          <Metric label="Lost gross profit" value={formatMoney(results.lostGrossProfit)} />
          <Metric label="Extra costs" value={formatMoney(results.extraCost)} />
          <Metric label={`BI loss (${currency()})`} value={formatMoney(results.biLoss)} tone="red" />
        </div>
      </Section>
    </Drawer>
  );
}
