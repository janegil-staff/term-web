// src/lib/currencies.js
// Currency choices for the "Change currency" dialog. The API serves the list (codes it can
// fetch rates for); the browser's own Intl data is the fallback if that call fails.

/** Shown first in the dropdown — Nordic and the big trading currencies. */
export const COMMON_CURRENCIES = ["NOK", "SEK", "DKK", "ISK", "EUR", "GBP", "USD", "CHF", "PLN", "JPY", "CNY"];

const names = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "currency" });
  } catch {
    return null;
  }
})();

export const currencyName = (code) => {
  try {
    return names?.of(code) ?? code;
  } catch {
    return code;
  }
};

/** Every currency the browser knows, as [{ code, name }]. */
export function intlCurrencies() {
  const codes = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("currency") : COMMON_CURRENCIES;
  return codes.map((code) => ({ code, name: currencyName(code) }));
}

/** Split a list into { common, rest }, leaving out the company's current currency. */
export function groupCurrencies(list, exclude) {
  const byCode = new Map(list.map((c) => [c.code, c]));
  const common = COMMON_CURRENCIES.filter((c) => c !== exclude && byCode.has(c)).map((c) => byCode.get(c));
  const rest = list.filter((c) => c.code !== exclude && !COMMON_CURRENCIES.includes(c.code));
  return { common, rest };
}
