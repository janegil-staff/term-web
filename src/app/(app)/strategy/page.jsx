// src/app/(app)/strategy/page.jsx
import { StrategyWorkspace } from "@/components/strategy/StrategyWorkspace";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Strategy" };

const TABS = ["matrix", "levels", "severity", "controls"];

export default async function StrategyPage({ searchParams }) {
  const { user } = await requireViewer();
  const params = await searchParams;
  const tab = TABS.includes(params.tab) ? params.tab : "matrix";
  const company = typeof params.company === "string" ? params.company : "";

  return <StrategyWorkspace user={user} initialTab={tab} initialCompany={company} />;
}
