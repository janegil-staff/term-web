// src/app/(app)/reporting/page.jsx
import { ReportsWorkspace } from "@/components/reporting/ReportsWorkspace";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Reporting" };

export default async function ReportingPage({ searchParams }) {
  const { user } = await requireViewer();
  const params = await searchParams;
  return <ReportsWorkspace user={user} initialCompany={typeof params.company === "string" ? params.company : ""} />;
}
