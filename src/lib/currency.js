// src/lib/currency.js
// The signed-in company's currency, for labels like "Loss estimate (NOK)".
// Set once per render by <CurrencySync /> in the app shell.
let current = "NOK";

export const currency = () => current;

export function setCurrency(code) {
  current = code || "NOK";
}
