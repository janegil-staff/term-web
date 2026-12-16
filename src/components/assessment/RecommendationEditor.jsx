// src/components/assessment/RecommendationEditor.jsx
"use client";

import { useMemo, useState } from "react";
import { Alert, Button, Input, Select } from "@/components/ui";
import { LevelChip, levelMap } from "@/components/strategy/shared";
import { RECOMMENDATION_STATUSES, RISK_TREATMENTS } from "@/lib/assessmentOptions";
import { formatMoney, formatYears } from "@/lib/format";
import { evaluateRecommendation } from "@/lib/riskMath";
import { Drawer, Labeled, LevelPanel, Metric, NumberInput, Section, textareaClass } from "./fields";
import { currency } from "@/lib/currency";

/** Defaults for a new recommendation: starts from the scenario's current situation. */
export function newRecommendation(scenario) {
  return {
    id: undefined,
    tempId: `new-${Date.now()}`,
    name: "",
    status: "assigned",
    treatment: "loss_prevention",
    targetDate: null,
    description: "",
    responsible: scenario.owner ?? null,
    targetProbability: scenario.probability,
    targetMultiplier: 1,
    targetSeverity: scenario.severity,
    targetLoss: scenario.lossEstimate,
    targetNetIncomeLoss: scenario.netIncomeLoss,
    implementationCost: 0,
    annualOperationCost: 0,
    lifetimeYears: 1,
    discountRate: 5,
  };
}

