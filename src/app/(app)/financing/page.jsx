// src/app/(app)/financing/page.jsx
import { FinancingWorkspace } from "@/components/financing/FinancingWorkspace";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Financing" };

export default async function FinancingPage({ searchParams }) {
  const { user } = await requireViewer();
  const params = await searchParams;
  return <FinancingWorkspace user={user} initialCompany={typeof params.company === "string" ? params.company : ""} />;
}
