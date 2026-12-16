// src/components/assessment/ScenarioEditor.jsx
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Alert, Badge, Button, ConfirmButton, Select } from "@/components/ui";
import { LevelChip, levelMap, textOn } from "@/components/strategy/shared";
import { POTENTIAL_EFFECTS, RECOMMENDATION_STATUSES, RISK_TREATMENTS } from "@/lib/assessmentOptions";
import { formatDate, formatMoney, formatYears } from "@/lib/format";
import { evaluateRecommendation, evaluateScenario } from "@/lib/riskMath";
import { LocationPicker } from "@/components/company/LocationPicker";
import { Drawer, Labeled, LevelPanel, Metric, NumberInput, Section, Segmented, cx, textareaClass } from "./fields";
import { RecommendationEditor, newRecommendation } from "./RecommendationEditor";
import { currency } from "@/lib/currency";

const STATUS_TONE = { assigned: "blue", waived: "slate", completed: "green" };
const labelOf = (list, key) => list.find((x) => x.key === key)?.label ?? key;

/** A blank scenario using the company's lowest probability and severity. */
export function newScenario(strategy, ownerId) {
  return {
    id: null,
    owner: ownerId ?? null,
    exposure: strategy.exposures[0]?.key ?? "",
    locations: [],
    description: "",
    causes: "",
    currentControl: "",
    controlQuality: null,
    impact: "",
    potentialEffect: "hazard",
    lossEstimate: 0,
    netIncomeLoss: 0,
    probability: strategy.probabilities.at(-1)?.key ?? "",
    multiplier: 1,
    severity: strategy.severities[0]?.key ?? "",
    recommendations: [],
  };
}

/** Strips computed fields before sending to the API. */
function toPayload(s) {
  const pick = ({ id, name, status, treatment, targetDate, description, responsible, targetProbability, targetMultiplier, targetSeverity, targetLoss, targetNetIncomeLoss, implementationCost, annualOperationCost, lifetimeYears, discountRate }) => ({
    ...(id ? { id } : {}),
    name, status, treatment, targetDate, description, responsible, targetProbability, targetMultiplier, targetSeverity,
    targetLoss, targetNetIncomeLoss, implementationCost, annualOperationCost, lifetimeYears, discountRate,
  });
  return {
    owner: s.owner,
    exposure: s.exposure,
    locations: s.locations ?? [],
    description: s.description,
    causes: s.causes,
    currentControl: s.currentControl,
    controlQuality: s.controlQuality,
    impact: s.impact,
    potentialEffect: s.potentialEffect,
    lossEstimate: s.lossEstimate,
    netIncomeLoss: s.netIncomeLoss,
    probability: s.probability,
    multiplier: s.multiplier,
    severity: s.severity,
    recommendations: s.recommendations.map(pick),
  };
}

