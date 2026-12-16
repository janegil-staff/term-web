// src/components/reporting/LiveBlock.jsx
"use client";

import { LineChart, SERIES_COLORS } from "@/components/charts/LineChart";
import { shortLabel, textOn } from "@/components/strategy/shared";
import { INCIDENT_TYPES, RECOMMENDATION_STATUSES, RISK_TREATMENTS } from "@/lib/assessmentOptions";
import { lossForecast, lossHistory } from "@/lib/financingMath";
import { formatCompact, formatDate, formatMoney, formatYears } from "@/lib/format";
import { CHART_LABELS } from "@/lib/reportBlocks";
import { currency } from "@/lib/currency";

const labelOf = (list, key) => list.find((x) => x.key === key)?.label ?? key;
const th = "border-b border-slate-300 px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-600";
const td = "border-b border-slate-100 px-2 py-1.5 align-top";

function Empty({ children }) {
  return <p className="rounded border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">{children}</p>;
}

function Level({ level }) {
  if (!level) return null;
  return (
    <span className="inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap" style={{ backgroundColor: level.color, color: textOn(level.color) }}>
      {shortLabel(level.label)}
    </span>
  );
}

function Table({ head, children }) {
  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full border-collapse text-[13px]">
        <thead className="print:table-header-group">
          <tr>{head.map(([label, cls]) => <th key={label} className={`${th} ${cls ?? ""}`}>{label}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function RiskMatrix({ strategy, levels }) {
  const limit = levels.get(strategy.toleranceLevel);
  return (
    <div className="break-inside-avoid">
      <div className="grid gap-1" style={{ gridTemplateColumns: `max-content repeat(${strategy.severities.length}, minmax(0, 1fr))` }}>
        {strategy.probabilities.map((p, r) => (
          <div key={p.key} className="contents">
            <div className="flex items-center pr-2 text-xs font-medium text-slate-700">{p.label}</div>
            {strategy.matrix[r].map((k, c) => {
              const l = levels.get(k);
              return (
                <div key={c} className="flex min-h-9 items-center justify-center rounded px-1 text-center text-[11px] font-semibold"
                  style={{ backgroundColor: l?.color, color: textOn(l?.color), outline: l && limit && l.rank === limit.rank ? "2px dashed rgba(15,23,42,.45)" : undefined, outlineOffset: "-4px" }}>
                  {l ? shortLabel(l.label) : ""}
                </div>
              );
            })}
          </div>
        ))}
        <div />
        {strategy.severities.map((s) => <div key={s.key} className="pt-1 text-center text-xs font-medium text-slate-700">{s.label}</div>)}
      </div>
      <p className="mt-2 text-center text-xs text-slate-600">
        Rows: probability · Columns: severity · Risk tolerance limit: <strong>{limit?.label}</strong>
      </p>
    </div>
  );
}

function HBars({ rows, format = formatMoney }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <ul className="space-y-1.5 break-inside-avoid">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,14rem)_1fr_auto] items-center gap-2 text-xs">
          <span className="truncate text-slate-700" title={r.label}>{r.label}</span>
          <span className="h-3 rounded-sm bg-slate-100">
            <span className="block h-3 rounded-sm" style={{ width: `${(Math.abs(r.value) / max) * 100}%`, backgroundColor: r.color ?? SERIES_COLORS[0] }} />
          </span>
          <span className="w-24 text-right font-medium tabular-nums text-slate-900">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

function Chart({ block, data, levels }) {
  const chart = block.options?.chart ?? "recommendationsNpv";
  const title = <h4 className="mb-2 text-sm font-semibold text-slate-800">{CHART_LABELS[chart]}</h4>;
  const thisYear = new Date().getFullYear();

  if (chart === "recommendationsNpv") {
    const recs = data.scenarios.flatMap((s) => s.recommendations.map((r) => ({ ...r, scenario: s })));
    if (!recs.length) return <>{title}<Empty>No recommendations registered.</Empty></>;
    const rows = recs
      .sort((a, b) => (levels.get(b.scenario.currentLevel)?.rank ?? 0) - (levels.get(a.scenario.currentLevel)?.rank ?? 0) || b.npv - a.npv)
      .slice(0, 25)
      .map((r) => ({ key: r.id, label: `${r.scenario.refLabel} · ${r.name}`, value: r.npv, color: levels.get(r.scenario.currentLevel)?.color }));
    return <>{title}<HBars rows={rows} /><p className="mt-1 text-[11px] text-slate-500">Bar colour = the scenario&apos;s current risk level. NPV in {currency()}.</p></>;
  }

  if (chart === "scenariosByExposure") {
    const byExp = new Map();
    for (const s of data.scenarios) byExp.set(s.exposure, (byExp.get(s.exposure) ?? 0) + s.expectedAnnualLoss);
    const rows = [...byExp.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => ({ key: k, label: data.strategy.exposures.find((e) => e.key === k)?.name ?? k, value: v }));
    if (!rows.length) return <>{title}<Empty>No risk scenarios registered.</Empty></>;
    return <>{title}<HBars rows={rows} /><p className="mt-1 text-[11px] text-slate-500">{currency()} per year.</p></>;
  }

  const from = Math.min(thisYear, ...data.claims.map((c) => Number(c.dateIncurred.slice(0, 4))));
  if (chart === "lossHistory") {
    const rows = lossHistory(data.claims, data.financing.lossFactors, from, thisYear);
    return (
      <div className="break-inside-avoid">
        {title}
        <LineChart
          xLabels={rows.map((r) => String(r.year))}
          series={[
            { name: "Paid", color: SERIES_COLORS[0], values: rows.map((r) => r.paid) },
            { name: "Reserves", color: SERIES_COLORS[1], values: rows.map((r) => r.reserves) },
            { name: "Incurred", color: SERIES_COLORS[2], values: rows.map((r) => r.incurred) },
            { name: "Ultimate", color: SERIES_COLORS[3], values: rows.map((r) => r.ultimate) },
          ]}
          format={formatCompact}
          height={220}
        />
      </div>
    );
  }

  const rows = [...lossForecast({
    claims: data.claims,
    scenarios: data.financingScenarios,
    lossFactors: data.financing.lossFactors,
    probabilities: data.strategy.probabilities,
    from,
    to: thisYear,
    deductibles: data.financing.deductibles,
  })].reverse();
  return (
    <div className="break-inside-avoid">
      {title}
      <LineChart
        xLabels={rows.map((r) => (r.deductible == null ? "No limit" : formatCompact(r.deductible)))}
        series={[
          { name: "Transferred scenario loss", color: SERIES_COLORS[0], values: rows.map((r) => r.scenarioTransferred) },
          { name: "Transferred target loss", color: SERIES_COLORS[1], values: rows.map((r) => r.targetTransferred) },
          { name: "Transferred loss (history)", color: SERIES_COLORS[2], values: rows.map((r) => r.transferred) },
        ]}
        format={formatCompact}
        xLabel={`Per claim deductible (${currency()})`}
        height={220}
      />
    </div>
  );
}

export function LiveBlock({ block, data, levels }) {
  const o = block.options ?? {};
  const exposureName = (k) => data.strategy.exposures.find((e) => e.key === k)?.name ?? k ?? "—";
  const personName = (id) => data.people.find((p) => p.id === id)?.name ?? "—";

  switch (block.type) {
    case "riskMatrix":
      return <RiskMatrix strategy={data.strategy} levels={levels} />;

    case "riskCatalog": {
      const min = o.minLevel ? levels.get(o.minLevel)?.rank ?? 0 : null;
      const rows = data.scenarios
        .filter((s) => (!o.exposure || s.exposure === o.exposure) && (min == null || (levels.get(s.currentLevel)?.rank ?? -1) >= min))
        .sort((a, b) => (levels.get(b.currentLevel)?.rank ?? 0) - (levels.get(a.currentLevel)?.rank ?? 0) || b.expectedAnnualLoss - a.expectedAnnualLoss);
      if (!rows.length) return <Empty>No risk scenarios match.</Empty>;
      return (
        <Table head={[["Ref"], ["Description"], ["Risk exposure"], ["Owner"], [`EAL (${currency()})`, "text-right"], ["Level"]]}>
          {rows.map((s) => (
            <tr key={s.id} className="break-inside-avoid">
              <td className={`${td} font-mono text-xs whitespace-nowrap`}>{s.refLabel}</td>
              <td className={td}>{s.description || "—"}</td>
              <td className={td}>{exposureName(s.exposure)}</td>
              <td className={`${td} whitespace-nowrap`}>{personName(s.owner)}</td>
              <td className={`${td} text-right tabular-nums whitespace-nowrap`}>{formatMoney(s.expectedAnnualLoss)}</td>
              <td className={td}><Level level={levels.get(s.currentLevel)} /></td>
            </tr>
          ))}
        </Table>
      );
    }

    case "recommendations": {
      const rows = data.scenarios
        .flatMap((s) => s.recommendations.map((r) => ({ ...r, scenario: s })))
        .filter((r) => !o.status || o.status === "all" || r.status === o.status);
      if (!rows.length) return <Empty>No recommendations match.</Empty>;
      return (
        <Table head={[["Scenario"], ["Recommendation"], ["Status"], [`NPV (${currency()})`, "text-right"], ["Payback"], ["Target"]]}>
          {rows.map((r) => (
            <tr key={r.id} className="break-inside-avoid">
              <td className={`${td} font-mono text-xs whitespace-nowrap`}>{r.scenario.refLabel}</td>
              <td className={td}>
                {r.name}
                <div className="text-[11px] text-slate-500">{labelOf(RISK_TREATMENTS, r.treatment)}{r.targetDate ? ` · due ${formatDate(r.targetDate)}` : ""}</div>
              </td>
              <td className={td}>{labelOf(RECOMMENDATION_STATUSES, r.status)}</td>
              <td className={`${td} text-right tabular-nums whitespace-nowrap`}>{formatMoney(r.npv)}</td>
              <td className={`${td} whitespace-nowrap`}>{formatYears(r.paybackYears)}</td>
              <td className={td}><Level level={levels.get(r.targetLevel)} /></td>
            </tr>
          ))}
        </Table>
      );
    }

    case "incidents": {
      const rows = data.incidents.filter((i) => !o.type || o.type === "all" || i.type === o.type);
      if (!rows.length) return <Empty>No incidents match.</Empty>;
      return (
        <Table head={[["Ref"], ["Date"], ["Type"], ["Description"], ["Status"], [`Loss / gain (${currency()})`, "text-right"]]}>
          {rows.map((i) => (
            <tr key={i.id} className="break-inside-avoid">
              <td className={`${td} font-mono text-xs whitespace-nowrap`}>{i.refLabel}</td>
              <td className={`${td} whitespace-nowrap`}>{formatDate(i.dateIncurred)}</td>
              <td className={`${td} whitespace-nowrap`}>{labelOf(INCIDENT_TYPES, i.type)}</td>
              <td className={td}>{i.description || "—"}</td>
              <td className={td}>{i.status ? (i.status === "open" ? "Open" : "Closed") : "—"}</td>
              <td className={`${td} text-right tabular-nums whitespace-nowrap`}>
                {i.type === "claim" ? `−${formatMoney(i.incurredLoss)}` : i.type === "success" ? `+${formatMoney(i.gain)}` : "—"}
              </td>
            </tr>
          ))}
        </Table>
      );
    }

    case "bia": {
      if (!data.bias.length) return <Empty>No business impact analyses registered.</Empty>;
      return (
        <Table head={[["Ref"], ["Description"], ["Risk exposure"], ["Period"], [`BI loss (${currency()})`, "text-right"]]}>
          {data.bias.map((b) => (
            <tr key={b.id} className="break-inside-avoid">
              <td className={`${td} font-mono text-xs whitespace-nowrap`}>{b.refLabel}</td>
              <td className={td}>{b.description || "—"}</td>
              <td className={td}>{exposureName(b.exposure)}</td>
              <td className={`${td} whitespace-nowrap`}>{b.periodMonths} months</td>
              <td className={`${td} text-right tabular-nums whitespace-nowrap`}>{formatMoney(b.biLoss)}</td>
            </tr>
          ))}
        </Table>
      );
    }

    case "chart":
      return <Chart block={block} data={data} levels={levels} />;

    default:
      return null;
  }
}
