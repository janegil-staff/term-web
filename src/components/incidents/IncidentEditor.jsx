// src/components/incidents/IncidentEditor.jsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, ConfirmButton, Input, Select } from "@/components/ui";
import { Drawer, Labeled, Metric, NumberInput, Section, Segmented, textareaClass } from "@/components/assessment/fields";
import { LocationPicker } from "@/components/company/LocationPicker";
import { INCIDENT_STATUSES, INCIDENT_TYPES } from "@/lib/assessmentOptions";
import { formatDate, formatMoney } from "@/lib/format";
import { incidentAmounts } from "@/lib/incidentMath";
import { currency } from "@/lib/currency";

const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD in local time

export function newIncident({ ownerId, scenario }) {
  return {
    id: null,
    reference: "",
    type: "claim",
    status: "open",
    owner: ownerId ?? null,
    dateIncurred: today(),
    dateReported: today(),
    exposure: scenario?.exposure ?? null,
    scenario: scenario?.id ?? null,
    locations: scenario?.locations ?? [],
    description: "",
    causes: "",
    controlSystems: "",
    controlQuality: null,
    consequence: "",
    paidLoss: 0,
    lossReserves: 0,
    insurerId: null,
    insurer: "",
    retainedLoss: 0,
    gain: 0,
  };
}

const FIELDS = ["reference", "type", "status", "owner", "dateIncurred", "dateReported", "exposure", "scenario", "locations", "description", "causes", "controlSystems", "controlQuality", "consequence", "paidLoss", "lossReserves", "insurerId", "insurer", "retainedLoss", "gain"];
const toPayload = (i) => Object.fromEntries(FIELDS.map((f) => [f, i[f] ?? (f === "status" ? "open" : i[f])]));

