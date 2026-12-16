// src/lib/simulation.js
// Monte Carlo simulation of annual losses from risk scenarios ("Earnings at Risk").
//
// For each simulated year and scenario:
//  - the number of events is Poisson-distributed with the scenario's frequency (per year × multiplier);
//  - each event costs the scenario's loss (loss + net income loss), spread normally by ±`spread`
//    (as a share of the loss), never below zero;
//  - with correlations on, if scenario A happens and B doesn't, B is triggered once with
//    probability "A → B" (and the same the other way).
// "Target" runs the same years (same random numbers) with each scenario at its recommendation target.

import { targetSituation } from "./financingMath.js";

/** Small, fast seeded random number generator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(rand) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

function poisson(rand, lambda) {
  if (lambda <= 0) return 0;
  if (lambda > 50) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * normal(rand)));
  const l = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > l);
  return k - 1;
}

function runYears(situations, correlations, { runs, spread, useCorrelations, seed }) {
  const rand = rng(seed);
  const index = new Map(situations.map((s, i) => [s.id, i]));
  const links = useCorrelations
    ? correlations.map((c) => ({ a: index.get(c.scenarioA), b: index.get(c.scenarioB), aToB: c.aToB, bToA: c.bToA })).filter((c) => c.a != null && c.b != null)
    : [];
  const losses = new Float64Array(runs);
  const counts = new Int32Array(situations.length);

  for (let r = 0; r < runs; r++) {
    for (let i = 0; i < situations.length; i++) counts[i] = poisson(rand, situations[i].frequency);
    for (const c of links) {
      const u1 = rand();
      const u2 = rand();
      if (counts[c.a] > 0 && counts[c.b] === 0 && u1 < c.aToB) counts[c.b] = 1;
      else if (counts[c.b] > 0 && counts[c.a] === 0 && u2 < c.bToA) counts[c.a] = 1;
    }
    let total = 0;
    for (let i = 0; i < situations.length; i++) {
      const n = counts[i];
      const z = normal(rand); // always drawn, so current and target use the same random numbers
      if (n === 0) continue;
      const loss = situations[i].loss;
      total += Math.max(0, n * loss + Math.sqrt(n) * spread * loss * z);
    }
    losses[r] = total;
  }
  return losses.sort();
}

export function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[i];
}

function summary(sorted) {
  const mean = sorted.reduce((s, x) => s + x, 0) / (sorted.length || 1);
  return {
    mean,
    p50: percentile(sorted, 0.5),
    p90: percentile(sorted, 0.9),
    p95: percentile(sorted, 0.95),
    p99: percentile(sorted, 0.99),
    max: sorted[sorted.length - 1] ?? 0,
    lossFree: sorted.filter((x) => x === 0).length / (sorted.length || 1),
  };
}

/** Points for the "Earnings at Risk" curve: probability that annual earnings are at or below x. */
export function cdfPoints(sorted, samples = 80) {
  const n = sorted.length;
  if (!n) return [];
  const pts = [];
  for (let s = 0; s <= samples; s++) {
    const k = Math.min(n - 1, Math.round((s / samples) * (n - 1)));
    pts.push({ x: -sorted[k], y: (n - k) / n });
  }
  return pts.reverse();
}

export function simulate({ scenarios, correlations, probabilities, runs = 10000, spread = 0.25, useCorrelations = false, seed = 1 }) {
  const perYearOf = (key) => Number(probabilities.find((p) => p.key === key)?.perYear) || 0;
  const num = (v) => Number(v) || 0;
  const current = scenarios.map((s) => ({
    id: s.id,
    loss: num(s.lossEstimate) + num(s.netIncomeLoss),
    frequency: perYearOf(s.probability) * num(s.multiplier ?? 1),
  }));
  const target = scenarios.map((s) => ({ id: s.id, ...targetSituation(s, perYearOf) }));
  const opts = { runs, spread, useCorrelations, seed };
  const cur = runYears(current, correlations, opts);
  const tgt = runYears(target, correlations, opts);
  return { runs, scenarios: scenarios.length, current: cur, target: tgt, currentSummary: summary(cur), targetSummary: summary(tgt) };
}
