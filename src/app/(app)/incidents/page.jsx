// src/app/(app)/incidents/page.jsx
import { IncidentsWorkspace } from "@/components/incidents/IncidentsWorkspace";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Incidents" };

export default async function IncidentsPage({ searchParams }) {
  const { user } = await requireViewer();
  const params = await searchParams;
  const text = (v) => (typeof v === "string" ? v : "");
  return <IncidentsWorkspace user={user} initialCompany={text(params.company)} initialScenario={text(params.scenario)} />;
}
