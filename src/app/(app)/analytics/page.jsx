// src/app/(app)/analytics/page.jsx
import { AnalyticsWorkspace } from "@/components/analytics/AnalyticsWorkspace";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Analytics" };

export default async function AnalyticsPage({ searchParams }) {
  const { user } = await requireViewer();
  const params = await searchParams;
  return <AnalyticsWorkspace user={user} initialCompany={typeof params.company === "string" ? params.company : ""} />;
}
