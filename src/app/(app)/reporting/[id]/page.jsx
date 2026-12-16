// src/app/(app)/reporting/[id]/page.jsx
import { ReportEditor } from "@/components/reporting/ReportEditor";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Report" };

export default async function ReportPage({ params, searchParams }) {
  const { user } = await requireViewer();
  const { id } = await params;
  const sp = await searchParams;
  return <ReportEditor reportId={id} user={user} initialCompany={typeof sp.company === "string" ? sp.company : ""} />;
}
