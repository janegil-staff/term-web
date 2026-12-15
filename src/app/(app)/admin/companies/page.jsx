// src/app/(app)/admin/companies/page.jsx
import { redirect } from "next/navigation";
import { CompaniesAdmin } from "@/components/admin/CompaniesAdmin";
import { requireViewer } from "@/lib/viewer";

export const metadata = { title: "Manage companies" };

export default async function CompaniesPage() {
  const { user } = await requireViewer();
  if (user.role !== "superadmin") redirect("/admin/users");
  return <CompaniesAdmin />;
}