export function IncidentEditor({ initial, strategy, people, scenarios, structure, canEdit, companyParam = "", onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const readOnly = !canEdit;
  const isNew = !draft.id;
  const dirty = JSON.stringify(toPayload(draft)) !== JSON.stringify(toPayload(initial));
  const amounts = incidentAmounts(draft);
  const insured = Boolean(draft.insurerId || draft.insurer);
  const linked = scenarios.find((s) => s.id === draft.scenario);
  const requestClose = () => (dirty && canEdit ? setConfirmClose(true) : onClose());

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(draft.id, toPayload(draft));
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  const linkScenario = (id) => {
    const s = scenarios.find((x) => x.id === id);
    // Pick up the scenario's exposure when none is chosen yet
    set({
      scenario: id || null,
      ...(s && !draft.exposure ? { exposure: s.exposure } : {}),
      ...(s && !(draft.locations ?? []).length ? { locations: s.locations ?? [] } : {}),
    });
  };

  return (
    <Drawer
      open
      title={isNew ? "Register incident" : `${initial.refLabel}${initial.reference ? ` · ${initial.reference}` : ""}`}
      subtitle={isNew ? "Claims, near misses and successes" : `Registered ${formatDate(initial.createdAt)} · updated ${formatDate(initial.updatedAt)}`}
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
            <Button variant="secondary" onClick={requestClose} disabled={saving} className="flex-1 sm:flex-none">Cancel</Button>
            <Button onClick={save} loading={saving} disabled={!dirty && !isNew} className="flex-1 sm:flex-none">
              {isNew ? "Register incident" : "Save changes"}
            </Button>
          </>
        )
      }
    >
      <Alert>{error}</Alert>

      <Section title="Incident">
        <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-2">
          <Labeled label="Type" className="sm:col-span-2">
            <Segmented label="Incident type" value={draft.type} options={INCIDENT_TYPES} onChange={(type) => set({ type })} disabled={readOnly} />
          </Labeled>
          <Labeled label="Date incurred">
            <Input type="date" value={draft.dateIncurred} max={today()} onChange={(e) => set({ dateIncurred: e.target.value })} />
          </Labeled>
          <Labeled label="Date reported">
            <Input type="date" value={draft.dateReported} min={draft.dateIncurred} onChange={(e) => set({ dateReported: e.target.value })} />
          </Labeled>
          <Labeled label="Owner">
            <Select value={draft.owner ?? ""} onChange={(e) => set({ owner: e.target.value || null })}>
              <option value="">No owner</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (disabled)"}</option>
              ))}
            </Select>
          </Labeled>
          <Labeled label="Reference" hint="Optional — e.g. the insurer's claim number">
            <Input value={draft.reference} maxLength={100} onChange={(e) => set({ reference: e.target.value })} />
          </Labeled>
          <Labeled label="Risk exposure" className="sm:col-span-2">
            <Select value={draft.exposure ?? ""} onChange={(e) => set({ exposure: e.target.value || null })}>
              <option value="">Not set</option>
              {strategy.exposures.map((e) => (
                <option key={e.key} value={e.key}>{e.name}</option>
              ))}
            </Select>
          </Labeled>
          <div className="sm:col-span-2">
            <div className="mb-1 text-sm font-medium text-slate-700">Involved locations</div>
            <LocationPicker value={draft.locations ?? []} structure={structure} onChange={(locations) => set({ locations })} disabled={readOnly} />
          </div>
          {draft.type === "claim" && (
            <Labeled label="Status" className="sm:col-span-2">
              <Segmented label="Status" value={draft.status ?? "open"} options={INCIDENT_STATUSES} onChange={(status) => set({ status })} disabled={readOnly} />
            </Labeled>
          )}
        </fieldset>
      </Section>

      <Section title="Risk scenario" description="Linking incidents to scenarios shows how real losses compare with your estimates.">
        <fieldset disabled={readOnly} className="space-y-2">
          <Select aria-label="Linked risk scenario" value={draft.scenario ?? ""} onChange={(e) => linkScenario(e.target.value)}>
            <option value="">Not linked</option>
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.refLabel} · {s.description ? s.description.slice(0, 70) : "No description"}
              </option>
            ))}
          </Select>
          {!draft.scenario && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
              Incidents should be linked to a risk scenario.
              {scenarios.length === 0 && " There are no scenarios yet — add them under Assessment & Treatment."}
            </p>
          )}
          {linked && (
            <Link
              href={`/assessment?scenario=${linked.id}${companyParam}`}
              className="inline-block text-sm font-medium text-brand-600 hover:underline"
            >
              Open {linked.refLabel} →
            </Link>
          )}
        </fieldset>
      </Section>

      <Section title="Description">
        <fieldset disabled={readOnly} className="grid gap-3 md:grid-cols-2">
          <Labeled label="Description">
            <textarea rows={4} maxLength={5000} value={draft.description} onChange={(e) => set({ description: e.target.value })} className={textareaClass} placeholder="What happened?" />
          </Labeled>
          <Labeled label="Causes and triggers">
            <textarea rows={4} maxLength={5000} value={draft.causes} onChange={(e) => set({ causes: e.target.value })} className={textareaClass} />
          </Labeled>
          <div className="space-y-2">
            <Labeled label="Control systems">
              <textarea rows={3} maxLength={5000} value={draft.controlSystems} onChange={(e) => set({ controlSystems: e.target.value })} className={textareaClass} />
            </Labeled>
            <Select aria-label="Quality of control" value={draft.controlQuality ?? ""} onChange={(e) => set({ controlQuality: e.target.value || null })}>
              <option value="">Quality of control — not rated</option>
              {[...strategy.controlQualities].reverse().map((q) => (
                <option key={q.key} value={q.key}>{q.label}</option>
              ))}
            </Select>
          </div>
          <Labeled label="Consequence">
            <textarea rows={4} maxLength={5000} value={draft.consequence} onChange={(e) => set({ consequence: e.target.value })} className={textareaClass} />
          </Labeled>
        </fieldset>
      </Section>

      {draft.type === "claim" && (
        <Section title="Loss">
          <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-2">
            <Labeled label={`Paid loss (${currency()})`}>
              <NumberInput value={draft.paidLoss} onChange={(v) => set({ paidLoss: v })} />
            </Labeled>
            <Labeled label={`Loss reserves (${currency()})`} hint="Expected further payments">
              <NumberInput value={draft.lossReserves} onChange={(v) => set({ lossReserves: v })} />
            </Labeled>
            <Labeled
              label="Insurer / transferee"
              hint={structure.insurers.length ? "None = the company carries the whole loss" : "Add insurers under Company to choose one here"}
            >
              <Select
                value={draft.insurerId ? `id:${draft.insurerId}` : draft.insurer ? "text" : ""}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "text") return;
                  set(v ? { insurerId: v.slice(3), insurer: "" } : { insurerId: null, insurer: "" });
                }}
              >
                <option value="">None</option>
                {draft.insurer && !draft.insurerId && <option value="text">{draft.insurer} (typed earlier)</option>}
                {structure.insurers.map((i) => <option key={i.id} value={`id:${i.id}`}>{i.name}</option>)}
              </Select>
            </Labeled>
            <Labeled label={`Retained loss (${currency()})`} hint={insured ? "The part the company pays itself" : "Equals incurred loss without an insurer"}>
              <NumberInput value={insured ? draft.retainedLoss : amounts.incurredLoss} onChange={(v) => set({ retainedLoss: v })} disabled={readOnly || !insured} />
            </Labeled>
          </fieldset>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Metric big tone="red" label="Incurred loss" value={formatMoney(amounts.incurredLoss)} sub="Paid + reserves" />
            <Metric label="Retained" value={formatMoney(amounts.retainedLoss)} />
            <Metric label="Transferred" value={formatMoney(amounts.transferredLoss)} tone={amounts.transferredLoss ? "blue" : "slate"} />
          </div>
          {insured && draft.retainedLoss > amounts.incurredLoss && (
            <p className="mt-2 text-sm text-red-600">Retained loss can't be more than the incurred loss.</p>
          )}
        </Section>
      )}

      {draft.type === "success" && (
        <Section title="Gain" description="A risk that turned out well.">
          <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-2">
            <Labeled label={`Gain (${currency()})`}>
              <NumberInput value={draft.gain} onChange={(v) => set({ gain: v })} />
            </Labeled>
          </fieldset>
        </Section>
      )}

      {draft.type === "near_miss" && (
        <p className="rounded-lg bg-white px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
          Near misses have no cost, but recording them shows where the next loss may come from.
        </p>
      )}
    </Drawer>
  );
}
