// src/app/print/reports/[id]/page.jsx
// Print view without the app's menu, so the browser's "Save as PDF" gives a clean document.
import { PrintReport } from "@/components/reporting/PrintReport";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Print report" };

export default async function PrintReportPage({ params, searchParams }) {
  const { user } = await requireViewer();
  const { id } = await params;
  const sp = await searchParams;
  return <PrintReport reportId={id} user={user} initialCompany={typeof sp.company === "string" ? sp.company : ""} />;
}
