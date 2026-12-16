// src/components/incidents/IncidentViews.jsx
"use client";

import { Badge } from "@/components/ui";
import { cx } from "@/components/assessment/fields";
import { INCIDENT_TYPES } from "@/lib/assessmentOptions";
import { formatCompact, formatDate, formatMoney } from "@/lib/format";
import { currency } from "@/lib/currency";

const TYPE_TONE = { claim: "red", near_miss: "amber", success: "green" };
const labelOf = (list, key) => list.find((x) => x.key === key)?.label ?? key;

export function TypeBadge({ type }) {
  return (
    <span className="whitespace-nowrap">
      <Badge tone={TYPE_TONE[type]}>{labelOf(INCIDENT_TYPES, type)}</Badge>
    </span>
  );
}

export function StatusBadge({ status }) {
  if (!status) return <span className="text-slate-300">—</span>;
  return <Badge tone={status === "open" ? "blue" : "slate"}>{status === "open" ? "Open" : "Closed"}</Badge>;
}

/** Signed amount: losses in red, gains in green. */
function Amount({ incident, compact = false }) {
  const f = compact ? formatCompact : formatMoney;
  if (incident.type === "success") return <span className="text-emerald-700">+{f(incident.gain)}</span>;
  if (incident.type === "claim") return <span className="text-red-700">−{f(incident.incurredLoss)}</span>;
  return <span className="text-slate-300">—</span>;
}

export function IncidentTable({ incidents, exposureName, personName, scenarioRef, onOpen }) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-slate-200 md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide whitespace-nowrap text-slate-600 uppercase">
            <tr>
              <th className="px-3 py-3">Ref</th>
              <th className="px-3 py-3">Date</th>
              <th className="px-3 py-3">Type</th>
              <th className="px-3 py-3">Description</th>
              <th className="hidden px-3 py-3 xl:table-cell">Risk exposure</th>
              <th className="px-3 py-3">Status</th>
              <th className="hidden px-3 py-3 lg:table-cell">Owner</th>
              <th className="px-3 py-3 text-right">Loss / gain ({currency()})</th>
              <th className="px-3 py-3">Scenario</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {incidents.map((i) => (
              <tr
                key={i.id}
                tabIndex={0}
                onClick={() => onOpen(i)}
                onKeyDown={(e) => e.key === "Enter" && onOpen(i)}
                className="cursor-pointer align-top transition hover:bg-brand-50/50 focus:bg-brand-50 focus:outline-none"
              >
                <td className="px-3 py-3 font-mono text-xs font-semibold whitespace-nowrap text-slate-500">
                  {i.refLabel}
                  {i.reference && <div className="font-sans font-normal text-slate-400">{i.reference}</div>}
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-slate-600">{formatDate(i.dateIncurred)}</td>
                <td className="px-3 py-3"><TypeBadge type={i.type} /></td>
                <td className="px-3 py-3">
                  <div className="line-clamp-2 font-medium text-slate-900">{i.description || <span className="italic text-slate-400">No description</span>}</div>
                  <div className="mt-0.5 text-xs text-slate-500 xl:hidden">{exposureName(i.exposure)}</div>
                </td>
                <td className="hidden px-3 py-3 text-slate-600 xl:table-cell">{exposureName(i.exposure)}</td>
                <td className="px-3 py-3"><StatusBadge status={i.status} /></td>
                <td className="hidden px-3 py-3 whitespace-nowrap text-slate-600 lg:table-cell">{personName(i.owner) ?? "—"}</td>
                <td className="px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums"><Amount incident={i} /></td>
                <td className="px-3 py-3 font-mono text-xs whitespace-nowrap">
                  {i.scenario ? scenarioRef(i.scenario) : <span className="font-sans text-amber-600">Not linked</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 md:hidden">
        {incidents.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => onOpen(i)} className="w-full rounded-lg bg-white p-3 text-left shadow-sm ring-1 ring-slate-200 active:bg-slate-50">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-semibold text-slate-500">{i.refLabel}</span>
                <span className="text-slate-500">{formatDate(i.dateIncurred)}</span>
                <span className="ml-auto flex gap-1"><TypeBadge type={i.type} />{i.status && <StatusBadge status={i.status} />}</span>
              </div>
              <div className="mt-1 line-clamp-2 font-medium text-slate-900">{i.description || <span className="italic text-slate-400">No description</span>}</div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                {i.type !== "near_miss" && <span className="font-semibold tabular-nums"><Amount incident={i} compact /></span>}
                <span className="truncate">{exposureName(i.exposure)}</span>
                {i.scenario ? <span className="font-mono">{scenarioRef(i.scenario)}</span> : <span className="text-amber-600">Not linked</span>}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Incurred loss per year (retained and transferred) with counts by type. */
export function IncidentYearChart({ incidents }) {
  if (!incidents.length) return null;
  const years = incidents.map((i) => i.year);
  const from = Math.min(...years);
  const to = Math.max(...years);
  const rows = [];
  for (let y = from; y <= to; y++) {
    const ys = incidents.filter((i) => i.year === y);
    rows.push({
      year: y,
      retained: ys.reduce((s, i) => s + i.retainedLoss, 0),
      transferred: ys.reduce((s, i) => s + i.transferredLoss, 0),
      gain: ys.reduce((s, i) => s + i.gain, 0),
      claims: ys.filter((i) => i.type === "claim").length,
      nearMisses: ys.filter((i) => i.type === "near_miss").length,
      successes: ys.filter((i) => i.type === "success").length,
    });
  }
  const max = Math.max(1, ...rows.map((r) => r.retained + r.transferred));

  return (
    <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Incurred loss per year</h2>
        <div className="flex gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-red-500" />Retained</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-red-200" />Transferred</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="flex min-w-full items-end gap-3" style={{ minWidth: `${rows.length * 4.5}rem` }}>
          {rows.map((r) => {
            const total = r.retained + r.transferred;
            return (
              <div key={r.year} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs font-semibold tabular-nums text-slate-700">{total ? formatCompact(total) : "—"}</span>
                <div className="flex h-44 w-full max-w-16 flex-col justify-end overflow-hidden rounded-t-md bg-slate-50">
                  <div className="bg-red-200" style={{ height: `${(r.transferred / max) * 100}%` }} title={`Transferred ${formatMoney(r.transferred)}`} />
                  <div className="bg-red-500" style={{ height: `${(r.retained / max) * 100}%` }} title={`Retained ${formatMoney(r.retained)}`} />
                </div>
                <span className="text-sm font-medium text-slate-900">{r.year}</span>
                <span className="text-center text-[11px] leading-tight text-slate-500">
                  {r.claims} claim{r.claims === 1 ? "" : "s"}
                  <br />
                  {r.nearMisses} near miss{r.nearMisses === 1 ? "" : "es"}
                  {r.successes > 0 && (
                    <>
                      <br />
                      <span className={cx("text-emerald-700")}>+{formatCompact(r.gain)} gain</span>
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
