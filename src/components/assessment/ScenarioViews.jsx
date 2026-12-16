// src/components/assessment/ScenarioViews.jsx
"use client";

import { Badge } from "@/components/ui";
import { LevelChip, shortLabel, textOn } from "@/components/strategy/shared";
import { RECOMMENDATION_STATUSES, RISK_TREATMENTS } from "@/lib/assessmentOptions";
import { formatCompact, formatMoney, formatYears } from "@/lib/format";
import { cx } from "./fields";
import { currency } from "@/lib/currency";

const STATUS_TONE = { assigned: "blue", waived: "slate", completed: "green" };
const labelOf = (list, key) => list.find((x) => x.key === key)?.label ?? key;

function SortHeader({ label, field, sort, onSort, className }) {
  const active = sort.field === field;
  return (
    <th className={cx("px-3 py-3", className)}>
      <button type="button" onClick={() => onSort(field)} className="inline-flex items-center gap-1 whitespace-nowrap uppercase hover:text-slate-900">
        {label}
        <span className={cx("text-[10px]", active ? "text-slate-900" : "text-slate-300")}>{active && sort.dir === "asc" ? "▲" : "▼"}</span>
      </button>
    </th>
  );
}

function RecRows({ scenario, levels }) {
  return scenario.recommendations.map((r) => {
    const target = levels.get(r.targetLevel);
    return (
      <tr key={r.id} className="bg-slate-50/70 text-xs text-slate-600">
        <td />
        <td className="px-3 py-2" colSpan={2}>
          <span className="mr-2 text-slate-400">↳</span>
          <span className="font-medium text-slate-800">{r.name}</span>
          <span className="ml-2 text-slate-400">{labelOf(RISK_TREATMENTS, r.treatment)}</span>
        </td>
        <td className="px-3 py-2"><Badge tone={STATUS_TONE[r.status]}>{labelOf(RECOMMENDATION_STATUSES, r.status)}</Badge></td>
        <td className={cx("px-3 py-2 text-right tabular-nums font-medium", r.npv > 0 ? "text-emerald-700" : "text-red-700")}>NPV {formatMoney(r.npv)}</td>
        <td className="px-3 py-2">Payback {formatYears(r.paybackYears)}</td>
        <td className="px-3 py-2">{target && <LevelChip level={target} short />}</td>
      </tr>
    );
  });
}

