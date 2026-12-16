// src/app/(app)/company/page.jsx
import { CompanyWorkspace } from "@/components/company/CompanyWorkspace";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Company" };

export default async function CompanyPage({ searchParams }) {
  const { user } = await requireViewer();
  const params = await searchParams;
  return <CompanyWorkspace user={user} initialCompany={typeof params.company === "string" ? params.company : ""} />;
}
