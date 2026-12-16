// src/components/reporting/PrintReport.jsx
"use client";

import { useEffect, useState } from "react";
import { Alert, Button } from "@/components/ui";
import { api } from "@/lib/api";
import { setCurrency } from "@/lib/currency";
import { ReportDocument } from "./ReportDocument";
import { useReportData } from "./useReportData";

export function PrintReport({ reportId, user, initialCompany }) {
  setCurrency(user.company?.currency);
  const query = user.role === "superadmin" && initialCompany ? `?company=${encodeURIComponent(initialCompany)}` : "";
  const { data, error: dataError } = useReportData(query);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/api/reports/${reportId}${query}`)
      .then((res) => setReport(res.report))
      .catch((e) => setError(e.message));
  }, [reportId, query]);

  useEffect(() => {
    if (report) document.title = report.title;
  }, [report]);

  if (error || dataError) return <div className="p-6"><Alert>{error || dataError}</Alert></div>;
  if (!report || !data) return <p className="p-10 text-center text-sm text-slate-500">Preparing report…</p>;

  return (
    <div className="min-h-dvh bg-slate-200 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[52rem] flex-wrap items-center justify-between gap-2 px-4 print:hidden">
        <p className="text-sm text-slate-600">Choose <strong>Save as PDF</strong> as the printer to get a PDF.</p>
        <Button onClick={() => window.print()}>Print / Save as PDF</Button>
      </div>
      <div className="mx-auto max-w-[52rem] shadow-lg print:max-w-none print:shadow-none">
        <ReportDocument report={report} data={data} companyName={user.company?.name} />
      </div>
    </div>
  );
}
