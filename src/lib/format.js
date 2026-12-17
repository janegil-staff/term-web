// src/lib/format.js
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const rate = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6 });

/** 1234567 → "1,234,567" */
export const formatMoney = (n) => (Number.isFinite(n) ? whole.format(Math.round(n)) : "—");

/** 1234567 → "1.2M" */
export const formatCompact = (n) => (Number.isFinite(n) ? compact.format(n) : "—");

export const formatNumber = (n) => (Number.isFinite(n) ? decimal.format(n) : "—");

/** Exchange rates keep their small decimals: 0.0854321 → "0.0854321" */
export const formatRate = (n) => (Number.isFinite(n) ? rate.format(n) : "—");

export function formatYears(n) {
  if (n == null || !Number.isFinite(n)) return "Never";
  if (n === 0) return "Immediately";
  if (n < 0.1) return "< 0.1 years";
  return `${decimal.format(Math.round(n * 10) / 10)} years`;
}

export function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
