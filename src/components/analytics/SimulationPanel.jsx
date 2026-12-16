// src/components/analytics/SimulationPanel.jsx
"use client";

import { useState } from "react";
import { Alert, Button, Card, Select } from "@/components/ui";
import { cx } from "@/components/assessment/fields";
import { CdfChart } from "@/components/charts/CdfChart";
import { SERIES_COLORS } from "@/components/charts/LineChart";
import { formatCompact, formatMoney } from "@/lib/format";
import { cdfPoints, simulate } from "@/lib/simulation";
import { currency } from "@/lib/currency";

function Row({ label, hint, current, target }) {
  const saved = current - target;
  return (
    <tr>
      <th scope="row" className="px-3 py-2.5 text-left font-medium text-slate-900">
        {label}
        {hint && <div className="text-xs font-normal text-slate-500">{hint}</div>}
      </th>
      <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(current)}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(target)}</td>
      <td className={cx("px-3 py-2.5 text-right tabular-nums", saved > 0 ? "text-emerald-700" : "text-slate-400")}>
        {saved > 0 ? `−${formatMoney(saved)}` : "—"}
      </td>
    </tr>
  );
}

function downloadCsv(result) {
  // Both columns are sorted from smallest to largest annual loss, so row n is the n-th percentile point
  const lines = ["rank,current_loss_nok,target_loss_nok"];
  for (let i = 0; i < result.runs; i++) lines.push(`${i + 1},${Math.round(result.current[i])},${Math.round(result.target[i])}`);
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `earnings-at-risk-${result.runs}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function SimulationPanel({ scenarios, correlations, probabilities }) {
  const [runs, setRuns] = useState(10000);
  const [spread, setSpread] = useState(0.25);
  const [useCorrelations, setUseCorrelations] = useState(false);
  const [seed, setSeed] = useState(1);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);

  const run = (nextSeed = seed) => {
    setRunning(true);
    // Let the button show its spinner before the work starts
    setTimeout(() => {
      setResult(simulate({ scenarios, correlations, probabilities, runs, spread, useCorrelations, seed: nextSeed }));
      setRunning(false);
    }, 30);
  };

  const c = result?.currentSummary;
  const t = result?.targetSummary;

  return (
    <Card
      title="Monte Carlo simulation"
      description="Simulates many years of losses from your risk scenarios and shows how likely different annual results are — now, and once recommendations reach their targets."
    >
      <div className="space-y-4">
        <div className="grid gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
          <label>
            <span className="mb-1 block text-sm font-medium text-slate-700">Simulated years</span>
            <Select value={runs} onChange={(e) => setRuns(Number(e.target.value))}>
              {[1000, 10000, 50000].map((n) => <option key={n} value={n}>{n.toLocaleString("en-US")}</option>)}
            </Select>
          </label>
          <label>
            <span className="mb-1 block text-sm font-medium text-slate-700">Loss spread per event</span>
            <Select value={spread} onChange={(e) => setSpread(Number(e.target.value))}>
              {[0, 0.1, 0.25, 0.5].map((s) => <option key={s} value={s}>{s ? `± ${s * 100}% (normal)` : "None — exact estimate"}</option>)}
            </Select>
          </label>
          <label className="flex items-center gap-2 py-2 text-sm text-slate-700">
            <input type="checkbox" checked={useCorrelations} onChange={(e) => setUseCorrelations(e.target.checked)} className="size-4 accent-brand-600" />
            Use correlations ({correlations.length})
          </label>
          <Button onClick={() => run()} loading={running} disabled={!scenarios.length}>
            Run simulation
          </Button>
        </div>

        {!scenarios.length && <Alert tone="info">There are no risk scenarios to simulate. Add them under Assessment &amp; Treatment.</Alert>}

        {result && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
              <span>
                {result.scenarios} risk scenario{result.scenarios === 1 ? "" : "s"} · {result.runs.toLocaleString("en-US")} simulated years · seed {seed}
              </span>
              <span className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => { const s = seed + 1; setSeed(s); run(s); }}>Run again with a new seed</Button>
                <Button size="sm" variant="secondary" onClick={() => downloadCsv(result)}>Export data</Button>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Expected annual loss</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">{formatCompact(c.mean)}</div>
                <div className="text-xs text-slate-500">Target {formatCompact(t.mean)}</div>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">1 year in 20</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-red-700">{formatCompact(c.p95)}</div>
                <div className="text-xs text-slate-500">or worse · target {formatCompact(t.p95)}</div>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">1 year in 100</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-red-700">{formatCompact(c.p99)}</div>
                <div className="text-xs text-slate-500">or worse · target {formatCompact(t.p99)}</div>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Years without loss</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">{Math.round(c.lossFree * 100)}%</div>
                <div className="text-xs text-slate-500">Target {Math.round(t.lossFree * 100)}%</div>
              </div>
            </div>

            <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 sm:p-4">
              <h3 className="mb-1 text-sm font-semibold text-slate-900">Earnings at risk</h3>
              <p className="mb-3 text-xs text-slate-500">Chance that the year&apos;s result from these risks is at or below a value. Further left = bigger loss.</p>
              <CdfChart
                series={[
                  { name: "Current earnings", color: SERIES_COLORS[0], points: cdfPoints(result.current) },
                  { name: "Target earnings", color: SERIES_COLORS[2], points: cdfPoints(result.target) },
                ]}
                formatX={(v) => formatCompact(v)}
                xLabel={`Annual earnings from these risks (${currency()})`}
              />
            </div>

            <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
              <table className="w-full min-w-[32rem] text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Annual loss ({currency()})</th>
                    <th className="px-3 py-2.5 text-right">Current</th>
                    <th className="px-3 py-2.5 text-right">Target</th>
                    <th className="px-3 py-2.5 text-right">Reduction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <Row label="Expected (average)" current={c.mean} target={t.mean} />
                  <Row label="Median" hint="Half of all years are better" current={c.p50} target={t.p50} />
                  <Row label="90th percentile" hint="1 year in 10 is worse" current={c.p90} target={t.p90} />
                  <Row label="95th percentile" hint="1 year in 20 is worse" current={c.p95} target={t.p95} />
                  <Row label="99th percentile" hint="1 year in 100 is worse" current={c.p99} target={t.p99} />
                  <Row label="Worst simulated year" current={c.max} target={t.max} />
                </tbody>
              </table>
            </div>
          </>
        )}

        <p className="text-xs text-slate-500">
          How it works: each year, the number of events per scenario follows its frequency (Poisson), each event costs the scenario&apos;s loss
          estimate with the chosen spread, and correlations can trigger the linked scenario. Target uses each scenario&apos;s lowest-cost
          recommendation that isn&apos;t waived. The same seed gives the same result.
        </p>
      </div>
    </Card>
  );
}
