// src/components/reporting/useReportData.js
"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

/** Loads everything live report elements show: scenarios, incidents, financing and impact analyses. */
export function useReportData(query) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [scenarios, incidents, financing, analytics] = await Promise.all([
        api(`/api/scenarios${query}`),
        api(`/api/incidents${query}`),
        api(`/api/financing${query}`),
        api(`/api/analytics${query}`),
      ]);
      setData({
        strategy: scenarios.strategy,
        scenarios: scenarios.scenarios,
        people: scenarios.people,
        incidents: incidents.incidents,
        financing: financing.financing,
        claims: financing.claims,
        financingScenarios: financing.scenarios,
        bias: analytics.bias,
      });
    } catch (e) {
      setError(e.message);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, error, reload: load };
}