export function RecommendationEditor({ open, initial, scenarioEal, scenarioLevel, strategy, people, readOnly, onApply, onRemove, onClose }) {
  const [rec, setRec] = useState(initial);
  const [error, setError] = useState("");
  const levels = useMemo(() => levelMap(strategy.riskLevels), [strategy.riskLevels]);
  const set = (patch) => setRec((r) => ({ ...r, ...patch }));

  const results = evaluateRecommendation(strategy, scenarioEal, rec);
  const targetLevel = levels.get(results.targetLevel);
  const targetProb = strategy.probabilities.find((p) => p.key === rec.targetProbability);
  const isNew = !rec.id;

  const apply = () => {
    if (!rec.name.trim()) return setError("Give the recommendation a name");
    onApply(rec);
  };

  return (
    <Drawer
      open={open}
      level={2}
      wide={false}
      title={isNew ? "New recommendation" : rec.name || "Recommendation"}
      subtitle="Changes are saved together with the risk scenario"
      onClose={onClose}
      badge={targetLevel && <LevelChip level={targetLevel} short />}
      footer={
        readOnly ? (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            {!isNew && (
              <Button variant="ghost" className="mr-auto text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => onRemove(rec)}>
                Remove
              </Button>
            )}
            <Button variant="secondary" onClick={onClose} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button onClick={apply} className="flex-1 sm:flex-none">{isNew ? "Add recommendation" : "Apply changes"}</Button>
          </>
        )
      }
    >
      <Alert>{error}</Alert>

      <Section title="Recommendation">
        <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-2">
          <Labeled label="Name" className="sm:col-span-2">
            <Input value={rec.name} maxLength={200} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Install sprinkler system" />
          </Labeled>
          <Labeled label="Status">
            <Select value={rec.status} onChange={(e) => set({ status: e.target.value })}>
              {RECOMMENDATION_STATUSES.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </Select>
          </Labeled>
          <Labeled label="Risk treatment">
            <Select value={rec.treatment} onChange={(e) => set({ treatment: e.target.value })}>
              {RISK_TREATMENTS.map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </Select>
          </Labeled>
          <Labeled label="Responsible">
            <Select value={rec.responsible ?? ""} onChange={(e) => set({ responsible: e.target.value || null })}>
              <option value="">Not assigned</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (disabled)"}</option>
              ))}
            </Select>
          </Labeled>
          <Labeled label="Target date">
            <Input type="date" value={rec.targetDate ?? ""} onChange={(e) => set({ targetDate: e.target.value || null })} />
          </Labeled>
          <Labeled label="Description" className="sm:col-span-2">
            <textarea rows={3} maxLength={5000} value={rec.description} onChange={(e) => set({ description: e.target.value })} className={textareaClass} />
          </Labeled>
        </fieldset>
      </Section>

      <Section title="After implementation" description="The expected situation once this recommendation is in place.">
        <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-[1fr_6rem_1fr]">
          <Labeled label="Target probability" hint={targetProb ? `${targetProb.frequencyLabel}${Number(rec.targetMultiplier) !== 1 ? ` × ${rec.targetMultiplier}` : ""}` : ""}>
            <Select value={rec.targetProbability} onChange={(e) => set({ targetProbability: e.target.value })}>
              {strategy.probabilities.map((p) => (
                <option key={p.key} value={p.key}>{p.label}</option>
              ))}
            </Select>
          </Labeled>
          <Labeled label="Multiplier">
            <NumberInput value={rec.targetMultiplier} onChange={(v) => set({ targetMultiplier: v })} />
          </Labeled>
          <Labeled label="Target severity">
            <Select value={rec.targetSeverity} onChange={(e) => set({ targetSeverity: e.target.value })}>
              {strategy.severities.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </Select>
          </Labeled>
          <Labeled label={`Target loss (${currency()})`} className="sm:col-span-1">
            <NumberInput value={rec.targetLoss} onChange={(v) => set({ targetLoss: v })} />
          </Labeled>
          <div className="hidden sm:block" />
          <Labeled label={`Target net income loss (${currency()})`}>
            <NumberInput value={rec.targetNetIncomeLoss} onChange={(v) => set({ targetNetIncomeLoss: v })} />
          </Labeled>
        </fieldset>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Metric label={`Target annual loss (${currency()})`} value={formatMoney(results.targetAnnualLoss)} sub={`Now ${formatMoney(scenarioEal)}`} />
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-slate-200">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Level</div>
            <div className="flex flex-1 flex-wrap items-center justify-end gap-1.5 text-sm">
              <LevelChip level={levels.get(scenarioLevel)} short />
              <span className="text-slate-400">→</span>
              <LevelChip level={targetLevel} short />
            </div>
          </div>
        </div>
      </Section>

      <Section title="Cost" description="Discounted over the investment life time.">
        <fieldset disabled={readOnly} className="grid grid-cols-2 gap-3">
          <Labeled label={`Implementation (${currency()})`}>
            <NumberInput value={rec.implementationCost} onChange={(v) => set({ implementationCost: v })} />
          </Labeled>
          <Labeled label={`Annual operation (${currency()})`}>
            <NumberInput value={rec.annualOperationCost} onChange={(v) => set({ annualOperationCost: v })} />
          </Labeled>
          <Labeled label="Life time">
            <NumberInput value={rec.lifetimeYears} onChange={(v) => set({ lifetimeYears: Math.min(v, 100) })} suffix="years" />
          </Labeled>
          <Labeled label="Discount rate">
            <NumberInput value={rec.discountRate} onChange={(v) => set({ discountRate: Math.min(v, 100) })} suffix="%" />
          </Labeled>
        </fieldset>
      </Section>

      <Section title="Result">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Metric big label={`NPV (${currency()})`} value={formatMoney(results.npv)} tone={results.npv > 0 ? "green" : results.npv < 0 ? "red" : "slate"} />
          <Metric big label="Payback" value={formatYears(results.paybackYears)} tone="blue" />
          <Metric label="Expected annual benefit" value={formatMoney(results.annualBenefit)} tone={results.annualBenefit > 0 ? "green" : "red"} />
          <Metric label="Cost of risk without" value={formatMoney(results.costWithout)} />
          <Metric label="Cost of risk with" value={formatMoney(results.costWith)} />
        </div>
        <div className="mt-4">
          <LevelPanel level={levels.get(scenarioLevel)} title="Policy for the current risk level" />
        </div>
      </Section>
    </Drawer>
  );
}