export function ScenarioTable({ scenarios, levels, exposureName, personName, showRecs, sort, onSort, onOpen }) {
  return (
    <>
      {/* Large screens */}
      <div className="hidden overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-slate-200 md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-600">
            <tr>
              <SortHeader label="Ref" field="ref" sort={sort} onSort={onSort} className="w-24" />
              <th className="px-3 py-3 uppercase">Description</th>
              <th className="hidden px-3 py-3 uppercase lg:table-cell">Risk exposure</th>
              <th className="px-3 py-3 uppercase">Owner</th>
              <SortHeader label={`EAL (${currency()}/yr)`} field="eal" sort={sort} onSort={onSort} className="text-right" />
              <th className="px-3 py-3 uppercase">Recs</th>
              <SortHeader label="Level" field="level" sort={sort} onSort={onSort} className="w-36" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {scenarios.map((s) => {
              const level = levels.get(s.currentLevel);
              const open = s.recommendations.filter((r) => r.status === "assigned").length;
              return [
                <tr
                  key={s.id}
                  tabIndex={0}
                  onClick={() => onOpen(s)}
                  onKeyDown={(e) => e.key === "Enter" && onOpen(s)}
                  className="cursor-pointer align-top transition hover:bg-brand-50/50 focus:bg-brand-50 focus:outline-none"
                >
                  <td className="px-3 py-3 font-mono text-xs font-semibold text-slate-500">{s.refLabel}</td>
                  <td className="px-3 py-3">
                    <div className="line-clamp-2 font-medium text-slate-900">{s.description || <span className="italic text-slate-400">No description</span>}</div>
                    <div className="mt-0.5 text-xs text-slate-500 lg:hidden">{exposureName(s.exposure)}</div>
                  </td>
                  <td className="hidden px-3 py-3 text-slate-600 lg:table-cell">{exposureName(s.exposure)}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-slate-600">{personName(s.owner) ?? "—"}</td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums text-slate-900">{formatMoney(s.expectedAnnualLoss)}</td>
                  <td className="px-3 py-3 text-xs whitespace-nowrap text-slate-600">
                    {s.recommendations.length ? (
                      <span>{s.recommendations.length}{open ? <span className="text-brand-600"> · {open} open</span> : null}</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3">{level && <LevelChip level={level} short />}</td>
                </tr>,
                showRecs && <RecRows key={`${s.id}-recs`} scenario={s} levels={levels} />,
              ];
            })}
          </tbody>
        </table>
      </div>

      {/* Phones */}
      <ul className="space-y-2 md:hidden">
        {scenarios.map((s) => {
          const level = levels.get(s.currentLevel);
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onOpen(s)} className="w-full overflow-hidden rounded-lg bg-white text-left shadow-sm ring-1 ring-slate-200 active:bg-slate-50">
                <div className="flex">
                  <div className="w-1.5 shrink-0" style={{ backgroundColor: level?.color }} />
                  <div className="min-w-0 flex-1 p-3">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-500">{s.refLabel}</span>
                      <span className="truncate text-slate-500">{exposureName(s.exposure)}</span>
                    </div>
                    <div className="mt-1 line-clamp-2 font-medium text-slate-900">{s.description || <span className="italic text-slate-400">No description</span>}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      {level && <LevelChip level={level} short />}
                      <span className="font-semibold tabular-nums text-slate-900">{formatCompact(s.expectedAnnualLoss)} {currency()}/yr</span>
                      {personName(s.owner) && <span>{personName(s.owner)}</span>}
                      {s.recommendations.length > 0 && <span>{s.recommendations.length} rec.</span>}
                    </div>
                    {showRecs && s.recommendations.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-xs">
                        {s.recommendations.map((r) => (
                          <li key={r.id} className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate text-slate-700">↳ {r.name}</span>
                            <Badge tone={STATUS_TONE[r.status]}>{labelOf(RECOMMENDATION_STATUSES, r.status)}</Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Scenarios counted on the company's risk matrix. Tap a cell to filter the list. */
export function ScenarioHeatmap({ scenarios, strategy, levels, selected, onSelect }) {
  const counts = new Map();
  for (const s of scenarios) {
    const k = `${s.probability}|${s.severity}`;
    const c = counts.get(k) ?? { n: 0, eal: 0 };
    counts.set(k, { n: c.n + 1, eal: c.eal + s.expectedAnnualLoss });
  }
  const cols = strategy.severities.length;

  return (
    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
      <div className="grid gap-1 sm:gap-2" style={{ gridTemplateColumns: `minmax(4.25rem, max-content) repeat(${cols}, minmax(0, 1fr))` }}>
        {strategy.probabilities.map((p, r) => (
          <div key={p.key} className="contents">
            <div className="flex flex-col justify-center pr-1 text-xs font-medium text-slate-600 sm:text-sm">
              {p.label}
              <span className="text-[10px] font-normal text-slate-400 sm:text-xs">{p.frequencyLabel}</span>
            </div>
            {strategy.severities.map((sev, c) => {
              const level = levels.get(strategy.matrix[r][c]);
              const cell = counts.get(`${p.key}|${sev.key}`);
              const isSel = selected?.probability === p.key && selected?.severity === sev.key;
              return (
                <button
                  key={sev.key}
                  type="button"
                  disabled={!cell}
                  onClick={() => onSelect(isSel ? null : { probability: p.key, severity: sev.key })}
                  title={`${p.label} × ${sev.label}: ${level?.label}`}
                  className={cx(
                    "flex min-h-14 flex-col items-center justify-center rounded-md p-1 text-center transition sm:min-h-20 sm:rounded-lg",
                    cell ? "cursor-pointer shadow-sm hover:scale-[1.03]" : "cursor-default opacity-35",
                    isSel && "ring-4 ring-slate-900 ring-offset-2"
                  )}
                  style={{ backgroundColor: level?.color, color: textOn(level?.color) }}
                >
                  {cell ? (
                    <>
                      <span className="text-lg font-bold leading-none sm:text-2xl">{cell.n}</span>
                      <span className="mt-1 hidden text-[11px] font-medium opacity-80 sm:block">{formatCompact(cell.eal)} {currency()}</span>
                    </>
                  ) : (
                    <span className="text-[10px] font-semibold sm:text-xs">{level ? shortLabel(level.label) : ""}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        <div />
        {strategy.severities.map((s) => (
          <div key={s.key} className="pt-1 text-center text-xs font-medium text-slate-600 sm:text-sm">{s.label}</div>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">Number of scenarios per cell{" · "}tap a cell to list them</p>
    </div>
  );
}