export function ScenarioEditor({ initial, strategy, people, structure, canEdit, companyParam = "", onSave, onDuplicate, onDelete, onClose }) {
  const [draft, setDraft] = useState(initial);
  const [recEditing, setRecEditing] = useState(null); // recommendation being edited
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);

  const levels = useMemo(() => levelMap(strategy.riskLevels), [strategy.riskLevels]);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const readOnly = !canEdit;
  const isNew = !draft.id;
  const dirty = JSON.stringify(toPayload(draft)) !== JSON.stringify(toPayload(initial));

  const results = evaluateScenario(strategy, draft);
  const level = levels.get(results.currentLevel);
  const prob = strategy.probabilities.find((p) => p.key === draft.probability);
  const exposure = strategy.exposures.find((e) => e.key === draft.exposure);
  const sevIndex = strategy.severities.findIndex((s) => s.key === draft.severity);
  const severityMeaning = exposure?.definitions?.[sevIndex];

  const recs = draft.recommendations.map((r) => ({ ...r, ...evaluateRecommendation(strategy, results.expectedAnnualLoss, r) }));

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

  const applyRec = (rec) => {
    setDraft((d) => {
      const key = (r) => r.id ?? r.tempId;
      const exists = d.recommendations.some((r) => key(r) === key(rec));
      return {
        ...d,
        recommendations: exists ? d.recommendations.map((r) => (key(r) === key(rec) ? rec : r)) : [...d.recommendations, rec],
      };
    });
    setRecEditing(null);
  };
  const removeRec = (rec) => {
    const key = (r) => r.id ?? r.tempId;
    setDraft((d) => ({ ...d, recommendations: d.recommendations.filter((r) => key(r) !== key(rec)) }));
    setRecEditing(null);
  };

  return (
    <>
      <Drawer
        open
        title={isNew ? "New risk scenario" : `${initial.refLabel} · ${labelOf(strategy.exposures.map((e) => ({ key: e.key, label: e.name })), initial.exposure)}`}
        subtitle={isNew ? "Describe the risk and estimate its size" : `Created ${formatDate(initial.createdAt)} · updated ${formatDate(initial.updatedAt)}`}
        badge={level && <LevelChip level={level} short className="hidden sm:inline-flex" />}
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
              <div className="flex w-full justify-between gap-2 sm:mr-auto sm:w-auto sm:justify-start">
                {!isNew && initial.canDelete && (
                  <ConfirmButton size="sm" variant="ghost" confirmLabel="Click again to delete" onConfirm={() => onDelete(initial)}>
                    Delete
                  </ConfirmButton>
                )}
                {!isNew && (
                  <Button size="sm" variant="ghost" onClick={() => onDuplicate(initial)} disabled={dirty} title={dirty ? "Save first" : undefined}>
                    Duplicate
                  </Button>
                )}
              </div>
              <Button variant="secondary" onClick={requestClose} disabled={saving} className="flex-1 sm:flex-none">Cancel</Button>
              <Button onClick={save} loading={saving} disabled={!dirty && !isNew} className="flex-1 sm:flex-none">
                {isNew ? "Create scenario" : "Save changes"}
              </Button>
            </>
          )
        }
      >
        <Alert>{error}</Alert>

        <Section title="Scenario">
          <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-2">
            <Labeled label="Risk exposure" className="sm:col-span-2">
              <Select value={draft.exposure} onChange={(e) => set({ exposure: e.target.value })}>
                {strategy.exposures.map((e) => (
                  <option key={e.key} value={e.key}>{e.name}</option>
                ))}
              </Select>
            </Labeled>
            <Labeled label="Owner">
              <Select value={draft.owner ?? ""} onChange={(e) => set({ owner: e.target.value || null })}>
                <option value="">No owner</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (disabled)"}</option>
                ))}
              </Select>
            </Labeled>
            <Labeled label="Potential effect">
              <Segmented label="Potential effect" value={draft.potentialEffect} options={POTENTIAL_EFFECTS} onChange={(v) => set({ potentialEffect: v })} disabled={readOnly} />
            </Labeled>
            {structure && (
              <div className="sm:col-span-2">
                <div className="mb-1 text-sm font-medium text-slate-700">Involved locations</div>
                <LocationPicker value={draft.locations ?? []} structure={structure} onChange={(locations) => set({ locations })} disabled={readOnly} />
              </div>
            )}
          </fieldset>
        </Section>

        <Section title="Description">
          <fieldset disabled={readOnly} className="grid gap-3 md:grid-cols-2">
            <Labeled label="Description">
              <textarea rows={4} maxLength={5000} value={draft.description} onChange={(e) => set({ description: e.target.value })} className={textareaClass} placeholder="What could happen?" />
            </Labeled>
            <Labeled label="Potential causes and triggers">
              <textarea rows={4} maxLength={5000} value={draft.causes} onChange={(e) => set({ causes: e.target.value })} className={textareaClass} />
            </Labeled>
            <div className="space-y-2">
              <Labeled label="Current control">
                <textarea rows={3} maxLength={5000} value={draft.currentControl} onChange={(e) => set({ currentControl: e.target.value })} className={textareaClass} placeholder="What is in place today?" />
              </Labeled>
              <Select aria-label="Quality of control" value={draft.controlQuality ?? ""} onChange={(e) => set({ controlQuality: e.target.value || null })}>
                <option value="">Quality of control — not rated</option>
                {[...strategy.controlQualities].reverse().map((q) => (
                  <option key={q.key} value={q.key}>{q.label}</option>
                ))}
              </Select>
            </div>
            <Labeled label="Potential impact">
              <textarea rows={4} maxLength={5000} value={draft.impact} onChange={(e) => set({ impact: e.target.value })} className={textareaClass} />
            </Labeled>
          </fieldset>
        </Section>

        <Section title="Current risk">
          <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-2">
            <Labeled label={`Loss estimate (${currency()})`}>
              <NumberInput value={draft.lossEstimate} onChange={(v) => set({ lossEstimate: v })} />
            </Labeled>
            <Labeled label={`Net income loss estimate (${currency()})`}>
              <NumberInput value={draft.netIncomeLoss} onChange={(v) => set({ netIncomeLoss: v })} />
            </Labeled>
            <div className="grid grid-cols-[1fr_5.5rem] gap-3">
              <Labeled label="Probability">
                <Select value={draft.probability} onChange={(e) => set({ probability: e.target.value })}>
                  {strategy.probabilities.map((p) => (
                    <option key={p.key} value={p.key}>{p.label}{p.frequencyLabel ? ` · ${p.frequencyLabel}` : ""}</option>
                  ))}
                </Select>
              </Labeled>
              <Labeled label="Multiplier">
                <NumberInput value={draft.multiplier} onChange={(v) => set({ multiplier: v })} />
              </Labeled>
            </div>
            <Labeled label="Severity">
              <Select value={draft.severity} onChange={(e) => set({ severity: e.target.value })}>
                {strategy.severities.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </Select>
            </Labeled>
          </fieldset>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="grid gap-3">
              <Metric
                big
                tone="blue"
                label={`Expected annual loss (${currency()})`}
                value={formatMoney(results.expectedAnnualLoss)}
                sub={prob ? `${prob.frequencyLabel}${Number(draft.multiplier) !== 1 ? ` × ${draft.multiplier}` : ""} · (loss + net income loss) × frequency` : ""}
              />
              {severityMeaning && (
                <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {strategy.severities[sevIndex]?.label} for this exposure
                  </div>
                  {severityMeaning}
                </div>
              )}
            </div>
            <LevelPanel level={level} title="Current risk level" />
          </div>
        </Section>

        {!isNew && (
          <Section
            title={`Incidents (${initial.incidents?.count ?? 0})`}
            description="Real incidents linked to this scenario."
            actions={
              <Link href={`/incidents?scenario=${initial.id}${companyParam}`} className="text-sm font-medium text-brand-600 hover:underline">
                {initial.incidents?.count ? "View incidents →" : "Register incident →"}
              </Link>
            }
          >
            {initial.incidents?.count ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Metric label="Incurred loss, all time" value={formatMoney(initial.incidents.incurredLoss)} tone="red" />
                <Metric
                  label="Annual incident loss"
                  value={formatMoney(initial.incidents.annualIncidentLoss)}
                  sub={`Average since ${initial.incidents.firstYear}`}
                />
                <Metric
                  label="Compared with estimate"
                  value={results.expectedAnnualLoss ? `${Math.round((initial.incidents.annualIncidentLoss / results.expectedAnnualLoss) * 100)}%` : "—"}
                  sub="of expected annual loss"
                  tone={initial.incidents.annualIncidentLoss > results.expectedAnnualLoss ? "red" : "slate"}
                />
              </div>
            ) : (
              <p className="text-sm text-slate-500">No incidents are linked yet.</p>
            )}
          </Section>
        )}

        <Section
          title={`Recommendations (${recs.length})`}
          description="Treatments that would lower the risk."
          actions={
            canEdit && (
              <Button size="sm" variant="secondary" onClick={() => setRecEditing(newRecommendation(draft))}>
                + Add recommendation
              </Button>
            )
          }
        >
          {recs.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
              No recommendations yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {recs.map((r) => {
                const target = levels.get(r.targetLevel);
                return (
                  <li key={r.id ?? r.tempId}>
                    <button
                      type="button"
                      onClick={() => setRecEditing(r)}
                      className="w-full rounded-lg bg-white p-3 text-left ring-1 ring-slate-200 transition hover:ring-brand-500"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1 truncate font-medium text-slate-900">{r.name}</span>
                        <Badge tone={STATUS_TONE[r.status]}>{labelOf(RECOMMENDATION_STATUSES, r.status)}</Badge>
                        {!r.id && <Badge tone="amber">Not saved</Badge>}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {labelOf(RISK_TREATMENTS, r.treatment)}
                        {r.targetDate ? ` · due ${formatDate(r.targetDate)}` : ""}
                        {r.responsible ? ` · ${people.find((p) => p.id === r.responsible)?.name ?? ""}` : ""}
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                        <span>
                          <span className="block text-slate-400">NPV</span>
                          <span className={cx("font-semibold tabular-nums", r.npv > 0 ? "text-emerald-700" : r.npv < 0 ? "text-red-700" : "")}>{formatMoney(r.npv)}</span>
                        </span>
                        <span>
                          <span className="block text-slate-400">Payback</span>
                          <span className="font-semibold">{formatYears(r.paybackYears)}</span>
                        </span>
                        <span>
                          <span className="block text-slate-400">Annual benefit</span>
                          <span className="font-semibold tabular-nums">{formatMoney(r.annualBenefit)}</span>
                        </span>
                        <span>
                          <span className="block text-slate-400">Target level</span>
                          {target ? (
                            <span className="mt-0.5 inline-block rounded px-1.5 py-0.5 font-semibold" style={{ backgroundColor: target.color, color: textOn(target.color) }}>
                              {target.label}
                            </span>
                          ) : "—"}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </Drawer>

      {recEditing && (
        <RecommendationEditor
          open
          key={recEditing.id ?? recEditing.tempId}
          initial={recEditing}
          scenarioEal={results.expectedAnnualLoss}
          scenarioLevel={results.currentLevel}
          strategy={strategy}
          people={people}
          readOnly={readOnly}
          onApply={applyRec}
          onRemove={removeRec}
          onClose={() => setRecEditing(null)}
        />
      )}
    </>
  );
}
