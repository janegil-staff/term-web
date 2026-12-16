// src/app/(app)/assessment/page.jsx
import { AssessmentWorkspace } from "@/components/assessment/AssessmentWorkspace";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Assessment & Treatment" };

export default async function AssessmentPage({ searchParams }) {
  const { user } = await requireViewer();
  const params = await searchParams;
  const text = (v) => (typeof v === "string" ? v : "");
  return <AssessmentWorkspace user={user} initialCompany={text(params.company)} initialScenario={text(params.scenario)} />;
}
