// src/components/layout/CurrencySync.jsx
"use client";

import { setCurrency } from "@/lib/currency";

/** Renders nothing; makes the company's currency available to labels before the page renders. */
export function CurrencySync({ currency }) {
  setCurrency(currency);
  return null;
}
